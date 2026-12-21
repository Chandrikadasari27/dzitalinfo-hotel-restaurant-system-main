import React, { useState, useEffect } from 'react';
import { callApi } from '../services/api';

export default function RoomsInventory() {
    const [rooms, setRooms] = useState([]);
    const [filteredRooms, setFilteredRooms] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Form & Modal states
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [roomNumber, setRoomNumber] = useState('');
	const [roomType, setRoomType] = useState('Premium');
    const [pricePerNight, setPricePerNight] = useState('');
    const [editingRoomId, setEditingRoomId] = useState(null);

    // Delete Modal state
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [roomToDelete, setRoomToDelete] = useState(null);

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchRooms();
    }, []);

    useEffect(() => {
        if (!rooms || rooms.length === 0) {
            setFilteredRooms([]);
            return;
        }

        const results = rooms.filter(room => {
            const roomNum = room.room_number ? String(room.room_number).toLowerCase() : '';
            const roomTypeStr = room.room_type ? String(room.room_type).toLowerCase() : '';
            const roomStatus = room.status ? String(room.status).toLowerCase() : '';
            const term = searchTerm.toLowerCase();

            return roomNum.includes(term) || roomTypeStr.includes(term) || roomStatus.includes(term);
        });
        setFilteredRooms(results);
    }, [searchTerm, rooms]);

    const fetchRooms = async () => {
        setLoading(true);
        setError('');
        console.log("--- FETCHING ROOMS INVENTORY ---");
        const res = await callApi('get_rooms');
        console.log("Response received:", res);
        
        if (res && res.rooms) {
            setRooms(res.rooms);
            setFilteredRooms(res.rooms);
        } else {
            setError(res?.error || 'Failed to fetch rooms.');
            setRooms([]);
            setFilteredRooms([]);
        }
        setLoading(false);
    };

    const handleSaveRoom = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const payload = {
            room_number: roomNumber,
            room_type: roomType,
            price_per_night: parseFloat(pricePerNight)
        };

        let actionName = 'create_room';
        if (editingRoomId) {
            actionName = 'update_room';
            payload.room_id = editingRoomId;
        }

        console.log(`--- API REQUEST: ${actionName} ---`);
        console.log("Payload:", payload);

        const res = await callApi(actionName, payload);
        console.log("Response:", res);

        if (res && (res.room_id || res.message)) {
            const msg = editingRoomId ? `Room ${roomNumber} updated successfully!` : `Room ${roomNumber} created successfully!`;
            setSuccess(msg);
            
            setRoomNumber('');
            setPricePerNight('');
            setEditingRoomId(null);
            setIsModalOpen(false);
            fetchRooms();
        } else {
            const err = res?.error || 'Failed to save room.';
            setError(err);
            window.alert(`Error: ${err}`);
        }
    };

    const handleEdit = (room) => {
        setEditingRoomId(room.room_id);
        setRoomNumber(room.room_number);
        setRoomType(room.room_type);
        setPricePerNight(room.price_per_night);
        setIsModalOpen(true);
    };

    const openDeleteModal = (room) => {
        setRoomToDelete(room);
        setIsDeleteModalOpen(true);
    };

    const confirmDelete = async () => {
        if (!roomToDelete) return;

        const payload = { room_id: roomToDelete.room_id };
        console.log("--- API REQUEST: delete_room ---", payload);
        const res = await callApi('delete_room', payload);

        if (res && res.message) {
            const msg = `Room ${roomToDelete.room_number} deleted successfully!`;
            setSuccess(msg);
            setIsDeleteModalOpen(false);
            setRoomToDelete(null);
            fetchRooms();
        } else {
            const err = res?.error || "Failed to delete room.";
            setError(err);
            setIsDeleteModalOpen(false);
        }
    };

    const handleToggleStatus = async (room) => {
        const newStatus = room.status === 'inactive' ? 'available' : 'inactive';
        const payload = { room_id: room.room_id, status: newStatus };

        console.log("--- API REQUEST: update_room_status ---", payload);
        const res = await callApi('update_room_status', payload);

        if (res && res.message) {
            fetchRooms();
        } else {
            setError(res?.error || "Failed to update room status.");
        }
    };

    // Export to Excel (CSV Format)
    const exportToExcel = () => {
        let csvContent = "data:text/csv;charset=utf-8,Room Number,Room Type,Price Per Night (₹),Status\n";
        filteredRooms.forEach(room => {
            const displayStatus = room.status === 'occupied' ? 'Occupied' : room.status === 'available' ? 'Available' : room.status;
            csvContent += `"${room.room_number}","${room.room_type}","${room.price_per_night}","${displayStatus}"\n`;
        });
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "rooms_inventory.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Export to PDF / Print A4 format
    const exportToPDF = () => {
        window.print();
    };

    return (
        <div className="rooms-container" style={{ padding: '10px 20px', width: '100%', boxSizing: 'border-box' }}>
            {/* Header Toolbar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '15px' }}>
                <div>
                    <h2>Rooms Inventory Management</h2>
                    <p className="subtext" style={{ margin: 0 }}>Manage hotel rooms, types, rates, and availability statuses.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }} className="no-print">
                    <button onClick={() => { setEditingRoomId(null); setRoomNumber(''); setPricePerNight(''); setIsModalOpen(true); }} style={{ padding: '8px 16px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                        + Add New Room
                    </button>
                    <button onClick={exportToExcel} style={{ padding: '8px 14px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                        📊 Export Excel
                    </button>
                    <button onClick={exportToPDF} style={{ padding: '8px 14px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                        🖨️ Print / PDF
                    </button>
                </div>
            </div>

            {error && <p className="error-msg">{error}</p>}
            {success && <p className="success-msg" style={{ color: '#22c55e', fontSize: '13px', marginBottom: '10px' }}>{success}</p>}

            {/* Modal Popup Form for Add / Edit */}
            {isModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    zIndex: 1000
                }}>
                    <form onSubmit={handleSaveRoom} style={{ background: 'var(--card-bg)', padding: '25px', borderRadius: '12px', border: '1px solid var(--border-color)', width: '100%', maxWidth: '400px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '20px' }}>{editingRoomId ? 'Edit Room' : 'Add New Room'}</h3>
                        
                        <div className="form-group" style={{ marginBottom: '15px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Room Number</label>
                            <input 
                                type="text" 
                                value={roomNumber} 
                                onChange={e => setRoomNumber(e.target.value)} 
                                placeholder="e.g. 101" 
                                required 
                                style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px' }}
                            />
                        </div>

                        <div className="form-group" style={{ marginBottom: '15px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Room Type</label>
                            <select 
                                value={roomType} 
                                onChange={e => setRoomType(e.target.value)} 
                                style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px' }}
                            >
                                <option value="Premium">Premium</option>
                                <option value="Executive">Executive</option>
                                <option value="Suit">Suit</option>
                            </select>
                        </div>

                        <div className="form-group" style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Price Per Night (₹)</label>
                            <input 
                                type="number" 
                                value={pricePerNight} 
                                onChange={e => setPricePerNight(e.target.value)} 
                                placeholder="e.g. 1500.00" 
                                step="0.01" 
                                required 
                                style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px' }}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button type="button" onClick={() => setIsModalOpen(false)} style={{ width: '50%', padding: '10px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                            <button type="submit" style={{ width: '50%', padding: '10px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>
                                {editingRoomId ? 'Update' : 'Create'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal Popup Confirmation for Delete */}
            {isDeleteModalOpen && roomToDelete && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    zIndex: 1000
                }}>
                    <div style={{ background: 'var(--card-bg)', padding: '25px', borderRadius: '12px', border: '1px solid var(--border-color)', width: '100%', maxWidth: '380px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', textAlign: 'center' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '10px', color: '#ef4444' }}>Delete Room</h3>
                        <p style={{ fontSize: '14px', marginBottom: '20px', color: 'var(--text-color)' }}>
                            Are you sure you want to delete Room <b>#{roomToDelete.room_number}</b>? This action cannot be undone.
                        </p>
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                            <button type="button" onClick={() => setIsDeleteModalOpen(false)} style={{ width: '50%', padding: '10px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                            <button type="button" onClick={confirmDelete} style={{ width: '50%', padding: '10px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>
                                Confirm Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Existing Rooms Full Width Table Card */}
            <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', width: '100%', boxSizing: 'border-box' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', flexWrap: 'wrap', gap: '10px' }}>
                    <h3 style={{ margin: 0 }}>Existing Rooms Inventory ({filteredRooms.length})</h3>
                    <input 
                        type="text" 
                        placeholder="Search rooms..." 
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px', width: '220px' }}
                    />
                </div>

                {loading ? (
                    <p style={{ textAlign: 'center', padding: '30px', opacity: 0.7 }}>Loading rooms inventory...</p>
                ) : (
                    <div style={{ overflowX: 'auto', width: '100%' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '700px' }}>
                            <thead>
                                <tr style={{ background: 'var(--header-bg)', color: 'var(--header-text)' }}>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Room #</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Type</th>
                                    <th style={{ padding: '12px', textAlign: 'right' }}>Price (₹)</th>
                                    <th style={{ padding: '12px', textAlign: 'center' }}>Status</th>
                                    <th style={{ padding: '12px', textAlign: 'center' }} className="no-print">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRooms.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>No rooms found matching search.</td>
                                    </tr>
                                ) : (
                                    filteredRooms.map(room => (
                                        <tr key={room.room_id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                            <td style={{ padding: '12px', fontWeight: 'bold' }}>{room.room_number}</td>
                                            <td style={{ padding: '12px' }}>{room.room_type}</td>
                                            <td style={{ padding: '12px', textAlign: 'right' }}>₹{room.price_per_night}</td>
                                            <td style={{ padding: '12px', textAlign: 'center' }}>
                                                <span style={{ 
                                                    padding: '4px 10px', 
                                                    borderRadius: '12px', 
                                                    fontSize: '11px', 
                                                    fontWeight: '500',
                                                    textTransform: 'capitalize',
                                                    background: room.status === 'available' ? '#dcfce7' : room.status === 'occupied' ? '#fee2e2' : '#f3f4f6',
                                                    color: room.status === 'available' ? '#166534' : room.status === 'occupied' ? '#991b1b' : '#374151'
                                                }}>
                                                    {room.status === 'occupied' ? 'Occupied' : room.status === 'available' ? 'Available' : room.status}
                                                </span>
                                            </td>
                                            <td style={{ padding: '12px', textAlign: 'center' }} className="no-print">
                                                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                                                    <button onClick={() => handleEdit(room)} title="Edit" style={{ background: '#3b82f6', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>✏️ Edit</button>
                                                    <button onClick={() => handleToggleStatus(room)} title="Toggle Inactive / Active" style={{ background: room.status === 'inactive' ? '#10b981' : '#f59e0b', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>{room.status === 'inactive' ? '✔️ Activate' : '⛔ Deactivate'}</button>
                                                    <button onClick={() => openDeleteModal(room)} title="Delete" style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>🗑️ Delete</button>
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

            {/* Print Styles */}
            <style>{`
                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 8mm;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    aside, header, nav, .sidebar, .top-header, .navbar, .no-print {
                        display: none !important;
                    }

                    .rooms-container,
                    .rooms-container * {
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

                    .rooms-container {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    .rooms-container div {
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
                    }
                }
            `}</style>
        </div>
    );
}