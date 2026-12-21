import { useState, useEffect, useRef } from "react";
import Layout from "../components/Layout";
import { API_BASE } from "../api/config";
import { useSearchParams, useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import {
  Trash2,
  ChefHat,
  UtensilsCrossed,
  TruckElectric,
  HandPlatter,
} from "lucide-react";

function IngredientIssue() {
  const today = new Date().toISOString().split("T")[0];

  const [items, setItems] = useState([
    { item: "", stock: "", qty: "", unit: "", remark: "" },
  ]);

  const [products, setProducts] = useState([]);
  const [activeSearch, setActiveSearch] = useState(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 0 });
  const [issueTo, setIssueTo] = useState("");
  const [issueType, setIssueType] = useState("");
  const [reference, setReference] = useState("");
  const [issueTypes, setIssueTypes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [successModal, setSuccessModal] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [errorModal, setErrorModal] = useState({ open: false, message: "" });
  const itemsContainerRef = useRef(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const editId = searchParams.get("edit");

  const [transactionNumber, setTransactionNumber] = useState("");
  const [issueDate, setIssueDate] = useState(today);
  const [fieldAlert, setFieldAlert] = useState({
    show: false,
    message: "",
    x: 0,
    y: 0,
  });

  // ---------------- ALERT ----------------
  const showFieldAlert = (element, message) => {
    if (!element) return;
    const rect = element.getBoundingClientRect();

    setFieldAlert({
      show: true,
      message,
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
    });

    setTimeout(() => {
      setFieldAlert((p) => ({ ...p, show: false }));
    }, 2000);
  };
  const positionDropdown = (inputEl) => {
    const inputRect = inputEl.getBoundingClientRect();
    const containerRect = itemsContainerRef.current.getBoundingClientRect();

    setDropdownPos({
      top:
        inputRect.bottom -
        containerRect.top +
        itemsContainerRef.current.scrollTop,
      left: inputRect.left - containerRect.left,
      width: inputRect.width,
    });
  };

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=issue_type&transac=get`,
    )
      .then((res) => res.json())
      .then((data) => {
       const active = (data || []).filter((i) => String(i.status) === "1");
        setIssueTypes(active);
      })
      .catch(console.error);
  }, []);

  // ---------------- SELECT PRODUCT ----------------
  const handleProductSelect = async (index, product) => {
    setActiveSearch(null);

    // set name immediately
    setItems((prev) => {
      const updated = [...prev];
      updated[index].item = product.name;
      updated[index].unit = product.unit || "";
      updated[index].stock = "...";
      return updated;
    });

    // fetch stock async
    const stock = await getStock(product.name);

    setItems((prev) => {
      const updated = [...prev];
      if (updated[index]?.item === product.name) {
        updated[index].stock = stock;
      }
      return updated;
    });
  };

  // ---------------- CHANGE ----------------
  const handleItemChange = (index, field, value) => {
    const updated = [...items];
    updated[index][field] = value;
    setItems(updated);
  };

  const addMoreItem = () => {
    setItems((prev) => [
      ...prev,
      { item: "", stock: "", qty: "", unit: "", remark: "" },
    ]);

    // wait for DOM update then scroll
    setTimeout(() => {
      itemsContainerRef.current?.scrollTo({
        top: itemsContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 120);
  };

  const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };
  useEffect(() => {
    if (!editId) return;

    const fetchEditData = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
            `&transac=get_issue_details_by_transaction_number` +
            `&transaction_number=${editId}`,
        );

        const result = await res.json();

        if (result.status === "success") {
          const header = result.data1?.[0];
          const rows = result.data2 || [];

          setTransactionNumber(editId);
          setIssueDate(header.invoice_date);
          setIssueTo(header.issue_to);
          setReference(header.remark || "");

          const formatted = rows.map((r) => ({
            item: r.product_name || r.item_name,
            stock: "",
            qty: Number(r.item_qty),
            unit: r.unit || "",
            remark: r.remark || "",
          }));

          setItems(formatted);

          // Fetch stock again
          formatted.forEach(async (row, index) => {
            const stock = await getStock(row.item);
            setItems((prev) => {
              const updated = [...prev];
              updated[index].stock = stock;
              return updated;
            });
          });
        }
      } catch (err) {
        console.error(err);
      }
    };

    fetchEditData();
  }, [editId]);

  // ---------------- SAVE ----------------
  const handleSave = async () => {
    if (!issueTo) {
      showFieldAlert(document.querySelector("#issueTo"), "Select destination");
      return;
    }

    const invalidIndex = items.findIndex((i) => {
      const exists = products.some(
        (p) => p.name.toLowerCase() === i.item.toLowerCase(),
      );

      return !i.item || !i.qty || !exists;
    });

    if (invalidIndex !== -1) {
      alert("Select valid ingredient");
      return;
    }

    try {
      setSaving(true);

      const branch = localStorage.getItem("branch");
      const username = localStorage.getItem("login_name");

      const isEdit = !!editId;

      if (isEdit) {
        await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=transactions_list&transac=update&condition=issue_update`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              transaction_number: editId,
              date: issueDate,
              issue_to: issueTo,
              reference,
              branch,
              username,
              items: items.map((i) => ({
                item: i.item,
                qty: Number(i.qty),
              })),
            }),
          },
        );

        navigate("/ingredient-itemwise");
        return; // 🔥 stop here
      }

      // 🔥 INSERT MODE
      const transactionNum = `ISS-${Date.now()}`;

      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=transactions_list&transac=insert&condition=issue`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transaction_number: transactionNum,
            date: issueDate,
            branch,
            username,
            reference,
            issue_to: issueTo,
          }),
        },
      );

      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=store_details&transac=insert&condition=issue`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transaction_number: transactionNum,
            date: issueDate,
            branch,
            username,
            issue_to: issueTo,
            items: items.map((i) => ({
              item: i.item,
              qty: Number(i.qty),
            })),
          }),
        },
      );
      localStorage.setItem("ingredient_updated", Date.now());
      // 🔥 Show modal only for insert
      setSuccessModal(true);
    } catch (err) {
      console.error(err);
      setErrorModal({ open: true, message: "Failed to issue ingredients" });
    } finally {
      setSaving(false);
    }
  };
  useEffect(() => {
    const close = (e) => {
      if (!e.target.closest(".ingredient-input")) {
        setActiveSearch(null);
      }
    };
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);

  // ---------------- FETCH PRODUCTS ----------------
  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=products&transac=get`,
    )
      .then((res) => res.json())
      .then((data) => setProducts(data || []))
      .catch(console.error);
  }, []);

  // ---------------- GET STOCK ----------------
  const getStock = async (productName) => {
    try {
      const branch = localStorage.getItem("branch");

      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_product_stock&transac=get&item=${encodeURIComponent(productName)}&branch=${branch}`,
      );

      const data = await res.json();
      return Number(data?.stock || 0);
    } catch (err) {
      console.error("Stock fetch failed", err);
      return 0;
    }
  };

  const filteredProducts =
    activeSearch !== null
      ? products
          .filter((p) =>
            p.name
              .toLowerCase()
              .includes(items[activeSearch]?.item.toLowerCase() || ""),
          )
          .slice(0, 8)
      : [];
  const handleKeyDown = (e, index) => {
    if (activeSearch !== index) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        prev < filteredProducts.length - 1 ? prev + 1 : 0,
      );
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        prev > 0 ? prev - 1 : filteredProducts.length - 1,
      );
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (filteredProducts[highlightIndex]) {
        handleProductSelect(index, filteredProducts[highlightIndex]);
        setHighlightIndex(-1);
      }
    }

    if (e.key === "Escape") {
      setActiveSearch(null);
      setHighlightIndex(-1);
    }
  };
  const resetForm = () => {
    setItems([{ item: "", stock: "", qty: "", unit: "", remark: "" }]);
    setIssueTo("");
    setReference("");
    setIssueDate(today);
    setTransactionNumber("");
  };
  // ---------------- UI ----------------
  return (
    <Layout>
      {fieldAlert.show && (
        <div
          className="fixed z-[9999] pointer-events-none"
          style={{
            left: fieldAlert.x,
            top: fieldAlert.y,
            transform: "translate(-50%, -100%)",
          }}
        >
          <div className="bg-orange-500 text-white text-xs px-3 py-2 rounded shadow-lg relative">
            {fieldAlert.message}
            <div className="absolute left-1/2 -bottom-1 w-3 h-3 bg-orange-500 rotate-45 -translate-x-1/2"></div>
          </div>
        </div>
      )}

      <div className="min-h-screen bg-gray-100 p-4 text-gray-800 -mt-6">
        <div className="bg-[#f8f9fa] rounded-xl p-4 mb-4 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <TruckElectric size={24} className="text-orange-500" />
            <h1 className="text-1xl font-medium uppercase tracking-wide text-blue-500">
              Ingredient Issue Entry
            </h1>
          </div>

          <div className="text-sm text-blue-400 font-semibold">Dzitalinfo</div>
        </div>

        {/* Header */}
        <div className="bg-[#fffffa] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-4">
          <div>
            <label className="text-sm text-blue-900">Issue Date</label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#f4f1de] border border-gray-500/30 text-blue-900 focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="text-sm text-blue-900">Issue To</label>
            <select
              id="issueTo"
              value={issueTo}
              onChange={(e) => setIssueTo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#f4f1de] border border-gray-500/30 text-blue-900 focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="">Issue to</option>

              {issueTypes.map((type) => (
                <option key={type.id} value={type.name}>
                  {type.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm text-blue-900">Reference</label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Optional note"
              className="w-full px-3 py-2 rounded-lg bg-[#f4f1de] border border-gray-500/30 text-blue-900 focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>
        {/* Item Rows */}
        <div
          ref={itemsContainerRef}
          className="max-h-[360px] overflow-y-auto space-y-0 pr-2 px-2"
        >
          {items.map((row, index) => (
            <div
              key={index}
              className="bg-[#fffffa] border-b border-gray-200 px-3 py-2"
            >
              <div className="grid grid-cols-12 items-center gap-1">
                {/* Search */}
                <div className="col-span-1 flex items-center justify-center">
                  <div className="h-8 w-8 flex items-center justify-center rounded-full bg-blue-400 text-white">
                    {index + 1}
                  </div>
                </div>
                <div className="relative col-span-5">
                  <input
                    id={`item-${index}`}
                    type="text"
                    placeholder="Search ingredient..."
                    value={row.item}
                    onFocus={(e) => {
                      setActiveSearch(index);
                      positionDropdown(e.target);
                      setHighlightIndex(-1);
                    }}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                    onChange={(e) => {
                      handleItemChange(index, "item", e.target.value);
                      handleItemChange(index, "stock", "");
                      handleItemChange(index, "unit", "");
                      setActiveSearch(index);
                      positionDropdown(e.target);
                      setHighlightIndex(-1);
                    }}
                                        className="ingredient-input h-12 md:h-9 px-3 rounded bg-[#f4f1de] border border-gray-500/30 text-blue-900 w-full"
                    autoComplete="off"
                  />

                  {activeSearch !== null &&
                    items[activeSearch]?.item &&
                    createPortal(
                      <div
                        className="fixed z-[999999] bg-white text-black border rounded-lg shadow-2xl max-h-56 overflow-y-auto"
                        style={{
                          top:
                            dropdownPos.top +
                            itemsContainerRef.current.getBoundingClientRect()
                              .top,
                          left:
                            dropdownPos.left +
                            itemsContainerRef.current.getBoundingClientRect()
                              .left,
                          width: dropdownPos.width,
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        {products
                          .filter((p) =>
                            p.name
                              .toLowerCase()
                              .includes(items[activeSearch].item.toLowerCase()),
                          )
                          .slice(0, 8)
                          .map((product, i) => (
                            <div
                              key={product.id}
                              onClick={() =>
                                handleProductSelect(activeSearch, product)
                              }
                              className={`px-3 py-2 cursor-pointer ${
                                i === highlightIndex
                                  ? "bg-blue-500 text-white"
                                  : "hover:bg-blue-100"
                              }`}
                            >
                              {product.name}
                            </div>
                          ))}

                        {products.filter((p) =>
                          p.name
                            .toLowerCase()
                            .includes(items[activeSearch].item.toLowerCase()),
                        ).length === 0 && (
                          <div className="px-3 py-2 text-gray-400">
                            No items found
                          </div>
                        )}
                      </div>,
                      document.body,
                    )}
                </div>

                <input
                  readOnly
                  value={row.stock}
                  placeholder="Stock"
                  className="h-12 md:h-9 px-2 rounded bg-[#f4f1de] border border-blue-500/30 text-blue-900 col-span-1"
                />
                <input
                  readOnly
                  value={row.unit}
                  placeholder="Unit"
                  className="h-12 md:h-9 px-2 rounded bg-[#f4f1de] border border-blue-500/30 text-blue-900 col-span-1"
                />

                <input
                  type="number"
                  placeholder="Qty Issue"
                  value={row.qty}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    const stock = Number(row.stock || 0);

                    if (val > stock) {
                      showFieldAlert(e.target, `Only ${stock} available`);
                      return;
                    }

                    handleItemChange(index, "qty", val);
                  }}
                  className="h-12 md:h-9 px-2 rounded bg-[#f4f1de] border border-gray-500/30 text-blue-900 col-span-1"
                />

                <input
                  type="text"
                  placeholder="Remark"
                  value={row.remark}
                  onChange={(e) =>
                    handleItemChange(index, "remark", e.target.value)
                  }
                  className="h-12 md:h-9 px-2 rounded bg-[#f4f1de] border border-gray-500/30 text-blue-900 col-span-2"
                />

                {items.length > 1 && (
                  <button
                    onClick={() => removeItem(index)}
                    className="h-9 col-span-0.5 text-sm"
                  >
                    <Trash2
                      size={20}
                      className="mx-auto text-red-400 hover:text-red-700 transition font-text-extra-bold"
                    />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add More */}
        <button
          onClick={addMoreItem}
          className="mt-4 w-full sm:w-auto border-2 border-dashed border-[#f4f1de] rounded-xl py-2 px-4 hover:bg-[#f4f1de] hover:text-blue-900 transition font-semibold"
        >
          + Add Ingredient
        </button>

        <div className="mt-4 flex justify-end px-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 bg-white text-orange-500 rounded hover:bg-orange-500 hover:text-white shadow-lg hover:shadow-orange-500/30 transition disabled:opacity-50 font-semibold"
          >
            {saving ? "Issuing..." : "Issue Ingredients"}
          </button>
        </div>
      </div>
      {successModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999]">
          <div className="bg-white text-black rounded-2xl shadow-2xl p-8 w-[340px] text-center animate-pop">
            <div className="text-5xl text-green-500 mb-3">✔</div>

            <h2 className="text-xl font-bold mb-2">Saved Successfully</h2>
            <p className="text-gray-600 mb-6">
              Ingredient issue entry recorded
            </p>

            <button
              onClick={() => {
                setSuccessModal(false);
                resetForm();
              }}
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              OK
            </button>
          </div>
        </div>
      )}
      {errorModal.open && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999]">
          <div className="bg-white text-black rounded-2xl shadow-2xl p-8 w-[340px] text-center animate-pop">
            <div className="text-5xl text-red-500 mb-3">✖</div>

            <h2 className="text-xl font-bold mb-2">Save Failed</h2>
            <p className="text-gray-600 mb-6">{errorModal.message}</p>

            <button
              onClick={() => setErrorModal({ open: false, message: "" })}
              className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default IngredientIssue;