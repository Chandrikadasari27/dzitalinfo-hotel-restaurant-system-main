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
  const { branch } = useAuth(); // [cite: 193]

  const [data, setData] = useState([]); // [cite: 193]
  const [loading, setLoading] = useState(false); // [cite: 193]
  const [searchText, setSearchText] = useState(""); // [cite: 194]

  const fetchOutstanding = async () => {
    setLoading(true); // [cite: 194]

    try {
      const url =
        API_BASE +
        "?key=dzital_key&pswd=Hibujji@123&transac=get_ingredient_outstanding&branch=" +
        encodeURIComponent(branch); // [cite: 195]

      const res = await fetch(url); // [cite: 196]
      const result = await res.json(); // [cite: 196]

      const rows = Array.isArray(result) ? result : result?.data || []; // [cite: 197]

      // ✅ Hydrating units along with standard quantitative payload indexes [cite: 235, 236]
      const formatted = rows.map((item) => ({
        item_name: item.item_name || item.product_name,
        purchase_qty: Number(item.purchase_qty || 0),
        issue_qty: Number(item.issue_qty || 0),
        closing_qty: Number(item.closing_qty || 0),
        unit: item.unit || "", 
      }));

      setData(formatted); // [cite: 199]
    } catch (err) {
      console.error(err); // [cite: 199]
      setData([]); // [cite: 199]
    }

    setLoading(false); // [cite: 199]
  };

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === "ingredient_updated") {
        fetchOutstanding(); // [cite: 200]
      }
    };

    window.addEventListener("storage", handleStorage); // [cite: 200]
    return () => window.removeEventListener("storage", handleStorage); // [cite: 200]
  }, []);

  const handleDelete = async (item) => {
    if (!window.confirm("Delete all transactions of this item?")) return; // [cite: 201]

    try {
      const url =
        API_BASE +
        "?key=dzital_key&pswd=Hibujji@123&transac=delete_ingredient_outstanding&item_name=" +
        encodeURIComponent(item) +
        "&branch=" +
        encodeURIComponent(branch); // [cite: 202]

      await fetch(url); // [cite: 203]
      fetchOutstanding(); // [cite: 203]
    } catch (err) {
      console.error(err); // [cite: 203]
    }
  };

  // ✅ Excel Export with units cleanly concatenated inline alongside quantities
  const exportExcel = () => {
    const reportRows = filteredData.map((row) => ({
      Item: row.item_name,
      Purchase: `${row.purchase_qty} ${row.unit}`.trim(),
      Issue: `${row.issue_qty} ${row.unit}`.trim(),
      Closing: `${row.closing_qty} ${row.unit}`.trim()
    }));

    const ws = XLSX.utils.json_to_sheet(reportRows);
    const wb = XLSX.utils.book_new(); // [cite: 204]
    XLSX.utils.book_append_sheet(wb, ws, "Outstanding"); // [cite: 205]

    const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" }); // [cite: 205]
    const fileData = new Blob([excelBuffer], { type: "application/octet-stream" }); // [cite: 206]

    saveAs(fileData, "ingredient_outstanding.xlsx"); // [cite: 206]
  };

  // ✅ CSV Export with inline concatenated units
  const exportCSV = () => {
    const reportRows = filteredData.map((row) => ({
      Item: row.item_name,
      Purchase: `${row.purchase_qty} ${row.unit}`.trim(),
      Issue: `${row.issue_qty} ${row.unit}`.trim(),
      Closing: `${row.closing_qty} ${row.unit}`.trim()
    }));

    const ws = XLSX.utils.json_to_sheet(reportRows);
    const csv = XLSX.utils.sheet_to_csv(ws); // [cite: 207]

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" }); // [cite: 208]
    saveAs(blob, "ingredient_outstanding.csv"); // [cite: 208]
  };

  // ✅ PDF Export with inline concatenated units
  const exportPDF = () => {
    const doc = new jsPDF(); // [cite: 209]

    const tableColumn = ["Item", "Purchase", "Issue", "Closing"]; // [cite: 210]
    const tableRows = []; // [cite: 210]

    filteredData.forEach((row) => {
      tableRows.push([
        row.item_name,
        `${row.purchase_qty} ${row.unit}`.trim(),
        `${row.issue_qty} ${row.unit}`.trim(),
        `${row.closing_qty} ${row.unit}`.trim(),
      ]); // [cite: 210]
    });

    autoTable(doc, {
      head: [tableColumn], // [cite: 211]
      body: tableRows, // [cite: 211]
    });

    doc.save("ingredient_outstanding.pdf"); // [cite: 211]
  };

  useEffect(() => {
    fetchOutstanding(); // [cite: 212]
  }, [branch]); // [cite: 212]

  const filteredData = useMemo(() => {
    return data.filter((r) =>
      (r.item_name || "").toLowerCase().includes(searchText.toLowerCase()), // [cite: 212]
    );
  }, [data, searchText]); // [cite: 212]

  // ✅ Custom cell layout structure rendering metric integers appended with their associated unit codes
  const columns = useMemo(
    () => [
      {
        Header: "S.No", // 
        id: "sno",
        Cell: ({ row, state }) => {
          return <span>{row.index + 1 + state.pageIndex * state.pageSize}</span>; // [cite: 232]
        }
      },
      { Header: "Item", accessor: "item_name" }, // 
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
        Header: "Closing",
        accessor: "closing_qty", // [cite: 214]
        Cell: ({ row, value }) => (
          <span className={value < 0 ? "text-red-500 font-bold" : ""}>
            {value} <span className="text-gray-400 text-xs font-normal ml-0.5">{row.original.unit}</span>
          </span> // [cite: 214]
        ),
      }
    ],
    []
  );

  const {
    getTableProps, // [cite: 216]
    getTableBodyProps, // [cite: 216]
    headerGroups, // [cite: 216]
    page, // [cite: 216]
    prepareRow, // [cite: 216]
    nextPage, // [cite: 216]
    previousPage, // [cite: 216]
    canNextPage, // [cite: 216]
    canPreviousPage, // [cite: 216]
    pageOptions, // [cite: 216]
    state: { pageIndex }, // [cite: 216]
  } = useTable(
    { columns, data: filteredData, initialState: { pageSize: 10 } }, // [cite: 216]
    useSortBy, // [cite: 216]
    usePagination, // [cite: 216]
  );

  return (
    <Layout>
      <div className="p-4 bg-gradient-to-b from-blue-900 to-black min-h-screen text-white text-sm">
        {loading && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-4 rounded text-black">Loading...</div>
          </div> // [cite: 217]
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
        <div className="overflow-x-auto">
          <table
            {...getTableProps()}
            className="min-w-full border border-gray-700"
          > {/* [cite: 220] */}
            <thead className="bg-blue-800">
              {headerGroups.map((hg) => (
                <tr {...hg.getHeaderGroupProps()}> {/* [cite: 220] */}
                  {hg.headers.map((col) => (
                    <th
                      {...col.getHeaderProps(col.getSortByToggleProps())}
                      className="border px-3 py-2 text-left"
                    > {/* [cite: 220, 221] */}
                      {col.render("Header")} {/* [cite: 221] */}
                      {col.isSorted ? (col.isSortedDesc ? " 🔽" : " 🔼") : ""} {/* [cite: 221] */}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>

            <tbody {...getTableBodyProps()}>
              {page.map((row) => {
                prepareRow(row); // [cite: 216]
                return (
                  <tr
                    {...row.getRowProps()}
                    className="hover:bg-blue-900 even:bg-blue-950"
                  > {/* [cite: 68] */}
                    {row.cells.map((cell) => (
                      <td {...cell.getCellProps()} className="border px-3 py-2"> {/* [cite: 68] */}
                        {cell.render("Cell")} {/* [cite: 68] */}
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
            className="px-3 py-1 border rounded bg-blue-700 disabled:opacity-50"
          > {/* [cite: 222] */}
            Previous
          </button>

          <span>
            Page {pageIndex + 1} of {pageOptions.length} {/* [cite: 222] */}
          </span>

          <button
            onClick={() => nextPage()}
            disabled={!canNextPage}
            className="px-3 py-1 border rounded bg-blue-700 disabled:opacity-50"
          > {/* [cite: 222, 223] */}
            Next
          </button>
        </div>
      </div>
    </Layout>
  );
}

export default IngredientOutstanding; // [cite: 225]