import React, { useState, useEffect, useMemo } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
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

function ReprintReport() {
  const today = new Date().toISOString().split("T")[0];

  const [data, setData] = useState([]);
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [type, setType] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=reprint_table&from_date=${fromDate}&to_date=${toDate}&type=${type}`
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

  const filteredData = useMemo(() => {
    return data.filter((r) =>
      Object.values(r).join(" ").toLowerCase().includes(searchText.toLowerCase())
    );
  }, [data, searchText]);

  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: "sno" },
      { Header: "Date", accessor: "created_date" },
      { Header: "Time", accessor: "created_time" },
      { Header: "Table", accessor: "table_name" },
      { Header: "KOT ID", accessor: "kot_id" },
      { Header: "Item", accessor: "item_name" },
      { Header: "Qty", accessor: "quantity" },
      { Header: "Tax", accessor: "tax" },
      { Header: "Price", accessor: "price" },
      { Header: "Subtotal", accessor: "subtotal" },
      { Header: "User", accessor: "reprint_user" },
      { Header: "Remark", accessor: "remark" },
    ],
    []
  );

  const tableData = useMemo(
    () =>
      filteredData.map((item, index) => ({
        sno: index + 1,
        ...item,
      })),
    [filteredData]
  );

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
    { columns, data: tableData, initialState: { pageSize: 10 } },
    useGlobalFilter,
    useSortBy,
    usePagination
  );

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(tableData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reprint Report");
    XLSX.writeFile(wb, "Reprint_Report.xlsx");
  };

  const exportCSV = () => {
    const ws = XLSX.utils.json_to_sheet(tableData);
    const csv = XLSX.utils.sheet_to_csv(ws);
    saveAs(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "Reprint_Report.csv");
  };

  const exportPDF = () => {
    const doc = new jsPDF("landscape");
    doc.text("Reprint Report", 140, 10, { align: "center" });

    autoTable(doc, {
      head: [columns.map((c) => c.Header)],
      body: tableData.map((row) => columns.map((c) => row[c.accessor] || "")),
      startY: 20,
    });

    doc.save("Reprint_Report.pdf");
  };

  return (
    <Layout>
      <div className="p-4 bg-gray-100 min-h-screen text-gray-800 text-sm">
        <h2 className="text-xl font-bold mb-3 flex items-center">
          <FaTable className="mr-2" /> Reprint Report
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
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="border rounded p-1 text-black"
          >
            <option value="all">All</option>
            <option value="kot">KOT</option>
            <option value="sale">Sales</option>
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

          <button onClick={exportExcel} className="bg-green-600 px-3 py-1 rounded flex items-center gap-1 text-white">
            <FaFileExcel /> Excel
          </button>
          <button onClick={exportCSV} className="bg-blue-600 px-3 py-1 rounded flex items-center gap-1 text-white">
            <FaFileCsv /> CSV
          </button>
          <button onClick={exportPDF} className="bg-red-600 px-3 py-1 rounded flex items-center gap-1 text-white">
            <FaFilePdf /> PDF
          </button>
        </div>

        {loading && <p>Loading...</p>}

        <div className="overflow-x-auto bg-white rounded-lg shadow border border-gray-200">
          <table {...getTableProps()} className="min-w-full border border-gray-300">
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
                  <tr {...row.getRowProps()} className="even:bg-gray-50 hover:bg-gray-100">
                    {row.cells.map((cell) => (
                      <td {...cell.getCellProps()} className="border px-2 py-1">
                        {cell.render("Cell")}
                      </td>
                    ))}
                  </tr>
                );
              })}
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

export default ReprintReport;