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
import "jspdf-autotable";
import { useAuth } from "../context/AuthContext";

function Products() {
  const [data, setData] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, type: "add", row: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, row: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formBranches, setFormBranches] = useState([]); // selected branch IDs

  const { loginType: rawLoginType } = useAuth();
  const loginType = Number(rawLoginType || 0);
  const isSuperAdmin = loginType === 1;

  // ✅ Multi-select / bulk delete state (Super Admin only)
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkDeleteModal, setBulkDeleteModal] = useState({ open: false, mode: null }); // "selected" | "all"
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState({ running: false, done: 0, total: 0 });

  const inputRef = useRef(null);

  // ✅ Excel import state
  const [importModal, setImportModal] = useState({ open: false, rows: [], fileName: "" });
  const [importProgress, setImportProgress] = useState({ running: false, done: 0, total: 0 });
  const uploadRef = useRef(null);

  // Autofocus when modal opens
  useEffect(() => {
    if (modal.open && inputRef.current) inputRef.current.focus();
  }, [modal.open]);

  // Fetch branches
  const fetchBranches = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=status`,
      );
      const json = await res.json();
      setBranches(json || []);
    } catch (err) {
      console.error("Error fetching branches:", err);
    }
  };

  // Fetch products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=products`,
      );
      const result = await response.json();

      const formattedData = result.map((item, index) => ({
        sno: item.id,
        srno: index + 1,
        name: item.name,
        unit: item.unit || "",
        status: item.status === "1" ? "Active" : "Inactive",
        raw_status: item.status,
        branches: item.branch || "", // comma separated string of branch IDs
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
      console.error("Error fetching products:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchBranches();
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
        { Header: "Name", accessor: "name" },
        { Header: "Unit", accessor: "unit" },
        {
          Header: "Branches",
          accessor: "branches",
        },
        { Header: "Status", accessor: "status" },
        {
          Header: "Actions",
          Cell: ({ row }) => (
            <div className="flex gap-2">
              <button
                className="px-2 py-1 bg-yellow-500 text-white rounded hover:bg-yellow-600"
                onClick={() => {
                  const branchIds = row.original.branches
                    ? row.original.branches.split(",")
                    : [];
                  setFormBranches(branchIds);
                  setModal({ open: true, type: "edit", row: row.original });
                }}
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
    [branches, isSuperAdmin, data, selectedIds],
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

  // Submit handler
  const handleSubmit = async (e) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    e.preventDefault();

    const form = e.target;
    const name = form.name.value;
    const unit = form.unit.value;
    const status = form.status.value;
    const branch = formBranches.join(",");

    const payload = { name, unit, status, branch: branch };

    let transac = "insert";
    if (modal.type === "edit") {
      payload.id = modal.row.sno;
      transac = "update";
    }

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=products&transac=${transac}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (result.status === (transac === "insert" ? "inserted" : "updated")) {
        fetchProducts();
        setModal({ open: false, type: "add", row: null });
        setFormBranches([]);
      } else {
        alert("Error: " + result.message);
      }
      setIsSubmitting(false);
    } catch (error) {
      console.error("Error submitting product:", error);
    }
  };

  // Delete handler
  const handleDelete = async () => {
    const payload = {
      key: "dzital_key",
      pswd: "Hibujji@123",
      table: "products",
      id: deleteModal.row.sno,
      transac: "delete",
    };

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=products&transac=delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (result.status === "deleted") {
        fetchProducts();
        setDeleteModal({ open: false, row: null });
      } else {
        alert("Error deleting product: " + result.message);
      }
    } catch (error) {
      console.error("Error deleting product:", error);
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
        table: "products",
        id: ids[i],
        transac: "delete",
      };

      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=products&transac=delete`,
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
    await fetchProducts();

    if (failed.length) {
      alert(`${failed.length} product(s) failed to delete (id: ${failed.join(", ")}).`);
    }
  };

  // Export helpers
  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    XLSX.writeFile(wb, "products.xlsx");
  };
  const exportCSV = () => {
    const csvContent = [
      columns.map((col) => col.Header).join(","),
      ...data.map((row) =>
        columns.map((col) => row[col.accessor] || "").join(","),
      ),
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "products.csv");
  };
  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    saveAs(blob, "products.json");
  };
  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Products Table", 20, 10);
    doc.autoTable({
      head: [columns.filter((c) => c.accessor).map((c) => c.Header)],
      body: data.map((row) =>
        columns.filter((c) => c.accessor).map((c) => row[c.accessor]),
      ),
      startY: 20,
    });
    doc.save("products.pdf");
  };

  // ================= EXCEL IMPORT =================
  const normKey = (k) => String(k).toLowerCase().replace(/[^a-z0-9]/g, "");
  const cellText = (v) => String(v ?? "").trim();

  // Read a cell using flexible header names (e.g. "Product Name", "name", "NAME")
  const pick = (row, aliases) => {
    const map = {};
    Object.keys(row).forEach((k) => (map[normKey(k)] = row[k]));
    for (const a of aliases) {
      if (map[a] !== undefined && cellText(map[a]) !== "") return map[a];
    }
    return "";
  };

  const downloadSampleExcel = () => {
    const headers = ["Product Name", "Unit", "Branches", "Status"];
    const b = branches.map((x) => x.name);
    const sample = [
      ["Rice", "kg", b[0] || "Main Branch", "Active"],
      ["Milk", "litre", "ALL", "Active"],
      ["Paper Plates", "nos", b.slice(0, 2).join(",") || "Main Branch", "Inactive"],
    ];

    const wsProducts = XLSX.utils.aoa_to_sheet([headers, ...sample]);
    wsProducts["!cols"] = [{ wch: 28 }, { wch: 12 }, { wch: 40 }, { wch: 12 }];

    // Reference sheet with valid values from your system
    const units = ["kg", "gram", "litre", "ml", "nos", "packet", "box", "dozen"];
    const total = Math.max(branches.length, units.length, 2);
    const ref = [["Valid Branches", "Common Units (any text allowed)", "Valid Status"]];
    for (let i = 0; i < total; i++) {
      ref.push([
        branches[i]?.name || "",
        units[i] || "",
        i === 0 ? "Active" : i === 1 ? "Inactive" : "",
      ]);
    }
    const wsRef = XLSX.utils.aoa_to_sheet(ref);
    wsRef["!cols"] = [{ wch: 35 }, { wch: 30 }, { wch: 15 }];

    const notes = [
      ["Instructions"],
      ["1. Fill data in the 'Products' sheet only. Do not change the header names."],
      ["2. Product Name, Unit and Branches are required."],
      ["3. Branches must match the 'Valid Values' sheet exactly."],
      ["4. Branches: separate multiple with comma (Branch1,Branch2) or type ALL."],
      ["5. Status: Active or Inactive (blank = Active)."],
      ["6. A Product Name that already exists will be skipped."],
    ];
    const wsNotes = XLSX.utils.aoa_to_sheet(notes);
    wsNotes["!cols"] = [{ wch: 80 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsProducts, "Products");
    XLSX.utils.book_append_sheet(wb, wsRef, "Valid Values");
    XLSX.utils.book_append_sheet(wb, wsNotes, "Instructions");
    XLSX.writeFile(wb, "products_sample.xlsx");
  };

  const handleExcelSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, { defval: "" });

        if (!json.length) {
          alert("The Excel file is empty.");
          return;
        }

        const existing = new Set(data.map((d) => cellText(d.name).toLowerCase()));
        const seenInFile = new Set();

        const rows = json.map((r, idx) => {
          const errors = [];
          const name = cellText(pick(r, ["productname", "name", "product", "itemname"]));
          const unit = cellText(pick(r, ["unit", "uom"]));
          const statusIn = cellText(pick(r, ["status", "productstatus"])).toLowerCase();
          const branchIn = cellText(pick(r, ["branches", "branch"]));

          if (!name) errors.push("Product name missing");
          if (!unit) errors.push("Unit missing");

          let status = "1";
          if (["inactive", "0", "no", "disabled"].includes(statusIn)) status = "0";
          else if (statusIn && !["active", "1", "yes", "enabled"].includes(statusIn))
            errors.push("Status must be Active/Inactive");

          let rowBranches = [];
          if (!branchIn) {
            errors.push("Branches missing");
          } else if (branchIn.toLowerCase() === "all") {
            rowBranches = branches.map((b) => b.name);
          } else {
            const parts = branchIn.split(/[,;]/).map((p) => p.trim()).filter(Boolean);
            parts.forEach((p) => {
              const found = branches.find(
                (b) => cellText(b.name).toLowerCase() === p.toLowerCase(),
              );
              if (found) rowBranches.push(found.name);
              else errors.push(`Branch '${p}' not found`);
            });
          }

          if (name) {
            const key = name.toLowerCase();
            if (existing.has(key)) errors.push("Already exists");
            else if (seenInFile.has(key)) errors.push("Duplicate in file");
            seenInFile.add(key);
          }

          return {
            rowNo: idx + 2, // Excel row number (header = row 1)
            name,
            unit,
            status,
            branches: rowBranches,
            errors,
          };
        });

        setImportModal({ open: true, rows, fileName: file.name });
      } catch (err) {
        console.error(err);
        alert("Could not read the file. Please use the sample Excel format.");
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = ""; // allow selecting the same file again
  };

  const handleImportConfirm = async () => {
    const valid = importModal.rows.filter((r) => r.errors.length === 0);
    if (!valid.length || importProgress.running) return;

    setImportProgress({ running: true, done: 0, total: valid.length });
    const failed = [];

    for (let i = 0; i < valid.length; i++) {
      const r = valid[i];
      const payload = {
        name: r.name,
        unit: r.unit,
        status: r.status,
        branch: r.branches.join(","),
      };

      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=products&transac=insert`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
        const json = await res.json();
        if (json.status !== "inserted") failed.push(`Row ${r.rowNo}: ${json.message || "failed"}`);
      } catch (err) {
        failed.push(`Row ${r.rowNo}: network error`);
      }
      setImportProgress({ running: true, done: i + 1, total: valid.length });
    }

    setImportProgress({ running: false, done: 0, total: 0 });
    setImportModal({ open: false, rows: [], fileName: "" });
    fetchProducts();

    alert(
      `Import finished.\nAdded: ${valid.length - failed.length}\nFailed: ${failed.length}` +
        (failed.length ? "\n\n" + failed.slice(0, 10).join("\n") : ""),
    );
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-gray-800 bg-gray-100">
          <p>Loading products...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gray-100 p-6 text-gray-800">
        <h1 className="text-2xl font-bold mb-4">Products</h1>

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

            <button
              onClick={downloadSampleExcel}
              className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
            >
              Sample Excel
            </button>
            <button
              onClick={() => uploadRef.current && uploadRef.current.click()}
              className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
            >
              Upload Excel
            </button>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              ref={uploadRef}
              onChange={handleExcelSelect}
              className="hidden"
            />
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
              onClick={() => {
                setFormBranches([]);
                setModal({ open: true, type: "add", row: null });
              }}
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
                {modal.type === "add" ? "Add Product" : "Edit Product"}
              </h2>
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <input
                  type="text"
                  name="name"
                  placeholder="Product Name"
                  defaultValue={modal.row?.name || ""}
                  required
                  className="p-2 border rounded"
                  ref={inputRef}
                />
                <input
                  type="text"
                  name="unit"
                  placeholder="Unit (kg, litre, nos...)"
                  defaultValue={modal.row?.unit || ""}
                  required
                  className="p-2 border rounded"
                />

                {/* Multi-branch selection */}
                <label className="font-semibold">Select Branches:</label>
                <select
                  multiple
                  value={formBranches}
                  onChange={(e) =>
                    setFormBranches(
                      Array.from(e.target.selectedOptions, (opt) => opt.value),
                    )
                  }
                  className="p-2 border rounded h-32"
                  required
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <select
                  name="status"
                  defaultValue={modal.row?.raw_status ?? "1"}
                  className="p-2 border rounded"
                  required
                >
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModal({ open: false, type: "add", row: null });
                      setFormBranches([]);
                    }}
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
                {bulkDeleteModal.mode === "all" ? "Delete All Products" : "Delete Selected Products"}
              </h2>
              <p>
                {bulkDeleteModal.mode === "all"
                  ? `This will permanently delete all ${data.length} product(s). This cannot be undone.`
                  : `This will permanently delete ${selectedIds.size} selected product(s). This cannot be undone.`}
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

        {/* Excel Import Preview Modal */}
        {importModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded shadow-md w-full max-w-3xl max-h-[90vh] flex flex-col text-black">
              <h2 className="text-xl font-bold mb-1">Import Products</h2>
              <p className="text-sm text-gray-600 mb-3">
                {importModal.fileName} —{" "}
                <span className="text-green-700 font-semibold">
                  {importModal.rows.filter((r) => r.errors.length === 0).length} valid
                </span>
                ,{" "}
                <span className="text-red-600 font-semibold">
                  {importModal.rows.filter((r) => r.errors.length > 0).length} with errors
                </span>{" "}
                (rows with errors will be skipped)
              </p>

              <div className="overflow-auto border rounded flex-1">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-200 sticky top-0">
                    <tr>
                      {["Row", "Name", "Unit", "Branches", "Status", "Result"].map((h) => (
                        <th key={h} className="px-2 py-1 border text-left">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {importModal.rows.map((r) => (
                      <tr key={r.rowNo} className={r.errors.length ? "bg-red-50" : "bg-green-50"}>
                        <td className="px-2 py-1 border">{r.rowNo}</td>
                        <td className="px-2 py-1 border">{r.name}</td>
                        <td className="px-2 py-1 border">{r.unit}</td>
                        <td className="px-2 py-1 border">{r.branches.join(", ")}</td>
                        <td className="px-2 py-1 border">{r.status === "1" ? "Active" : "Inactive"}</td>
                        <td className="px-2 py-1 border">
                          {r.errors.length ? (
                            <span className="text-red-600">{r.errors.join("; ")}</span>
                          ) : (
                            <span className="text-green-700">OK</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between mt-4">
                <span className="text-sm">
                  {importProgress.running &&
                    `Importing ${importProgress.done} / ${importProgress.total}...`}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setImportModal({ open: false, rows: [], fileName: "" })}
                    disabled={importProgress.running}
                    className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleImportConfirm}
                    disabled={
                      importProgress.running ||
                      importModal.rows.filter((r) => r.errors.length === 0).length === 0
                    }
                    className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50"
                  >
                    {importProgress.running ? "Importing..." : "Import Valid Rows"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default Products;