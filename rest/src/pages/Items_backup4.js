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
  const [serviceTypes, setServiceTypes] = useState([]);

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

  const columns = useMemo(
    () => [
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

  // Submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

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

  // Delete handler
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

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-white bg-gradient-to-b from-blue-900 to-black">
          <p>Loading items...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-b from-blue-900 to-black p-6 text-white">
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
          </div>

          <div>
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
        <div className="overflow-x-auto bg-white bg-opacity-10 rounded">
          <table
            {...getTableProps()}
            className="min-w-full border border-gray-300"
          >
            <thead className="bg-gray-200 bg-opacity-20 text-white">
              {headerGroups.map((headerGroup) => (
                <tr {...headerGroup.getHeaderGroupProps()}>
                  {headerGroup.headers.map((column) => (
                    <th
                      {...column.getHeaderProps(column.getSortByToggleProps())}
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
                    className="hover:bg-gray-100 hover:bg-opacity-20"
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
                {/* Branches multi-select */}
                <select
                  multiple
                  name="branches"
                  value={formData.branches}
                  required
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      branches: Array.from(
                        e.target.selectedOptions,
                        (opt) => opt.value,
                      ),
                    })
                  }
                  className="p-2 border rounded"
                >
                  {branches.map((b) => (
                    <option key={b.branch_id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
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

        {/* Delete Modal */}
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
      </div>
    </Layout>
  );
}

export default Items;
