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

function Groups() {
  const [data, setData] = useState([]);
  const [branches, setBranches] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, type: "add", row: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, row: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { loginType: rawLoginType, branch } = useAuth();
  const loginType = Number(rawLoginType || 0);
  const [groupImage, setGroupImage] = useState(null);

  const GROUP_IMAGE_BASE = `${UPLOADS_BASE}/groups`;

  const inputRef = useRef(null);

  useEffect(() => {
    if (modal.open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [modal.open]);

  // === Fetch Branches ===
  const fetchBranches = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=status`,
      );
      const result = await res.json();
      const formatted = result
        .filter((b) => b.status === "1")
        .map((b) => ({ id: b.id, name: b.branch_name || b.name }));
      setBranches(formatted);
    } catch (err) {
      console.error("Error fetching branches:", err);
    }
  };

  // === Fetch Courses ===
  const fetchCourses = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=courses`,
      );
      const result = await res.json();
      const formatted = result.map((c) => ({
        id: c.id,
        item_name: c.item_name || c.item_name,
      }));
      setCourses(formatted);
    } catch (err) {
      console.error("Error fetching courses:", err);
    }
  };

  // === Fetch Groups ===
  const fetchGroups = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=groups`,
      );
      const result = await response.json();

      const formattedData = result.map((item, index) => {
        const branchIds = (item.branch || "")
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean);

        const branchNames = branchIds
          .map((id) => {
            const match = branches.find((b) => b.id === id || b.name === id);
            return match ? match.name : id;
          })
          .join(", ");

        return {
          sno: item.id,
          srno: index + 1,
          name: item.item_name,
          course_name: item.course_name || "", // ✅ added course_name field
          status: item.status === "1" ? "Active" : "Inactive",
          raw_status: item.status,
          branch_name: branchNames,
          branch_ids: branchIds,

          // ✅ IMPORTANT: IMAGE FIELD
          icon: item.icon || "",
        };
      });

      setData(formattedData);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching groups:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
    fetchCourses();
  }, []);

  useEffect(() => {
    fetchGroups();
  }, []);

  // === Table Columns ===
  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: "srno" },

      // ✅ IMAGE COLUMN
      {
        Header: "Image",
        accessor: "icon",
        Cell: ({ value }) =>
          value ? (
            <a
              href={`${GROUP_IMAGE_BASE}/${value}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                src={`${GROUP_IMAGE_BASE}/${value}`}
                alt="Group"
                className="w-10 h-10 object-cover rounded border cursor-pointer"
              />
            </a>
          ) : (
            <span className="text-gray-400">—</span>
          ),
      },
      { Header: "Name", accessor: "name" },
      { Header: "Origin", accessor: "course_name" }, // ✅ added Origin column after Name
      { Header: "Branch", accessor: "branch_name" },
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

  // === Add / Edit Submit ===
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);

    const form = e.target;
    const formData = new FormData();

    formData.append("key", "dzital_key");
    formData.append("pswd", "Hibujji@123");
    formData.append("table", "groups");

    formData.append("item_name", form.name.value);
    formData.append("status", form.status.value);
    formData.append(
      "branch",
      Array.from(form.branch.options)
        .filter((opt) => opt.selected)
        .map((opt) => opt.value)
        .join(","),
    );
    formData.append("course", form.course.value);

    if (groupImage) {
      formData.append("image", groupImage);
    }

    if (modal.type === "edit") {
      formData.append("id", modal.row.sno);
      formData.append("old_name", modal.row.name);
      formData.append("transac", "update");
    } else {
      formData.append("transac", "insert");
    }

    try {
      const res = await fetch(API_BASE, {
        method: "POST",
        body: formData,
      });

      const result = await res.json();

      if (result.status === "inserted" || result.status === "updated") {
        fetchGroups();
        setModal({ open: false, type: "add", row: null });
        setGroupImage(null);
      } else {
        alert(result.message || "Operation failed");
      }
    } catch (err) {
      console.error("Upload error:", err);
    }

    setIsSubmitting(false);
  };

  // === Delete ===
  const handleDelete = async () => {
    const payload = {
      key: "dzital_key",
      pswd: "Hibujji@123",
      table: "groups",
      id: deleteModal.row.sno,
      transac: "delete",
    };

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=groups&transac=delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (result.status === "deleted") {
        fetchGroups();
        setDeleteModal({ open: false, row: null });
      } else {
        alert("Error deleting group: " + result.message);
      }
    } catch (error) {
      console.error("Error deleting group:", error);
    }
  };

  // === Export helpers ===
  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Groups");
    XLSX.writeFile(wb, "groups.xlsx");
  };

  const exportCSV = () => {
    const csvContent = [
      columns.map((col) => col.Header).join(","),
      ...data.map((row) =>
        columns
          .filter((col) => col.accessor)
          .map((col) => row[col.accessor] || "")
          .join(","),
      ),
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "groups.csv");
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    saveAs(blob, "groups.json");
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Groups Table", 20, 10);

    autoTable(doc, {
      head: [columns.filter((c) => c.accessor).map((c) => c.Header)],
      body: data.map((row) =>
        columns.filter((c) => c.accessor).map((c) => row[c.accessor]),
      ),
      startY: 20,
    });

    doc.save("groups.pdf");
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-white bg-gradient-to-b from-blue-900 to-black">
          <p>Loading groups...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-b from-blue-900 to-black p-6 text-white">
        <h1 className="text-2xl font-bold mb-4">
          Groups with Branches (Multi-Select)
        </h1>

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
                {modal.type === "add" ? "Add Group" : "Edit Group"}
              </h2>
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <input
                  type="text"
                  name="name"
                  placeholder="Group Name"
                  defaultValue={modal.row?.name || ""}
                  required
                  className="p-2 border rounded"
                  ref={inputRef}
                />
                {/* ✅ Hidden field for old group name */}
                {modal.type === "edit" && (
                  <input
                    type="hidden"
                    name="old_name"
                    value={modal.row?.name || ""}
                  />
                )}

                <label className="font-semibold">Group Image</label>

                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setGroupImage(e.target.files[0])}
                  className="p-2 border rounded"
                />
                {modal.type === "edit" && modal.row?.icon && (
                  <a
                    href={`${GROUP_IMAGE_BASE}/${modal.row.icon}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <img
                      src={`${GROUP_IMAGE_BASE}/${modal.row.icon}`}
                      alt="Group"
                      className="w-24 h-24 object-cover rounded border mt-2"
                    />
                  </a>
                )}

                <label className="font-semibold">Select Branch(es)</label>
                <select
                  name="branch"
                  multiple
                  defaultValue={modal.row?.branch_ids || []}
                  required
                  className="p-2 border rounded h-32"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <label className="font-semibold">Select Origin</label>
                <select
                  name="course"
                  defaultValue={modal.row?.course_name || ""}
                  required
                  className="p-2 border rounded"
                >
                  <option value="">-- Select Origin --</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.item_name}>
                      {c.item_name}
                    </option>
                  ))}
                </select>

                <select
                  name="status"
                  defaultValue={modal.row?.raw_status || "1"}
                  required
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
      </div>
    </Layout>
  );
}

export default Groups;
