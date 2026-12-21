import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { callApi } from '../services/api';

export default function PaymentHistory() {
    const navigate = useNavigate();
    const [payments, setPayments] = useState([]);
    const [rooms, setRooms] = useState([]);
    const [companyInfo, setCompanyInfo] = useState({ company_name: 'Hotel Management', phone: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [openDropdownId, setOpenDropdownId] = useState(null);
    const dropdownRef = useRef(null);

    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: null
    });

    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [selectedRoom, setSelectedRoom] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchPaymentHistory();
        fetchCompanyDetails();
    }, [fromDate, toDate, selectedRoom]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpenDropdownId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchCompanyDetails = async () => {
        try {
            const res = await callApi('get_company_details', {});
            if (res && (res.company_name || res.name)) {
                setCompanyInfo({
                    company_name: res.company_name || res.name,
                    phone: res.phone || res.mobile || ''
                });
            }
        } catch (err) {
            console.error("Error fetching company details:", err);
        }
    };

    const fetchPaymentHistory = async () => {
        setLoading(true);
        setError('');
        setSuccess('');

        const payload = {
            from_date: fromDate || null,
            to_date: toDate || null,
            room_id: selectedRoom,
            search: searchTerm || null
        };

        const res = await callApi('get_payment_history', payload);

        if (res && res.payments) {
            setPayments(res.payments);
            if (res.rooms) setRooms(res.rooms);
        } else {
            setError(res?.error || 'Failed to fetch payment history.');
        }
        setLoading(false);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchPaymentHistory();
    };

