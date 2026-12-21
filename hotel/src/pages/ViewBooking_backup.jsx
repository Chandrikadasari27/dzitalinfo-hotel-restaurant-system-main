k
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { callApi } from '../services/api';

export default function ViewBooking() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [bookingData, setBookingData] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [hasHistory, setHasHistory] = useState(false);

    // Add Payment Modal State (Interim Advance)
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [extraAmount, setExtraAmount] = useState('');
    const [extraPaymentMode, setExtraPaymentMode] = useState('cash');
    const [paymentError, setPaymentError] = useState('');

    // Checkout Modal State
    const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
    const [checkoutStep, setCheckoutStep] = useState(1); // 1: Summary, 2: Payment
    const [checkoutData, setCheckoutData] = useState(null);
    const [checkoutId, setCheckoutId] = useState(null);
    const [checkoutPaymentMode, setCheckoutPaymentMode] = useState('cash');
    const [checkoutCashAmount, setCheckoutCashAmount] = useState('');
    const [checkoutOnlineAmount, setCheckoutOnlineAmount] = useState('');
    const [checkoutError, setCheckoutError] = useState('');
    const [checkoutSuccess, setCheckoutSuccess] = useState('');

    useEffect(() => {
        if (window.history.length > 1) {
            setHasHistory(true);
        }
        fetchBookingDetails();
    }, [id]);

    const fetchBookingDetails = async () => {
        setLoading(true);
        setError('');
        const res = await callApi('get_invoice', { booking_id: parseInt(id) });
        if (res.booking) {
            setBookingData(res);
        } else {
            setError(res.error || 'Booking details not found.');
        }
        setLoading(false);
    };

    const handleAddPaymentSubmit = async (e) => {
        e.preventDefault();
        setPaymentError('');

        const payload = {
            booking_id: parseInt(id),
            amount: parseFloat(extraAmount),
            payment_mode: extraPaymentMode
        };

        const res = await callApi('add_booking_payment', payload);
        if (res.payment_id) {
            alert("Payment recorded successfully!");
            setExtraAmount('');
            setIsPaymentModalOpen(false);
            fetchBookingDetails(); // Refresh details
        } else {
            setPaymentError(res.error || 'Failed to record payment.');
        }
    };

    // Open Checkout Modal & Calculate Bill automatically
    const handleOpenCheckoutModal = async () => {
        setCheckoutError('');
        setCheckoutSuccess('');
        setCheckoutStep(1);
        setIsCheckoutModalOpen(true);

        const res = await callApi('calculate_checkout', { booking_id: parseInt(id) });
        if (res.subtotal !== undefined) {
            setCheckoutData(res);
        } else {
            setCheckoutError(res.error || 'Failed to calculate checkout bill.');
        }
    };

    // Step 2 of Checkout: Process Checkout Summary Generation
    const handleProcessCheckoutSummary = async () => {
        setCheckoutError('');
        const payload = {
            booking_id: parseInt(id),
            total_room_charges: checkoutData.total_room_charges,
            total_service_charges: checkoutData.total_service_charges,
            subtotal: checkoutData.subtotal,
            advance_paid_deduction: checkoutData.advance_paid_deduction,
            final_payable_amount: checkoutData.final_payable_amount
        };

        const res = await callApi('process_checkout', payload);
        if (res.checkout_id) {
            setCheckoutId(res.checkout_id);
            setCheckoutStep(2); // Move to transaction settlement step
        } else {
            setCheckoutError(res.error || 'Failed to process checkout summary.');
        }
    };

    // Step 3 of Checkout: Process Final Settlement Transaction
    const handleProcessCheckoutTransaction = async (e) => {
        e.preventDefault();
        setCheckoutError('');

        const payload = {
            booking_id: parseInt(id),
            checkout_id: parseInt(checkoutId),
            payment_mode: checkoutPaymentMode,
            cash_amount: checkoutCashAmount ? parseFloat(checkoutCashAmount) : 0,
            online_amount: checkoutOnlineAmount ? parseFloat(checkoutOnlineAmount) : 0
        };

        const res = await callApi('process_transaction', payload);
        if (res.transaction_id) {
            setCheckoutSuccess(`Payment settled successfully! Transaction ID: ${res.transaction_id}`);
            setTimeout(() => {
                setIsCheckoutModalOpen(false);
                fetchBookingDetails(); // Refresh view details
            }, 1500);
        } else {
            setCheckoutError(res.error || 'Failed to process transaction payment.');
        }
    };

    const handleCopy = () => {
        if (!bookingData) return;
        navigator.clipboard.writeText(window.location.href);
        alert("Booking link copied to clipboard!");
    };

    const handlePrint = () => {
        window.print();
    };

    if (loading) return <div style={{ padding: '60px', textAlign: 'center', fontFamily: 'Arial, sans-serif' }}>Loading booking details...</div>;
    if (error) return <div style={{ padding: '60px', textAlign: 'center', color: '#ef4444', fontFamily: 'Arial, sans-serif' }}>{error}</div>;

    // Calculations
    const initialAdvance = parseFloat(bookingData.booking?.advance_amount || 0);
    const subsequentPaymentsTotal = bookingData.payments ? bookingData.payments.reduce((sum, p) => sum + parseFloat(p.amount), 0) : 0;
    
    // Include checkout transaction totals if they exist in bookingData
    const transactionCash = bookingData.transaction?.cash_amount ? parseFloat(bookingData.transaction.cash_amount) : 0;
    const transactionOnline = bookingData.transaction?.online_amount ? parseFloat(bookingData.transaction.online_amount) : 0;
    const checkoutTransactionsTotal = transactionCash + transactionOnline;

    const totalPaidSoFar = initialAdvance + subsequentPaymentsTotal + checkoutTransactionsTotal;

    const roomFareTotal = parseFloat(bookingData.booking?.room_fare_total || 0);
    const serviceCharges = bookingData.services ? bookingData.services.reduce((sum, s) => sum + parseFloat(s.total_service_expense || 0), 0) : 0;
    const subtotal = roomFareTotal + serviceCharges;
    const finalPayable = subtotal - totalPaidSoFar;

    return (
        <div style={{ 
            minHeight: '100vh', 
            backgroundColor: '#f1f5f9', 
            padding: '40px 20px', 
            boxSizing: 'border-box',
            fontFamily: 'Arial, sans-serif'
        }}>
            <div style={{ 
                maxWidth: '700px', 
                margin: '0 auto', 
                background: '#ffffff', 
                color: '#000000', 
                padding: '30px', 
                borderRadius: '12px', 
                boxShadow: '0 4px 15px rgba(0,0,0,0.1)' 
            }}>
                {/* Top Action Bar */}
                <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                        {hasHistory && (
                            <button onClick={() => navigate(-1)} style={{ padding: '8px 14px', background: 'transparent', border: '1px solid #cbd5e1', color: '#334155', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>
                                &larr; Back
                            </button>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <button onClick={() => setIsPaymentModalOpen(true)} style={{ padding: '8px 14px', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>💵 Pay More Cash</button>
                        <button onClick={handleOpenCheckoutModal} style={{ padding: '8px 14px', background: '#8b5cf6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>💳 Checkout</button>
                        <button onClick={handleCopy} style={{ padding: '8px 14px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>🔗 Copy Link</button>
                        <button onClick={handlePrint} style={{ padding: '8px 14px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>🖨️ Print / PDF</button>
                    </div>
                </div>

                {/* Header Information */}
                <div style={{ borderBottom: '2px solid #333', paddingBottom: '15px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                        <h2 style={{ margin: '0 0 5px 0', color: '#1e293b' }}>{bookingData.company?.company_name || 'Hotel Management System'}</h2>
                        <p style={{ margin: 0, fontSize: '13px', color: '#555' }}>Booking Summary & Confirmation</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <p style={{ margin: 0, fontSize: '14px', fontWeight: 'bold' }}>Booking ID: #{bookingData.booking?.booking_id}</p>
                        <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: '#666' }}>Status: {bookingData.booking?.booking_status}</p>
                    </div>
                </div>

                {/* Guest Information */}
                <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: '0 0 10px 0', color: '#1e293b' }}>Guest Information</h4>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Name:</b> {bookingData.booking?.full_name}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Phone:</b> {bookingData.booking?.phone}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Email:</b> {bookingData.booking?.email || 'N/A'}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>ID Proof:</b> {bookingData.booking?.id_proof_type} ({bookingData.booking?.id_proof_number})</p>
                </div>

                {/* Stay & Room Information */}
                <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: '0 0 10px 0', color: '#1e293b' }}>Stay & Room Information</h4>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Room Number:</b> #{bookingData.booking?.room_number} ({bookingData.booking?.room_type})</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Check-in Date:</b> {bookingData.booking?.check_in_date}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Check-out Date:</b> {bookingData.booking?.check_out_date}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Total Nights:</b> {bookingData.booking?.total_nights}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Rate per Night:</b> ₹{bookingData.booking?.price_per_night}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Total Room Fare:</b> ₹{roomFareTotal.toFixed(2)}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Service Charges:</b> ₹{serviceCharges.toFixed(2)}</p>
                    <hr style={{ border: '0', borderTop: '1px solid #cbd5e1', margin: '8px 0' }} />
                    <p style={{ margin: '4px 0', fontSize: '13px', color: '#16a34a' }}><b>Total Paid So Far:</b> ₹{totalPaidSoFar.toFixed(2)}</p>
                    <p style={{ margin: '4px 0', fontSize: '14px', color: finalPayable > 0 ? '#dc2626' : '#16a34a', fontWeight: 'bold' }}>
                        <b>Final Payable:</b> ₹{finalPayable > 0 ? finalPayable.toFixed(2) : '0.00'}
                    </p>
                </div>

                {/* Payment History Section */}
                <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: '0 0 10px 0', color: '#1e293b' }}>Payment History Ledger</h4>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', color: '#475569' }}>
                                <th style={{ padding: '6px' }}>Type / Mode</th>
                                <th style={{ padding: '6px' }}>Date</th>
                                <th style={{ padding: '6px', textAlign: 'right' }}>Amount (₹)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {initialAdvance > 0 && (
                                <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                    <td style={{ padding: '8px' }}>Initial Advance ({bookingData.booking?.advance_payment_mode})</td>
                                    <td style={{ padding: '8px' }}>{bookingData.booking?.created_at || 'At Booking'}</td>
                                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>₹{initialAdvance.toFixed(2)}</td>
                                </tr>
                            )}
                            {bookingData.payments && bookingData.payments.map((p, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                    <td style={{ padding: '8px' }}>Interim Payment ({p.payment_mode})</td>
                                    <td style={{ padding: '8px' }}>{p.payment_date}</td>
                                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>₹{parseFloat(p.amount).toFixed(2)}</td>
                                </tr>
                            ))}
                            {/* Checkout Transaction rows */}
                            {bookingData.transaction && transactionCash > 0 && (
                                <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                    <td style={{ padding: '8px' }}>Checkout Settlement (cash)</td>
                                    <td style={{ padding: '8px' }}>{bookingData.transaction.transaction_date || 'At Checkout'}</td>
                                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>₹{transactionCash.toFixed(2)}</td>
                                </tr>
                            )}
                            {bookingData.transaction && transactionOnline > 0 && (
                                <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                    <td style={{ padding: '8px' }}>Checkout Settlement (online)</td>
                                    <td style={{ padding: '8px' }}>{bookingData.transaction.transaction_date || 'At Checkout'}</td>
                                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>₹{transactionOnline.toFixed(2)}</td>
                                </tr>
                            )}
                            {initialAdvance === 0 && (!bookingData.payments || bookingData.payments.length === 0) && (!bookingData.transaction || checkoutTransactionsTotal === 0) && (
                                <tr>
                                    <td colSpan="3" style={{ padding: '12px', textAlign: 'center', color: '#64748b' }}>No payments recorded yet.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal for Adding Payment (Pay More Cash) */}
            {isPaymentModalOpen && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <form onSubmit={handleAddPaymentSubmit} style={{ background: '#ffffff', padding: '25px', borderRadius: '12px', width: '100%', maxWidth: '380px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', color: '#000' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '15px', color: '#1e293b' }}>Record Additional Payment</h3>
                        {paymentError && <p style={{ color: '#ef4444', fontSize: '12px', marginBottom: '10px' }}>{paymentError}</p>}
                        
                        <div style={{ marginBottom: '15px' }}>
                            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '5px' }}>Amount (₹)</label>
                            <input 
                                type="number" 
                                value={extraAmount} 
                                onChange={e => setExtraAmount(e.target.value)} 
                                placeholder="e.g. 1000.00" 
                                step="0.01" 
                                required 
                                style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}
                            />
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '5px' }}>Payment Mode</label>
                            <select 
                                value={extraPaymentMode} 
                                onChange={e => setExtraPaymentMode(e.target.value)} 
                                style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}
                            >
                                <option value="cash">Cash</option>
                                <option value="online">Online</option>
                            </select>
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button type="button" onClick={() => setIsPaymentModalOpen(false)} style={{ width: '50%', padding: '10px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Cancel</button>
                            <button type="submit" style={{ width: '50%', padding: '10px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Submit Payment</button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal for Checkout Flow */}
            {isCheckoutModalOpen && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: '#ffffff', padding: '25px', borderRadius: '12px', width: '100%', maxWidth: '420px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', color: '#000' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '15px', color: '#1e293b' }}>Checkout Module</h3>
                        {checkoutError && <p style={{ color: '#ef4444', fontSize: '12px', marginBottom: '10px' }}>{checkoutError}</p>}
                        {checkoutSuccess && <p style={{ color: '#16a34a', fontSize: '12px', marginBottom: '10px' }}>{checkoutSuccess}</p>}

                        {checkoutStep === 1 && (
                            <div>
                                {checkoutData ? (
                                    <div>
                                        <p style={{ margin: '6px 0', fontSize: '13px' }}>Total Room Charges: ₹{checkoutData.total_room_charges}</p>
                                        <p style={{ margin: '6px 0', fontSize: '13px' }}>Total Service Charges: ₹{checkoutData.total_service_charges}</p>
                                        <p style={{ margin: '6px 0', fontSize: '13px' }}><b>Subtotal: ₹{checkoutData.subtotal}</b></p>
                                        <p style={{ margin: '6px 0', fontSize: '13px', color: '#16a34a' }}>Advance Paid Deduction: -₹{checkoutData.advance_paid_deduction}</p>
                                        <hr style={{ borderColor: '#cbd5e1', margin: '12px 0' }}/>
                                        <p style={{ margin: '6px 0', fontSize: '15px' }}><b>Final Payable Amount: ₹{checkoutData.final_payable_amount}</b></p>

                                        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                                            <button type="button" onClick={() => setIsCheckoutModalOpen(false)} style={{ width: '50%', padding: '10px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Cancel</button>
                                            <button type="button" onClick={handleProcessCheckoutSummary} style={{ width: '50%', padding: '10px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Proceed</button>
                                        </div>
                                    </div>
                                ) : (
                                    <p style={{ textAlign: 'center', padding: '20px' }}>Calculating bill...</p>
                                )}
                            </div>
                        )}

                        {checkoutStep === 2 && (
                            <form onSubmit={handleProcessCheckoutTransaction}>
                                <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '15px' }}>Checkout ID: <b>{checkoutId}</b></p>

                                <div style={{ marginBottom: '15px' }}>
                                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '5px' }}>Payment Mode</label>
                                    <select 
                                        value={checkoutPaymentMode} 
                                        onChange={e => setCheckoutPaymentMode(e.target.value)} 
                                        style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}
                                    >
                                        <option value="cash">Cash Only</option>
                                        <option value="online">Online Only</option>
                                        <option value="both">Both (Split Payment)</option>
                                    </select>
                                </div>

                                {(checkoutPaymentMode === 'cash' || checkoutPaymentMode === 'both') && (
                                    <div style={{ marginBottom: '15px' }}>
                                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '5px' }}>Cash Amount (₹)</label>
                                        <input 
                                            type="number" 
                                            value={checkoutCashAmount} 
                                            onChange={e => setCheckoutCashAmount(e.target.value)} 
                                            placeholder="e.g. 1000.00" 
                                            step="0.01" 
                                            required={checkoutPaymentMode === 'cash' || checkoutPaymentMode === 'both'} 
                                            style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}
                                        />
                                    </div>
                                )}

                                {(checkoutPaymentMode === 'online' || checkoutPaymentMode === 'both') && (
                                    <div style={{ marginBottom: '20px' }}>
                                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '5px' }}>Online Amount (₹)</label>
                                        <input 
                                            type="number" 
                                            value={checkoutOnlineAmount} 
                                            onChange={e => setCheckoutOnlineAmount(e.target.value)} 
                                            placeholder="e.g. 500.00" 
                                            step="0.01" 
                                            required={checkoutPaymentMode === 'online' || checkoutPaymentMode === 'both'} 
                                            style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}
                                        />
                                    </div>
                                )}

                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button type="button" onClick={() => setIsCheckoutModalOpen(false)} style={{ width: '50%', padding: '10px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Cancel</button>
                                    <button type="submit" style={{ width: '50%', padding: '10px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Complete</button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}

            <style>{`
                @media print {
                    body * { visibility: hidden; }
                    div { visibility: visible; }
                    .no-print { display: none !important; }
                }
            `}</style>
        </div>
    );
}