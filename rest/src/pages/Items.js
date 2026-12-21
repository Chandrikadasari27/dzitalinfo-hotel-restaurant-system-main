import React, { useState, useMemo, useEffect, useRef } from "react";
import { API_BASE, UPLOADS_BASE } from "../api/config";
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

function Items() {
  const [data, setData] = useState([]);
  const [groups, setGroups] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, type: "add", row: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, row: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { loginType: rawLoginType, branch } = useAuth();
  const loginType = Number(rawLoginType || 0);
  // ✅ Super Admin only (login_type === 1)
  const isSuperAdmin = loginType === 1;
  const [serviceTypes, setServiceTypes] = useState([]);
    // ✅ Excel import state
  const [importModal, setImportModal] = useState({ open: false, rows: [], fileName: "" });
  const [importProgress, setImportProgress] = useState({ running: false, done: 0, total: 0 });
  const uploadRef = useRef(null);

  // ✅ Multi-select / bulk delete state (Super Admin only)
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkDeleteModal, setBulkDeleteModal] = useState({ open: false, mode: null }); // mode: "selected" | "all"
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState({ running: false, done: 0, total: 0 });

  // ✅ form state
  const [formData, setFormData] = useState({
    name: "",
    shortcut: "", 
    old_name: "", // ✅ added for tracking old name
    group: "",
    service_type: "",
    taxable: "",
    tax: "",
    price: "",
    status: "1",
    branches: [],
    item_img: null, // ✅ new
    preview: "", // ✅ for preview
  });

  const inputRef = useRef(null);

  // Autofocus modal input
  useEffect(() => {
    if (modal.open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [modal.open]);

  // Auto calculate price
  useEffect(() => {
    const taxable = parseFloat(formData.taxable) || 0;
    const tax = parseFloat(formData.tax) || 0;
    const price = taxable + (taxable * tax) / 100;
    setFormData((prev) => ({ ...prev, price: price.toFixed(2) }));
  }, [formData.taxable, formData.tax]);

  // Fetch groups
  const fetchGroups = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=groups`,
      );
      const json = await res.json();
      setGroups(json);
    } catch (err) {
      console.error("Error fetching groups:", err);
    }
  };
  
  const fetchServices = async () => {
    try {
      const [resServices] = await Promise.all([
        fetch(`${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=service_types`), // ✅ Fetching
      ]);
      
      setServiceTypes(await resServices.json());
      fetchItems();
    } catch (err) { console.error(err); }
  };

  // Fetch branches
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

  // Fetch items
  const fetchItems = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=items`,
      );
      const result = await response.json();

      const formattedData = result.map((item, index) => ({
        sno: item.id,
        srno: index + 1,
        name: item.item_name,
        shortcut: item.short_cut,
        group: item.group,
        groupId: item.group,
        service_type: item.service_type_name,
        taxable: item.item_taxable_price,
        raw_taxable: item.item_taxable_price,
        tax: item.item_tax,
        price: item.item_price,
        status: item.item_status === "1" ? "Active" : "Inactive",
        raw_status: item.item_status,
        branches: item.branch ? item.branch.split(",") : [],
        item_img: item.item_img, // ✅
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
      console.error("Error fetching items:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
    fetchGroups();
    fetchBranches();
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
        {
          Header: "Image",
          accessor: "item_img",
          Cell: ({ value }) =>
            value ? (
              <img
                src={`${UPLOADS_BASE}/items/${value}`}
                alt="item"
                className="h-10 w-10 object-cover cursor-pointer"
                onClick={() =>
                  window.open(`${UPLOADS_BASE}/items/${value}`, "_blank")
                }
              />
            ) : (
              "—"
            ),
        },

        { Header: "Name", accessor: "name" },
        { Header: "Service", accessor: "service_type" },
        { Header: "Short Cut", accessor: "shortcut" },
        { Header: "Group", accessor: "group" },
        { Header: "Taxable", accessor: "taxable" },
        { Header: "Tax", accessor: "tax" },
        { Header: "Price", accessor: "price" },
        {
          Header: "Branches",
          accessor: "branches",
          Cell: ({ value }) => value.join(", "),
        },
        { Header: "Status", accessor: "status" },
        {
          Header: "Actions",
          Cell: ({ row }) => (
            <div className="flex gap-2">
              <button
                className="px-2 py-1 bg-yellow-500 text-white rounded hover:bg-yellow-600"
                onClick={() => {
                  setFormData({
                    name: row.original.name,
                    shortcut: row.original.shortcut || "",  
                    old_name: row.original.name, // ✅ store old name
                    group: row.original.groupId,
                    service_type: row.original.service_type,
                    taxable: row.original.raw_taxable,
                    tax: row.original.tax,
                    price: row.original.price,
                    status: row.original.raw_status,
                    branches: row.original.branches,
                    item_img: null,
                    preview: row.original.item_img
                      ? `${UPLOADS_BASE}/items/${row.original.item_img}`
                      : "",
                  });
                  setModal({ open: true, type: "edit", row: row.original });
                }}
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
    [isSuperAdmin, data, selectedIds, loginType],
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
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    if (!formData.branches || formData.branches.length === 0) {
      alert("Please select at least one branch.");
      setIsSubmitting(false);
      return;
    }

    const fd = new FormData();
    fd.append("item_name", formData.name);
    fd.append("short_cut", formData.shortcut);
    fd.append("group", formData.group);
    fd.append("service_type_name", formData.service_type);
    fd.append("item_taxable_price", formData.taxable);
    fd.append("item_tax", formData.tax);
    fd.append("item_price", formData.price);
    fd.append("item_status", formData.status);
    fd.append("branch", formData.branches.join(","));

    if (formData.item_img) {
      fd.append("item_img", formData.item_img); // ✅ image
    }

    let transac = "insert";

    if (modal.type === "edit") {
      fd.append("id", modal.row.sno);
      fd.append("old_name", formData.old_name);
      transac = "update";
    }

    const response = await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=${transac}`,
      {
        method: "POST",
        body: fd, // ❌ no headers
      },
    );

    const result = await response.json();

    if (result.status === "inserted" || result.status === "updated") {
      fetchItems();
      setModal({ open: false, type: "add", row: null });
    } else {
      alert(result.message);
    }

    setIsSubmitting(false);
  };

  // Delete handler (single row)
  const handleDelete = async () => {
    const payload = {
      key: "dzital_key",
      pswd: "Hibujji@123",
      table: "items",
      id: deleteModal.row.sno,
      transac: "delete",
    };

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (result.status === "deleted") {
        fetchItems();
        setDeleteModal({ open: false, row: null });
      } else {
        alert("Error deleting item: " + result.message);
      }
    } catch (error) {
      console.error("Error deleting item:", error);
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
        table: "items",
        id: ids[i],
        transac: "delete",
      };

      try {
        const response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=delete`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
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
    await fetchItems();

    if (failed.length) {
      alert(`${failed.length} item(s) failed to delete (id: ${failed.join(", ")}).`);
    }
  };

  // Export functions
  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Items");
    XLSX.writeFile(wb, "items.xlsx");
  };

  const exportCSV = () => {
    const csvContent = [
      columns.map((col) => col.Header).join(","),
      ...data.map((row) =>
        columns
          .map((col) =>
            Array.isArray(row[col.accessor])
              ? row[col.accessor].join(";")
              : row[col.accessor] || "",
          )
          .join(","),
      ),
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "items.csv");
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    saveAs(blob, "items.json");
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Items Table", 20, 10);

    autoTable(doc, {
      head: [columns.filter((c) => c.accessor).map((c) => c.Header)],
      body: data.map((row) =>
        columns.filter((c) => c.accessor).map((c) => row[c.accessor]),
      ),
      startY: 20,
    });

    doc.save("items.pdf");
  };



    // ================= EXCEL IMPORT =================
  const normKey = (k) => String(k).toLowerCase().replace(/[^a-z0-9]/g, "");
  const cellText = (v) => String(v ?? "").trim();

  // Read a cell using flexible header names (e.g. "Item Name", "item_name", "NAME")
  const pick = (row, aliases) => {
    const map = {};
    Object.keys(row).forEach((k) => (map[normKey(k)] = row[k]));
    for (const a of aliases) {
      if (map[a] !== undefined && cellText(map[a]) !== "") return map[a];
    }
    return "";
  };

  const downloadSampleExcel = () => {
      const headers = [
      "Item Name",
      "Service",
      "Short Cut",
      "Group",
      "Taxable",
      "Tax %",
      "Branches",
      "Status",
    ];
    const g = groups[0]?.item_name || "Tiffins";
    const s = serviceTypes[0]?.name || "Dine In";
    const b = branches.map((x) => x.name);
    const sample = [
      ["3 in 1 dosa", s, "3D", g, 140, 0, b[0] || "Main Branch", "Active"],
      ["3 in 1 dosa", serviceTypes[1]?.name || "TakeAway", "3D", g, 120, 0, "ALL", "Active"],
      ["Paneer Tikka", s, "PT", g, 180, 12, b.slice(0, 2).join(",") || "Main Branch", "Inactive"],
    ];

    const wsItems = XLSX.utils.aoa_to_sheet([headers, ...sample]);
    wsItems["!cols"] = [
      { wch: 25 }, { wch: 18 }, { wch: 12 }, { wch: 20 },
      { wch: 10 }, { wch: 8 }, { wch: 35 }, { wch: 10 },
    ];

    // Reference sheet with valid values from your system
    const total = Math.max(groups.length, serviceTypes.length, branches.length, 2);
    const ref = [["Valid Groups", "Valid Services", "Valid Branches", "Valid Status"]];
    for (let i = 0; i < total; i++) {
      ref.push([
        groups[i]?.item_name || "",
        serviceTypes[i]?.name || "",
        branches[i]?.name || "",
        i === 0 ? "Active" : i === 1 ? "Inactive" : "",
      ]);
    }
    const wsRef = XLSX.utils.aoa_to_sheet(ref);
    wsRef["!cols"] = [{ wch: 25 }, { wch: 25 }, { wch: 25 }, { wch: 15 }];

    const notes = [
      ["Instructions"],
      ["1. Fill data in the 'Items' sheet only. Do not change the header names."],
      ["2. Item Name, Group, Service, Taxable and Branches are required."],
      ["3. Group / Service / Branches must match the 'Valid Values' sheet exactly."],
      ["4. Branches: separate multiple with comma (Branch1,Branch2) or type ALL."],
      ["5. Tax % is optional (blank = 0). Price is calculated automatically."],
      ["6. Status: Active or Inactive (blank = Active)."],
      ["7. Same Item Name + Service that already exists will be skipped."],
    ];
    const wsNotes = XLSX.utils.aoa_to_sheet(notes);
    wsNotes["!cols"] = [{ wch: 80 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsItems, "Items");
    XLSX.utils.book_append_sheet(wb, wsRef, "Valid Values");
    XLSX.utils.book_append_sheet(wb, wsNotes, "Instructions");
    XLSX.writeFile(wb, "items_sample.xlsx");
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

        const existing = new Set(
          data.map((d) => `${cellText(d.name).toLowerCase()}|${cellText(d.service_type).toLowerCase()}`),
        );
        const seenInFile = new Set();

        const rows = json.map((r, idx) => {
          const errors = [];
          const name = cellText(pick(r, ["itemname", "name", "item"]));
          const shortcut = cellText(pick(r, ["shortcut", "shortcutkey"]));
          const groupIn = cellText(pick(r, ["group", "groupname"]));
          const serviceIn = cellText(pick(r, ["service", "servicetype", "servicetypename"]));
          const taxableIn = pick(r, ["taxable", "taxableprice", "taxableamount"]);
          const taxIn = pick(r, ["tax", "taxpercent", "taxper", "gst"]);
          const statusIn = cellText(pick(r, ["status", "itemstatus"])).toLowerCase();
          const branchIn = cellText(pick(r, ["branches", "branch"]));

          if (!name) errors.push("Item name missing");

          const groupObj = groups.find(
            (g) => cellText(g.item_name).toLowerCase() === groupIn.toLowerCase(),
          );
          if (!groupIn) errors.push("Group missing");
          else if (!groupObj) errors.push(`Group '${groupIn}' not found`);

          const serviceObj = serviceTypes.find(
            (s) => cellText(s.name).toLowerCase() === serviceIn.toLowerCase(),
          );
          if (!serviceIn) errors.push("Service missing");
          else if (!serviceObj) errors.push(`Service '${serviceIn}' not found`);

          const taxable = Number(taxableIn);
          if (cellText(taxableIn) === "" || isNaN(taxable) || taxable < 0)
            errors.push("Taxable invalid");

          const tax = cellText(taxIn) === "" ? 0 : Number(taxIn);
          if (isNaN(tax) || tax < 0) errors.push("Tax % invalid");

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

          const dupKey = `${name.toLowerCase()}|${cellText(serviceObj?.name || serviceIn).toLowerCase()}`;
          if (name) {
            if (existing.has(dupKey)) errors.push("Already exists");
            else if (seenInFile.has(dupKey)) errors.push("Duplicate in file");
            seenInFile.add(dupKey);
          }

          const price = (
            (isNaN(taxable) ? 0 : taxable) +
            ((isNaN(taxable) ? 0 : taxable) * (isNaN(tax) ? 0 : tax)) / 100
          ).toFixed(2);

          return {
            rowNo: idx + 2, // Excel row number (header = row 1)
            name,
            shortcut,
            group: groupObj?.item_name || groupIn,
            service_type: serviceObj?.name || serviceIn,
            taxable: isNaN(taxable) ? "" : taxable,
            tax: isNaN(tax) ? "" : tax,
            price,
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
      const fd = new FormData();
      fd.append("item_name", r.name);
      fd.append("short_cut", r.shortcut);
      fd.append("group", r.group);
      fd.append("service_type_name", r.service_type);
      fd.append("item_taxable_price", r.taxable);
      fd.append("item_tax", r.tax);
      fd.append("item_price", r.price);
      fd.append("item_status", r.status);
      fd.append("branch", r.branches.join(","));

      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=insert`,
          { method: "POST", body: fd },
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
    fetchItems();

    alert(
      `Import finished.\nAdded: ${valid.length - failed.length}\nFailed: ${failed.length}` +
        (failed.length ? "\n\n" + failed.slice(0, 10).join("\n") : ""),
    );
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-gray-800 bg-gray-100">
          <p>Loading items...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gray-100 p-6 text-gray-800">
        <h1 className="text-2xl font-bold mb-4">Items</h1>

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
                setFormData({
                  name: "",
                  shortcut: "",
                  old_name: "",
                  group: "",
                  taxable: "",
                  tax: "",
                  price: "",
                  status: "1",
                  branches: [],
                });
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
                          : undefined,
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
                {modal.type === "add" ? "Add Item" : "Edit Item"}
              </h2>
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <input
                  type="text"
                  name="name"
                  placeholder="Item Name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                  className="p-2 border rounded"
                  ref={inputRef}
                />
                <input
                  type="text"
                  name="shortcut"
                  placeholder="Short Cut"
                  value={formData.shortcut}
                  onChange={(e) => setFormData({ ...formData, shortcut: e.target.value })}
                  className="p-2 border rounded"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    setFormData({
                      ...formData,
                      item_img: file,
                      preview: file ? URL.createObjectURL(file) : "",
                    });
                  }}
                  className="p-2 border rounded"
                />

                {formData.preview && (
                  <img
                    src={formData.preview}
                    alt="preview"
                    className="h-20 w-20 object-cover rounded"
                  />
                )}

                {/* Hidden old_name field */}
                <input
                  type="hidden"
                  name="old_name"
                  value={formData.old_name}
                />
                {/* Group dropdown */}
                <select
                  name="group"
                  value={formData.group}
                  onChange={(e) =>
                    setFormData({ ...formData, group: e.target.value })
                  }
                  required
                  className="p-2 border rounded"
                >
                  <option value="">-- Select Group --</option>
                  {groups.map((g) => (
                    <option key={g.item_name} value={g.item_name}>
                      {g.item_name}
                    </option>
                  ))}
                </select>
                {/* Branches checkbox list */}
                <div className="p-2 border rounded max-h-32 overflow-y-auto">
                  <p className="text-sm font-semibold mb-1">Branches</p>
                  {branches.map((b) => (
                    <label key={b.branch_id} className="flex items-center gap-2 text-sm py-0.5">
                      <input
                        type="checkbox"
                        checked={formData.branches.includes(b.name)}
                        onChange={(e) => {
                          setFormData((prev) => ({
                            ...prev,
                            branches: e.target.checked
                              ? [...prev.branches, b.name]
                              : prev.branches.filter((n) => n !== b.name),
                          }));
                        }}
                      />
                      {b.name}
                    </label>
                  ))}
                </div>
                <input
                  type="number"
                  step="0.01"
                  name="taxable"
                  placeholder="Taxable"
                  value={formData.taxable}
                  onChange={(e) =>
                    setFormData({ ...formData, taxable: e.target.value })
                  }
                  required
                  className="p-2 border rounded"
                />
                <input
                  type="number"
                  step="0.01"
                  name="tax"
                  placeholder="Tax %"
                  value={formData.tax}
                  onChange={(e) =>
                    setFormData({ ...formData, tax: e.target.value })
                  }
                  required
                  className="p-2 border rounded"
                />
                <input
                  type="number"
                  step="0.01"
                  name="price"
                  placeholder="Price"
                  value={formData.price}
                  readOnly
                  className="p-2 border rounded bg-gray-200"
                />
                <select name="service_type" value={formData.service_type} onChange={(e) => setFormData({...formData, service_type: e.target.value})} required className="p-2 border rounded">
            <option value="">-- Select Service --</option>
            {serviceTypes.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
                <select
                  name="status"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({ ...formData, status: e.target.value })
                  }
                  className="p-2 border rounded"
                >
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
                <div className="flex justify-end gap-2 mt-4">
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
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                  >
                    {isSubmitting ? "Saving..." : "Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Modal (single row) */}
        {deleteModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white bg-opacity-95 p-6 rounded shadow-md w-80 text-black">
              <h2 className="text-xl font-bold mb-4">Confirm Delete</h2>
              <p>Are you sure you want to delete {deleteModal.row.name}?</p>
              <div className="flex justify-end gap-2 mt-4">
                <button
                  onClick={() => setDeleteModal({ open: false, row: null })}
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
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
                {bulkDeleteModal.mode === "all" ? "Delete All Items" : "Delete Selected Items"}
              </h2>
              <p>
                {bulkDeleteModal.mode === "all"
                  ? `This will permanently delete all ${data.length} item(s) in the table. This cannot be undone.`
                  : `This will permanently delete ${selectedIds.size} selected item(s). This cannot be undone.`}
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
            <div className="bg-white p-6 rounded shadow-md w-full max-w-4xl max-h-[90vh] flex flex-col text-black">
              <h2 className="text-xl font-bold mb-1">Import Items</h2>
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
                      {["Row", "Name", "Short Cut", "Group", "Service", "Taxable", "Tax %", "Price", "Status", "Branches", "Result"].map((h) => (
                        <th key={h} className="px-2 py-1 border text-left">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {importModal.rows.map((r) => (
                      <tr key={r.rowNo} className={r.errors.length ? "bg-red-50" : "bg-green-50"}>
                        <td className="px-2 py-1 border">{r.rowNo}</td>
                        <td className="px-2 py-1 border">{r.name}</td>
                        <td className="px-2 py-1 border">{r.shortcut}</td>
                        <td className="px-2 py-1 border">{r.group}</td>
                        <td className="px-2 py-1 border">{r.service_type}</td>
                        <td className="px-2 py-1 border">{r.taxable}</td>
                        <td className="px-2 py-1 border">{r.tax}</td>
                        <td className="px-2 py-1 border">{r.price}</td>
                        <td className="px-2 py-1 border">{r.status === "1" ? "Active" : "Inactive"}</td>
                        <td className="px-2 py-1 border">{r.branches.join(", ")}</td>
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

export default Items;