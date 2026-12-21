import { useEffect, useState } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";

function IngredientReport() {
  const today = new Date().toISOString().split("T")[0];

  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [data, setData] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const branch = localStorage.getItem("branch");

      const url =
        API_BASE +
        "?key=dzital_key" +
        "&pswd=Hibujji@123" +
        "&transac=get_ingredient_report" +
        "&branch=" +
        encodeURIComponent(branch) +
        "&from_date=" +
        fromDate +
        "&to_date=" +
        toDate;

      const res = await fetch(url);
      const result = await res.json();

      if (result.status === "success") {
        setData(result.data);
      } else {
        setData([]);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to fetch report");
    } finally {
      setLoading(false);
    }
  };
  const handleEdit = (row) => {
    console.log("Edit:", row);
    // later: navigate(`/ingredient-edit/${row.id}`)
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete ${row.item_name}?`)) return;

    try {
      const res = await fetch(
        API_BASE +
          "?key=dzital_key" +
          "&pswd=Hibujji@123" +
          "&transac=delete_ingredient" +
          "&id=" +
          row.id,
      );

      const result = await res.json();
      if (result.status === "success") {
        fetchData(); // refresh
      } else {
        alert("Delete failed");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting");
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredData = data.filter(
    (row) =>
      row.item_name?.toLowerCase().includes(search.toLowerCase()) ||
      row.supplier_name?.toLowerCase().includes(search.toLowerCase()),
  );

  const totalAmount = filteredData.reduce(
    (sum, r) => sum + Number(r.subtotal || 0),
    0,
  );

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-b from-blue-900 to-black text-white -mt-6 p-3">
        <h1 className="text-xl font-bold mb-2">Ingredient Purchase Report</h1>

        {/* 🔹 Filters Bar (KOT STYLE) */}
        <div className="flex flex-wrap gap-2 items-center bg-blue-950 p-2 rounded mb-3">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="p-1 rounded text-black"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="p-1 rounded text-black"
          />

          <button
            onClick={fetchData}
            className="bg-green-600 hover:bg-green-700 px-3 py-1 rounded text-sm"
          >
            Fetch Data
          </button>

          <input
            type="text"
            placeholder="Search Item / Supplier"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ml-auto p-1 rounded text-black"
          />

          {/* Export Buttons (UI only for now) */}
          <button className="bg-green-700 px-2 py-1 rounded text-sm">
            Excel
          </button>
          <button className="bg-blue-600 px-2 py-1 rounded text-sm">CSV</button>
          <button className="bg-red-600 px-2 py-1 rounded text-sm">PDF</button>
        </div>

        {/* 🔹 Table */}
        <div className="overflow-auto bg-blue-950 rounded">
          <table className="min-w-full text-sm border border-blue-800">
            <thead className="bg-blue-800 sticky top-0">
              <tr>
                <th className="p-2 border">S.No</th>
                <th className="p-2 border">Date</th>
                <th className="p-2 border">Supplier</th>
                <th className="p-2 border">Item</th>
                <th className="p-2 border text-right">Qty</th>
                <th className="p-2 border text-right">Rate</th>
                <th className="p-2 border text-right">Amount</th>
                <th className="p-2 border text-center">Action</th>
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td colSpan="8" className="text-center py-4">
                    Loading...
                  </td>
                </tr>
              )}

              {!loading && filteredData.length === 0 && (
                <tr>
                  <td colSpan="8" className="text-center py-4">
                    No data found
                  </td>
                </tr>
              )}

              {!loading &&
                filteredData.map((row, i) => (
                  <tr
                    key={i}
                    className="hover:bg-blue-900 border-b border-blue-800"
                  >
                    <td className="p-2 border">{i + 1}</td>
                    <td className="p-2 border">
                      {formatDate(row.invoice_date)}
                    </td>
                    <td className="p-2 border">{row.supplier_name || "—"}</td>
                    <td className="p-2 border">{row.item_name}</td>
                    <td className="p-2 border text-right">{row.item_qty}</td>
                    <td className="p-2 border text-right">
                      ₹{Number(row.item_price).toFixed(2)}
                    </td>
                    <td className="p-2 border text-right">
                      ₹{Number(row.subtotal).toFixed(2)}
                    </td>

                    {/* ACTION COLUMN */}
                    <td className="p-2 border text-center space-x-2">
                      <button
                        onClick={() => handleEdit(row)}
                        className="bg-yellow-500 hover:bg-yellow-600 px-2 py-0.5 rounded text-xs"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(row)}
                        className="bg-red-600 hover:bg-red-700 px-2 py-0.5 rounded text-xs"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* 🔹 Footer Totals */}
        <div className="flex justify-end mt-3 text-lg font-semibold">
          Total Purchase: ₹{totalAmount.toFixed(2)}
        </div>

        {/* Pagination UI (static like KOT page) */}
        <div className="flex justify-between mt-4">
          <button className="bg-blue-700 px-3 py-1 rounded">Previous</button>
          <span>Page 1 of 1</span>
          <button className="bg-blue-700 px-3 py-1 rounded">Next</button>
        </div>
      </div>
    </Layout>
  );
}

export default IngredientReport;