const triggerApiSmsNotification = async (payment) => {
        const rawPhone = payment.phone || payment.customer_phone || payment.mobile || '';
        let cleanPhone = String(rawPhone).replace(/[^0-9]/g, '');

        if (cleanPhone.length === 11 && cleanPhone.startsWith('0')) {
            cleanPhone = cleanPhone.substring(1);
        }

        if (cleanPhone.length === 10) {
            cleanPhone = '91' + cleanPhone;
        }

        if (!cleanPhone || cleanPhone.length !== 12 || !cleanPhone.startsWith('91')) {
            alert(`Invalid phone number format for Booking #${payment.booking_id}. (Found: "${rawPhone}"). Please check the guest phone entry.`);
            return;
        }

        setError('');
        setSuccess('');

        // Dynamically fetch active client code from localStorage (hotel_user session)
        let activeClientCode = 'mpdggnaz_dzitalinfo-hotel-rooms-bookings'; // fallback default
        try {
            const savedUser = localStorage.getItem('hotel_user');
            if (savedUser) {
                const parsed = JSON.parse(savedUser);
                if (parsed.client_code) {
                    activeClientCode = parsed.client_code;
                }
            }
        } catch (err) {
            console.error("Error reading client_code from localStorage:", err);
        }

        const customerMobile = cleanPhone;
        const customerName = encodeURIComponent(payment.full_name || 'Guest');
        const companyName = encodeURIComponent(companyInfo.company_name || 'Hotel Management');
        const companyMobile = companyInfo.phone ? String(companyInfo.phone).replace(/[^0-9]/g, '') : customerMobile;
        
        // --- MULTI-ID SUPPORT LOGIC ---
        // If you want to check if this guest has multiple booking IDs in the payment history list:
        // You can filter all payments belonging to the same phone/guest to bundle their IDs together:
        const relatedPayments = payments.filter(p => (p.phone === payment.phone || p.customer_phone === payment.phone));
        const uniqueBookingIds = [...new Set(relatedPayments.map(p => p.booking_id))];
        const combinedBookingIds = uniqueBookingIds.join(','); // e.g., "105,106,107"

        // Fallback to current payment booking_id if none grouped
        const bookingIdToUse = combinedBookingIds || payment.booking_id;

        // Customer view link incorporating the dynamic client code and multi-booking IDs
        const invoiceUrl = `${window.location.origin}/${activeClientCode}/viewbooking/${bookingIdToUse}?view=customer`;
        const messageText = encodeURIComponent(`Hello ${payment.full_name || 'Guest'}, your payment of ₹${payment.amount} (${payment.payment_type} via ${payment.payment_mode}) has been recorded. View all booking & invoice details here: ${invoiceUrl}`);

        // Backend WhatsApp SMS Gateway API URL with client_code and multi-booking ID parameters appended
        const apiUrl = `https://dzitalinfo-products.com/whatsapp-sms-api/send-sms?customer_mobile=${customerMobile}&customer_name=${customerName}&msg_from=dzitalinfo_test&company_name=${companyName}&company_mobile=${companyMobile}&action=send_room_booking_details&msg=${messageText}&booking_id=${bookingIdToUse}&client_code=${encodeURIComponent(activeClientCode)}`;

        try {
            await fetch(apiUrl, {
                method: 'GET',
                mode: 'no-cors'
            });

            setSuccess(`Payment details WhatsApp API message request sent successfully for Booking(s) #${bookingIdToUse}!`);
        } catch (err) {
            console.error("API Error:", err);
            setError('Failed to trigger WhatsApp SMS notification due to a network error.');
        }
    };

    const confirmDeletePayment = (paymentId, paymentType, bookingId, amount) => {
        setOpenDropdownId(null);
        setConfirmModal({
            isOpen: true,
            title: 'Remove Payment Record',
            message: `Are you sure you want to delete this ${paymentType} of ₹${amount} for Booking #${bookingId}? The booking reservation itself will remain completely untouched.`,
            onConfirm: () => executeDeletePayment(paymentId, paymentType)
        });
    };

    const executeDeletePayment = async (paymentId, paymentType) => {
        setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: null });
        setError('');
        setSuccess('');

        const res = await callApi('delete_payment', { payment_id: paymentId, payment_type: paymentType });

        if (res && res.message) {
            setSuccess('Payment entry removed successfully from ledger.');
            fetchPaymentHistory();
        } else {
            setError(res?.error || 'Failed to remove payment record.');
        }
    };

    const totalCash = payments
        .filter(p => (p.payment_mode || '').toLowerCase() === 'cash')
        .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

    const totalOnline = payments
        .filter(p => (p.payment_mode || '').toLowerCase() === 'online')
        .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

    const totalCollected = totalCash + totalOnline;

    const exportToExcel = () => {
        let csvContent = "data:text/csv;charset=utf-8,Booking ID,Guest Name,Phone,Room No,Payment Type,Mode,Amount (₹),Date\n";
        payments.forEach(p => {
            csvContent += `"${p.booking_id}","${p.full_name}","${p.phone}","${p.room_number}","${p.payment_type}","${p.payment_mode}","${p.amount}","${p.payment_date}"\n`;
        });
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "payment_history.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportToPDF = () => {
        window.print();
    };

    return (
        <div className="payment-history-print-wrapper" style={{ padding: '10px 20px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '15px' }}>
                <div>
                    <h2>Payment History & Ledger</h2>
                    <p className="subtext" style={{ margin: 0 }}>Track and manage individual payment entries without modifying booking details.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }} className="no-print">
                    <button onClick={exportToExcel} style={{ padding: '8px 14px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                        📊 Export Excel
                    </button>
                    <button onClick={exportToPDF} style={{ padding: '8px 14px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                        🖨️ Print / PDF
                    </button>
                </div>
            </div>

            <div className="no-print" style={{ 
                background: 'var(--card-bg)', padding: '15px', borderRadius: '12px', 
                border: '1px solid var(--border-color)', marginBottom: '20px', 
                display: 'flex', gap: '15px', flexWrap: 'wrap', alignItems: 'flex-end', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' 
            }}>
                <div style={{ flex: 1, minWidth: '140px' }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>From Date</label>
                    <input 
                        type="date" 
                        value={fromDate} 
                        onChange={e => setFromDate(e.target.value)} 
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }}
                    />
                </div>
                <div style={{ flex: 1, minWidth: '140px' }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>To Date</label>
                    <input 
                        type="date" 
                        value={toDate} 
                        onChange={e => setToDate(e.target.value)} 
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }}
                    />
                </div>
                <div style={{ flex: 1, minWidth: '140px' }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Room Filter</label>
                    <select 
                        value={selectedRoom} 
                        onChange={e => setSelectedRoom(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }}
                    >
                        <option value="all">All Rooms</option>
                        {rooms.map(r => (
                            <option key={r.room_id} value={r.room_id}>Room #{r.room_number}</option>
                        ))}
                    </select>
                </div>
                <div style={{ flex: 1.5, minWidth: '200px' }}>
                    <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '6px' }}>
                        <div style={{ flex: 1 }}>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Search Guest / Booking ID</label>
                            <input 
                                type="text" 
                                placeholder="Name, phone, ID..." 
                                value={searchTerm} 
                                onChange={e => setSearchTerm(e.target.value)}
                                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }}
                            />
                        </div>
                        <button type="submit" style={{ alignSelf: 'flex-end', padding: '8px 14px', backgroundColor: 'var(--primary-color)', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                            Search
                        </button>
                    </form>
                </div>
            </div>

            {error && <p className="error-msg" style={{ background: '#fee2e2', color: '#991b1b', padding: '10px', borderRadius: '6px', marginBottom: '15px' }}>{error}</p>}
            {success && <p className="success-msg" style={{ background: '#dcfce7', color: '#166534', padding: '10px', borderRadius: '6px', marginBottom: '15px' }}>{success}</p>}

            <div style={{ display: 'flex', gap: '15px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <div style={{ background: 'var(--card-bg)', padding: '15px 20px', borderRadius: '10px', border: '1px solid var(--border-color)', flex: 1, minWidth: '200px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Cash Collected</span>
                    <h3 style={{ margin: '5px 0 0 0', color: '#16a34a', fontSize: '20px' }}>₹{totalCash.toFixed(2)}</h3>
                </div>
                <div style={{ background: 'var(--card-bg)', padding: '15px 20px', borderRadius: '10px', border: '1px solid var(--border-color)', flex: 1, minWidth: '200px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Online Collected</span>
                    <h3 style={{ margin: '5px 0 0 0', color: '#2563eb', fontSize: '20px' }}>₹{totalOnline.toFixed(2)}</h3>
                </div>
                <div style={{ background: 'var(--card-bg)', padding: '15px 20px', borderRadius: '10px', border: '1px solid var(--border-color)', flex: 1, minWidth: '200px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Total Collection ({payments.length} txns)</span>
                    <h3 style={{ margin: '5px 0 0 0', color: 'var(--text-color)', fontSize: '20px' }}>₹{totalCollected.toFixed(2)}</h3>
                </div>
            </div>

            <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                {loading ? (
                    <p style={{ textAlign: 'center', padding: '30px', opacity: 0.7 }}>Loading payment history...</p>
                ) : (
                    <div style={{ overflowX: 'auto', minHeight: '300px' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                            <thead>
                                <tr style={{ background: 'var(--header-bg)', color: 'var(--header-text)' }}>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Booking ID</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Guest Name</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Phone</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Room</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Payment Type</th>
                                    <th style={{ padding: '12px', textAlign: 'center' }}>Mode</th>
                                    <th style={{ padding: '12px', textAlign: 'right' }}>Amount</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Date & Time</th>
                                    <th style={{ padding: '12px', textAlign: 'center' }} className="no-print">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payments.length === 0 ? (
                                    <tr>
                                        <td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>No payments found matching criteria.</td>
                                    </tr>
                                ) : (
                                    payments.map((p, idx) => (
                                        <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                            <td style={{ padding: '12px', fontWeight: 'bold' }}>#{p.booking_id}</td>
                                            <td style={{ padding: '12px' }}>{p.full_name}</td>
                                            <td style={{ padding: '12px' }}>{p.phone}</td>
                                            <td style={{ padding: '12px' }}>#{p.room_number} ({p.room_type})</td>
                                            <td style={{ padding: '12px' }}>
                                                <span style={{ 
                                                    padding: '3px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '500',
                                                    background: p.payment_type === 'Initial Advance' ? '#dbeafe' : p.payment_type === 'Checkout Settlement' ? '#dcfce7' : '#fef3c7',
                                                    color: p.payment_type === 'Initial Advance' ? '#1e40af' : p.payment_type === 'Checkout Settlement' ? '#166534' : '#92400e'
                                                }}>
                                                    {p.payment_type}
                                                </span>
                                            </td>
                                            <td style={{ padding: '12px', textAlign: 'center', textTransform: 'uppercase', fontSize: '11px', fontWeight: 'bold' }}>{p.payment_mode}</td>
                                            <td style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold', color: '#16a34a' }}>₹{parseFloat(p.amount).toFixed(2)}</td>
                                            <td style={{ padding: '12px', fontSize: '12px', opacity: 0.85 }}>{p.payment_date}</td>
                                            <td style={{ padding: '12px', textAlign: 'center', position: 'relative' }} className="no-print">
                                                <div style={{ display: 'inline-block', position: 'relative' }} ref={openDropdownId === idx ? dropdownRef : null}>
                                                    <button 
                                                        onClick={() => setOpenDropdownId(openDropdownId === idx ? null : idx)}
                                                        style={{ 
                                                            background: 'var(--primary-color, #3b82f6)', 
                                                            color: '#fff', 
                                                            border: 'none', 
                                                            padding: '6px 12px', 
                                                            borderRadius: '6px', 
                                                            cursor: 'pointer', 
                                                            fontSize: '12px', 
                                                            fontWeight: '600',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '4px'
                                                        }}
                                                    >
                                                        Actions ▼
                                                    </button>

                                                    {openDropdownId === idx && (
                                                        <div style={{
                                                            position: 'absolute',
                                                            right: '20px',
                                                            top: '45px',
                                                            backgroundColor: '#ffffff',
                                                            border: '1px solid #cbd5e1',
                                                            borderRadius: '8px',
                                                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)',
                                                            zIndex: 100,
                                                            minWidth: '160px',
                                                            textAlign: 'left',
                                                            overflow: 'hidden',
                                                            padding: '4px 0'
                                                        }}>
                                                            <button 
                                                                onClick={() => { setOpenDropdownId(null); navigate(`/viewbooking/${p.booking_id}`); }}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                👁️ View Details
                                                            </button>
                                                            <button 
                                                                onClick={() => { setOpenDropdownId(null); navigate(`/invoice`, { state: { bookingId: p.booking_id } }); }}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#10b981', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                🖨️ Print Invoice
                                                            </button>
                                                            <button 
                                                                onClick={() => { setOpenDropdownId(null); triggerApiSmsNotification(p); }}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                📤 whatsapp share link
                                                            </button>
                                                            <button 
                                                                onClick={() => confirmDeletePayment(p.payment_id, p.payment_type, p.booking_id, p.amount)}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                🗑️ Remove Payment
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {confirmModal.isOpen && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: '#ffffff', padding: '25px', borderRadius: '12px', width: '100%', maxWidth: '380px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', color: '#000' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '10px', color: '#1e293b' }}>{confirmModal.title}</h3>
                        <p style={{ fontSize: '13px', color: '#475569', marginBottom: '20px', lineHeight: '1.5' }}>{confirmModal.message}</p>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button 
                                type="button" 
                                onClick={() => setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: null })} 
                                style={{ flex: 1, padding: '10px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}
                            >
                                Cancel
                            </button>
                            <button 
                                type="button" 
                                onClick={confirmModal.onConfirm} 
                                style={{ flex: 1, padding: '10px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}
                            >
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style>{`
                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 10mm;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    aside, header, nav, .sidebar, .top-header, .navbar, .no-print {
                        display: none !important;
                    }

                    .payment-history-print-wrapper,
                    .payment-history-print-wrapper * {
                        visibility: visible !important;
                    }

                    html, body {
                        background: #ffffff !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        width: 100% !important;
                        height: auto !important;
                        overflow: visible !important;
                    }

                    .payment-history-print-wrapper {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    table {
                        width: 100% !important;
                        min-width: 0 !important;
                        border-collapse: collapse !important;
                        font-size: 11px !important;
                    }

                    th, td {
                        border: 1px solid #cbd5e1 !important;
                        padding: 8px !important;
                        color: #000000 !important;
                    }
                }
            `}</style>
        </div>
    );
}