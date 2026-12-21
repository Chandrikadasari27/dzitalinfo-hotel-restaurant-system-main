kkimport React, { useState, useEffect } from 'react';
import { callApi } from '../services/api';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Bookings() {
    const navigate = useNavigate();
    const location = useLocation();

    // Customer state
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [idProofType, setIdProofType] = useState('Passport');
    const [idProofNumber, setIdProofNumber] = useState('');
    const [customerId, setCustomerId] = useState(null);

    // Rooms & Bookings availability state
    const [rooms, setRooms] = useState([]);
    const [existingBookings, setExistingBookings] = useState([]);
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);

    // Booking state & Room Type state
    const [selectedRoomType, setSelectedRoomType] = useState(''); 
    const [roomId, setRoomId] = useState('');
    const [checkInDate, setCheckInDate] = useState('');
    const [checkOutDate, setCheckOutDate] = useState('');
    
    // Payment Entry Panel state
    const [advanceAmount, setAdvanceAmount] = useState('');
    const [advancePaymentMode, setAdvancePaymentMode] = useState('cash'); 
    const [cashAmount, setCashAmount] = useState('');
    const [onlineAmount, setOnlineAmount] = useState('');

    // UI & Modal state
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [step, setStep] = useState(1);
    const [createdBooking, setCreatedBooking] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Calendar nunchi vachina data ni catch chesi store cheyadam
    useEffect(() => {
        if (location.state) {
            if (location.state.roomId) {
                setRoomId(String(location.state.roomId));
            }
            if (location.state.checkInDate) {
                setCheckInDate(location.state.checkInDate + "T12:00");
            }
        }
    }, [location.state]);

    // Fetch rooms & existing bookings inventory when moving to step 2
    useEffect(() => {
        if (step === 2) {
            fetchRoomsAvailability();
        }
    }, [step]);

    const fetchRoomsAvailability = async () => {
        setIsLoadingRooms(true);
        const res = await callApi('get_calendar_availability');
        if (res && res.rooms) {
            setRooms(res.rooms);
            if (res.bookings) {
                setExistingBookings(res.bookings);
            }
            if (location.state?.roomId) {
                const matched = res.rooms.find(r => String(r.room_id) === String(location.state.roomId));
                if (matched) {
                    setSelectedRoomType(matched.room_type);
                }
            }
        } else {
            setError(res?.error || 'Failed to load rooms availability.');
        }
        setIsLoadingRooms(false);
    };

    // Unique room types list extract cheyadam kosam (Duplicates rakunda undataniki)
    const roomTypes = [...new Set(rooms.map(room => room.room_type))];

    // Filter rooms based on Room Type AND Date Overlap
    const filteredRooms = rooms.filter(room => {
        // 1. Filter by Selected Room Type
        if (selectedRoomType && room.room_type !== selectedRoomType) {
            return false;
        }

        // 2. Filter by Dates Overlap if both dates are selected
        if (checkInDate && checkOutDate) {
            const selectedStart = new Date(checkInDate);
            const selectedEnd = new Date(checkOutDate);

            if (selectedStart >= selectedEnd) return true;

            const isBooked = existingBookings.some(b => {
                if (String(b.room_id) !== String(room.room_id)) return false;
                const status = (b.booking_status || '').toLowerCase();
                if (['cancelled', 'deleted'].includes(status)) return false;

                const bookingStart = new Date(b.check_in_date);
                const bookingEnd = new Date(b.check_out_date);

                return (selectedStart < bookingEnd && selectedEnd > bookingStart);
            });

            if (isBooked) return false;
        }

        return true;
    });

    const handleRegisterCustomer = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const payload = {
            full_name: fullName,
            phone: phone,
            email: email,
            id_proof_type: idProofType,
            id_proof_number: idProofNumber
        };

        const res = await callApi('create_customer', payload);

        if (res.customer_id) {
            setCustomerId(res.customer_id);
            setSuccess(`Customer registered successfully! Customer ID: ${res.customer_id}. Proceeding to booking.`);
            setStep(2);
        } else {
            setError(res.error || 'Failed to register customer.');
        }
    };

    const handleCreateBooking = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const finalRoomId = roomId || location.state?.roomId;

        if (!finalRoomId) {
            setError('Please select an available room.');
            return;
        }

        if (checkInDate && checkOutDate) {
            const selectedStart = new Date(checkInDate);
            const selectedEnd = new Date(checkOutDate);

            if (selectedStart >= selectedEnd) {
                setError('Check-out date must be after Check-in date.');
                return;
            }

            const hasConflict = existingBookings.some(b => {
                if (String(b.room_id) !== String(finalRoomId)) return false;
                const status = (b.booking_status || '').toLowerCase();
                if (['cancelled', 'deleted'].includes(status)) return false;

                const bookingStart = new Date(b.check_in_date);
                const bookingEnd = new Date(b.check_out_date);

                return (selectedStart < bookingEnd && selectedEnd > bookingStart);
            });

            if (hasConflict) {
                setError('The selected room is already booked for these dates. Please choose another room or date.');
                return;
            }
        }

        let finalAdvance = parseFloat(advanceAmount || 0);
        let paymentMode = advancePaymentMode;

        if (advancePaymentMode === 'both') {
            const cAmt = parseFloat(cashAmount || 0);
            const oAmt = parseFloat(onlineAmount || 0);
            finalAdvance = cAmt + oAmt;
        }

        const formatDateTime = (dtStr) => {
            if (!dtStr) return "";
            return dtStr.replace("T", " ") + (dtStr.length === 16 ? ":00" : "");
        };

        const payload = {
            customer_id: customerId,
            room_id: parseInt(finalRoomId),
            check_in_date: formatDateTime(checkInDate),
            check_out_date: formatDateTime(checkOutDate),
            advance_amount: finalAdvance,
            advance_payment_mode: paymentMode,
            cash_amount: advancePaymentMode === 'both' ? parseFloat(cashAmount || 0) : (advancePaymentMode === 'cash' ? finalAdvance : 0),
            online_amount: advancePaymentMode === 'both' ? parseFloat(onlineAmount || 0) : (advancePaymentMode === 'online' ? finalAdvance : 0)
        };

        const res = await callApi('create_booking', payload);

        if (res.booking_id) {
            const selectedRoomObj = rooms.find(r => String(r.room_id) === String(finalRoomId));
            const bookingResult = {
                booking_id: res.booking_id,
                full_name: fullName,
                phone: phone,
                email: email,
                room_number: selectedRoomObj ? selectedRoomObj.room_number : finalRoomId,
                room_type: selectedRoomObj ? selectedRoomObj.room_type : '',
                check_in_date: checkInDate,
                check_out_date: checkOutDate,
                total_nights: res.total_nights,
                room_fare_total: res.room_fare_total,
                advance_amount: finalAdvance,
                advance_payment_mode: paymentMode
            };

            setCreatedBooking(bookingResult);
            setIsModalOpen(true);
            setSuccess(`Booking confirmed successfully! Booking ID: ${res.booking_id}`);
        } else {
            setError(res.error || 'Failed to create booking.');
        }
    };

    const handleCopyDetails = () => {
        if (!createdBooking) return;
        const text = `--- HOTEL BOOKING CONFIRMATION ---\nBooking ID: #${createdBooking.booking_id}\nGuest: ${createdBooking.full_name}\nPhone: ${createdBooking.phone}\nRoom: #${createdBooking.room_number} (${createdBooking.room_type})\nCheck-in: ${createdBooking.check_in_date}\nCheck-out: ${createdBooking.check_out_date}\nTotal Nights: ${createdBooking.total_nights}\nTotal Fare: ₹${createdBooking.room_fare_total}\nAdvance Paid: ₹${createdBooking.advance_amount} (${createdBooking.advance_payment_mode})`;
        navigator.clipboard.writeText(text);
        alert("Booking details copied to clipboard!");
    };

    const handleDownloadPDF = () => {
        window.print();
    };

    return (
        <div className="bookings-container" style={{ padding: '10px 20px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ marginBottom: '20px' }}>
                <h2 style={{ margin: '0 0 5px 0' }}>Bookings & Advance Payment Module</h2>
                <p className="subtext" style={{ margin: 0 }}>Register guest profiles and allocate future room reservations with advance payment tracking.</p>
            </div>

            {error && <p className="error-msg" style={{ background: '#fee2e2', color: '#991b1b', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{error}</p>}
            {success && <p className="success-msg" style={{ background: '#dcfce7', color: '#166534', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{success}</p>}

            {/* Wizard Steps Progress Indicator */}
            <div style={{ display: 'flex', gap: '15px', marginBottom: '20px' }}>
                <div style={{ 
                    padding: '8px 16px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold', 
                    backgroundColor: step === 1 ? 'var(--primary-color)' : 'var(--card-bg)',
                    color: step === 1 ? '#fff' : 'var(--text-color)', border: '1px solid var(--border-color)'
                }}>
                    Step 1: Guest Profile
                </div>
                <div style={{ 
                    padding: '8px 16px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold', 
                    backgroundColor: step === 2 ? 'var(--primary-color)' : 'var(--card-bg)',
                    color: step === 2 ? '#fff' : 'var(--text-color)', border: '1px solid var(--border-color)'
                }}>
                    Step 2: Room & Payment Entry
                </div>
            </div>

            {step === 1 && (
                <form onSubmit={handleRegisterCustomer} className="booking-form" style={{ background: 'var(--card-bg)', padding: '25px', borderRadius: '12px', border: '1px solid var(--border-color)', maxWidth: '500px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                    <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Guest / Customer Details</h3>
                    
                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Full Name</label>
                        <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="e.g. John Doe" required style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }} />
                    </div>

                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Phone Number</label>
                        <input type="text" value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. 9876543210" required style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }} />
                    </div>

                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Email Address</label>
                        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="e.g. john@example.com" style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }} />
                    </div>

                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>ID Proof Type</label>
                        <select value={idProofType} onChange={e => setIdProofType(e.target.value)} style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }}>
                            <option value="Passport">Passport</option>
                            <option value="Driver License">Driver License</option>
                            <option value="Aadhaar">Aadhaar</option>
                            <option value="Voter ID">Voter ID</option>
                        </select>
                    </div>

                    <div className="form-group" style={{ marginBottom: '20px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>ID Proof Number</label>
                        <input type="text" value={idProofNumber} onChange={e => setIdProofNumber(e.target.value)} placeholder="e.g. ABC123456" style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }} />
                    </div>

                    <button type="submit" style={{ width: '100%', padding: '11px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '14px' }}>
                        Next: Proceed to Booking &rarr;
                    </button>
                </form>
            )}

            {step === 2 && (
                <form onSubmit={handleCreateBooking} className="booking-form" style={{ background: 'var(--card-bg)', padding: '25px', borderRadius: '12px', border: '1px solid var(--border-color)', maxWidth: '500px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                    <h3 style={{ marginTop: 0, marginBottom: '5px' }}>Room Reservation & Payment Entry</h3>
                    <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '20px' }}>Registered Customer ID: <b>{customerId}</b></p>

                    {/* 1. Check-in Date & Time (First) */}
                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Check-in Date & Time</label>
                        <input
                            type="datetime-local"
                            value={checkInDate}
                            onChange={e => setCheckInDate(e.target.value)}
                            disabled={Boolean(location.state?.checkInDate)}
                            required
                            style={{ 
                                width: '100%', padding: '10px', boxSizing: 'border-box', 
                                border: '1px solid var(--border-color)', 
                                background: 'var(--bg-color)', color: 'var(--text-color)', 
                                borderRadius: '6px', fontSize: '14px',
                                opacity: location.state?.checkInDate ? 0.8 : 1 
                            }}
                        />
                    </div>

                    {/* 2. Check-out Date & Time (Second) */}
                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Check-out Date & Time</label>
                        <input
                            type="datetime-local"
                            value={checkOutDate}
                            onChange={e => setCheckOutDate(e.target.value)}
                            required
                            style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }}
                        />
                    </div>

                    {/* 3. Select Room Type (Third) */}
                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Select Room Type</label>
                        <select 
                            value={selectedRoomType} 
                            onChange={e => {
                                setSelectedRoomType(e.target.value);
                                setRoomId(''); 
                            }}
                            disabled={Boolean(location.state?.roomId)}
                            style={{ 
                                width: '100%', padding: '10px', boxSizing: 'border-box', 
                                border: '1px solid var(--border-color)', 
                                background: 'var(--bg-color)', color: 'var(--text-color)', 
                                borderRadius: '6px', fontSize: '14px',
                                opacity: location.state?.roomId ? 0.8 : 1 
                            }}
                        >
                            <option value="">-- Choose Room Type --</option>
                            {roomTypes.map(type => (
                                <option key={type} value={type}>{type}</option>
                            ))}
                        </select>
                    </div>

                    {/* 4. Select Room (Fourth) */}
                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Select Room</label>
                        <select 
                            value={roomId} 
                            onChange={e => setRoomId(e.target.value)} 
                            required 
                            disabled={Boolean(location.state?.roomId) || !selectedRoomType}
                            style={{ 
                                width: '100%', padding: '10px', boxSizing: 'border-box', 
                                border: '1px solid var(--border-color)', 
                                background: 'var(--bg-color)', color: 'var(--text-color)', 
                                borderRadius: '6px', fontSize: '14px',
                                opacity: (location.state?.roomId || !selectedRoomType) ? 0.8 : 1 
                            }}
                        >
                            <option value="">
                                {!selectedRoomType ? '-- Select Room Type First --' : `-- Choose an Available ${selectedRoomType} Room --`}
                            </option>
                            {isLoadingRooms ? (
                                <option disabled>Loading rooms...</option>
                            ) : (
                                filteredRooms.map(room => (
                                    <option key={room.room_id} value={room.room_id}>
                                        Room #{room.room_number} ({room.room_type}) - ₹{room.price_per_night}/night
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    {/* 5. Payment Entry Panel Section */}
                    <div style={{ background: 'var(--bg-color)', padding: '15px', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '15px' }}>
                        <h4 style={{ margin: '0 0 10px 0', fontSize: '13px', fontWeight: '600' }}>Payment Entry Panel</h4>
                        
                        <div className="form-group" style={{ marginBottom: '12px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '12px', fontWeight: '500' }}>Payment Mode</label>
                            <select value={advancePaymentMode} onChange={e => setAdvancePaymentMode(e.target.value)} style={{ width: '100%', padding: '9px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--card-bg)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }}>
                                <option value="cash">Cash Only</option>
                                <option value="online">Online Only</option>
                                <option value="both">Both (Split Cash & Online)</option>
                                <option value="none">None (Pay Later)</option>
                            </select>
                        </div>

                        {advancePaymentMode === 'both' ? (
                            <>
                                <div className="form-group" style={{ marginBottom: '10px' }}>
                                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500' }}>Cash Amount (₹)</label>
                                    <input type="number" value={cashAmount} onChange={e => setCashAmount(e.target.value)} placeholder="0.00" step="0.01" style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--card-bg)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }} />
                                </div>
                                <div className="form-group" style={{ marginBottom: '5px' }}>
                                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500' }}>Online Amount (₹)</label>
                                    <input type="number" value={onlineAmount} onChange={e => setOnlineAmount(e.target.value)} placeholder="0.00" step="0.01" style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--card-bg)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }} />
                                </div>
                            </>
                        ) : advancePaymentMode !== 'none' ? (
                            <div className="form-group" style={{ marginBottom: '5px' }}>
                                <label style={{ display: 'block', marginBottom: '5px', fontSize: '12px', fontWeight: '500' }}>Advance Amount (₹)</label>
                                <input type="number" value={advanceAmount} onChange={e => setAdvanceAmount(e.target.value)} placeholder="e.g. 500.00" step="0.01" style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--card-bg)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '13px' }} />
                            </div>
                        ) : null}
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button type="button" onClick={() => setStep(1)} style={{ width: '50%', padding: '11px', backgroundColor: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>&larr; Back</button>
                        <button type="submit" style={{ width: '50%', padding: '11px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Confirm Booking</button>
                    </div>
                </form>
            )}

            {/* Success Popup Modal */}
            {isModalOpen && createdBooking && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: 'var(--card-bg)', padding: '30px', borderRadius: '12px', border: '1px solid var(--border-color)', width: '100%', maxWidth: '450px', boxShadow: '0 10px 25px rgba(0,0,0,0.3)', color: 'var(--text-color)' }}>
                        <h3 style={{ marginTop: 0, color: '#16a34a', marginBottom: '15px' }}>🎉 Booking Confirmed!</h3>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Booking ID:</b> #{createdBooking.booking_id}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Guest Name:</b> {createdBooking.full_name}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Phone:</b> {createdBooking.phone}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Room:</b> #{createdBooking.room_number} ({createdBooking.room_type})</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Check-in:</b> {createdBooking.check_in_date}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Check-out:</b> {createdBooking.check_out_date}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Total Nights:</b> {createdBooking.total_nights}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Total Fare:</b> ₹{createdBooking.room_fare_total}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Advance Paid:</b> ₹{createdBooking.advance_amount} ({createdBooking.advance_payment_mode})</p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '20px' }}>
                            <button onClick={handleCopyDetails} style={{ padding: '9px', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>📋 Copy Details</button>
                            <button onClick={handleDownloadPDF} style={{ padding: '9px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>🖨️ Download PDF / Print</button>
                            <button onClick={() => navigate(`/viewbooking/${createdBooking.booking_id}`)} style={{ padding: '9px', backgroundColor: '#8b5cf6', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>🔗 Open Standalone View Link</button>
                            <button onClick={() => { setIsModalOpen(false); setStep(1); setFullName(''); setPhone(''); setEmail(''); setIdProofNumber(''); setSelectedRoomType(''); setRoomId(''); setCheckInDate(''); setCheckOutDate(''); setAdvanceAmount(''); }} style={{ padding: '9px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}