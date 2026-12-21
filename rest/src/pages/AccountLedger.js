import Layout from "../components/Layout";
import { API_BASE } from "../api/config";
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "../context/AuthContext";
import { useTable, usePagination, useSortBy } from "react-table";
import { FaSearch, FaCalendarAlt } from "react-icons/fa";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function AccountLedger() {
  const { branch } = useAuth();
  const today = new Date().toISOString().split("T")[0];
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [accounts, setAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState("all");
  const [data, setData] = useState([]);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // FETCH ACCOUNTS
  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=accounts&condition=status`,
    )
      .then((res) => res.json())
      .then((result) => {
        if (Array.isArray(result)) {
          setAccounts(result);
        }
      });
  }, []);

  const fetchLedger = async () => {
    setLoading(true);

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key
&pswd=Hibujji@123
&transac=get_account_ledger
&branch=${branch}
&account=${selectedAccount}
&from_date=${fromDate}
&to_date=${toDate}`,
      );

      const result = await res.json();
      let balance = Number(result.opening_balance || 0);

      setOpeningBalance(balance);
      const formatted = (result.transactions || []).map((row, i) => {
        const credit = Number(row.credit || 0);
        const debit = Number(row.debit || 0);

        balance = balance + credit - debit;

        return {
          sno: i + 1,
          date: row.date,
          description: row.description,
          credit,
          debit,
          closing: balance,
        };
      });

      setData(formatted);
    } catch (e) {
      console.error(e);
      setData([]);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchLedger();
  }, [branch]);

  const filteredData = useMemo(() => {
    if (!search) return data;

    return data.filter((r) =>
      (r.description || "").toLowerCase().includes(search.toLowerCase()),
    );
  }, [data, search]);
  const totalCredit = filteredData.reduce((sum, row) => sum + row.credit, 0);
  const totalDebit = filteredData.reduce((sum, row) => sum + row.debit, 0);
  const closingBalance = openingBalance + totalCredit - totalDebit;
  const exportRows = data.map((row) => ({
    "S.No": row.sno,
    Date: row.date,
    Description: row.description,
    Credit: row.credit,
    Debit: row.debit,
    Closing: row.closing,
  }));

  const exportExcel = () => {
    let rows = [];

    rows.push({
      "S.No": "",
      Date: fromDate,
      Description: "Opening Balance",
      Credit: "",
      Debit: "",
      Closing: openingBalance,
    });

    data.forEach((r) => {
      rows.push({
        "S.No": r.sno,
        Date: r.date,
        Description: r.description,
        Credit: r.credit,
        Debit: r.debit,
        Closing: r.closing,
      });
    });

    rows.push({
      "S.No": "",
      Date: "",
      Description: "TOTAL",
      Credit: totalCredit,
      Debit: totalDebit,
      Closing: closingBalance,
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ledger");
    XLSX.writeFile(wb, "AccountLedger.xlsx");
  };
  const exportCSV = () => {
    let rows = [];

    rows.push(["S.No", "Date", "Description", "Credit", "Debit", "Closing"]);
    rows.push(["", fromDate, "Opening Balance", "", "", openingBalance]);
    data.forEach((r) => {
      rows.push([r.sno, r.date, r.description, r.credit, r.debit, r.closing]);
    });

    rows.push(["", "", "TOTAL", totalCredit, totalDebit, closingBalance]);
    const csv = rows.map((e) => e.join(",")).join("\n");
    const blob = new Blob([csv]);

    saveAs(blob, "AccountLedger.csv");
  };
  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Account Ledger", 14, 15);
    let tableRows = [];

    data.forEach((r) => {
      tableRows.push([
        r.sno,
        r.date,
        r.description,
        r.credit > 0 ? "₹" + r.credit : "-",
        r.debit > 0 ? "₹" + r.debit : "-",
        "₹" + r.closing,
      ]);
    });

    autoTable(doc, {
      head: [["S.No", "Date", "Description", "Credit", "Debit", "Closing"]],

      body: tableRows,

      startY: 20,
    });

    doc.text("Opening : ₹" + openingBalance, 14, doc.lastAutoTable.finalY + 10);
    doc.text("Credit : ₹" + totalCredit, 14, doc.lastAutoTable.finalY + 18);
    doc.text("Debit : ₹" + totalDebit, 14, doc.lastAutoTable.finalY + 26);
    doc.text("Closing : ₹" + closingBalance, 14, doc.lastAutoTable.finalY + 34);
    doc.save("AccountLedger.pdf");
  };

  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: "sno" },

      { Header: "Date", accessor: "date" },

      { Header: "Description", accessor: "description" },

      {
        Header: "Credit",
        accessor: "credit",
        Cell: ({ value }) =>
          value > 0 ? (
            <span className="text-green-600 font-semibold">
              ₹{value.toFixed(2)}
            </span>
          ) : (
            "-"
          ),
      },

      {
        Header: "Debit",
        accessor: "debit",
        Cell: ({ value }) =>
          value > 0 ? (
            <span className="text-red-600 font-semibold">
              ₹{value.toFixed(2)}
            </span>
          ) : (
            "-"
          ),
      },

      {
        Header: "Closing",
        accessor: "closing",
        Cell: ({ value }) => (
          <span className="font-bold">₹{value.toFixed(2)}</span>
        ),
      },
    ],
    [],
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
  } = useTable(
    {
      columns,
      data: filteredData,
      initialState: { pageSize: 15 },
    },

    useSortBy,
    usePagination,
  );

  return (
    <Layout>
      <div className="p-4 bg-gray-100 min-h-screen text-gray-800 text-sm">
        {loading && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
            <div className="bg-white text-black p-3 rounded">Loading...</div>
          </div>
        )}

        <h2 className="text-xl font-bold mb-3">Account Ledger Report</h2>
        {/* FILTERS */}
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
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="border rounded p-1 text-black"
          >
            <option value="all">All Accounts</option>

            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.account_name}
              </option>
            ))}
          </select>

          <button
            onClick={fetchLedger}
            className="bg-green-600 text-white px-3 py-1 rounded"
          >
            Fetch Data
          </button>

          <div className="flex items-center bg-white border rounded px-2">
            <FaSearch className="text-gray-500 mr-2" />

            <input
              type="text"
              placeholder="Search description"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="outline-none text-black p-1"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={exportExcel}
              className="bg-green-600 text-white px-3 py-1 rounded"
            >
              Excel
            </button>
            <button
              onClick={exportCSV}
              className="bg-blue-600 text-white px-3 py-1 rounded"
            >
              CSV
            </button>
            <button
              onClick={exportPDF}
              className="bg-red-600 text-white px-3 py-1 rounded"
            >
              PDF
            </button>
          </div>
        </div>

        {/* TABLE */}

        <div className="overflow-x-auto bg-white rounded-lg shadow border border-gray-200">
          <table
            {...getTableProps()}
            className="min-w-full border border-gray-300"
          >
            <thead className="bg-gray-200 text-gray-700">
              <tr>
                <th className="border px-2 py-1">-</th>
                <th className="border px-2 py-1">-</th>
                <th className="border px-2 py-1 font-bold">Opening Balance</th>
                <th className="border px-2 py-1"></th>
                <th className="border px-2 py-1"></th>
                <th className="border px-2 py-1 font-bold">
                  ₹{openingBalance.toFixed(2)}
                </th>
              </tr>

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

            <tfoot className="bg-gray-200 font-bold">
              <tr>
                <td colSpan="3" className="border px-2 py-1">
                  Totals
                </td>
                <td className="border px-2 py-1 text-green-600">
                  ₹{totalCredit.toFixed(2)}
                </td>
                <td className="border px-2 py-1 text-red-600">
                  ₹{totalDebit.toFixed(2)}
                </td>
                <td className="border px-2 py-1">
                  ₹{closingBalance.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* PAGINATION */}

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

export default AccountLedger;