import React, { useState, useMemo, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import {
  useTable,
  useGlobalFilter,
  useSortBy,
  usePagination,
} from "react-table";
import { MdTableBar } from "react-icons/md";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { QRCodeSVG } from "qrcode.react";
import { Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";

function Tables() {
  const [data, setData] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, type: "add", row: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, row: null });
  const [qrModal, setQrModal] = useState({ open: false, row: null });
  const [qrRoom, setQrRoom] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { loginType: rawLoginType, branch, clientCode } = useAuth();
  const loginType = Number(rawLoginType || 0);
  // ✅ Super Admin only (login_type === 1)
  const isSuperAdmin = loginType === 1;
  const [serviceTypes, setServiceTypes] = useState([]);

  // ✅ Multi-select / bulk delete state (Super Admin only)
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkDeleteModal, setBulkDeleteModal] = useState({ open: false, mode: null }); // mode: "selected" | "all"
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState({ running: false, done: 0, total: 0 });

  const inputRef = useRef(null);
  const qrRef = useRef(null);

  useEffect(() => {
    if (modal.open && inputRef.current) inputRef.current.focus();
  }, [modal.open]);

  const fetchBranches = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=status`,
      );
      const json = await res.json();
      setBranches(json);
    } catch (err) {
      console.error("Error fetching branches:", err);
    }
  };

  const fetchServices = async () => {
    try {
      const [resServices] = await Promise.all([
        fetch(`${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=service_types`),
      ]);
      setServiceTypes(await resServices.json());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTables = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=tables`,
      );
      const result = await res.json();
      const formatted = result.map((item, index) => ({
        sno: item.id,
        srno: index + 1,
        name: item.table_name,
        additional_charge_per: item.additional_charge_per,
        additional_charge_amount: item.additional_charge_amount,
        charge_type: item.charge_type ?? "1", // 1=Percentage, 0=Amount
        branch_id: item.branch_id,
        service_type: item.service_type_name,
        branch_name: item.branch || "",
        status: item.active_status === "1" ? "Active" : "Inactive",
        show_qr: item.show_qr ?? "1",
        online_order: String(item.online_order ?? "0"),
      }));
      setData(formatted);
      // ✅ drop any selected ids that no longer exist after a refetch
      setSelectedIds((prev) => {
        const validIds = new Set(formatted.map((d) => d.sno));
        const next = new Set();
        prev.forEach((id) => {
          if (validIds.has(id)) next.add(id);
        });
        return next;
      });
      setLoading(false);
    } catch (err) {
      console.error("Error fetching tables:", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
    fetchTables();
    fetchServices();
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

  const toggleOnlineOrder = async (row) => {
    const newVal = row.online_order === "1" ? "0" : "1";

    const payload = {
      id: row.sno,
      table_name: row.name,
      service_type_name: row.service_type,
      active_status: row.status === "Active" ? "1" : "0",
      branch: row.branch_name,
      charge_type: row.charge_type,
      additional_charge_per: row.additional_charge_per,
      additional_charge_amount: row.additional_charge_amount,
      show_qr: row.show_qr,
      online_order: newVal,
    };

    // instant UI update
    setData((prev) =>
      prev.map((d) => (d.sno === row.sno ? { ...d, online_order: newVal } : d))
    );

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=tables&transac=update`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const result = await res.json();
      if (result.status !== "updated") {
        alert("Error: " + result.message);
        fetchTables(); // revert
      }
    } catch (err) {
      console.error(err);
      fetchTables(); // revert
    }
  };

// ✅ Table QR link — matches router basename (/ in Codespaces, subpath in prod) + optional room param
  const basePath = window.location.hostname.endsWith(".app.github.dev")
    ? ""
    : "/dzitalinfo-hotel-restaurant-system/rest";

  const buildOrderLink = (row, roomOverride = qrRoom) => {
    const base = `${window.location.origin}${basePath}/order-self/${encodeURIComponent(
      clientCode || ""
    )}/${encodeURIComponent(row?.name || "")}`;
    const params = new URLSearchParams();
    if (row?.service_type) params.set("service", row.service_type);
    const cleanRoom = String(roomOverride ?? "").trim();
    if (cleanRoom) params.set("room", cleanRoom);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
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
        { Header: "Table Name", accessor: "name" },
        { Header: "Service", accessor: "service_type" },
        {
          Header: "Additional Charge",
          accessor: "charge_display",
          Cell: ({ row }) =>
            row.original.charge_type === "0"
              ? `₹${row.original.additional_charge_amount || 0}`
              : `${row.original.additional_charge_per || 0}%`,
        },
        { Header: "Branch", accessor: "branch_name" },
        { Header: "Status", accessor: "status" },
        {
          Header: "Online Order",
          id: "online_order_col",
          accessor: "online_order",
          Cell: ({ row }) => {
            const on = row.original.online_order === "1";
            return (
              <button
                onClick={() => toggleOnlineOrder(row.original)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  on ? "bg-green-500" : "bg-gray-400"
                }`}
                title={on ? "ON – visible in online order" : "OFF – hidden in online order"}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    on ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            );
          },
        },
      );

      // 👇 inline QR code column
      cols.push({
        Header: "QR Code",
        id: "qr_inline",
        Cell: ({ row }) => {
          if (row.original.show_qr === "0") {
            return <span className="text-[10px] text-gray-400 italic">QR Hidden</span>;
          }
          const link = buildOrderLink(row.original, "");
          return (
            <div className="flex flex-col items-center gap-1">
              <QRCodeSVG value={link} size={56} level="M" />
              <span className="text-[10px] text-gray-500">Scan to Order</span>
            </div>
          );
        },
      });

      cols.push({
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
            <button
              className="px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
              onClick={() => {
                setQrRoom("");
                setQrModal({ open: true, row: row.original });
              }}
            >
              Show QR
            </button>
          </div>
        ),
      });

      return cols;
    },
    [isSuperAdmin, data, selectedIds, loginType, clientCode],
  );

  const tableInstance = useTable(
    {
      columns,
      data,
      initialState: { pageSize: 5 },
      autoResetPage: false,
      autoResetSortBy: false,
      autoResetGlobalFilter: false,
    },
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
    if (isSubmitting) return;
    setIsSubmitting(true);
    e.preventDefault();

  const form = e.currentTarget;
    
    const val = (name, fallback = "") =>
      form?.elements?.namedItem?.(name)?.value ?? fallback;

    const table_name = val("name");
    const active_status = val("status", "1");
    const charge_type = val("charge_type", "1");
    const additional_charge_per =
      charge_type === "1" ? val("additional_charge_per", "0") : "0";
    const additional_charge_amount =
      charge_type === "0" ? val("additional_charge_amount", "0") : "0";
    const branch = val("branch");
    const show_qr = val("show_qr", "1");
    const online_order = val("online_order", "0");

    const payload = {
      table_name,
      service_type_name: val("service_type"),
      active_status,
      branch,
      charge_type,
      additional_charge_per,
      additional_charge_amount,
      show_qr,
      online_order,
    };

    let transac = "insert";
    if (modal.type === "edit") {
      payload.id = modal.row.sno;
      transac = "update";
    }

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=tables&transac=${transac}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await res.json();
      if (result.status === (transac === "insert" ? "inserted" : "updated")) {
        fetchTables();
        setModal({ open: false, type: "add", row: null });
      } else {
        alert("Error: " + result.message);
      }
      setIsSubmitting(false);
    } catch (err) {
      console.error("Error submitting table:", err);
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    const payload = {
      key: "dzital_key",
      pswd: "Hibujji@123",
      table: "tables",
      id: deleteModal.row.sno,
      transac: "delete",
    };

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=tables&transac=delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await res.json();
      if (result.status === "deleted") {
        fetchTables();
        setDeleteModal({ open: false, row: null });
      } else {
        alert("Error deleting table: " + result.message);
      }
    } catch (err) {
      console.error("Error deleting table:", err);
    }
  };

  // ✅ Bulk delete handler — used for both "Delete Selected" and "Delete All"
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
        table: "tables",
        id: ids[i],
        transac: "delete",
      };

      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=tables&transac=delete`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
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
    await fetchTables();

    if (failed.length) {
      alert(`${failed.length} table(s) failed to delete (id: ${failed.join(", ")}).`);
    }
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Tables");
    XLSX.writeFile(wb, "tables.xlsx");
  };
  const exportCSV = () => {
    const csv = [
      columns.map((c) => c.Header).join(","),
      ...data.map((r) => columns.map((c) => r[c.accessor] || "").join(",")),
    ].join("\n");
    saveAs(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "tables.csv");
  };
  const exportJSON = () =>
    saveAs(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      "tables.json",
    );

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Tables Table", 20, 10);

    autoTable(doc, {
      head: [columns.filter((c) => c.accessor).map((c) => c.Header)],
      body: data.map((row) =>
        columns.filter((c) => c.accessor).map((c) => row[c.accessor]),
      ),
      startY: 20,
    });

    doc.save("tables.pdf");
  };

  // ✅ QR helpers updated with optional room suffix
  const downloadQR = () => {
    if (!qrRef.current || !qrModal.row) return;
    const svg = qrRef.current.querySelector("svg");
    if (!svg) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const roomSuffix = qrRoom.trim() ? `_Room_${qrRoom.trim()}` : "";
      canvas.toBlob((b) => {
        if (b) saveAs(b, `${qrModal.row.name}${roomSuffix}_QR.png`);
      });
    };
    img.src = url;
  };

  const copyLink = () => {
    if (!qrModal.row) return;
    const url = buildOrderLink(qrModal.row);
    navigator.clipboard
      .writeText(url)
      .then(() => alert("Link copied to clipboard!"));
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-gray-800 bg-gray-100">
          <p>Loading tables...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gray-100 p-6 text-gray-800">
        <h1 className="text-2xl font-bold mb-4">Tables</h1>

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
              Add Table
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
              {headerGroups.map((hg) => (
                <tr {...hg.getHeaderGroupProps()}>
                  {hg.headers.map((col) => (
                    <th
                      {...col.getHeaderProps(
                        col.id !== "select"
                          ? col.getSortByToggleProps()
                          : undefined
                      )}
                      className={`px-4 py-2 border ${col.id !== "select" ? "cursor-pointer" : ""}`}
                    >
                      {col.render("Header")}
                      <span>
                        {col.isSorted ? (col.isSortedDesc ? " 🔽" : " 🔼") : ""}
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
                      isSuperAdmin && selectedIds.has(row.original.sno)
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
                {modal.type === "add" ? "Add Table" : "Edit Table"}
              </h2>
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <input
                  type="text"
                  name="name"
                  placeholder="Table Name"
                  defaultValue={modal.row?.name || ""}
                  required
                  className="p-2 border rounded"
                  ref={inputRef}
                />
                <select
                  name="charge_type"
                  defaultValue={modal.row?.charge_type ?? "1"}
                  className="p-2 border rounded"
                  onChange={(e) =>
                    setModal((m) => ({
                      ...m,
                      row: { ...m.row, charge_type: e.target.value },
                    }))
                  }
                >
                  <option value="1">Charge Type: Percentage</option>
                  <option value="0">Charge Type: Amount</option>
                </select>

                {(modal.row?.charge_type ?? "1") === "1" ? (
                  <input
                    type="text"
                    name="additional_charge_per"
                    placeholder="Additional Charge (%) on sale"
                    defaultValue={modal.row?.additional_charge_per || ""}
                    className="p-2 border rounded"
                    onFocus={(e) => e.target.select()}
                  />
                ) : (
                  <input
                    type="text"
                    name="additional_charge_amount"
                    placeholder="Additional Charge (₹) flat amount"
                    defaultValue={modal.row?.additional_charge_amount || ""}
                    className="p-2 border rounded"
                    onFocus={(e) => e.target.select()}
                  />
                )}
                <select
                  name="branch"
                  defaultValue={modal.row?.branch_name || ""}
                  className="p-2 border rounded"
                  required
                >
                  <option value="">Select Branch</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select
                  name="service_type"
                  defaultValue={modal.row?.service_type || ""}
                  required
                  className="p-2 border rounded"
                >
                  <option value="">Select Service</option>
                  {serviceTypes.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <select
                  name="show_qr"
                  defaultValue={modal.row?.show_qr ?? "1"}
                  className="p-2 border rounded"
                  required
                >
                  <option value="1">Show QR</option>
                  <option value="0">Hide QR</option>
                </select>

                <select
                  name="online_order"
                  defaultValue={modal.row?.online_order ?? "0"}
                  className="p-2 border rounded"
                  required
                >
                  <option value="1">Online Order: ON (show table)</option>
                  <option value="0">Online Order: OFF (hide table)</option>
                </select>

                <select
                  name="status"
                  defaultValue={modal.row?.status === "Active" ? "1" : "0"}
                  className="p-2 border rounded"
                  required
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
                {bulkDeleteModal.mode === "all" ? "Delete All Tables" : "Delete Selected Tables"}
              </h2>
              <p>
                {bulkDeleteModal.mode === "all"
                  ? `This will permanently delete all ${data.length} table(s) in the table. This cannot be undone.`
                  : `This will permanently delete ${selectedIds.size} selected table(s). This cannot be undone.`}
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

        {/* QR Modal with branch name & optional room in link */}
        {qrModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div
              className="bg-white p-6 rounded shadow-md w-96 text-black text-center"
              ref={qrRef}
            >
              <h2 className="text-xl font-bold mb-4">
                QR Code for {qrModal.row.branch_name} / {qrModal.row.name}
              </h2>
              {qrModal.row && (
                <>
                  <div className="mb-3 text-left">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Room No (optional)
                    </label>
                    <input
                      type="text"
                      value={qrRoom}
                      onChange={(e) => setQrRoom(e.target.value)}
                      placeholder="e.g. 101"
                      className="w-full px-3 py-1.5 border rounded text-sm"
                    />
                  </div>

                  <QRCodeSVG
                    value={buildOrderLink(qrModal.row)}
                    size={200}
                    level="H"
                    includeMargin={true}
                  />

                  <a
                    href={buildOrderLink(qrModal.row)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block mt-3 text-blue-600 hover:underline break-all"
                  >
                    {buildOrderLink(qrModal.row)}
                  </a>
                  <button
                    className="mt-2 px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700"
                    onClick={copyLink}
                  >
                    Copy Link
                  </button>
                </>
              )}
              <p className="mt-2 text-sm text-gray-600">
                Scan or copy the link to open orders page
              </p>
              <div className="flex justify-end gap-2 mt-4">
                <button
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                  onClick={downloadQR}
                >
                  Download PNG
                </button>
                <button
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                  onClick={() => setQrModal({ open: false, row: null })}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default Tables;
