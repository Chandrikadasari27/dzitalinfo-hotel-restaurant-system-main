import React, { useState, useEffect, useRef } from 'react';
import { callApi } from '../services/api';

export default function Services() {
    const [serviceUsages, setServiceUsages] = useState([]);
    const [filteredUsages, setFilteredUsages] = useState([]);
    const [bookings, setBookings] = useState([]);
    const [servicesList, setServicesList] = useState([]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Filter States
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [searchTerm, setSearchTerm] = useState('');

    // Modal & Form State for Add / Edit
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUsageId, setEditingUsageId] = useState(null);
    const [bookingId, setBookingId] = useState('');
    const [serviceId, setServiceId] = useState('');
    const [quantity, setQuantity] = useState(1);
    
    // Separate Date & Time States
    const [serviceOnlyDate, setServiceOnlyDate] = useState('');
    const [serviceOnlyTime, setServiceOnlyTime] = useState('');

    // Dropdown open state per row
    const [openDropdownId, setOpenDropdownId] = useState(null);
    const dropdownRef = useRef(null);

    // Custom Confirmation Modal for Deletion
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: null
    });

    useEffect(() => {
        fetchServiceUsages();
        fetchDropdownData();
    }, [fromDate, toDate]);

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpenDropdownId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const results = serviceUsages.filter(item => 
            (item.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.service_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            String(item.booking_id || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            String(item.usage_id || '').toLowerCase().includes(searchTerm.toLowerCase())
        );
        setFilteredUsages(results);
    }, [searchTerm, serviceUsages]);

    const setInitialDateAndTime = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');

        setServiceOnlyDate(`${year}-${month}-${day}`);
        setServiceOnlyTime(`${hours}:${minutes}`);
    };

    const fetchServiceUsages = async () => {
        setLoading(true);
        setError('');
        const payload = {
            from_date: fromDate || null,
            to_date: toDate || null,
            search: searchTerm || null
        };
        const res = await callApi('get_service_usages', payload);
        if (res && res.service_usages) {
            setServiceUsages(res.service_usages);
            setFilteredUsages(res.service_usages);
        } else {
            setServiceUsages([]);
            setFilteredUsages([]);
        }
        setLoading(false);
    };

    const fetchDropdownData = async () => {
        const bookingsRes = await callApi('get_booking_history', { status: 'all' });
        const servicesRes = await callApi('get_services', {});

        if (bookingsRes && bookingsRes.bookings) {
            // 🛑 Checkout / Cancel aypoyina bookings ni exclude cheyadaniki filter pettandi
            const activeBookings = bookingsRes.bookings.filter(
                b => b.booking_status !== 'checked_out' && b.booking_status !== 'cancelled'
            );
            setBookings(activeBookings);
        }
        if (servicesRes && servicesRes.services) {
            setServicesList(servicesRes.services);
        } else {
            setServicesList([
                { service_id: 1, service_name: 'Room Cleaning / Housekeeping', service_price: 200 },
                { service_id: 2, service_name: 'Laundry Service', service_price: 150 },
                { service_id: 3, service_name: 'Food & Beverage Delivery', service_price: 500 }
            ]);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchServiceUsages();
    };

    const handleSaveServiceUsage = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (!bookingId || !serviceId) {
            setError('Please select both a booking and a service.');
            return;
        }

        // Combine Date & Time for Database
        const combinedDateTime = serviceOnlyDate && serviceOnlyTime 
            ? `${serviceOnlyDate} ${serviceOnlyTime}:00` 
            : serviceOnlyDate ? `${serviceOnlyDate} 00:00:00` : null;

        const payload = {
            booking_id: parseInt(bookingId),
            service_id: parseInt(serviceId),
            quantity: parseInt(quantity),
            service_date: combinedDateTime
        };

        let actionName = 'add_service_usage';
        if (editingUsageId) {
            actionName = 'update_service_usage';
            payload.usage_id = editingUsageId;
        }

        const res = await callApi(actionName, payload);

        if (res.usage_id || res.message) {
            setSuccess(editingUsageId ? 'Service usage updated successfully!' : `Service allocated successfully! Usage ID: ${res.usage_id}, Total Expense: ₹${res.total_service_expense}`);
            setBookingId('');
            setServiceId('');
            setQuantity(1);
            setEditingUsageId(null);
            setIsModalOpen(false);
            fetchServiceUsages();
        } else {
            setError(res.error || 'Failed to save service usage.');
        }
    };

    const handleEdit = (item) => {
        setOpenDropdownId(null);
        setEditingUsageId(item.usage_id);
        setBookingId(item.booking_id);
        setServiceId(item.service_id);
        setQuantity(item.quantity);

        if (item.usage_time) {
            const parts = item.usage_time.split(' ');
            setServiceOnlyDate(parts[0] || '');
            setServiceOnlyTime(parts[1] ? parts[1].substring(0, 5) : '12:00');
        } else {
            setInitialDateAndTime();
        }

        setIsModalOpen(true);
    };

    const confirmDelete = (usageId) => {
        setOpenDropdownId(null);
        setConfirmModal({
            isOpen: true,
            title: 'Delete Service Usage',
            message: `Are you sure you want to delete Service Usage #${usageId}?`,
            onConfirm: () => handleDelete(usageId)
        });
    };

    const handleDelete = async (usageId) => {
        setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: null });
        setError('');
        setSuccess('');

        const res = await callApi('delete_service_usage', { usage_id: usageId });
        if (res && res.message) {
            setSuccess('Service usage deleted successfully!');
            fetchServiceUsages();
        } else {
            setError(res?.error || 'Failed to delete service usage.');
        }
    };

    const exportToExcel = () => {
        let csvContent = "data:text/csv;charset=utf-8,Usage ID,Booking ID,Guest Name,Room No,Service Name,Date & Time,Quantity,Total Expense (₹)\n";
        filteredUsages.forEach(u => {
            csvContent += `"${u.usage_id}","${u.booking_id}","${u.full_name || ''}","${u.room_number || ''}","${u.service_name || ''}","${u.usage_time || ''}","${u.quantity}","${u.total_service_expense}"\n`;
        });
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "service_usages.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportToPDF = () => {
        window.print();
    };

    return (
    <div className="services-print-wrapper" style={{ padding: '10px 20px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '15px' }}>
                <div>
                    <h2>Service Usages Management</h2>
                    <p className="subtext" style={{ margin: 0 }}>Allocate, filter, search, edit, and track additional services for guest bookings.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }} className="no-print">
                    <button onClick={() => { setEditingUsageId(null); setBookingId(''); setServiceId(''); setQuantity(1); setInitialDateAndTime(); setIsModalOpen(true); }} style={{ padding: '8px 16px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                        + Allocate New Service
                    </button>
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
                <div style={{ flex: 1.5, minWidth: '200px' }}>
                    <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '6px' }}>
                        <div style={{ flex: 1 }}>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Search Guest / Service</label>
                            <input 
                                type="text" 
                                placeholder="Guest name, service, booking ID..." 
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

            {/* Service Usages Table Card */}
            <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                {loading ? (
                    <p style={{ textAlign: 'center', padding: '30px', opacity: 0.7 }}>Loading service usages...</p>
                ) : (
                    <div style={{ overflowX: 'auto', minHeight: '300px' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '0' }}>
                            <thead>
                                <tr style={{ background: 'var(--header-bg)', color: 'var(--header-text)' }}>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Usage ID</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Booking ID</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Guest Name</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Room</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Service Name</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Date & Time</th>
                                    <th style={{ padding: '12px', textAlign: 'center' }}>Quantity</th>
                                    <th style={{ padding: '12px', textAlign: 'right' }}>Total Expense</th>
                                    <th style={{ padding: '12px', textAlign: 'center' }} className="no-print">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredUsages.length === 0 ? (
                                    <tr>
                                        <td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>No service usages found matching criteria.</td>
                                    </tr>
                                ) : (
                                    filteredUsages.map((u, idx) => (
                                        <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                            <td style={{ padding: '12px', fontWeight: 'bold' }}>#{u.usage_id}</td>
                                            <td style={{ padding: '12px' }}>#{u.booking_id}</td>
                                            <td style={{ padding: '12px' }}>{u.full_name || 'N/A'}</td>
                                            <td style={{ padding: '12px' }}>{u.room_number ? `#${u.room_number}` : 'N/A'}</td>
                                            <td style={{ padding: '12px' }}>{u.service_name || `Service #${u.service_id}`}</td>
                                            <td style={{ padding: '12px', whiteSpace: 'nowrap' }}>{u.usage_time || 'N/A'}</td>
                                            <td style={{ padding: '12px', textAlign: 'center', fontWeight: 'bold' }}>{u.quantity}</td>
                                            <td style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold', color: '#16a34a' }}>₹{parseFloat(u.total_service_expense || 0).toFixed(2)}</td>
                                            <td style={{ padding: '12px', textAlign: 'center', position: 'relative' }} className="no-print">
                                                <div style={{ display: 'inline-block' }} ref={openDropdownId === idx ? dropdownRef : null}>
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
                                                            minWidth: '130px',
                                                            textAlign: 'left',
                                                            overflow: 'hidden',
                                                            padding: '4px 0'
                                                        }}>
                                                            <button 
                                                                onClick={() => handleEdit(u)}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#3b82f6', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                ✏️ Edit
                                                            </button>
                                                            <button 
                                                                onClick={() => confirmDelete(u.usage_id)}
                                                                style={{ width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '12px', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                            >
                                                                🗑️ Delete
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

            {/* Add / Edit Modal */}
            {isModalOpen && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: 'var(--card-bg)', padding: '25px', borderRadius: '12px', width: '100%', maxWidth: '450px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', color: 'var(--text-color)' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '15px' }}>{editingUsageId ? 'Edit Service Usage' : 'Allocate New Service'}</h3>
                        
                        <form onSubmit={handleSaveServiceUsage}>
                            <div className="form-group" style={{ marginBottom: '15px' }}>
                                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Select Booking</label>
                                <select 
                                    value={bookingId} 
                                    onChange={e => setBookingId(e.target.value)} 
                                    required 
                                    style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }}
                                >
                                    <option value="">-- Choose Guest Booking --</option>
                                    {bookings.map(b => (
                                        <option key={b.booking_id} value={b.booking_id}>
                                            ID #{b.booking_id} - {b.full_name} (Room #{b.room_number})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group" style={{ marginBottom: '15px' }}>
                                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Select Service</label>
                                <select 
                                    value={serviceId} 
                                    onChange={e => setServiceId(e.target.value)} 
                                    required 
                                    style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }}
                                >
                                    <option value="">-- Choose Hotel Service --</option>
                                    {servicesList.map(s => (
                                        <option key={s.service_id} value={s.service_id}>
                                            {s.service_name} (₹{s.service_price})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Separated Date & Time Selection Inputs */}
                            <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                                <div style={{ flex: 1 }}>
                                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Date</label>
                                    <input 
                                        type="date" 
                                        value={serviceOnlyDate} 
                                        onChange={e => setServiceOnlyDate(e.target.value)} 
                                        required 
                                        style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }}
                                    />
                                </div>
                                <div style={{ flex: 1 }}>
                                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Time</label>
                                    <input 
                                        type="time" 
                                        value={serviceOnlyTime} 
                                        onChange={e => setServiceOnlyTime(e.target.value)} 
                                        required 
                                        style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }}
                                    />
                                </div>
                            </div>

                            <div className="form-group" style={{ marginBottom: '20px' }}>
                                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Quantity</label>
                                <input 
                                    type="number" 
                                    value={quantity} 
                                    onChange={e => setQuantity(e.target.value)} 
                                    min="1"
                                    required 
                                    style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }}
                                />
                            </div>

                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button type="button" onClick={() => setIsModalOpen(false)} style={{ flex: 1, padding: '10px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>
                                    Cancel
                                </button>
                                <button type="submit" style={{ flex: 1, padding: '10px', backgroundColor: 'var(--primary-color)', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>
                                    {editingUsageId ? 'Update Service' : 'Allocate Service'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Custom Confirmation Modal */}
            {confirmModal.isOpen && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: 'var(--card-bg)', padding: '25px', borderRadius: '12px', width: '100%', maxWidth: '380px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', color: 'var(--text-color)' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '10px' }}>{confirmModal.title}</h3>
                        <p style={{ fontSize: '13px', opacity: 0.8, marginBottom: '20px', lineHeight: '1.5' }}>{confirmModal.message}</p>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button 
                                type="button" 
                                onClick={() => setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: null })} 
                                style={{ flex: 1, padding: '10px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}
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
                        size: A4 landscape; /* Landscape mode prevents table clipping on the right */
                        margin: 8mm;
                    }

                    /* Hide default screen elements */
                    body * {
                        visibility: hidden !important;
                    }

                    /* Hide Sidebar, Header, Navigation bar, and action buttons */
                    aside, header, nav, .sidebar, .top-header, .navbar, .no-print {
                        display: none !important;
                    }

                    /* Make only the services print wrapper and its children visible */
                    .services-print-wrapper,
                    .services-print-wrapper * {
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

                    /* Position printable container neatly at the top-left */
                    .services-print-wrapper {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    .services-print-wrapper div {
                        overflow: visible !important;
                        width: 100% !important;
                        padding: 0 !important;
                        box-shadow: none !important;
                        border: none !important;
                    }

                    /* Table layout for professional printing */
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