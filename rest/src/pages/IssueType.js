import React, { useState, useMemo, useRef, useEffect } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import {
  useTable,
  useGlobalFilter,
  useSortBy,
  usePagination,
} from "react-table";
import { Search } from "lucide-react";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import "jspdf-autotable";
import { useAuth } from "../context/AuthContext";

function IssueType() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modal, setModal] = useState({ open: false, type: "add", row: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, row: null });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { loginType: rawLoginType } = useAuth();
  const loginType = Number(rawLoginType || 0);
  const isSuperAdmin = loginType === 1;

  // ✅ Multi-select / bulk delete state (Super Admin only)
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkDeleteModal, setBulkDeleteModal] = useState({ open: false, mode: null }); // "selected" | "all"
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState({ running: false, done: 0, total: 0 });

  const inputRef = useRef(null);

  const fetchIssueTypes = async () => {
    try {
      setLoading(true);

      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=issue_type&transac=get`,
      );

      const json = await res.json();

      const formatted = (json || []).map((item, index) => ({
        id: item.id,
        srno: index + 1,
        name: item.name,
        status: item.status === "1" ? "Active" : "Inactive",
        raw_status: item.status,
      }));

      setData(formatted);
      // ✅ drop any selected ids that no longer exist after a refetch
      setSelectedIds((prev) => {
        const validIds = new Set(formatted.map((d) => d.id));
        const next = new Set();
        prev.forEach((id) => {
          if (validIds.has(id)) next.add(id);
        });
        return next;
      });
      setLoading(false);
    } catch (err) {
      console.error("Issue Type fetch error:", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIssueTypes();
  }, []);

  useEffect(() => {
    if (modal.open && inputRef.current) inputRef.current.focus();
  }, [modal.open]);

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = (checked) => {
    if (checked) {
      setSelectedIds(new Set(data.map((d) => d.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const columns = useMemo(
    () => {
      const cols = [];

      // ✅ Selection checkbox column — Super Admin only
      if (isSuperAdmin) {
        cols.push({
          id: "select",
          Header: () => (
            <input
              type="checkbox"
              className="w-4 h-4 cursor-pointer"
              checked={data.length > 0 && selectedIds.size === data.length}
              onChange={(e) => toggleSelectAll(e.target.checked)}
              title="Select all"
            />
          ),
          Cell: ({ row }) => (
            <input
              type="checkbox"
              className="w-4 h-4 cursor-pointer"
              checked={selectedIds.has(row.original.id)}
              onChange={() => toggleSelectOne(row.original.id)}
            />
          ),
        });
      }

      cols.push(
        { Header: "S.No", accessor: "srno" },
        { Header: "Issue Type Name", accessor: "name" },
        { Header: "Status", accessor: "status" },
        {
          Header: "Actions",
          Cell: ({ row }) => (
            <div className="flex gap-2">
              <button
                className="px-2 py-1 bg-yellow-500 text-white rounded hover:bg-yellow-600"
                onClick={() =>
                  setModal({ open: true, type: "edit", row: row.original })
                }
              >
                Edit
              </button>
              <button
                className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
                onClick={() => setDeleteModal({ open: true, row: row.original })}
              >
                Delete
              </button>
            </div>
          ),
        },
      );

      return cols;
    },
    [isSuperAdmin, data, selectedIds],
  );

  const tableInstance = useTable(
    { columns, data, initialState: { pageSize: 5 } },
    useGlobalFilter,
    useSortBy,
    usePagination,
  );

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    prepareRow,
    state,
    setGlobalFilter,
    page,
    nextPage,
    previousPage,
    canNextPage,
    canPreviousPage,
    pageOptions,
    gotoPage,
    state: { pageIndex },
  } = tableInstance;

  const { globalFilter } = state;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    const form = e.target;
    const name = form.name.value;
    const status = form.status.value;

    let transac = "insert";
    let payload = { name, status };

    if (modal.type === "edit") {
      payload.id = modal.row.id;
      transac = "update";
    }

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=issue_type&transac=${transac}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const result = await res.json();

      if (result.status === "inserted" || result.status === "updated") {
        fetchIssueTypes();
        setModal({ open: false, type: "add", row: null });
      } else {
        alert("Failed to save");
      }
    } catch (err) {
      console.error(err);
    }

    setIsSubmitting(false);
  };

  const handleDelete = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=issue_type&transac=delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: deleteModal.row.id }),
        },
      );

      const result = await res.json();

      if (result.status === "deleted") {
        fetchIssueTypes();
        setDeleteModal({ open: false, row: null });
      } else {
        alert("Delete failed");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ✅ Bulk delete handler — used for both "Delete Selected" and "Delete All"
  const handleBulkDelete = async () => {
    const ids =
      bulkDeleteModal.mode === "all"
        ? data.map((d) => d.id)
        : Array.from(selectedIds);

    if (!ids.length) {
      setBulkDeleteModal({ open: false, mode: null });
      return;
    }

    setBulkDeleteProgress({ running: true, done: 0, total: ids.length });
    const failed = [];

    for (let i = 0; i < ids.length; i++) {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=issue_type&transac=delete`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: ids[i] }),
          },
        );
        const result = await res.json();
        if (result.status !== "deleted") failed.push(ids[i]);
      } catch (err) {
        failed.push(ids[i]);
      }

      setBulkDeleteProgress({ running: true, done: i + 1, total: ids.length });
    }

    setBulkDeleteProgress({ running: false, done: 0, total: 0 });
    setBulkDeleteModal({ open: false, mode: null });
    setSelectedIds(new Set());
    await fetchIssueTypes();

    if (failed.length) {
      alert(`${failed.length} issue type(s) failed to delete (id: ${failed.join(", ")}).`);
    }
  };

  // Export Excel
  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "IssueTypes");
    XLSX.writeFile(wb, "issue_types.xlsx");
  };

  // Export CSV
  const exportCSV = () => {
    const headers = ["S.No", "Issue Type Name", "Status"];
    const rows = data.map((r) => [r.srno, r.name, r.status]);

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "issue_types.csv");
  };

  // Export JSON
  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    saveAs(blob, "issue_types.json");
  };

  // Export PDF
  const exportPDF = () => {
    const doc = new jsPDF();

    doc.text("Issue Types", 20, 10);

    doc.autoTable({
      head: [["S.No", "Issue Type Name", "Status"]],
      body: data.map((r) => [r.srno, r.name, r.status]),
      startY: 20,
    });

    doc.save("issue_types.pdf");
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-gray-800 bg-gray-100">
          Loading Issue Types...
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gray-100 p-6 text-gray-800">
        <h1 className="text-2xl font-bold mb-4">Issue Types</h1>

        {/* Controls */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
              />

              <input
                type="text"
                placeholder="Search..."
                value={globalFilter || ""}
                onChange={(e) => setGlobalFilter(e.target.value)}
                className="pl-10 pr-3 py-2 border border-gray-300 rounded text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              onClick={exportExcel}
              className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
            >
              Excel
            </button>
            <button
              onClick={exportCSV}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              CSV
            </button>
            <button
              onClick={exportJSON}
              className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600"
            >
              JSON
            </button>
            <button
              onClick={exportPDF}
              className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
            >
              PDF
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* ✅ Bulk-action bar — Super Admin only */}
            {isSuperAdmin && (
              <div className="flex items-center gap-2 bg-white border border-gray-300 rounded px-3 py-1.5">
                <span className="text-sm font-semibold text-gray-700">
                  {selectedIds.size} selected
                </span>
                <button
                  onClick={() => setBulkDeleteModal({ open: true, mode: "selected" })}
                  disabled={selectedIds.size === 0}
                  className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Delete Selected
                </button>
                <button
                  onClick={() => setBulkDeleteModal({ open: true, mode: "all" })}
                  disabled={data.length === 0}
                  className="px-3 py-1.5 bg-red-800 text-white text-sm rounded hover:bg-red-900 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Delete All
                </button>
              </div>
            )}

            <button
              onClick={() => setModal({ open: true, type: "add", row: null })}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
            >
              Add
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto bg-white rounded-lg shadow border border-gray-200">
          <table
            {...getTableProps()}
            className="min-w-full border border-gray-300"
          >
            <thead className="bg-gray-200 text-gray-700">
              {headerGroups.map((headerGroup) => (
                <tr {...headerGroup.getHeaderGroupProps()}>
                  {headerGroup.headers.map((column) => (
                    <th
                      {...column.getHeaderProps(
                        column.id !== "select"
                          ? column.getSortByToggleProps()
                          : undefined
                      )}
                      className={`px-4 py-2 border ${column.id !== "select" ? "cursor-pointer" : ""}`}
                    >
                      {column.render("Header")}
                      <span>
                        {column.isSorted
                          ? column.isSortedDesc
                            ? " 🔽"
                            : " 🔼"
                          : ""}
                      </span>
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
                    className={`even:bg-gray-50 hover:bg-gray-100 ${
                      isSuperAdmin && selectedIds.has(row.original.id)
                        ? "!bg-red-50"
                        : ""
                    }`}
                  >
                    {row.cells.map((cell) => (
                      <td {...cell.getCellProps()} className="px-4 py-2 border">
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
        <div className="mt-2 flex items-center gap-2">
          <button
            onClick={() => gotoPage(0)}
            disabled={!canPreviousPage}
            className="px-2 py-1 bg-gray-300 rounded"
          >
            {"<<"}
          </button>
          <button
            onClick={previousPage}
            disabled={!canPreviousPage}
            className="px-2 py-1 bg-gray-300 rounded"
          >
            Previous
          </button>
          <span>
            Page {pageIndex + 1} of {pageOptions.length}
          </span>
          <button
            onClick={nextPage}
            disabled={!canNextPage}
            className="px-2 py-1 bg-gray-300 rounded"
          >
            Next
          </button>
          <button
            onClick={() => gotoPage(pageOptions.length - 1)}
            disabled={!canNextPage}
            className="px-2 py-1 bg-gray-300 rounded"
          >
            {">>"}
          </button>
        </div>

        {/* Add/Edit Modal */}
        {modal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white bg-opacity-95 p-6 rounded shadow-md w-96 text-black">
              <h2 className="text-xl font-bold mb-4">
                {modal.type === "add" ? "Add Issue Type" : "Edit Issue Type"}
              </h2>
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <input
                  name="name"
                  type="text"
                  placeholder="Issue Type Name"
                  defaultValue={modal.row?.name || ""}
                  className="p-2 border rounded"
                  ref={inputRef}
                  required
                />

                <select
                  name="status"
                  defaultValue={modal.row?.raw_status ?? "1"}
                  className="p-2 border rounded"
                >
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>

                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setModal({ open: false, type: "add", row: null })
                    }
                    className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`px-4 py-2 text-white rounded ${
                      isSubmitting
                        ? "bg-blue-300 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {isSubmitting ? "Saving..." : "Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Modal */}
        {deleteModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white bg-opacity-95 p-6 rounded shadow-md w-96 text-black">
              <h2 className="text-xl font-bold mb-4 text-red-600">
                Confirm Delete
              </h2>
              <p>
                Are you sure you want to delete{" "}
                <strong>{deleteModal.row.name}</strong>?
              </p>

              <div className="flex justify-end gap-2 mt-4">
                <button
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                  onClick={() => setDeleteModal({ open: false, row: null })}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ✅ Bulk Delete Modal (Delete Selected / Delete All) — Super Admin only */}
        {bulkDeleteModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white bg-opacity-95 p-6 rounded shadow-md w-96 text-black">
              <h2 className="text-xl font-bold mb-4">
                {bulkDeleteModal.mode === "all" ? "Delete All Issue Types" : "Delete Selected Issue Types"}
              </h2>
              <p>
                {bulkDeleteModal.mode === "all"
                  ? `This will permanently delete all ${data.length} issue type(s). This cannot be undone.`
                  : `This will permanently delete ${selectedIds.size} selected issue type(s). This cannot be undone.`}
              </p>

              {bulkDeleteProgress.running && (
                <p className="text-sm text-gray-600 mt-3">
                  Deleting {bulkDeleteProgress.done} / {bulkDeleteProgress.total}...
                </p>
              )}

              <div className="flex justify-end gap-2 mt-4">
                <button
                  onClick={() => setBulkDeleteModal({ open: false, mode: null })}
                  disabled={bulkDeleteProgress.running}
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkDelete}
                  disabled={bulkDeleteProgress.running}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                >
                  {bulkDeleteProgress.running ? "Deleting..." : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default IssueType;