import React, { useState, useEffect, useMemo } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import { useNavigate } from "react-router-dom";
import { useTable, useSortBy, usePagination } from "react-table";
import { useAuth } from "../context/AuthContext";
import { FaTable, FaCalendarAlt, FaSearch, FaEye } from "react-icons/fa";
import { FilePenLine } from "lucide-react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function formatDMY(date) {
  if (!date) return "-";
  const [y, m, d] = date.split("-");
  return `${d}-${m}-${y}`;
}

function IngredientItemWise() {
  const { branch } = useAuth();

  const today = new Date().toISOString().split("T")[0];

  const [data, setData] = useState([]);
  const [itemsList, setItemsList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [selectedItem, setSelectedItem] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all"); // all | purchase | issue
  // ✅ NEW: Issue To filter state
  const [issueToFilter, setIssueToFilter] = useState("all");
  const navigate = useNavigate();
  const [highlightIndex, setHighlightIndex] = useState(-1);

  const filteredItems = itemsList.filter((item) =>
    item.name.toLowerCase().includes(searchText.toLowerCase()),
  );

  // ✅ NEW: Derive unique "issue_to" values from loaded data for the dropdown
  const issueToOptions = useMemo(() => {
    const values = data.map((r) => r.issue_to).filter((v) => v && v !== "-");
    return ["all", ...Array.from(new Set(values)).sort()];
  }, [data]);

  const filteredData = useMemo(() => {
    let result = data;

    // Filter by search text (item name)
    if (searchText) {
      result = result.filter((r) =>
        (r.item_name || "").toLowerCase().includes(searchText.toLowerCase()),
      );
    }

    // ✅ NEW: Filter by Issue To selection
    if (issueToFilter !== "all") {
      result = result.filter((r) => r.issue_to === issueToFilter);
    }

    return result;
  }, [data, searchText, issueToFilter]);

  // Fetch items for dropdown
  useEffect(() => {
    const fetchItems = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=products`,
        );
        const result = await res.json();
        setItemsList(Array.isArray(result) ? result : []);
      } catch (e) {
        console.error(e);
      }
    };
    fetchItems();
  }, []);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
          `&transac=get_ingredient_itemwise` +
          `&branch=${encodeURIComponent(branch)}` +
          `&from_date=${fromDate}` +
          `&to_date=${toDate}` +
          `&item=${encodeURIComponent(selectedItem || "all")}` +
          `&type=${typeFilter || "all"}`,
      );

      const result = await res.json();
      const rows = Array.isArray(result) ? result : result?.data || [];
      let formatted = rows.map((item, idx) => ({
        sno: idx + 1,
        invoice_date: formatDMY(item.invoice_date),
        item_name: item.product_name || "-",
        purchase_qty: item.type === "Purchase" ? Number(item.qty || 0) : 0,
        issue_qty: item.type === "Issue" ? Number(item.qty || 0) : 0,
        supplier: item.supplier_name || "-",
        item_price: item.item_price !== undefined && item.item_price !== null ? Number(item.item_price) : "-",
        issue_to: item.issue_to || "-",
        unit: item.unit || "",
        transaction_number: item.transaction_number,
      }));

      // FILTER DATA by type
      if (typeFilter === "purchase") {
        formatted = formatted.filter((row) => row.purchase_qty > 0);
      }
      if (typeFilter === "issue") {
        formatted = formatted.filter((row) => row.issue_qty > 0);
      }

      setData(formatted);
      // ✅ Reset issueToFilter when data changes so stale selection doesn't hide rows
      setIssueToFilter("all");
    } catch (e) {
      console.error(e);
      setData([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line
  }, [branch]);

  const handleDelete = async (transactionNumber) => {
    if (!window.confirm("Delete this transaction?")) return;
    await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=delete_itemwise_row&transaction_number=${transactionNumber}`,
    );
    localStorage.setItem("ingredient_updated", Date.now());
    setTimeout(() => {
      fetchReport();
    }, 200);
  };

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === "ingredient_updated") {
        fetchReport();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  // EXCEL
  const exportExcel = () => {
    const formattedExportData = filteredData.map((row) => ({
      "S.No": row.sno,
      "Date": row.invoice_date,
      "Item": row.item_name,
      "Supplier": row.supplier,
      "Item Price": row.item_price,
      "Purchase Qty": row.purchase_qty > 0 ? `${row.purchase_qty} ${row.unit}`.trim() : "-",
      "Issue To": row.issue_to,
      "Issue Qty": row.issue_qty > 0 ? `${row.issue_qty} ${row.unit}`.trim() : "-",
    }));

    const ws = XLSX.utils.json_to_sheet(formattedExportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ingredient Report");
    const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const file = new Blob([excelBuffer], { type: "application/octet-stream" });
    saveAs(file, "ingredient_itemwise.xlsx");
  };

  // CSV
  const exportCSV = () => {
    const formattedExportData = filteredData.map((row) => ({
      "S.No": row.sno,
      "Date": row.invoice_date,
      "Item": row.item_name,
      "Supplier": row.supplier,
      "Item Price": row.item_price,
      "Purchase Qty": row.purchase_qty > 0 ? `${row.purchase_qty} ${row.unit}`.trim() : "-",
      "Issue To": row.issue_to,
      "Issue Qty": row.issue_qty > 0 ? `${row.issue_qty} ${row.unit}`.trim() : "-",
    }));

    const ws = XLSX.utils.json_to_sheet(formattedExportData);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "ingredient_itemwise.csv");
  };

  // PDF
  const exportPDF = () => {
    const doc = new jsPDF();
    const tableColumn = [
      "Date",
      "Item",
      "Supplier",
      "Item Price",
      "Purchase",
      "Issue To",
      "Issue",
    ];
    const tableRows = [];
    filteredData.forEach((row) => {
      tableRows.push([
        row.invoice_date,
        row.item_name,
        row.supplier,
        row.item_price,
        row.purchase_qty > 0 ? `${row.purchase_qty} ${row.unit}`.trim() : "-",
        row.issue_to,
        row.issue_qty > 0 ? `${row.issue_qty} ${row.unit}`.trim() : "-",
      ]);
    });
    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
    });
    doc.save("ingredient_itemwise.pdf");
  };

  const columns = useMemo(() => {
    let cols = [
      { Header: "S.No", accessor: "sno" },
      { Header: "Date", accessor: "invoice_date" },
      { Header: "Item", accessor: "item_name" },
    ];

    // PURCHASE MODE
    if (typeFilter === "purchase") {
      cols.push(
        { Header: "Supplier", accessor: "supplier" },
        { Header: "Item Price", accessor: "item_price" },
        {
          Header: "Purchase Qty",
          accessor: "purchase_qty",
          Cell: ({ row }) => {
            const value = row.original.purchase_qty;
            if (value === null) return "";
            return (
              <div className="flex items-center justify-between">
                <span className="text-green-600 font-semibold">
                  {value} <span className="text-gray-500 text-xs font-normal ml-0.5">{row.original.unit}</span>
                </span>
                <button
                  onClick={() =>
                    navigate(
                      `/ingredients-purchase?edit=${row.original.transaction_number}`,
                    )
                  }
                  className="text-blue-600 hover:text-yellow-500"
                >
                  <FilePenLine size={16} />
                </button>
              </div>
            );
          },
        },
      );
    }

    // ISSUE MODE
    if (typeFilter === "issue") {
      cols.push(
        { Header: "Issue To", accessor: "issue_to" },
        {
          Header: "Issue Qty",
          accessor: "issue_qty",
          Cell: ({ row }) => {
            const value = row.original.issue_qty;
            if (value === null) return "";
            return (
              <div className="flex items-center justify-between">
                <span className="text-red-600 font-semibold">
                  -{value} <span className="text-gray-500 text-xs font-normal ml-0.5">{row.original.unit}</span>
                </span>
                <button
                  onClick={() =>
                    navigate(
                      `/ingredients-issue?edit=${row.original.transaction_number}`,
                    )
                  }
                  className="text-blue-600 hover:text-yellow-500"
                >
                  <FilePenLine size={16} />
                </button>
              </div>
            );
          },
        },
      );
    }

    // ALL MODE
    if (typeFilter === "all") {
      cols.push(
        { Header: "Supplier", accessor: "supplier" },
        { Header: "Item Price", accessor: "item_price" },
        {
          Header: "Purchase Qty",
          accessor: "purchase_qty",
          Cell: ({ row }) => {
            const value = row.original.purchase_qty;
            if (value <= 0) return "-";
            return (
              <div className="flex items-center justify-between">
                <span className="text-green-600 font-semibold">
                  {value} <span className="text-gray-500 text-xs font-normal ml-0.5">{row.original.unit}</span>
                </span>
                <button
                  onClick={() =>
                    navigate(
                      `/ingredients-purchase?edit=${row.original.transaction_number}`,
                    )
                  }
                  className="text-blue-600 hover:text-yellow-500"
                >
                  <FilePenLine size={16} />
                </button>
              </div>
            );
          },
        },
        { Header: "Issue To", accessor: "issue_to" },
        {
          Header: "Issue Qty",
          accessor: "issue_qty",
          Cell: ({ row }) => {
            const value = row.original.issue_qty;
            if (value <= 0) return "-";
            return (
              <div className="flex items-center justify-between">
                <span className="text-red-600 font-semibold">
                  -{value} <span className="text-gray-500 text-xs font-normal ml-0.5">{row.original.unit}</span>
                </span>
                <button
                  onClick={() =>
                    navigate(
                      `/ingredients-issue?edit=${row.original.transaction_number}`,
                    )
                  }
                  className="text-blue-600 hover:text-yellow-500"
                >
                  <FilePenLine size={16} />
                </button>
              </div>
            );
          },
        },
      );
    }

    // DELETE BUTTON
    cols.push({
      Header: "Action",
      Cell: ({ row }) => (
        <div className="flex gap-2">
          <button
            onClick={() => handleDelete(row.original.transaction_number)}
            className="px-2 py-1 text-xs bg-red-600 hover:bg-red-700 text-white rounded"
          >
            Delete
          </button>
        </div>
      ),
    });

    return cols;
  }, [typeFilter]);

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
        setSearchText(item.name);
        setSelectedItem(item.name);
        setShowDropdown(false);
        setHighlightIndex(-1);
      }
    }
    if (e.key === "Escape") {
      setShowDropdown(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [fromDate, toDate, selectedItem, typeFilter]);

  return (
    <Layout>
      <div className="p-4 bg-gray-100 min-h-screen text-gray-800 text-sm">
        {loading && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-4 rounded text-black">Loading...</div>
          </div>
        )}

        <h2 className="text-xl font-bold mb-3 flex items-center">
          <FaTable className="mr-2" />
          Ingredient Item Wise Report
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

          <div className="relative flex items-center bg-white border rounded px-2">
            <FaSearch className="text-gray-500 mr-2" />
            <input
              type="text"
              placeholder="Search ingredient..."
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setSelectedItem(e.target.value || "all");
                setShowDropdown(true);
                setHighlightIndex(-1);
              }}
              onFocus={() => setShowDropdown(true)}
              onKeyDown={handleKeyDown}
              className="border-none outline-none text-black p-1"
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
                      setSearchText(item.name);
                      setSelectedItem(item.name);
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

          {/* Type filter */}
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setIssueToFilter("all"); // reset issue-to when type changes
            }}
            className="border rounded p-1 text-black"
          >
            <option value="all">All</option>
            <option value="purchase">Purchase</option>
            <option value="issue">Issue</option>
          </select>

          {/* ✅ NEW: Issue To filter — only shown when type is "issue" or "all" */}
          {(typeFilter === "issue" || typeFilter === "all") && (
            <select
              value={issueToFilter}
              onChange={(e) => setIssueToFilter(e.target.value)}
              className="border rounded p-1 text-black"
            >
              {issueToOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === "all" ? "Issue To: All" : opt}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={fetchReport}
            className="bg-green-600 px-3 py-1 rounded text-white"
          >
            Fetch Data
          </button>

          {/* EXPORT BUTTONS */}
          <button
            onClick={exportExcel}
            className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
          >
            Excel
          </button>
          <button
            onClick={exportCSV}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
          >
            CSV
          </button>
          <button
            onClick={exportPDF}
            className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded"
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

export default IngredientItemWise;