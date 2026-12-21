import React, { useState, useEffect, useMemo } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { useTable, useSortBy, useGlobalFilter, usePagination } from "react-table";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  FaTable,
  FaSearch,
  FaFileExcel,
  FaFileCsv,
  FaFilePdf,
  FaCalendarAlt,
} from "react-icons/fa";

function GstReport() {
  const today = new Date().toISOString().split("T")[0];
  const { branch } = useAuth();

  const [data, setData] = useState([]);
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [gstType, setGstType] = useState("sales_wise");
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_gst_report&from_date=${fromDate}&to_date=${toDate}&gst_type=${gstType}&branch=${branch}`
      );

      const result = await res.json();
      setData(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error(err);
      setData([]);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const formatDate = (date) => {
    if (!date) return "";
    const d = new Date(date);

    return `${String(d.getDate()).padStart(2, "0")}-${String(
      d.getMonth() + 1
    ).padStart(2, "0")}-${d.getFullYear()}`;
  };

  const filteredData = useMemo(() => {
    return data.filter((r) =>
      Object.values(r)
        .join(" ")
        .toLowerCase()
        .includes(searchText.toLowerCase())
    );
  }, [data, searchText]);

  const tableData = useMemo(() => {
    return filteredData.map((item, index) => ({
      sno: index + 1,
      date_time: `${formatDate(item.invoice_date)} ${item.invoice_time || ""}`,
      customer_name: item.customer_name || "-",
      gstin_number: item.gstin_number || "-",
      customer_mobile: item.customer_mobile || "-",
      table_name: item.table_name || "-",
      item_name: item.item_name || "",
      item_price: Number(item.item_price || 0),
        item_qty: Number(item.item_qty || 0),
        taxable: Number(item.taxable || 0),
        tax: Number(item.tax || 0),
        total: Number(item.total || 0),
    }));
  }, [filteredData]);

  const totals = useMemo(() => {
    return tableData.reduce(
      (acc, curr) => {
        acc.qty += Number(curr.item_qty || 0);
        acc.taxable += Number(curr.taxable || 0);
        acc.tax += Number(curr.tax || 0);
        acc.total += Number(curr.total || 0);
        return acc;
      },
      {
        qty: 0,
        taxable: 0,
        tax: 0,
        total: 0,
      }
    );
  }, [tableData]);

  const columns = useMemo(() => {
  const commonColumns = [
    { Header: "S.No", accessor: "sno" },
    { Header: "Date & Time", accessor: "date_time" },
    { Header: "Customer", accessor: "customer_name" },
    { Header: "GSTIN", accessor: "gstin_number" },
    { Header: "Mobile", accessor: "customer_mobile" },
    { Header: "Table", accessor: "table_name" },
  ];

  // Item Wise Columns
  if (gstType === "item_wise") {
    return [
      ...commonColumns,
      { Header: "Item", accessor: "item_name" },
      { Header: "Price", accessor: "item_price" },
      { Header: "Quantity", accessor: "item_qty" },
      { Header: "Total", accessor: "total" },
      { Header: "Taxable", accessor: "taxable" },
      { Header: "Tax", accessor: "tax" },
    ];
  }

  // Sales Wise Columns
  return [
    ...commonColumns,
    { Header: "Taxable", accessor: "taxable" },
    { Header: "Tax", accessor: "tax" },
  ];
}, [gstType]);

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    page,
    prepareRow,
    nextPage,
    previousPage,
    canNextPage,
    canPreviousPage,
    pageOptions,
    state: { pageIndex },
  } = useTable(
    {
      columns,
      data: tableData,
      initialState: { pageSize: 10 },
    },
    useGlobalFilter,
    useSortBy,
    usePagination
  );

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(tableData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "GST Report");
    XLSX.writeFile(wb, "GST_Report.xlsx");
  };

  const exportCSV = () => {
    const ws = XLSX.utils.json_to_sheet(tableData);
    const csv = XLSX.utils.sheet_to_csv(ws);

    saveAs(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
      "GST_Report.csv"
    );
  };

  const exportPDF = () => {
    const doc = new jsPDF("landscape");
    doc.text("GST Report", 140, 10, { align: "center" });

    autoTable(doc, {
      head: [columns.map((c) => c.Header)],
      body: tableData.map((row) =>
        columns.map((c) => row[c.accessor] ?? "")
      ),
      startY: 20,
    });

    doc.save("GST_Report.pdf");
  };

  return (
    <Layout>
      <div className="p-4 bg-gray-100 min-h-screen text-gray-800 text-sm">
        <h2 className="text-xl font-bold mb-3 flex items-center">
          <FaTable className="mr-2" /> GST Report
        </h2>

        <div className="flex flex-wrap gap-2 mb-3 items-center">
          <FaCalendarAlt />
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="border rounded p-1 text-black"
          />

          <FaCalendarAlt />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="border rounded p-1 text-black"
          />

          <select
            value={gstType}
            onChange={(e) => setGstType(e.target.value)}
            className="border rounded p-1 text-black"
          >
            <option value="sales_wise">Sales Wise</option>
            <option value="item_wise">Item Wise</option>
          </select>

          <button
            onClick={fetchData}
            className="bg-green-600 px-3 py-1 rounded text-white"
          >
            Fetch Data
          </button>

          <FaSearch />
          <input
            type="text"
            placeholder="Search..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="border rounded p-1 text-black"
          />

          <button
            onClick={exportExcel}
            className="bg-green-600 px-3 py-1 rounded flex items-center gap-1 text-white"
          >
            <FaFileExcel /> Excel
          </button>

          <button
            onClick={exportCSV}
            className="bg-blue-600 px-3 py-1 rounded flex items-center gap-1 text-white"
          >
            <FaFileCsv /> CSV
          </button>

          <button
            onClick={exportPDF}
            className="bg-red-600 px-3 py-1 rounded flex items-center gap-1 text-white"
          >
            <FaFilePdf /> PDF
          </button>
        </div>

        {loading && <p>Loading...</p>}

        <div className="overflow-x-auto bg-white rounded-lg shadow border border-gray-200">
          <table
            {...getTableProps()}
            className="min-w-full border border-gray-300"
          >
            <thead className="bg-gray-200 text-gray-700">
              {headerGroups.map((hg) => (
                <tr {...hg.getHeaderGroupProps()}>
                  {hg.headers.map((col) => (
                    <th
                      {...col.getHeaderProps(col.getSortByToggleProps())}
                      className="border px-2 py-1 text-left"
                    >
                      {col.render("Header")}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>

            <tbody {...getTableBodyProps()}>
              {page.map((row) => {
                prepareRow(row);

                return (
                  <tr
                    {...row.getRowProps()}
                    className="even:bg-gray-50 hover:bg-gray-100"
                  >
                    {row.cells.map((cell) => (
                      <td
                        {...cell.getCellProps()}
                        className="border px-2 py-1"
                       >
                        {cell.column.id === "sno"
                            ? cell.value
                            : typeof cell.value === "number"
                            ? cell.value.toFixed(2)
                            : cell.render("Cell")}
                      </td>
                    ))}
                  </tr>
                );
              })}

            {gstType === "sales_wise" ? (
  <tr className="bg-yellow-300 text-black font-bold">
    <td></td>
    <td></td>
    <td></td>
    <td></td>
    <td></td>
    <td>Grand Total</td>
    <td>{totals.taxable.toFixed(2)}</td>
    <td>{totals.tax.toFixed(2)}</td>
  </tr>
) : (
  <tr className="bg-yellow-300 text-black font-bold">
    <td></td>
    <td></td>
    <td></td>
    <td></td>
    <td></td>
    <td></td>
    <td>Grand Total</td>
    <td></td>
    <td>{totals.qty.toFixed(2)}</td>
    <td>{totals.total.toFixed(2)}</td>
    <td>{totals.taxable.toFixed(2)}</td>
    <td>{totals.tax.toFixed(2)}</td>
  </tr>
)}

            </tbody>
          </table>
        </div>

       

        <div className="flex justify-between mt-2">
          <button
            onClick={previousPage}
            disabled={!canPreviousPage}
            className="px-3 py-1 border rounded bg-gray-300"
          >
            Previous
          </button>

          <span>
            Page {pageIndex + 1} of {pageOptions.length || 1}
          </span>

          <button
            onClick={nextPage}
            disabled={!canNextPage}
            className="px-3 py-1 border rounded bg-gray-300"
          >
            Next
          </button>
        </div>
      </div>
    </Layout>
  );
}

export default GstReport;