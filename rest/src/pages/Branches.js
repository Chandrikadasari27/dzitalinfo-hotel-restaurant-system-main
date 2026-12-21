import React, { useState, useMemo, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import {
  useTable,
  useGlobalFilter,
  useSortBy,
  usePagination,
} from "react-table";
import { saveAs } from "file-saver";
import { QRCodeCanvas } from "qrcode.react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";

import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function Branches() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, type: "add", row: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, row: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [qrModal, setQrModal] = useState({ open: false, branch: null });
  const [qrEditModal, setQrEditModal] = useState({ open: false, row: null });
  const [qrDeleteModal, setQrDeleteModal] = useState({ open: false, row: null });
  const [qrFile, setQrFile] = useState(null);
  const [qrPreview, setQrPreview] = useState("");
  const [qrBusy, setQrBusy] = useState(false);
    const [logoEditModal, setLogoEditModal] = useState({ open: false, row: null });
  const [logoDeleteModal, setLogoDeleteModal] = useState({ open: false, row: null });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [logoBusy, setLogoBusy] = useState(false);
  
  const inputRef = useRef(null);

  // Auto focus modal input
  useEffect(() => {
    if (modal.open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [modal.open]);

  const getSelfOrderUrl = (branchName) => {
    if (!branchName) return "";
    return `${window.location.origin}/dzitalinfo-restaurant/self-order-by-table/${encodeURIComponent(
      branchName.trim(),
    )}`;
  };

  // Fetch branches
  const fetchBranches = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches`,
      );
      const result = await response.json();

      const formattedData = result.map((item, index) => ({
        sno: item.id,
        srno: index + 1,
        name: item.name,
        address: item.address,
        gst_bill: item.gst_bill === "Yes" || item.gst_bill === "1" ? "Yes" : "No",
        status: item.status === "1" ? "Active" : "Inactive",
        groups_items_icons: item.groups_items_icons === "1" ? "Show" : "Hide",
        // ✅ Ensure these fields are explicitly in the row object
        wifi_print: item.wifi_print === "1" ? "Yes" : "No",
        printer_ip: item.printer_ip || "",
        service_type_show: item.service_type_show === "1" ? "Yes" : "No",
        pre_bill: item.pre_bill === "1" ? "Yes" : "No",
        bill_with_kot: item.bill_with_kot === "1" ? "Yes" : "No",
        sound_alert: (item.sound_alert ?? "0") === "1" ? "On" : "Off",
        show_logo: (item.show_logo_on_bill ?? "0") === "1" ? "On" : "Off",
        show_qr: (item.show_qr_on_bill ?? "0") === "1" ? "On" : "Off",
        // ✅ Keep raw values for form defaults
        raw_groups_items_icons: String(item.groups_items_icons ?? "1"),
        raw_wifi: item.wifi_print || "0",
        raw_service: item.service_type_show || "0",
        raw_status: item.status || "1",
        raw_pre_bill: item.pre_bill || "0",
        raw_bill_with_kot: item.bill_with_kot ?? "1",
        raw_sound_alert: String(item.sound_alert ?? "0"),
        raw_show_logo: String(item.show_logo_on_bill ?? "0"),
        raw_show_qr: String(item.show_qr_on_bill ?? "0"),
	    qr_image: item.qr_image || "",
		logo_image: item.logo_image || "",
		show_menu_qr: String(item.menu_qr_enabled ?? "1") === "1" ? "On" : "Off",
        raw_menu_qr: String(item.menu_qr_enabled ?? "1"),
      }));

      setData(formattedData);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching branches:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, []);
 
   const handleToggleLogo = async (row) => {
    const newVal = row.raw_show_logo === "1" ? "0" : "1";
	    if (newVal === "1" && !row.logo_image) {
      alert("Please upload a logo first (click Edit in the Logo column).");
      return;
    }
    const payload = {
      id: row.sno,
      old_name: row.name,
      name: row.name,
      address: row.address,
      gst_bill: row.gst_bill,
      status: row.raw_status,
      groups_items_icons: row.raw_groups_items_icons,
      wifi_print: row.raw_wifi,
      printer_ip: row.printer_ip,
      service_type_show: row.raw_service,
      pre_bill: row.raw_pre_bill,
      bill_with_kot: row.raw_bill_with_kot,
      sound_alert: row.raw_sound_alert,
      show_logo_on_bill: newVal,
      show_qr_on_bill: row.raw_show_qr,
	  menu_qr_enabled: row.raw_menu_qr,

    };
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=branches&transac=update`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
     const result = await res.json();
      if (result.status === "updated") fetchBranches();
      else alert("Error: " + result.message);
    } catch (err) {
      console.error("Logo toggle error:", err);
    }
  };

  const handleToggleQr = async (row) => {
    const newVal = row.raw_show_qr === "1" ? "0" : "1";
	    if (newVal === "1" && !row.qr_image) {
      alert("Please upload a QR image first (click Edit in the QR column).");
      return;
    }
    const payload = {
      id: row.sno,
      old_name: row.name,
      name: row.name,
      address: row.address,
      gst_bill: row.gst_bill,
      status: row.raw_status,
      groups_items_icons: row.raw_groups_items_icons,
      wifi_print: row.raw_wifi,
      printer_ip: row.printer_ip,
      service_type_show: row.raw_service,
      pre_bill: row.raw_pre_bill,
      bill_with_kot: row.raw_bill_with_kot,
      sound_alert: row.raw_sound_alert,
      show_logo_on_bill: row.raw_show_logo,
      show_qr_on_bill: newVal,
	  menu_qr_enabled: row.raw_menu_qr,

    };
	
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=branches&transac=update`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await res.json();
      if (result.status === "updated") fetchBranches();
      else alert("Error: " + result.message);
    } catch (err) {
      console.error("QR toggle error:", err);
    }
  };
  const handleToggleMenuQr = async (row) => {
  const payload = {
    id: row.sno,
    old_name: row.name,
    name: row.name,
    address: row.address,
    gst_bill: row.gst_bill,
    status: row.raw_status,
    groups_items_icons: row.raw_groups_items_icons,
    wifi_print: row.raw_wifi,
    printer_ip: row.printer_ip,
    service_type_show: row.raw_service,
    pre_bill: row.raw_pre_bill,
    bill_with_kot: row.raw_bill_with_kot,
    sound_alert: row.raw_sound_alert,
    show_logo_on_bill: row.raw_show_logo,
    show_qr_on_bill: row.raw_show_qr,
    menu_qr_enabled: row.raw_menu_qr === "1" ? "0" : "1",
  };
  try {
    const res = await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=branches&transac=update`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const result = await res.json();
    if (result.status === "updated") fetchBranches();
    else alert("Error: " + result.message);
  } catch (err) {
    console.error("Menu QR toggle error:", err);
  }
};
    const qrBaseUrl = API_BASE.replace(/[^/]*$/, "") + "uploads/qr/";
  const qrImageUrl = (name) => (name ? qrBaseUrl + name : "");

  const closeQrEdit = () => {
    setQrEditModal({ open: false, row: null });
    setQrFile(null);
    setQrPreview("");
  };

  const handleQrFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrFile(file);
    setQrPreview(URL.createObjectURL(file));
  };

  const handleQrUpload = async () => {
    if (!qrFile || !qrEditModal.row) return;
    setQrBusy(true);
    try {
      const fd = new FormData();
      fd.append("qr_image", qrFile);
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=upload_branch_qr&branch_id=${qrEditModal.row.sno}`,
        { method: "POST", body: fd },
      );
      const result = await res.json();
      if (result.status === "updated") {
        closeQrEdit();
        fetchBranches();
      } else {
        alert("Error: " + result.message);
      }
    } catch (err) {
      console.error("QR upload error:", err);
      alert("QR upload failed");
    }
    setQrBusy(false);
  };

  const handleQrDelete = async () => {
    if (!qrDeleteModal.row) return;
    setQrBusy(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=delete_branch_qr&branch_id=${qrDeleteModal.row.sno}`,
        { method: "POST" },
      );
      const result = await res.json();
      if (result.status === "deleted") {
        setQrDeleteModal({ open: false, row: null });
        fetchBranches();
      } else {
        alert("Error: " + result.message);
      }
    } catch (err) {
      console.error("QR delete error:", err);
    }
    setQrBusy(false);
  };
    const logoBaseUrl = API_BASE.replace(/[^/]*$/, "") + "uploads/logo/";
  const logoImageUrl = (name) => (name ? logoBaseUrl + name : "");

  const closeLogoEdit = () => {
    setLogoEditModal({ open: false, row: null });
    setLogoFile(null);
    setLogoPreview("");
  };

  const handleLogoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleLogoUpload = async () => {
    if (!logoFile || !logoEditModal.row) return;
    setLogoBusy(true);
    try {
      const fd = new FormData();
      fd.append("logo_image", logoFile);
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=upload_branch_logo&branch_id=${logoEditModal.row.sno}`,
        { method: "POST", body: fd },
      );
      const result = await res.json();
      if (result.status === "updated") {
        closeLogoEdit();
        fetchBranches();
      } else {
        alert("Error: " + result.message);
      }
    } catch (err) {
      console.error("Logo upload error:", err);
      alert("Logo upload failed");
    }
    setLogoBusy(false);
  };

  const handleLogoDelete = async () => {
    if (!logoDeleteModal.row) return;
    setLogoBusy(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=delete_branch_logo&branch_id=${logoDeleteModal.row.sno}`,
        { method: "POST" },
      );
      const result = await res.json();
      if (result.status === "deleted") {
        setLogoDeleteModal({ open: false, row: null });
        fetchBranches();
      } else {
        alert("Error: " + result.message);
      }
    } catch (err) {
      console.error("Logo delete error:", err);
    }
    setLogoBusy(false);
  };
  
  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: "srno" },
      { Header: "Name", accessor: "name" },
      { Header: "Address", accessor: "address" },
      { Header: "GST Billing", accessor: "gst_bill" },
      { Header: "WiFi Print", accessor: "wifi_print" },
      { Header: "Printer IP", accessor: "printer_ip" },
      { Header: "Show Service", accessor: "service_type_show" },
      { Header: "Pre Bill", accessor: "pre_bill" },
      { Header: "Bill with KOT", accessor: "bill_with_kot" },
      { Header: "Sound Alert", accessor: "sound_alert" },
      { Header: "Status", accessor: "status" },
      { Header: "Images", accessor: "groups_items_icons" },

           // ✅ QR COLUMN (ONLY ADDITION)
      {
        Header: "Self Order QR",
        Cell: ({ row }) => (
          <button
            className="px-2 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700"
            onClick={() => setQrModal({ open: true, branch: row.original })}
          >
            QR
          </button>
        ),
      },
            {
             
        Header: "Menu QR",
        accessor: "show_menu_qr",
        Cell: ({ row }) => (
          <button
            onClick={() => handleToggleMenuQr(row.original)}
            className={`px-3 py-1 rounded text-white ${
              row.original.raw_menu_qr === "1"
                ? "bg-green-600 hover:bg-green-700"
                : "bg-gray-500 hover:bg-gray-600"
            }`}
          >
            {row.original.raw_menu_qr === "1" ? "On" : "Off"}
          </button>
        ),
      },
      {
        Header: "Logo",
        accessor: "show_logo",
               Cell: ({ row }) => (

          <div className="flex items-center gap-1">
            <button
              onClick={() => handleToggleLogo(row.original)}
              className={`px-3 py-1 rounded text-white ${
                row.original.raw_show_logo === "1"
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-gray-500 hover:bg-gray-600"
              }`}
            >
              {row.original.raw_show_logo === "1" ? "On" : "Off"}
            </button>
            <button
              className="px-2 py-1 bg-yellow-500 text-white rounded hover:bg-yellow-600"
              onClick={() => setLogoEditModal({ open: true, row: row.original })}
            >
              Edit
            </button>
            <button
              disabled={!row.original.logo_image}
              className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => setLogoDeleteModal({ open: true, row: row.original })}
            >
              Delete
            </button>
          </div>
        ),
      },
             {
        Header: "QR",
        accessor: "show_qr",
        Cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <button
              onClick={() => handleToggleQr(row.original)}
              className={`px-3 py-1 rounded text-white ${
                row.original.raw_show_qr === "1"
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-gray-500 hover:bg-gray-600"
              }`}
            >
              {row.original.raw_show_qr === "1" ? "On" : "Off"}
            </button>
            <button
              className="px-2 py-1 bg-yellow-500 text-white rounded hover:bg-yellow-600"
              onClick={() => setQrEditModal({ open: true, row: row.original })}
            >
              Edit
            </button>
            <button
              disabled={!row.original.qr_image}
              className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => setQrDeleteModal({ open: true, row: row.original })}
            >
              Delete
            </button>
          </div>
        ),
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
            <button
              className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
              onClick={() => setDeleteModal({ open: true, row: row.original })}
            >
              Delete
            </button>
          </div>
        ),
      },
    ],
    [],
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

  // Submit Add/Edit
  const handleSubmit = async (e) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    e.preventDefault();

    const form = e.target;
    const name = form.name.value.trim();
    const address = form.address.value.trim();
    const gst_bill = form.gst_bill.value; // ✅ Yes/No string
    const status = form.status.value;
    const groups_items_icons = form.groups_items_icons.value;
    const old_name = form.old_name?.value || "";

    // ✅ Duplicate name check
    const isDuplicate = data.some(
      (b) =>
        b.name.toLowerCase() === name.toLowerCase() &&
        (modal.type === "add" ||
          (modal.type === "edit" && b.sno !== modal.row.sno)),
    );
    if (isDuplicate) {
      alert("A branch with this name already exists!");
      setIsSubmitting(false);
      return;
    }

  const payload = { name, address, gst_bill, status, groups_items_icons,
        wifi_print: form.wifi_print.value,           // ✅ Payload
        printer_ip: form.printer_ip.value,           // ✅ Payload
        service_type_show: form.service_type_show.value, // ✅ Payload
      pre_bill: form.pre_bill.value,
      bill_with_kot: form.bill_with_kot.value,
      sound_alert: form.sound_alert.value,
      show_logo_on_bill: form.show_logo_on_bill.value,
      show_qr_on_bill: form.show_qr_on_bill.value,
	  menu_qr_enabled: form.menu_qr_enabled.value,
      };
    let transac = "insert";

    if (modal.type === "edit") {
      payload.id = modal.row.sno;
      payload.old_name = old_name;
      transac = "update";
    }

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=branches&transac=${transac}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (result.status === (transac === "insert" ? "inserted" : "updated")) {
        fetchBranches();
        setModal({ open: false, type: "add", row: null });
      } else {
        alert("Error: " + result.message);
      }
      setIsSubmitting(false);
    } catch (error) {
      console.error("Error submitting branch:", error);
      setIsSubmitting(false);
    }
  };

  // Delete
  const handleDelete = async () => {
    const payload = {
      key: "dzital_key",
      pswd: "Hibujji@123",
      table: "branches",
      id: deleteModal.row.sno,
      transac: "delete",
    };

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=branches&transac=delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (result.status === "deleted") {
        fetchBranches();
        setDeleteModal({ open: false, row: null });
      } else {
        alert("Error deleting branch: " + result.message);
      }
    } catch (error) {
      console.error("Error deleting branch:", error);
    }
  };

  // Export functions
  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Branches");
    XLSX.writeFile(wb, "branches.xlsx");
  };

  const exportCSV = () => {
    const csvContent = [
      columns.map((col) => col.Header).join(","),
      ...data.map((row) =>
        columns.map((col) => row[col.accessor] || "").join(","),
      ),
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "branches.csv");
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    saveAs(blob, "branches.json");
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Branches Table", 20, 10);

    autoTable(doc, {
      head: [columns.filter((c) => c.accessor).map((c) => c.Header)],
      body: data.map((row) =>
        columns.filter((c) => c.accessor).map((c) => row[c.accessor]),
      ),
      startY: 20,
    });

    doc.save("branches.pdf");
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-gray-800 bg-gray-100">
          <p>Loading branches...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gray-100 p-6 text-gray-800">
        <h1 className="text-2xl font-bold mb-4">Branches</h1>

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

          <div>
            <button
              onClick={() => setModal({ open: true, type: "add", row: null })}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
            >
              Add Branch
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
                const { key: headerGroupKey, ...headerGroupProps } =
                  headerGroup.getHeaderGroupProps();
                return (
                  <tr key={headerGroupKey} {...headerGroupProps}>
                    {headerGroup.headers.map((column) => {
                      const { key: columnKey, ...columnProps } =
                        column.getHeaderProps(column.getSortByToggleProps());
                      return (
                        <th
                          key={columnKey}
                          {...columnProps}
                          className="px-4 py-2 border cursor-pointer"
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
                    className="even:bg-gray-50 hover:bg-gray-100"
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
                {modal.type === "add" ? "Add Branch" : "Edit Branch"}
              </h2>
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <input
                  type="text"
                  name="name"
                  placeholder="Branch Name"
                  defaultValue={modal.row?.name || ""}
                  required
                  className="p-2 border rounded"
                  ref={inputRef}
                />
                {modal.type === "edit" && (
                  <input
                    type="hidden"
                    name="old_name"
                    value={modal.row?.name || ""}
                  />
                )}
                <input
                  type="text"
                  name="address"
                  placeholder="Branch Address"
                  defaultValue={modal.row?.address || ""}
                  required
                  className="p-2 border rounded"
                />
                <select
                  name="groups_items_icons"
                  defaultValue={modal.row?.raw_groups_items_icons ?? "1"} // 👈 Updated here
                  className="p-2 border rounded"
                >
                  <option value="1">Show Images</option>
                  <option value="0">Hide Images</option>
                </select>

                {/* ✅ GST Billing Dropdown (Yes/No values) */}
                <select
                  name="gst_bill"
                  defaultValue={modal.row?.gst_bill || "Yes"}
                  className="p-2 border rounded"
                >
                  <option value="Yes">Gst-Yes</option>
                  <option value="No">Gst-No</option>
                </select>
                
              {/* WiFi Print */}
                <select name="wifi_print" defaultValue={modal.row?.raw_wifi || "0"}>
                  <option value="1">WiFi Print Yes</option>
                  <option value="0">WiFi Print No</option>
                </select>

                {/* Printer IP */}
                <input 
                  name="printer_ip" 
                  placeholder="Printer IP Address" 
                  defaultValue={modal.row?.printer_ip || ""} 
                  className="p-2 border rounded" 
                />

                {/* Service Type Show */}
                <select name="service_type_show" defaultValue={modal.row?.raw_service || "0"}>
                  <option value="1">Show Service Type Yes</option>
                  <option value="0">Show Service Type No</option>
                </select>

                {/* Pre Bill Option */}
                <select 
                  name="pre_bill" 
                  defaultValue={modal.row?.raw_pre_bill ?? "0"} 
                  className="p-2 border rounded"
                >
                  <option value="1">Pre Bill Yes</option>
                  <option value="0">Pre Bill No</option>
                </select>

                {/* Bill with KOT Option */}
                <select 
                  name="bill_with_kot" 
                  defaultValue={modal.row?.raw_bill_with_kot ?? "1"} 
                  className="p-2 border rounded"
                >
                  <option value="1">Bill with KOT Yes</option>
                  <option value="0">Bill with KOT No</option>
                </select>

                {/* Sound Alert Option */}
                <select
                  name="sound_alert"
                  defaultValue={modal.row?.raw_sound_alert ?? "0"}
                  className="p-2 border rounded"
                >
                  <option value="0">Sound Alert Off</option>
                  <option value="1">Sound Alert On</option>
                </select>
                
				
                <select
                  name="show_logo_on_bill"
                  defaultValue={modal.row?.raw_show_logo ?? "0"}
                  className="p-2 border rounded"
                >
                  <option value="0">Logo on Bill Off</option>
                  <option value="1">Logo on Bill On</option>
                </select>

                <select
                  name="show_qr_on_bill"
                  defaultValue={modal.row?.raw_show_qr ?? "0"}
                  className="p-2 border rounded"
                >
                  <option value="0">QR on Bill Off</option>
                  <option value="1">QR on Bill On</option>
                </select>
				                <select
                  name="menu_qr_enabled"
                  defaultValue={modal.row?.raw_menu_qr ?? "1"}
                  className="p-2 border rounded"
                >
                  <option value="1">Menu QR On</option>
                  <option value="0">Menu QR Off</option>
                </select>

                <select
                  name="status"

                  defaultValue={modal.row?.raw_status || "1"}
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
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                  onClick={handleDelete}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
		
		        {/* ✅ BILL LOGO EDIT MODAL */}
        {logoEditModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded shadow-md w-96 text-black text-center">
              <h2 className="text-xl font-bold mb-3">
                Bill Logo - {logoEditModal.row?.name}
              </h2>
              {logoPreview || logoEditModal.row?.logo_image ? (
                <img
                  src={logoPreview || logoImageUrl(logoEditModal.row.logo_image)}
                  alt="Logo"
                  className="h-24 w-auto max-w-full object-contain mx-auto mb-3 border rounded"
                />
              ) : (
                <p className="text-sm text-gray-500 mb-3">No logo uploaded yet.</p>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoFileChange}
                className="mb-4 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={closeLogoEdit}
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                >
                  Cancel
                </button>
                <button
                  onClick={handleLogoUpload}
                  disabled={!logoFile || logoBusy}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                >
                  {logoBusy ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ✅ BILL LOGO DELETE MODAL */}
        {logoDeleteModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded shadow-md w-96 text-black">
              <h2 className="text-xl font-bold mb-4 text-red-600">Delete Logo</h2>
              <p>
                Delete the bill logo of <strong>{logoDeleteModal.row?.name}</strong>?
              </p>
              <div className="flex justify-end gap-2 mt-4">
                <button
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                  onClick={() => setLogoDeleteModal({ open: false, row: null })}
                >
                  Cancel
                </button>
                <button
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                  onClick={handleLogoDelete}
                  disabled={logoBusy}
                >
                  {logoBusy ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}
		
		        {/* ✅ BILL QR EDIT MODAL */}
        {qrEditModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded shadow-md w-96 text-black text-center">
              <h2 className="text-xl font-bold mb-3">
                Bill QR - {qrEditModal.row?.name}
              </h2>
              {qrPreview || qrEditModal.row?.qr_image ? (
                <img
                  src={qrPreview || qrImageUrl(qrEditModal.row.qr_image)}
                  alt="QR"
                  className="h-40 w-40 object-contain mx-auto mb-3 border rounded"
                />
              ) : (
                <p className="text-sm text-gray-500 mb-3">No QR uploaded yet.</p>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleQrFileChange}
                className="mb-4 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={closeQrEdit}
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                >
                  Cancel
                </button>
                <button
                  onClick={handleQrUpload}
                  disabled={!qrFile || qrBusy}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                >
                  {qrBusy ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ✅ BILL QR DELETE MODAL */}
        {qrDeleteModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded shadow-md w-96 text-black">
              <h2 className="text-xl font-bold mb-4 text-red-600">Delete QR</h2>
              <p>
                Delete the bill QR of <strong>{qrDeleteModal.row?.name}</strong>?
              </p>
              <div className="flex justify-end gap-2 mt-4">
                <button
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                  onClick={() => setQrDeleteModal({ open: false, row: null })}
                >
                  Cancel
                </button>
                <button
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                  onClick={handleQrDelete}
                  disabled={qrBusy}
                >
                  {qrBusy ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* ✅ QR MODAL */}
        {qrModal.open && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded text-black text-center w-80">
              <h2 className="font-bold mb-2">{qrModal.branch.name}</h2>

              <QRCodeCanvas
                value={getSelfOrderUrl(qrModal.branch.name)}
                size={200}
              />

              <p className="text-xs mt-2 break-all">
                {getSelfOrderUrl(qrModal.branch.name)}
              </p>

              <button
                className="mt-4 px-4 py-2 bg-red-600 text-white rounded"
                onClick={() => setQrModal({ open: false, branch: null })}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default Branches;
