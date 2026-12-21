import React, { useState, useEffect, useMemo } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import { useTable, useSortBy, useGlobalFilter, usePagination } from "react-table";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useAuth } from "../context/AuthContext";
import {
  FaTable,
  FaSearch,
  FaFileExcel,
  FaFileCsv,
  FaFilePdf,
  FaCalendarAlt,
} from "react-icons/fa";

// helper to convert YYYY-MM-DD -> DD-MM-YYYY
function formatDMY(isoDate) {
  if (!isoDate) return "-";
  const [y, m, d] = isoDate.split("-");
  return `${d}-${m}-${y}`;
}

// store_details already returns a combined "created_date_time" field
// e.g. "2026-07-09 11:47:04" -> reformat to "09-07-2026 11:47:04"
function formatDateTime(createdDateTime) {
  if (!createdDateTime) return "-";
  const [isoDate, time] = createdDateTime.split(" ");
  const datePart = formatDMY(isoDate);
  return time ? `${datePart} ${time}` : datePart;
}

const statusColors = {
  Active: "bg-green-500",
  Cancelled: "bg-red-500",
};

function ItemWiseReport() {
  const { branch } = useAuth();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [courses, setCourses] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [selectedGroup, setSelectedGroup] = useState("all");

  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const todayStr = `${yyyy}-${mm}-${dd}`;

  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [searchText, setSearchText] = useState("");

  // Fetch Courses & Groups for dropdowns (same as Kots.jsx)
  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=courses`
        );
        const result = await res.json();
        setCourses(Array.isArray(result) ? result : []);
      } catch (e) {
        console.error("Error fetching courses:", e);
      }
    };

    const fetchGroups = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=groups`
        );
        const result = await res.json();
        setGroups(Array.isArray(result) ? result : []);
      } catch (e) {
        console.error("Error fetching groups:", e);
      }
    };

    fetchCourses();
    fetchGroups();
  }, []);

  const fetchItemWise = async (from = fromDate, to = toDate) => {
    if (!from || !to) return;
    setLoading(true);
    try {
      // uses a dedicated backend handler that actually filters by date/branch
      const url =
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_date_wise_store_details_by_admin` +
        `&from_date=${from}&to_date=${to}` +
        `&condition=branch&branch=${encodeURIComponent(branch)}` +
        `&course_name=${encodeURIComponent(selectedCourse)}` +
        `&group_name=${encodeURIComponent(selectedGroup)}`;

      const res = await fetch(url);
      const result = await res.json();
      const rows = Array.isArray(result) ? result : result?.data || [];

      console.log("store_details sample row:", rows[0]);

      let formatted = rows.map((item, idx) => ({
        sno: idx + 1,
        date_time: formatDateTime(item.created_date_time),
        table_name: item.table_name || "-",
        course_name: item.course_name || "-", // "Dine In" / origin
        group_name: item.group || "-", // raw "group" column from store_details
        item_name: item.item_name,
        item_qty: item.item_qty,
        total_amount: parseFloat(item.item_price || item.subtotal || 0),
        status: Number(item.cancel_status) === 1 ? "Cancelled" : "Active",
      }));

      if (selectedCourse !== "all") {
        formatted = formatted.filter(
          (r) => r.course_name.toLowerCase() === selectedCourse.toLowerCase()
        );
      }
      if (selectedGroup !== "all") {
        formatted = formatted.filter(
          (r) => r.group_name.toLowerCase() === selectedGroup.toLowerCase()
        );
      }

      setData(formatted);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (e) {
      console.error("Fetch error:", e);
      setData([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchItemWise(todayStr, todayStr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch]);

  const filteredData = useMemo(() => {
    return data.filter(
      (row) =>
        row.table_name?.toLowerCase().includes(searchText.toLowerCase()) ||
        row.item_name?.toLowerCase().includes(searchText.toLowerCase()) ||
        row.course_name?.toLowerCase().includes(searchText.toLowerCase()) ||
        row.group_name?.toLowerCase().includes(searchText.toLowerCase())
    );
  }, [data, searchText]);

  const grandTotal = filteredData.reduce((sum, r) => sum + r.total_amount, 0);

  // ===== Export helpers =====
  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filteredData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ItemWiseReport");
    XLSX.writeFile(wb, "ItemWiseReport.xlsx");
  };

  const exportCSV = () => {
    const csv = [
      ["SNo", "Date & Time", "Table", "Origin", "Group", "Item", "Qty", "Amount", "Status"],
      ...filteredData.map((r) => [
        r.sno,
        r.date_time,
        r.table_name,
        r.course_name,
        r.group_name,
        r.item_name,
        r.item_qty,
        r.total_amount,
        r.status,
      ]),
    ]
      .map((r) => r.join(","))
      .join("\n");
    saveAs(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "ItemWiseReport.csv");
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Item Wise Report", 105, 15, { align: "center" });
    doc.text(`From: ${formatDMY(fromDate)}  To: ${formatDMY(toDate)}`, 105, 22, {
      align: "center",
    });
    autoTable(doc, {
      head: [["SNo", "Date & Time", "Table", "Origin", "Group", "Item", "Qty", "Amount", "Status"]],
      body: filteredData.map((r) => [
        r.sno,
        r.date_time,
        r.table_name,
        r.course_name,
        r.group_name,
        r.item_name,
        r.item_qty,
        r.total_amount,
        r.status,
      ]),
      startY: 30,
    });
    doc.save("ItemWiseReport.pdf");
  };

  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: "sno" },
      { Header: "Date & Time", accessor: "date_time" },
      { Header: "Table", accessor: "table_name" },
      { Header: "Origin", accessor: "course_name" },
      { Header: "Group", accessor: "group_name" },
      { Header: "Item", accessor: "item_name" },
      { Header: "Qty", accessor: "item_qty" },
      { Header: "Amount", accessor: "total_amount" },
      {
        Header: "Status",
        accessor: "status",
        Cell: ({ value }) => (
          <span
            className={`px-2 py-1 text-xs rounded text-white ${
              statusColors[value] || "bg-gray-500"
            }`}
          >
            {value}
          </span>
        ),
      },
    ],
    []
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
    setGlobalFilter,
  } = useTable(
    { columns, data: filteredData, initialState: { pageSize: 10 } },
    useGlobalFilter,
    useSortBy,
    usePagination
  );

  useEffect(() => {
    setGlobalFilter(searchText || undefined);
  }, [searchText, setGlobalFilter]);

  return (
    <Layout>
      <div className="p-4 bg-gradient-to-b from-blue-900 to-black min-h-screen text-white text-sm">
        {loading && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-4 rounded shadow-lg text-black">
              Loading...
            </div>
          </div>
        )}

        <h2 className="text-xl font-bold mb-3 flex items-center">
          <FaTable className="mr-2" /> Item Wise Report{" "}
          {lastUpdated && `(Last updated: ${lastUpdated})`}
        </h2>

        {/* Filters + Buttons */}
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

          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="border rounded p-1 text-black"
          >
            <option value="all">All Origins</option>
            {courses.map((c) => (
              <option key={c.item_name} value={c.item_name}>
                {c.item_name}
              </option>
            ))}
          </select>

          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="border rounded p-1 text-black"
          >
            <option value="all">All Groups</option>
            {groups.map((g) => (
              <option key={g.item_name} value={g.item_name}>
                {g.item_name}
              </option>
            ))}
          </select>

          <button
            onClick={() => fetchItemWise()}
            className="bg-green-600 px-3 py-1 rounded text-white text-sm"
          >
            Fetch Data
          </button>

          <div className="flex items-center gap-1">
            <FaSearch />
            <input
              type="text"
              placeholder="Search Table / Item / Origin / Group"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="border rounded p-1 text-black"
            />
          </div>
          <button
            onClick={exportExcel}
            className="bg-green-600 px-3 py-1 rounded flex items-center gap-1 text-sm"
          >
            <FaFileExcel /> Excel
          </button>
          <button
            onClick={exportCSV}
            className="bg-blue-600 px-3 py-1 rounded flex items-center gap-1 text-sm"
          >
            <FaFileCsv /> CSV
          </button>
          <button
            onClick={exportPDF}
            className="bg-red-600 px-3 py-1 rounded flex items-center gap-1 text-sm"
          >
            <FaFilePdf /> PDF
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table
            {...getTableProps()}
            className="min-w-full border border-gray-700"
          >
            <thead className="bg-blue-800">
              {headerGroups.map((hg) => (
                <tr {...hg.getHeaderGroupProps()}>
                  {hg.headers.map((col) => (
                    <th
                      {...col.getHeaderProps(col.getSortByToggleProps())}
                      className="border px-2 py-1 text-left"
                    >
                      {col.render("Header")}
                      {col.isSorted ? (col.isSortedDesc ? " 🔽" : " 🔼") : ""}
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
                    className="hover:bg-blue-900 even:bg-blue-950"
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

        {/* Total */}
        <div className="mt-4 text-right font-bold">
          <div>Grand Total: ₹{grandTotal.toFixed(2)}</div>
        </div>

        {/* Pagination */}
        <div className="flex justify-between mt-2">
          <button
            onClick={() => previousPage()}
            disabled={!canPreviousPage}
            className="px-3 py-1 border rounded bg-blue-700"
          >
            Previous
          </button>
          <span>
            Page {pageIndex + 1} of {pageOptions.length}
          </span>
          <button
            onClick={() => nextPage()}
            disabled={!canNextPage}
            className="px-3 py-1 border rounded bg-blue-700"
          >
            Next
          </button>
        </div>
      </div>
    </Layout>
  );
}

export default ItemWiseReport;