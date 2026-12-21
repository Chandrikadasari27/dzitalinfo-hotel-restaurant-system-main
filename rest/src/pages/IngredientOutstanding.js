import React, { useState, useEffect, useMemo } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import { useTable, useSortBy, usePagination } from "react-table";
import { useAuth } from "../context/AuthContext";
import { FaTable, FaSearch } from "react-icons/fa";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function IngredientOutstanding() {
  const { branch } = useAuth();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const fetchOutstanding = async () => {
    setLoading(true);

    try {
      const url =
        API_BASE +
        "?key=dzital_key&pswd=Hibujji@123&transac=get_ingredient_outstanding&branch=" +
        encodeURIComponent(branch);

      const res = await fetch(url);
      const result = await res.json();

      const rows = Array.isArray(result) ? result : result?.data || [];

      const formatted = rows.map((item) => ({
        item_name: item.item_name || item.product_name,
        purchase_qty: Number(item.purchase_qty || 0),
        issue_qty: Number(item.issue_qty || 0),
        sale_qty: Number(item.sale_qty || 0),
        closing_qty: Number(item.closing_qty || 0),
        unit: item.unit || "",
      }));

      setData(formatted);
    } catch (err) {
      console.error(err);
      setData([]);
    }

    setLoading(false);
  };

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === "ingredient_updated") {
        fetchOutstanding();
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const handleDelete = async (item) => {
    if (!window.confirm("Delete all transactions of this item?")) return;

    try {
      const url =
        API_BASE +
        "?key=dzital_key&pswd=Hibujji@123&transac=delete_ingredient_outstanding&item_name=" +
        encodeURIComponent(item) +
        "&branch=" +
        encodeURIComponent(branch);

      await fetch(url);
      fetchOutstanding();
    } catch (err) {
      console.error(err);
    }
  };

  const exportExcel = () => {
    const reportRows = filteredData.map((row) => ({
      Item: row.item_name,
      Purchase: `${row.purchase_qty} ${row.unit}`.trim(),
      Issue: `${row.issue_qty} ${row.unit}`.trim(),
      Sale: `${row.sale_qty} ${row.unit}`.trim(),
      Closing: `${row.closing_qty} ${row.unit}`.trim()
    }));

    const ws = XLSX.utils.json_to_sheet(reportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Outstanding");

    const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const fileData = new Blob([excelBuffer], { type: "application/octet-stream" });

    saveAs(fileData, "ingredient_outstanding.xlsx");
  };

  const exportCSV = () => {
    const reportRows = filteredData.map((row) => ({
      Item: row.item_name,
      Purchase: `${row.purchase_qty} ${row.unit}`.trim(),
      Issue: `${row.issue_qty} ${row.unit}`.trim(),
      Closing: `${row.closing_qty} ${row.unit}`.trim()
    }));

    const ws = XLSX.utils.json_to_sheet(reportRows);
    const csv = XLSX.utils.sheet_to_csv(ws);

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "ingredient_outstanding.csv");
  };

  const exportPDF = () => {
    const doc = new jsPDF();

    const tableColumn = ["Item", "Purchase", "Issue", "Sale", "Closing"];
    const tableRows = [];

    filteredData.forEach((row) => {
      tableRows.push([
        row.item_name,
        `${row.purchase_qty} ${row.unit}`.trim(),
        `${row.issue_qty} ${row.unit}`.trim(),
        `${row.sale_qty} ${row.unit}`.trim(),
        `${row.closing_qty} ${row.unit}`.trim(),
      ]);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
    });

    doc.save("ingredient_outstanding.pdf");
  };

  useEffect(() => {
    fetchOutstanding();
  }, [branch]);

  const filteredData = useMemo(() => {
    return data.filter((r) =>
      (r.item_name || "").toLowerCase().includes(searchText.toLowerCase()),
    );
  }, [data, searchText]);

  const columns = useMemo(
    () => [
      {
        Header: "S.No",
        id: "sno",
        Cell: ({ row, state }) => {
          return <span>{row.index + 1 + state.pageIndex * state.pageSize}</span>;
        }
      },
      { Header: "Item", accessor: "item_name" },
      {
        Header: "Purchase",
        accessor: "purchase_qty",
        Cell: ({ row, value }) => (
          <span>{value} <span className="text-gray-400 text-xs ml-0.5">{row.original.unit}</span></span>
        )
      },
      {
        Header: "Issue",
        accessor: "issue_qty",
        Cell: ({ row, value }) => (
          <span>{value} <span className="text-gray-400 text-xs ml-0.5">{row.original.unit}</span></span>
        )
      },
      {
        Header: "Sale",
        accessor: "sale_qty",
        Cell: ({ row, value }) => (
          <span>{value} <span className="text-gray-400 text-xs ml-0.5">{row.original.unit}</span></span>
        )
      },
      {
        Header: "Closing",
        accessor: "closing_qty",
        Cell: ({ row, value }) => (
          <span className={value < 0 ? "text-red-500 font-bold" : ""}>
            {value} <span className="text-gray-400 text-xs font-normal ml-0.5">{row.original.unit}</span>
          </span>
        ),
      }
    ],
    []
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
    { columns, data: filteredData, initialState: { pageSize: 10 } },
    useSortBy,
    usePagination,
  );

  return (
    <Layout>
      <div className="p-4 bg-gray-100 min-h-screen text-gray-800 text-sm">
        {loading && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-4 rounded text-black">Loading...</div>
          </div>
        )}

        <h2 className="text-xl font-bold mb-4 flex items-center">
          <FaTable className="mr-2" /> Ingredient Outstanding Report
        </h2>

        {/* Search */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="relative w-64">
            <FaSearch className="absolute left-3 top-3 text-gray-400" />
            <input
              type="text"
              placeholder="Search Ingredient..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full border rounded pl-9 pr-3 py-2 text-black"
            />
          </div>

          <button
            onClick={exportExcel}
            className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded"
          >
            Excel
          </button>

          <button
            onClick={exportCSV}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded"
          >
            CSV
          </button>

          <button
            onClick={exportPDF}
            className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded"
          >
            PDF
          </button>
        </div>

        {/* Table */}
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
                      className="border px-3 py-2 text-left"
                    >
                      {col.render("Header")}
                      {col.isSorted ? (col.isSortedDesc ? " 🔽" : " 🔼") : ""}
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
                      <td {...cell.getCellProps()} className="border px-3 py-2">
                        {cell.render("Cell")}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex justify-between mt-4">
          <button
            onClick={() => previousPage()}
            disabled={!canPreviousPage}
            className="px-3 py-1 border rounded bg-gray-300 disabled:opacity-50"
          >
            Previous
          </button>

          <span>
            Page {pageIndex + 1} of {pageOptions.length}
          </span>

          <button
            onClick={() => nextPage()}
            disabled={!canNextPage}
            className="px-3 py-1 border rounded bg-gray-300 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </Layout>
  );
}

export default IngredientOutstanding;