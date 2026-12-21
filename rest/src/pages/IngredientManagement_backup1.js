import { useState, useRef, useEffect } from "react";
import { API_BASE } from "../api/config";
import { useSearchParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { createPortal } from "react-dom";
import { ShoppingBasket, Trash2, Handbag, Plus } from "lucide-react";

function IngredientManagement() {
  const today = new Date().toISOString().split("T")[0];
  const { branch, username } = useAuth();
  const [items, setItems] = useState([
    { item: "", unit: "", rate: "", qty: "", subtotal: 0 },
  ]);

  const itemsContainerRef = useRef(null);
  const [accounts, setAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [discount, setDiscount] = useState(0);
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [saving, setSaving] = useState(false);
  const [billReference, setBillReference] = useState("");
  const [successModal, setSuccessModal] = useState(false);
  const [products, setProducts] = useState([]);
  const [activeSearch, setActiveSearch] = useState(null);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 0 });
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const editId = searchParams.get("edit");

  const [invoiceDate, setInvoiceDate] = useState(today);
  const [transactionNumber, setTransactionNumber] = useState("");
  const [branches, setBranches] = useState([]);
  const [showProductModal, setShowProductModal] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: "",
    unit: "",
    branch: [],
    status: "1",
  });
  const [savingProduct, setSavingProduct] = useState(false);
  const [modalRowIndex, setModalRowIndex] = useState(null);
  const [fieldAlert, setFieldAlert] = useState({
    show: false,
    message: "",
    x: 0,
    y: 0,
  });
  const showFieldAlert = (element, message) => {
    const rect = element.getBoundingClientRect();

    setFieldAlert({
      show: true,
      message,
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
    });

    setTimeout(() => {
      setFieldAlert((p) => ({ ...p, show: false }));
    }, 2200);
  };
  const [errorModal, setErrorModal] = useState({
    open: false,
    message: "",
  });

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

  // helpers
  const handleItemChange = (index, field, value) => {
    const updated = [...items];
    updated[index][field] = value;

    const rate = Number(updated[index].rate || 0);
    const qty = Number(updated[index].qty || 0);
    updated[index].subtotal = rate * qty;

    setItems(updated);
  };

  const addMoreItem = () => {
    setItems((prev) => [
      ...prev,
      { item: "", unit: "", rate: "", qty: "", subtotal: 0 },
    ]);

    setTimeout(() => {
      itemsContainerRef.current?.scrollTo({
        top: itemsContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 100);
  };

  const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const totalSubtotal = items.reduce(
    (sum, i) => sum + Number(i.subtotal || 0),
    0,
  );
  const discountAmount = (totalSubtotal * Number(discount || 0)) / 100;

  const additionalAmount =
    (totalSubtotal * Number(additionalCharges || 0)) / 100;

  const netTotal = totalSubtotal - discountAmount + additionalAmount;

  const handleSave = async () => {
    if (!selectedAccount) {
      const el = document.querySelector("#accountField");
      showFieldAlert(el, "Select account");
      return;
    }

    const invalidIndex = items.findIndex((i) => {
      const exists = products.some(
        (p) => p.name.toLowerCase() === i.item.toLowerCase(),
      );
      return !i.item || !i.qty || !exists;
    });
    if (invalidIndex !== -1) {
      const el = document.querySelector(`#item-${invalidIndex}`);
      showFieldAlert(el, "Select valid ingredient");
      return;
    }

    const isEdit = !!editId;
    const finalTransactionNumber = transactionNumber || `PUR-${Date.now()}`;

    setSaving(true);

    try {
      if (isEdit) {
        await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
            `&transac=update` +
            `&table=transactions_list` +
            `&condition=purchase_update`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              transaction_number: editId,
              invoice_date: invoiceDate,
              bill_reference: billReference,
              customer_id: selectedAccount,
              discount_per: Number(discount),
              discount_amt: discountAmount,
              additional_per: Number(additionalCharges),
              additional_amt: additionalAmount,
              subtotal: totalSubtotal,
              invoice_value: netTotal,
              branch,
              username,
              items,
            }),
          },
        );

        navigate("/ingredient-itemwise");
        return; // 🔥 stop here
      }

      // ===== INSERT MODE =====
      const finalTransactionNumber = `PUR-${Date.now()}`;

      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
          `&table=transactions_list` +
          `&transac=insert` +
          `&condition=purchase`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transaction_number: finalTransactionNumber,
            invoice_date: invoiceDate,
            bill_reference: billReference,
            customer_id: selectedAccount,
            subtotal: totalSubtotal,
            discount_per: Number(discount),
            discount_amt: discountAmount,
            additional_per: Number(additionalCharges),
            additional_amt: additionalAmount,
            invoice_value: netTotal,
            branch,
            username,
            remark: "ingredient purchase",
          }),
        },
      );

      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
          `&table=store_details` +
          `&transac=insert` +
          `&condition=purchase`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transaction_number: finalTransactionNumber,
            invoice_date: invoiceDate,
            bill_reference: billReference,
            customer_id: selectedAccount,
            branch,
            username,
            items,
          }),
        },
      );
      localStorage.setItem("ingredient_updated", Date.now());
      // ✅ Show success modal only for insert
      setSuccessModal(true);
    } catch (err) {
      console.error(err);
      setErrorModal({
        open: true,
        message: "Failed to save purchase",
      });
    } finally {
      setSaving(false);
    }
  };
  const handleProductSelect = (index, product) => {
    const updated = [...items];
    updated[index].item = product.name;
    updated[index].unit = product.unit || "";
    setItems(updated);
    setActiveSearch(null);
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

  const handleSaveProduct = async () => {
    if (!newProduct.name) return;
    if (newProduct.branches.length === 0) {
      newProduct.branches = [branch];
    }
    try {
      setSavingProduct(true);

      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=products&transac=insert`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: newProduct.name,
            unit: newProduct.unit,
            branch: newProduct.branches.join(","),
            status: newProduct.status,
          }),
        },
      );

      // Refresh product list
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=products&transac=get`,
      );

      const data = await res.json();
      setProducts(data || []);

      // Auto select new product in same row
      if (modalRowIndex !== null) {
        const updated = [...items];
        updated[modalRowIndex].item = newProduct.name;
        updated[modalRowIndex].unit = newProduct.unit;
        setItems(updated);
      }

      setShowProductModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSavingProduct(false);
    }
  };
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
  const isProductNotFound = (index) => {
    const text = items[index]?.item?.toLowerCase() || "";

    if (!text) return false;

    return !products.some((p) => p.name.toLowerCase().includes(text));
  };

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=accounts&transac=get&condition=status`,
    )
      .then((res) => res.json())
      .then((data) => setAccounts(data))
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=products&transac=get`,
    )
      .then((res) => res.json())
      .then((data) => setProducts(data || []))
      .catch((err) => console.error(err));
  }, []);
  useEffect(() => {
    const close = (e) => {
      if (!e.target.closest(".ingredient-input")) {
        setActiveSearch(null);
      }
    };
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);
  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=branches&transac=get`,
    )
      .then((res) => res.json())
      .then((data) => setBranches(data || []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!editId) return;

    const fetchEditData = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
            `&transac=get_bill_details_by_transaction_number` +
            `&transaction_number=${editId}`,
        );

        const result = await res.json();

        if (result.status === "success") {
          const header = result.data1?.[0];
          const rows = result.data2 || [];

          setTransactionNumber(editId);
          setInvoiceDate(header.invoice_date);
          setBillReference(header.bill_reference);
          setSelectedAccount(rows[0]?.customer_id || "");
          const formattedItems = rows.map((r) => ({
            item: r.product_name || r.item_name,
            unit: "",
            rate: Number(r.item_price || 0),
            qty: Number(r.item_qty || 0),
            subtotal: Number(r.subtotal || 0),
          }));

          setItems(formattedItems);
        }
      } catch (err) {
        console.error(err);
      }
    };

    fetchEditData();
  }, [editId]);

  const resetForm = () => {
    setItems([{ item: "", unit: "", rate: "", qty: "", subtotal: 0 }]);
    setDiscount(0);
    setAdditionalCharges(0);
    setBillReference("");
    setSelectedAccount("");
    setTransactionNumber("");
    setInvoiceDate(today);
  };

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
      <div className="min-h-screen bg-gradient-to-b from-blue-900 via-blue-950 to-black p-4 text-white -mt-6">
        <div className="bg-[#f8f9fa] rounded-xl p-4 mb-4 flex items-center justify-between shadow-lg">
          <div className="text-sm  font-semibold flex items-center gap-2">
            <ShoppingBasket size={24} className="text-orange-500" />
            <h1 className="text-1xl font-medium uppercase tracking-wide text-blue-500 ">
              Ingredient Purchase Entry
            </h1>
          </div>

          <div className="text-sm text-blue-300 font-semibold">Dzitalinfo</div>
        </div>

        {/* Header Fields */}
        <div className=" bg-[#fffffa]  rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-4">
          <div>
            <label className="text-sm text-blue-500">Date</label>
            <input
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#f4f1de] border border-grey-500/30 text-blue-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="text-sm text-blue-500">Bill Reference</label>
            <input
              type="text"
              placeholder="Bill Reference"
              value={billReference}
              onChange={(e) => setBillReference(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#f4f1de] border border-grey-500/30 text-blue-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="text-sm text-blue-500">Account</label>
            <select
              id="accountField"
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#f4f1de] border border-grey-500/30 text-blue-900 focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="">Select Account</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.account_name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {/* Item Rows */}
        <div className="w-full overflow-x-auto">
          <div
            ref={itemsContainerRef}
            className="min-w-[720px] max-h-[50vh] md:max-h-[380px] overflow-y-auto rounded-xl border border-white/10"
          >
            {items.map((row, index) => (
              <div
                key={index}
                className="bg-[#fffffa] border-b border-white/10 px-3 py-2  transition"
              >
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3 text-xs uppercase tracking-wide text-gray-300 px-2 md:px-3 mb-0">
                  <div className="col-span-2 md:col-span-1 flex items-center justify-center">
                    <div className="h-8 w-8 flex items-center justify-center rounded-full bg-blue-800/60 text-sm font-semibold">
                      {index + 1}
                    </div>
                  </div>
                  <div className="relative col-span-2 md:col-span-5">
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
                        setActiveSearch(index);
                        positionDropdown(e.target);
                        setHighlightIndex(-1);
                      }}
                      className="ingredient-input h-12 md:h-9 px-3 rounded bg-[#f4f1de] border border-gray-500/30 text-blue-900 w-full text-sm md:text-xs"
                      autoComplete="off"
                    />
                    {isProductNotFound(index) && (
                      <button
                        type="button"
                        onClick={() => {
                          setModalRowIndex(index);
                          setNewProduct({
                            name: row.item,
                            unit: "",
                            branches: [],
                            status: "1",
                          });
                          setShowProductModal(true);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-orange-500 hover:bg-red-600 text-white rounded-full p-1"
                      >
                        <Plus size={16} />
                      </button>
                    )}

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
                                .includes(
                                  items[activeSearch].item.toLowerCase(),
                                ),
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
                    value={row.unit}
                    placeholder="Unit"
                    className="h-12 md:h-9 px-2 rounded bg-[#f4f1de] border border-blue-500/30 text-blue-900 col-span-1"
                  />
                  <input
                    type="number"
                    placeholder="Rate"
                    value={row.rate}
                    onChange={(e) =>
                      handleItemChange(index, "rate", e.target.value)
                    }
                    className="h-12 md:h-9 px-2 rounded bg-[#f4f1de] border border-gray-500/30 text-blue-900 col-span-1"
                  />

                  <input
                    type="number"
                    placeholder="Qty"
                    value={row.qty}
                    onChange={(e) =>
                      handleItemChange(index, "qty", e.target.value)
                    }
                    className="h-12 md:h-9 px-2 rounded bg-[#f4f1de] border border-gray-500/30 text-blue-900 col-span-1"
                  />

                  <input
                    readOnly
                    value={row.subtotal}
                    className="h-12 md:h-9 px-2 rounded bg-[#f4f1de] border border-blue-500/30 text-blue-900 col-span-1"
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
        </div>
        {/* Add More */}
        <button
          onClick={addMoreItem}
          className="mt-4 w-full sm:w-auto border-2 border-dashed border-[#f4f1de]  rounded-xl py-2 px-4 hover:bg-[#f4f1de] hover:text-blue-900 transition font-semibold"
        >
          <Handbag size={20} className="inline mr-2" /> Add Ingredient
        </button>

        {/* Summary */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-4 gap-6 bg-[#fffffa] rounded-xl shadow-lg backdrop-blur-md border border-white/10 p-5 rounded-2xl shadow-xl">
          <div>
            <label className="text-sm text-blue-500">Discount</label>
            <input
              type="number"
              min="0"
              max="100"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="w-full p-2 rounded bg-[#f4f1de] border border-blue-500/30 text-blue-900"
            />
          </div>

          <div>
            <label className="text-sm text-blue-500">Additional Charges</label>
            <input
              type="number"
              min="0"
              value={additionalCharges}
              onChange={(e) => setAdditionalCharges(e.target.value)}
              className="w-full p-2 rounded bg-[#f4f1de] border border-blue-500/30 text-blue-900"
            />
          </div>

          <div>
            <label className="text-sm text-orange-500">Subtotal</label>
            <input
              type="number"
              value={totalSubtotal}
              readOnly
              className="w-full p-2 rounded bg-[#f4f1de] border border-blue-500/30 text-blue-900"
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-green-800">
              Net Total
            </label>
            <input
              type="number"
              value={netTotal}
              readOnly
              className="w-full p-2 rounded bg-green-900/20 border border-green-500 text-green-900 font-bold"
            />
          </div>
        </div>

        {/* Save */}
        <div className="mt-4 flex justify-center sm:justify-end px-2">
          <button
            type="submit"
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 bg-white text-orange-500 rounded hover:bg-orange-500 hover:text-white shadow-lg hover:shadow-orange-500/30 transition disabled:opacity-50 font-semibold"
          >
            {saving ? "Saving..." : "Save Ingredient Entry"}
          </button>
        </div>
      </div>
      {successModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999]">
          <div className="bg-white text-black rounded-2xl shadow-2xl p-8 w-[340px] text-center animate-pop">
            <div className="text-5xl text-green-500 mb-3">✔</div>

            <h2 className="text-xl font-bold mb-2">Saved Successfully</h2>
            <p className="text-gray-600 mb-6">
              Ingredient purchase entry recorded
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
      {showProductModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999]">
          <div className="bg-white rounded-xl p-6 w-[380px] shadow-xl">
            <h2 className="text-lg font-semibold mb-4 text-black">
              Add Product
            </h2>

            <div className="space-y-3 text-sm text-gray-700">
              <input
                type="text"
                placeholder="Product Name"
                value={newProduct.name}
                onChange={(e) =>
                  setNewProduct({ ...newProduct, name: e.target.value })
                }
                className="w-full border p-2 rounded"
              />

              <input
                type="text"
                placeholder="Unit (kg, litre, nos...)"
                value={newProduct.unit}
                onChange={(e) =>
                  setNewProduct({ ...newProduct, unit: e.target.value })
                }
                className="w-full border p-2 rounded"
              />
              <label className="text-sm text-gray-700">Select Branches:</label>

              <select
                multiple
                value={newProduct.branches}
                onChange={(e) => {
                  const selected = [...e.target.selectedOptions].map(
                    (o) => o.value,
                  );

                  setNewProduct({
                    ...newProduct,
                    branches: selected,
                  });
                }}
                className="w-full border p-2 rounded h-28"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                value={newProduct.status}
                onChange={(e) =>
                  setNewProduct({ ...newProduct, status: e.target.value })
                }
                className="w-full border p-2 rounded"
              >
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </div>

            <div className="flex justify-end gap-3 mt-5">
              <button
                onClick={() => setShowProductModal(false)}
                className="px-4 py-2 bg-gray-400 text-white rounded"
              >
                Cancel
              </button>

              <button
                onClick={handleSaveProduct}
                className="px-4 py-2 bg-blue-600 text-white rounded"
              >
                {savingProduct ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default IngredientManagement;
