import React, { useState, useMemo, useEffect, useRef } from "react";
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
import autoTable from "jspdf-autotable";
import { useAuth } from "../context/AuthContext";

function ServiceTypes() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, type: "add", row: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, row: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { loginType: rawLoginType } = useAuth();
  const loginType = Number(rawLoginType || 0);
  // ✅ Super Admin only (login_type === 1)
  const isSuperAdmin = loginType === 1;

  // ✅ Multi-select / bulk delete state (Super Admin only)
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkDeleteModal, setBulkDeleteModal] = useState({ open: false, mode: null }); // mode: "selected" | "all"
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState({ running: false, done: 0, total: 0 });

  const inputRef = useRef(null);

  // Autofocus when modal opens
  useEffect(() => {
    if (modal.open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [modal.open]);
  const handleToggleOnline = async (row) => {
    const nextStatus = row.online_order_status === 1 ? 0 : 1;

    setData((prev) =>
      prev.map((item) =>
        item.sno === row.sno
          ? { ...item, online_order_status: nextStatus }
          : item
      )
    );

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=update`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: row.sno,
            name: row.name,
            online_order_status: nextStatus,
          }),
        }
      );
      const result = await response.json();
      if (result.status !== "updated") {
        fetchServiceTypes();
        alert("Error updating status: " + (result.message || "Unknown error"));
      }
    } catch (error) {
      console.error("Error toggling online order status:", error);
      fetchServiceTypes();
    }
  };

  // Fetch service types
  const fetchServiceTypes = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=service_types`
      );
      const result = await response.json();

      const formattedData = (Array.isArray(result) ? result : []).map((item, index) => ({
        sno: item.id,
        srno: index + 1,
        name: item.name,
        online_order_status:
          item.online_order_status === undefined || item.online_order_status === null
            ? 1
            : Number(item.online_order_status),
      }));

      setData(formattedData);
      // ✅ drop any selected ids that no longer exist after a refetch
      setSelectedIds((prev) => {
        const validIds = new Set(formattedData.map((d) => d.sno));
        const next = new Set();
        prev.forEach((id) => {
          if (validIds.has(id)) next.add(id);
        });
        return next;
      });
      setLoading(false);
    } catch (error) {
      console.error("Error fetching service types:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServiceTypes();
  }, []);

  const toggleSelectOne = (sno) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(sno)) next.delete(sno);
      else next.add(sno);
      return next;
    });
  };

  const toggleSelectAll = (checked) => {
    if (checked) {
      setSelectedIds(new Set(data.map((d) => d.sno)));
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
              checked={selectedIds.has(row.original.sno)}
              onChange={() => toggleSelectOne(row.original.sno)}
            />
          ),
        });
      }

      cols.push(
        { Header: "S.No", accessor: "srno" },
        { Header: "Service Type Name", accessor: "name" },
        {
          Header: "Online Order",
          accessor: "online_order_status",
          Cell: ({ row }) => {
            const isOn = row.original.online_order_status === 1;
            return (
              <button
                type="button"
                onClick={() => handleToggleOnline(row.original)}
                className={`px-3 py-1 rounded-full text-xs font-semibold text-white transition ${
                  isOn
                    ? "bg-green-600 hover:bg-green-700"
                    : "bg-gray-400 hover:bg-gray-500"
                }`}
              >
                {isOn ? "ON" : "OFF"}
              </button>
            );
          },
        },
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
              {(loginType === 1 || loginType === 2) && (
                <button
                  className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
                  onClick={() =>
                    setDeleteModal({ open: true, row: row.original })
                  }
                >
                  Delete
                </button>
              )}
            </div>
          ),
        },
      );

      return cols;
    },
    [isSuperAdmin, data, selectedIds, loginType]
  );

  const tableInstance = useTable(
    { columns, data, initialState: { pageSize: 5 } },
    useGlobalFilter,
    useSortBy,
    usePagination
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

  // Submit handler (Create / Update)
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    const form = e.target;
    const name = form.name.value;

    const payload = {
      name,
      online_order_status:
        modal.type === "edit" ? modal.row.online_order_status : 1,
    };

    let transac = "insert";
    if (modal.type === "edit") {
      payload.id = modal.row.sno;
      transac = "update";
    }

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=${transac}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const result = await response.json();
      if (result.status === (transac === "insert" ? "inserted" : "updated")) {
        fetchServiceTypes();
        setModal({ open: false, type: "add", row: null });
      } else {
        alert("Error: " + (result.message || "Unknown error"));
      }
    } catch (error) {
      console.error("Error submitting service type:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete handler
  const handleDelete = async () => {
    const payload = {
      key: "dzital_key",
      pswd: "Hibujji@123",
      table: "service_types",
      id: deleteModal.row.sno,
      transac: "delete",
    };

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const result = await response.json();
      if (result.status === "deleted") {
        fetchServiceTypes();
        setDeleteModal({ open: false, row: null });
      } else {
        alert("Error deleting service type: " + result.message);
      }
    } catch (error) {
      console.error("Error deleting service type:", error);
    }
  };

  // ✅ Bulk delete handler — used for both "Delete Selected" and "Delete All"
  // No bulk endpoint on the backend, so this loops the existing single-delete
  // call per row (same request shape as handleDelete above).
  const handleBulkDelete = async () => {
    const ids =
      bulkDeleteModal.mode === "all"
        ? data.map((d) => d.sno)
        : Array.from(selectedIds);

    if (!ids.length) {
      setBulkDeleteModal({ open: false, mode: null });
      return;
    }

    setBulkDeleteProgress({ running: true, done: 0, total: ids.length });
    const failed = [];

    for (let i = 0; i < ids.length; i++) {
      const payload = {
        key: "dzital_key",
        pswd: "Hibujji@123",
        table: "service_types",
        id: ids[i],
        transac: "delete",
      };

      try {
        const response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=delete`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        const result = await response.json();
        if (result.status !== "deleted") failed.push(ids[i]);
      } catch (error) {
        failed.push(ids[i]);
      }

      setBulkDeleteProgress({ running: true, done: i + 1, total: ids.length });
    }

    setBulkDeleteProgress({ running: false, done: 0, total: 0 });
    setBulkDeleteModal({ open: false, mode: null });
    setSelectedIds(new Set());
    await fetchServiceTypes();

    if (failed.length) {
      alert(`${failed.length} service type(s) failed to delete (id: ${failed.join(", ")}).`);
    }
  };

  // Export functions
  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Service Types");
    XLSX.writeFile(wb, "service_types.xlsx");
  };

  const exportCSV = () => {
    const csvContent = [
      columns.map((col) => col.Header).join(","),
      ...data.map((row) =>
        columns.map((col) => row[col.accessor] || "").join(",")
      ),
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "service_types.csv");
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Service Types Table", 20, 10);

    autoTable(doc, {
      head: [columns.filter((c) => c.accessor).map((c) => c.Header)],
      body: data.map((row) =>
        columns.filter((c) => c.accessor).map((c) => row[c.accessor])
      ),
      startY: 20,
    });

    doc.save("service_types.pdf");
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-gray-800 bg-gray-100">
          <p>Loading service types...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gray-100 p-6 text-gray-800">
        <h1 className="text-2xl font-bold mb-4">Service Types</h1>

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
              {headerGroups.map((headerGroup) => {
                const { key: groupKey, ...groupProps } =
                  headerGroup.getHeaderGroupProps();
                return (
                  <tr key={groupKey} {...groupProps}>
                    {headerGroup.headers.map((column) => {
                      const { key: headerKey, ...headerProps } =
                        column.getHeaderProps(
                          column.id !== "select"
                            ? column.getSortByToggleProps()
                            : undefined
                        );
                      return (
                        <th
                          key={headerKey}
                          {...headerProps}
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
                      );
                    })}
                  </tr>
                );
              })}
            </thead>
            <tbody {...getTableBodyProps()}>
              {page.map((row) => {
                prepareRow(row);
                const { key: rowKey, ...rowProps } = row.getRowProps();
                return (
                  <tr
                    key={rowKey}
                    {...rowProps}
                    className={`even:bg-gray-50 hover:bg-gray-100 ${
                      isSuperAdmin && selectedIds.has(row.original.sno)
                        ? "!bg-red-50"
                        : ""
                    }`}
                  >
                    {row.cells.map((cell) => {
                      const { key: cellKey, ...cellProps } = cell.getCellProps();
                      return (
                        <td
                          key={cellKey}
                          {...cellProps}
                          className="px-4 py-2 border"
                        >
                          {cell.render("Cell")}
                        </td>
                      );
                    })}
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
            className="px-2 py-1 bg-gray-300 text-black rounded disabled:opacity-50"
          >
            {"<<"}
          </button>
          <button
            onClick={previousPage}
            disabled={!canPreviousPage}
            className="px-2 py-1 bg-gray-300 text-black rounded disabled:opacity-50"
          >
            Previous
          </button>
          <span>
            Page {pageIndex + 1} of {pageOptions.length}
          </span>
          <button
            onClick={nextPage}
            disabled={!canNextPage}
            className="px-2 py-1 bg-gray-300 text-black rounded disabled:opacity-50"
          >
            Next
          </button>
          <button
            onClick={() => gotoPage(pageOptions.length - 1)}
            disabled={!canNextPage}
            className="px-2 py-1 bg-gray-300 text-black rounded disabled:opacity-50"
          >
            {">>"}
          </button>
        </div>

        {/* Add/Edit Modal */}
        {modal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white bg-opacity-95 p-6 rounded shadow-md w-96 text-black">
              <h2 className="text-xl font-bold mb-4">
                {modal.type === "add" ? "Add Service Type" : "Edit Service Type"}
              </h2>
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <input
                  type="text"
                  name="name"
                  placeholder="Service Type Name"
                  defaultValue={modal.row?.name || ""}
                  required
                  className="p-2 border rounded"
                  ref={inputRef}
                />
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
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                  onClick={handleDelete}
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
                {bulkDeleteModal.mode === "all" ? "Delete All Service Types" : "Delete Selected Service Types"}
              </h2>
              <p>
                {bulkDeleteModal.mode === "all"
                  ? `This will permanently delete all ${data.length} service type(s) in the table. This cannot be undone.`
                  : `This will permanently delete ${selectedIds.size} selected service type(s). This cannot be undone.`}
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

export default ServiceTypes;