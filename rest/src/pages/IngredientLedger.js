import React, { useState, useEffect, useMemo } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import { useTable, useSortBy, usePagination } from "react-table";
import { useAuth } from "../context/AuthContext";
import { FaTable, FaCalendarAlt, FaSearch } from "react-icons/fa";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function formatDMY(date) {
  if (!date) return "-";
  const [y, m, d] = date.split("-");
  return `${d}-${m}-${y}`;
}

function IngredientLedger() {
  const { branch } = useAuth();
  const today = new Date().toISOString().split("T")[0];

  const [data, setData] = useState([]);
  const [itemsList, setItemsList] = useState([]);
  const [loading, setLoading] = useState(false);

  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [selectedItem, setSelectedItem] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [editData, setEditData] = useState(null);
  const [editQty, setEditQty] = useState("");
  const [searchText, setSearchText] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);

  const filteredItems = itemsList.filter((item) =>
    item.name.toLowerCase().includes(searchText.toLowerCase()),
  );

  // Fetch Items
  useEffect(() => {
    const fetchItems = async () => {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=products`,
      );
      const result = await res.json();
      setItemsList(Array.isArray(result) ? result : []);
    };
    fetchItems();
  }, []);

  const fetchLedger = async () => {
    if (!selectedItem) {
      alert("Select item first");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
          `&transac=get_ingredient_ledger` +
          `&branch=${encodeURIComponent(branch)}` +
          `&item=${encodeURIComponent(selectedItem)}` +
          `&from_date=${fromDate}` +
          `&to_date=${toDate}`,
      );

      const result = await res.json();
      const rows = Array.isArray(result) ? result : result?.data || [];

      const formatted = rows.map((r, idx) => ({
        sno: idx + 1,
        transaction_number: r.transaction_number,
        date: formatDMY(r.date),
        type:
          r.particulars === "Opening Balance"
            ? "Opening"
            : r.purchase
              ? "Purchase"
              : "Issue",
        purchase: r.purchase || "",
        issue: r.issue || "",
        balance: r.balance,
        unit: r.unit || "",
      }));

      setData(formatted);
    } catch (e) {
      console.error(e);
      setData([]);
    }

    setLoading(false);
  };

  const handleEdit = (row) => {
    setEditData(row);
    setEditQty(row.purchase || row.issue || "");
    setShowEditModal(true);
  };
  const handleUpdate = async () => {
    if (!editQty) {
      alert("Quantity required");
      return;
    }

    try {
      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
          `&transac=update_ingredient_ledger` +
          `&transaction_number=${editData.transaction_number}` +
          `&qty=${editQty}`,
      );

      setShowEditModal(false);
      fetchLedger(); // refresh table
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm("Delete this entry?")) return;

    try {
      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
          `&transac=delete_by_transaction_number` +
          `&table=store_details` +
          `&transaction_number=${row.transaction_number}`,
      );

      fetchLedger(); // refresh
    } catch (err) {
      console.error(err);
    }
  };
  const handleKeyDown = (e) => {
    if (!showDropdown) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        prev < filteredItems.length - 1 ? prev + 1 : prev,
      );
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) => (prev > 0 ? prev - 1 : 0));
    }

    if (e.key === "Enter") {
      e.preventDefault();

      if (highlightIndex >= 0) {
        const item = filteredItems[highlightIndex];

        setSelectedItem(item.name);
        setSearchText(item.name);
        setShowDropdown(false);
        setHighlightIndex(-1);
      }
    }

    if (e.key === "Escape") {
      setShowDropdown(false);
    }
  };

  const exportExcel = () => {
    const formattedExportData = data.map((row) => ({
      "S.No": row.sno,
      "Date": row.date,
      "Type": row.type,
      "Purchase": row.purchase ? `${row.purchase} ${row.unit}`.trim() : "",
      "Issue": row.issue ? `${row.issue} ${row.unit}`.trim() : "",
      "Balance": `${row.balance} ${row.unit}`.trim(),
    }));

    const ws = XLSX.utils.json_to_sheet(formattedExportData);
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(wb, ws, "Ledger");

    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const file = new Blob([buffer], { type: "application/octet-stream" });

    saveAs(file, "ingredient_ledger.xlsx");
  };

  const exportCSV = () => {
    const formattedExportData = data.map((row) => ({
      "S.No": row.sno,
      "Date": row.date,
      "Type": row.type,
      "Purchase": row.purchase ? `${row.purchase} ${row.unit}`.trim() : "",
      "Issue": row.issue ? `${row.issue} ${row.unit}`.trim() : "",
      "Balance": `${row.balance} ${row.unit}`.trim(),
    }));

    const ws = XLSX.utils.json_to_sheet(formattedExportData);
    const csv = XLSX.utils.sheet_to_csv(ws);

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    saveAs(blob, "ingredient_ledger.csv");
  };

  const exportPDF = () => {
    const doc = new jsPDF();

    const tableColumn = ["Date", "Type", "Purchase", "Issue", "Balance"];
    const tableRows = [];

    data.forEach((row) => {
      tableRows.push([
        row.date,
        row.type,
        row.purchase ? `${row.purchase} ${row.unit}`.trim() : "",
        row.issue ? `${row.issue} ${row.unit}`.trim() : "",
        `${row.balance} ${row.unit}`.trim(),
      ]);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
    });

    doc.save("ingredient_ledger.pdf");
  };

  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: "sno" },
      { Header: "Date", accessor: "date" },
      { Header: "Type", accessor: "type" },
      {
        Header: "Purchase",
        accessor: "purchase",
        Cell: ({ row, value }) =>
          value ? (
            <span className="text-green-600">
              {value} <span className="text-gray-500 text-xs font-normal ml-0.5">{row.original.unit}</span>
            </span>
          ) : (
            ""
          ),
      },
      {
        Header: "Issue",
        accessor: "issue",
        Cell: ({ row, value }) =>
          value ? (
            <span className="text-red-600">
              {value} <span className="text-gray-500 text-xs font-normal ml-0.5">{row.original.unit}</span>
            </span>
          ) : (
            ""
          ),
      },
      {
        Header: "Balance",
        accessor: "balance",
        Cell: ({ row, value }) => (
          <span
            className={value < 0 ? "text-red-500 font-bold" : "font-semibold"}
          >
            {value} <span className="text-gray-500 text-xs font-normal ml-0.5">{row.original.unit}</span>
          </span>
        ),
      },
    ],
    [],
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
    { columns, data, initialState: { pageSize: 15 } },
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

        <h2 className="text-xl font-bold mb-3 flex items-center">
          <FaTable className="mr-2" /> Ingredient Ledger
        </h2>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 mb-3 items-center">
          <div className="flex items-center gap-1">
            <FaCalendarAlt />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="border rounded p-1 text-black"
            />
          </div>

          <div className="flex items-center gap-1">
            <FaCalendarAlt />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="border rounded p-1 text-black"
            />
          </div>

          <div className="relative w-64 flex items-center bg-white border rounded px-2">
            <FaSearch className="text-gray-500 mr-2" />

            <input
              type="text"
              placeholder="Search Ingredient..."
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setShowDropdown(true);
                setHighlightIndex(-1);
              }}
              onFocus={() => setShowDropdown(true)}
              onKeyDown={handleKeyDown}
              className="border-none outline-none text-black p-1 w-full"
            />

            {showDropdown && searchText && (
              <div className="absolute top-9 left-0 w-full bg-white text-black shadow-lg rounded max-h-40 overflow-y-auto z-50">
                {filteredItems.length === 0 && (
                  <div className="px-3 py-2 text-gray-500">
                    No ingredients found
                  </div>
                )}

                {filteredItems.slice(0, 10).map((item, index) => (
                  <div
                    key={item.id}
                    className={`px-2 py-1 cursor-pointer ${
                      highlightIndex === index
                        ? "bg-blue-500 text-white"
                        : "hover:bg-gray-200"
                    }`}
                    onMouseEnter={() => setHighlightIndex(index)}
                    onClick={() => {
                      setSelectedItem(item.name);
                      setSearchText(item.name);
                      setShowDropdown(false);
                      setHighlightIndex(-1);
                    }}
                  >
                    {item.name}
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={fetchLedger}
            className="bg-green-600 px-3 py-1 rounded text-white"
          >
            Fetch Data
          </button>
          <button
            onClick={exportExcel}
            className="bg-green-600 text-white px-3 py-1 rounded"
          >
            Excel
          </button>

          <button onClick={exportCSV} className="bg-blue-600 text-white px-3 py-1 rounded">
            CSV
          </button>

          <button onClick={exportPDF} className="bg-red-600 text-white px-3 py-1 rounded">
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

        {/* Pagination */}
        <div className="flex justify-between mt-2">
          <button
            onClick={() => previousPage()}
            disabled={!canPreviousPage}
            className="px-3 py-1 border rounded bg-gray-300"
          >
            Previous
          </button>

          <span>
            Page {pageIndex + 1} of {pageOptions.length}
          </span>

          <button
            onClick={() => nextPage()}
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

export default IngredientLedger;