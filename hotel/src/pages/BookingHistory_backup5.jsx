import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { callApi } from '../services/api';

export default function BookingHistory() {
    const navigate = useNavigate();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Robust Role Detection (Checks direct keys & JSON objects in localStorage)
    const getUserRole = () => {
        try {
            const directRole = localStorage.getItem('role') || localStorage.getItem('user_role') || sessionStorage.getItem('role');
            if (directRole) return directRole;

            const userObjKeys = ['user', 'userInfo', 'admin', 'logged_in_user', 'auth'];
            for (let key of userObjKeys) {
                const val = localStorage.getItem(key);
                if (val) {
                    const parsed = JSON.parse(val);
                    if (parsed && parsed.role) return parsed.role;
                }
            }
        } catch (e) {
            console.error("Error reading role:", e);
        }
        return 'manager';
    };

    const userRole = getUserRole();
    const isSuperAdmin = userRole.toLowerCase().includes('super') || 
                         userRole.toLowerCase().includes('admin') || 
                         userRole.toLowerCase().includes('manager');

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
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchBookings();
    }, [fromDate, toDate, statusFilter]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpenDropdownId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchBookings = async () => {
        setLoading(true);
        setError('');
        setSuccess('');

        const payload = {
            from_date: fromDate || null,
            to_date: toDate || null,
            status: statusFilter,
            search: searchTerm || null
        };

        const res = await callApi('get_booking_history', payload);

        if (res && res.bookings) {
            setBookings(res.bookings);
        } else {
            setError(res?.error || 'Failed to fetch booking history.');
        }
        setLoading(false);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchBookings();
    };

    const confirmCancelBooking = (bookingId) => {
        setOpenDropdownId(null);
        setConfirmModal({
            isOpen: true,
            title: 'Cancel Booking',
            message: `Are you sure you want to cancel Booking #${bookingId}?`,
            onConfirm: () => executeCancelBooking(bookingId)
        });
    };

    const executeCancelBooking = async (bookingId) => {
        setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: null });
        setError('');
        setSuccess('');

        const res = await callApi('cancel_booking', { booking_id: bookingId });

        if (res && (res.message || res.booking_id)) {
            setSuccess(`Booking #${bookingId} cancelled successfully!`);
            fetchBookings();
        } else {
            setError(res?.error || 'Failed to cancel booking.');
        }
    };

    const confirmDeleteBooking = (bookingId) => {
        setOpenDropdownId(null);
        setConfirmModal({
            isOpen: true,
            title: 'Delete Booking Record',
            message: `Are you sure you want to permanently delete Booking #${bookingId}?`,
            onConfirm: () => executeDeleteBooking(bookingId)
        });
    };

    const executeDeleteBooking = async (bookingId) => {
        setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: null });
        setError('');
        setSuccess('');

        const res = await callApi('delete_booking', { booking_id: bookingId });

        if (res && res.message) {
            setSuccess(`Booking #${bookingId} deleted successfully!`);
            fetchBookings();
        } else {
            setError(res?.error || 'Failed to delete booking.');
        }
    };

    const exportToExcel = () => {
        let csvContent = "data:text/csv;charset=utf-8,Booking ID,Guest Name,Phone,Room No,Check-in,Check-out,Status,Total Fare (₹)\n";
        bookings.forEach(b => {
            csvContent += `"${b.booking_id}","${b.full_name}","${b.phone}","${b.room_number}","${b.check_in_date}","${b.check_out_date}","${b.booking_status}","${b.room_fare_total}"\n`;
        });
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "booking_history.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportToPDF = () => {
        window.print();
    };

    return (
        <div className="booking-history-print-wrapper" style={{ padding: '10px 20px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '15px' }}>
                <div>
                    <h2>Booking History & Management</h2>
                    <p className="subtext" style={{ margin: 0 }}>Filter, search, track, cancel, or delete guest reservations.</p>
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

            {/* Filter & Search Toolbar */}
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
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Status</label>
                    <select 
                        value={statusFilter} 
                        onChange={e => setStatusFilter(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }}
                    >
                        <option value="all">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="checked_in">Checked In</option>
                        <option value="checked_out">Checked Out</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>
                <div style={{ flex: 1.5, minWidth: '200px' }}>
                    <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '6px' }}>
                        <div style={{ flex: 1 }}>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Search Guest/Room</label>
                            <input 
                                type="text" 
                                placeholder="Name, phone, room #..." 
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

            {/* Bookings Table Card */}
            <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                {loading ? (
                    <p style={{ textAlign: 'center', padding: '30px', opacity: 0.7 }}>Loading booking history...</p>
                ) : (
                    <div style={{ overflowX: 'auto', minHeight: '300px' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '950px' }}>
                            <thead>
                                <tr style={{ background: 'var(--header-bg)', color: 'var(--header-text)' }}>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>ID</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Guest Name</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Phone</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Room</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Check-in</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Check-out</th>
                                    <th style={{ padding: '12px', textAlign: 'center' }}>Status</th>
                                    <th style={{ padding: '12px', textAlign: 'right' }}>Total Fare</th>
                                    <th style={{ padding: '12px', textAlign: 'center' }} className="no-print">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bookings.length === 0 ? (
                                    <tr>
                                        <td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>No bookings found matching criteria.</td>
                                    </tr>
                                ) : (
                                    bookings.map(b => (
                                        <tr key={b.booking_id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                            <td style={{ padding: '12px', fontWeight: 'bold' }}>#{b.booking_id}</td>
                                            <td style={{ padding: '12px' }}>{b.full_name}</td>
                                            <td style={{ padding: '12px' }}>{b.phone}</td>
                                            <td style={{ padding: '12px' }}>#{b.room_number} ({b.room_type})</td>
                                            <td style={{ padding: '12px' }}>{b.check_in_date}</td>
                                            <td style={{ padding: '12px' }}>{b.check_out_date}</td>
                                            <td style={{ padding: '12px', textAlign: 'center' }}>
                                                <span style={{ 
                                                    padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: '500',
                                                    background: b.booking_status === 'confirmed' ? '#dbeafe' : b.booking_status === 'checked_in' ? '#dcfce7' : b.booking_status === 'cancelled' ? '#fee2e2' : '#f1f5f9',
                                                    color: b.booking_status === 'confirmed' ? '#1e40af' : b.booking_status === 'checked_in' ? '#166534' : b.booking_status === 'cancelled' ? '#991b1b' : '#334155'
                                                }}>
                                                    {b.booking_status}
                                                </span>
                                            </td>
                                            <td style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold' }}>₹{b.room_fare_total}</td>
                                            <td style={{ padding: '12px', textAlign: 'center', position: 'relative' }} className="no-print">
                                                <div style={{ display: 'inline-block' }} ref={openDropdownId === b.booking_id ? dropdownRef : null}>
                                                    <button 
                                                        onClick={() => setOpenDropdownId(openDropdownId === b.booking_id ? null : b.booking_id)}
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

                                                    {openDropdownId === b.booking_id && (
                                                        <div style={{
                                                            position: 'absolute',
                                                            right: '20px',
                                                            top: '45px',
                                                            backgroundColor: '#ffffff',
                                                            border: '1px solid #cbd5e1',
                                                            borderRadius: '8px',
                                                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                                                            zIndex: 100,
                                                            minWidth: '170px',
                                                            textAlign: 'left',
                                                            overflow: 'hidden',
                                                            padding: '4px 0'
                                                        }}>
                                                            <button 
                                                                onClick={() => { setOpenDropdownId(null); navigate(`/viewbooking/${b.booking_id}`); }}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                👁️ View Details
                                                            </button>

                                                            <button 
                                                                onClick={() => { 
                                                                    setOpenDropdownId(null); 
                                                                    navigate('/bookings', { 
                                                                        state: { 
                                                                            editMode: true, 
                                                                            bookingId: b.booking_id,
                                                                            bookingData: b 
                                                                        } 
                                                                    }); 
                                                                }}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#2563eb', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                ✏️ Edit Booking
                                                            </button>

                                                            <button 
                                                                onClick={async () => { 
                                                                    setOpenDropdownId(null); 
                                                                    
                                                                    if (b.transaction_id) {
                                                                        try {
                                                                            const res = await callApi('get_bookings_by_transaction', { transaction_id: b.transaction_id });
                                                                            if (res && res.booking_ids && res.booking_ids.length > 0) {
                                                                                navigate(`/viewbooking/${res.booking_ids.join(',')}`);
                                                                                return;
                                                                            }
                                                                        } catch (err) {
                                                                            console.error(err);
                                                                        }

                                                                        const groupedIds = bookings
                                                                            .filter(item => String(item.transaction_id) === String(b.transaction_id))
                                                                            .map(item => item.booking_id)
                                                                            .join(',');

                                                                        if (groupedIds) {
                                                                            navigate(`/viewbooking/${groupedIds}`);
                                                                        } else {
                                                                            navigate(`/viewbooking/${b.booking_id}`);
                                                                        }
                                                                    } else {
                                                                        navigate(`/viewbooking/${b.booking_id}`);
                                                                    }
                                                                }}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#8b5cf6', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                💳 View Transaction Bill
                                                            </button>

                                                            <button 
                                                                onClick={() => { setOpenDropdownId(null); navigate(`/invoice`, { state: { bookingId: b.booking_id } }); }}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#10b981', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                🖨️ Print Invoice
                                                            </button>
                                                            
                                                            {b.booking_status !== 'cancelled' && b.booking_status !== 'checked_out' && (
                                                                <button 
                                                                    onClick={() => confirmCancelBooking(b.booking_id)}
                                                                    style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                    onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                                >
                                                                    🚫 Cancel Booking
                                                                </button>
                                                            )}
                                                            
                                                            <button 
                                                                onClick={() => confirmDeleteBooking(b.booking_id)}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                🗑️ Delete Record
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

            {/* Custom Confirmation Popup Modal */}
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
                        size: A4 landscape;
                        margin: 8mm;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    aside, header, nav, .sidebar, .top-header, .navbar, .no-print {
                        display: none !important;
                    }

                    .booking-history-print-wrapper,
                    .booking-history-print-wrapper * {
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

                    .booking-history-print-wrapper div {
                        overflow: visible !important;
                        width: 100% !important;
                        padding: 0 !important;
                        box-shadow: none !important;
                        border: none !important;
                    }

                    table {
                        width: 100% !important;
                        min-width: 0 !important;
                        border-collapse: collapse !important;
                        font-size: 11px !important;
                    }

                    th, td {
                        border: 1px solid #cbd5e1 !important;
                        padding: 8px 10px !important;
                        color: #000000 !important;
                        word-break: normal !important;
                        white-space: nowrap !important;
                    }
                }
            `}</style>
        </div>
    );
}