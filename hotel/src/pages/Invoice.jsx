import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { callApi } from '../services/api';

export default function Invoice() {
    const location = useLocation();
    const navigate = useNavigate();
    
    // Check if bookingId was passed via router navigation state and if history exists
    const passedBookingId = location.state?.bookingId || '';
    const [hasHistory, setHasHistory] = useState(false);

    const [bookingIdInput, setBookingIdInput] = useState(passedBookingId);
    const [invoiceData, setInvoiceData] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (window.history.length > 1) {
            setHasHistory(true);
        }
        if (passedBookingId) {
            fetchInvoiceData(passedBookingId);
        }
    }, [passedBookingId]);

    const fetchInvoiceData = async (bId) => {
        setError('');
        setInvoiceData(null);
        setLoading(true);

        const payload = { booking_id: parseInt(bId) };
        const res = await callApi('get_invoice', payload);
        setLoading(false);

        if (res.booking) {
            setInvoiceData(res);
        } else {
            setError(res.error || 'Invoice details not found for this Booking ID.');
        }
    };

    const handleFetchInvoice = (e) => {
        e.preventDefault();
        if (!bookingIdInput) return;
        fetchInvoiceData(bookingIdInput);
    };

    const handlePrint = () => {
        window.print();
    };

    // Calculations for totals and payment history
    const initialAdvance = invoiceData ? parseFloat(invoiceData.booking?.advance_amount || 0) : 0;
    const subsequentPaymentsTotal = invoiceData && invoiceData.payments ? invoiceData.payments.reduce((sum, p) => sum + parseFloat(p.amount), 0) : 0;
    
    // Include checkout transaction portions (cash and online) if available
    const transactionCash = invoiceData && invoiceData.transaction?.cash_amount ? parseFloat(invoiceData.transaction.cash_amount) : 0;
    const transactionOnline = invoiceData && invoiceData.transaction?.online_amount ? parseFloat(invoiceData.transaction.online_amount) : 0;
    const checkoutTransactionsTotal = transactionCash + transactionOnline;

    const totalPaidSoFar = initialAdvance + subsequentPaymentsTotal + checkoutTransactionsTotal;

    const roomCharges = invoiceData ? parseFloat(invoiceData.checkout?.total_room_charges || invoiceData.booking?.room_fare_total || 0) : 0;
    const serviceCharges = invoiceData ? parseFloat(invoiceData.checkout?.total_service_charges || 0) : 0;
    const subtotal = roomCharges + serviceCharges;
    const finalPayable = subtotal - totalPaidSoFar;

    return (
        <div style={{ padding: '20px', maxWidth: '900px', margin: '0 auto', boxSizing: 'border-box' }}>
            {/* Top Navigation Bar with Back Button */}
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                    {hasHistory && (
                        <button onClick={() => navigate(-1)} style={{ padding: '8px 14px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                            &larr; Back
                        </button>
                    )}
                </div>
            </div>

            {/* Search Box - Hidden during print if no passed ID */}
            {!passedBookingId && (
                <div className="no-print" style={{ marginBottom: '20px', background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                    <h3 style={{ margin: '0 0 10px 0', fontSize: '16px', color: 'var(--text-color)' }}>Generate Tax Invoice</h3>
                    <form onSubmit={handleFetchInvoice} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <input 
                            type="number" 
                            value={bookingIdInput} 
                            onChange={e => setBookingIdInput(e.target.value)} 
                            placeholder="Enter Booking ID (e.g. 1)" 
                            required 
                            style={{ flex: 1, minWidth: '200px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '14px' }}
                        />
                        <button type="submit" style={{ padding: '10px 20px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '500', fontSize: '14px' }}>
                            {loading ? 'Loading...' : 'Fetch Invoice'}
                        </button>
                    </form>
                    {error && <p style={{ marginTop: '10px', color: '#ef4444', fontSize: '13px' }}>{error}</p>}
                </div>
            )}

            {loading && <p style={{ textAlign: 'center', padding: '40px' }}>Loading invoice details...</p>}
            {error && passedBookingId && <p style={{ color: '#ef4444', textAlign: 'center', padding: '20px' }}>{error}</p>}

            {/* A4 Printable Invoice Sheet */}
            {invoiceData && (
                <div>
                    <div style={{ marginBottom: '15px', display: 'flex', justifyContent: 'flex-end' }} className="no-print">
                        <button onClick={handlePrint} style={{ padding: '10px 20px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '14px', boxShadow: '0 2px 4px rgba(16, 185, 129, 0.2)' }}>
                            🖨️ Print / Save as PDF (A4)
                        </button>
                    </div>

                    <div className="a4-invoice-sheet" style={{ 
                        width: '100%', 
                        maxWidth: '210mm', 
                        minHeight: '297mm', 
                        padding: '15mm', 
                        margin: '0 auto', 
                        background: '#ffffff', 
                        color: '#1e293b', 
                        boxShadow: '0 10px 25px rgba(0,0,0,0.08)', 
                        borderRadius: '12px',
                        boxSizing: 'border-box',
                        fontFamily: 'Arial, sans-serif'
                    }}>
                        {/* Company Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #e2e8f0', paddingBottom: '20px', marginBottom: '25px', flexWrap: 'wrap', gap: '15px' }}>
                            <div>
                                <h1 style={{ margin: '0 0 5px 0', fontSize: '22px', color: '#0f172a' }}>{invoiceData.company?.company_name || 'Hotel Management System'}</h1>
                                <p style={{ margin: '0', fontSize: '13px', color: '#64748b' }}>{invoiceData.company?.address || 'Hotel Address'}</p>
                                <p style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#64748b' }}>Phone: {invoiceData.company?.phone || 'N/A'} | Email: {invoiceData.company?.email || 'N/A'}</p>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <h2 style={{ margin: '0 0 5px 0', fontSize: '18px', color: '#2563eb', letterSpacing: '0.5px' }}>TAX INVOICE</h2>
                                <p style={{ margin: '0', fontSize: '13px', color: '#334155' }}><b>Booking ID:</b> #{invoiceData.booking?.booking_id}</p>
                                <p style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#334155' }}><b>Date:</b> {new Date().toLocaleDateString()}</p>
                            </div>
                        </div>

                        {/* Guest & Stay Details Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '15px', marginBottom: '25px' }}>
                            <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <h4 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Guest Details</h4>
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Name:</b> {invoiceData.booking?.full_name}</p>
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Phone:</b> {invoiceData.booking?.phone}</p>
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>ID Proof:</b> {invoiceData.booking?.id_proof_type} ({invoiceData.booking?.id_proof_number})</p>
                            </div>
                            <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <h4 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Stay Summary</h4>
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Room No:</b> #{invoiceData.booking?.room_number} ({invoiceData.booking?.room_type})</p>
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Check-in:</b> {invoiceData.booking?.check_in_date}</p>
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Check-out:</b> {invoiceData.booking?.check_out_date}</p>
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Total Nights:</b> {invoiceData.booking?.total_nights}</p>
                            </div>
                        </div>

                        {/* Charges Table */}
                        <div style={{ overflowX: 'auto', marginBottom: '25px' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                                <thead>
                                    <tr style={{ background: '#0f172a', color: 'white' }}>
                                        <th style={{ padding: '12px', textAlign: 'left', borderTopLeftRadius: '6px', borderBottomLeftRadius: '6px' }}>Description</th>
                                        <th style={{ padding: '12px', textAlign: 'center' }}>Nights / Qty</th>
                                        <th style={{ padding: '12px', textAlign: 'right' }}>Rate (₹)</th>
                                        <th style={{ padding: '12px', textAlign: 'right', borderTopRightRadius: '6px', borderBottomRightRadius: '6px' }}>Amount (₹)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                        <td style={{ padding: '12px' }}>Room Fare ({invoiceData.booking?.room_type} - Room #{invoiceData.booking?.room_number})</td>
                                        <td style={{ padding: '12px', textAlign: 'center' }}>{invoiceData.booking?.total_nights} Nights</td>
                                        <td style={{ padding: '12px', textAlign: 'right' }}>₹{invoiceData.booking?.price_per_night}</td>
                                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: '500' }}>₹{invoiceData.booking?.room_fare_total}</td>
                                    </tr>
                                    {invoiceData.services && invoiceData.services.map((serv, index) => (
                                        <tr key={index} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                            <td style={{ padding: '12px' }}>Service: {serv.service_name}</td>
                                            <td style={{ padding: '12px', textAlign: 'center' }}>{serv.quantity}</td>
                                            <td style={{ padding: '12px', textAlign: 'right' }}>₹{(serv.total_service_expense / serv.quantity).toFixed(2)}</td>
                                            <td style={{ padding: '12px', textAlign: 'right', fontWeight: '500' }}>₹{serv.total_service_expense}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Totals Section */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '30px' }}>
                            <div style={{ width: '100%', maxWidth: '300px', fontSize: '13px', background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                                    <span style={{ color: '#64748b' }}>Room Charges:</span>
                                    <span>₹{roomCharges.toFixed(2)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                                    <span style={{ color: '#64748b' }}>Service Charges:</span>
                                    <span>₹{serviceCharges.toFixed(2)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #cbd5e1' }}>
                                    <span><b>Subtotal:</b></span>
                                    <span><b>₹{subtotal.toFixed(2)}</b></span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', color: '#16a34a' }}>
                                    <span>Total Paid So Far:</span>
                                    <span>-₹{totalPaidSoFar.toFixed(2)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: '2px solid #0f172a', fontSize: '15px', marginTop: '4px' }}>
                                    <span><b>Final Payable:</b></span>
                                    <span style={{ color: '#2563eb' }}><b>₹{finalPayable > 0 ? finalPayable.toFixed(2) : '0.00'}</b></span>
                                </div>
                            </div>
                        </div>

                        {/* Payment History Ledger */}
                        <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', marginBottom: '25px', border: '1px solid #e2e8f0' }}>
                            <h4 style={{ margin: '0 0 10px 0', color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Payment History Ledger</h4>
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', color: '#475569' }}>
                                            <th style={{ padding: '6px' }}>Payment Type / Mode</th>
                                            <th style={{ padding: '6px' }}>Date</th>
                                            <th style={{ padding: '6px', textAlign: 'right' }}>Amount (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {initialAdvance > 0 && (
                                            <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                                <td style={{ padding: '8px' }}>Initial Advance ({invoiceData.booking?.advance_payment_mode})</td>
                                                <td style={{ padding: '8px', color: '#64748b' }}>{invoiceData.booking?.created_at || 'At Booking'}</td>
                                                <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold', color: '#16a34a' }}>₹{initialAdvance.toFixed(2)}</td>
                                            </tr>
                                        )}
                                        {invoiceData.payments && invoiceData.payments.map((p, idx) => (
                                            <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                                <td style={{ padding: '8px' }}>Interim Payment ({p.payment_mode})</td>
                                                <td style={{ padding: '8px', color: '#64748b' }}>{p.payment_date}</td>
                                                <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold', color: '#16a34a' }}>₹{parseFloat(p.amount).toFixed(2)}</td>
                                            </tr>
                                        ))}
                                        {invoiceData.transaction && transactionCash > 0 && (
                                            <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                                <td style={{ padding: '8px' }}>Checkout Settlement (cash)</td>
                                                <td style={{ padding: '8px', color: '#64748b' }}>{invoiceData.transaction.transaction_date || 'At Checkout'}</td>
                                                <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold', color: '#16a34a' }}>₹{transactionCash.toFixed(2)}</td>
                                            </tr>
                                        )}
                                        {invoiceData.transaction && transactionOnline > 0 && (
                                            <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                                <td style={{ padding: '8px' }}>Checkout Settlement (online)</td>
                                                <td style={{ padding: '8px', color: '#64748b' }}>{invoiceData.transaction.transaction_date || 'At Checkout'}</td>
                                                <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold', color: '#16a34a' }}>₹{transactionOnline.toFixed(2)}</td>
                                            </tr>
                                        )}
                                        {initialAdvance === 0 && (!invoiceData.payments || invoiceData.payments.length === 0) && (!invoiceData.transaction || checkoutTransactionsTotal === 0) && (
                                            <tr>
                                                <td colSpan="3" style={{ padding: '12px', textAlign: 'center', color: '#64748b' }}>No payments recorded yet.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Payment Status Info */}
                        {invoiceData.transaction && (
                            <div style={{ background: '#f1f5f9', padding: '12px 15px', borderRadius: '8px', fontSize: '12px', marginBottom: '30px', border: '1px solid #cbd5e1' }}>
                                <p style={{ margin: '0' }}><b>Payment Status:</b> Successful ({invoiceData.transaction.payment_mode.toUpperCase()}) | Total Paid: ₹{invoiceData.transaction.total_paid}</p>
                            </div>
                        )}

                        {/* Footer Signatures */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '40px', paddingTop: '20px', borderTop: '1px dashed #cbd5e1', fontSize: '12px', color: '#475569' }}>
                            <div>
                                <p style={{ margin: '0 0 30px 0' }}>Guest Signature</p>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <p style={{ margin: '0 0 5px 0' }}>Authorized Signatory</p>
                                <p style={{ margin: 0 }}><b>{invoiceData.company?.company_name || 'Hotel Management System'}</b></p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Print Media CSS rule to ensure exact A4 page rendering */}
            <style>{`
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    .a4-invoice-sheet, .a4-invoice-sheet * {
                        visibility: visible;
                    }
                    .a4-invoice-sheet {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 210mm !important;
                        min-height: 297mm !important;
                        box-shadow: none !important;
                        margin: 0 !important;
                        padding: 15mm !important;
                        border-radius: 0 !important;
                    }
                    .no-print {
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    );
}