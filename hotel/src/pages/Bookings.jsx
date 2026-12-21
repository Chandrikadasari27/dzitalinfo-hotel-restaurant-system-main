import React, { useState, useEffect } from 'react';
import { callApi } from '../services/api';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Bookings() {
    const navigate = useNavigate();
    const location = useLocation();

    // Customer state
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [companyAddress, setCompanyAddress] = useState('');
    const [gstNumber, setGstNumber] = useState('');
    const [idProofType, setIdProofType] = useState('Passport');
    const [idProofNumber, setIdProofNumber] = useState('');
    const [customerId, setCustomerId] = useState(null);

    // Rooms & Bookings availability state
    const [rooms, setRooms] = useState([]);
    const [existingBookings, setExistingBookings] = useState([]);
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);

    // Multi-select Dropdown toggle states
    const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
    const [isRoomDropdownOpen, setIsRoomDropdownOpen] = useState(false);

    // Selection & Search states
    const [activeRoomType, setActiveRoomType] = useState(''); 
    const [selectedRoomIds, setSelectedRoomIds] = useState([]); 
    const [roomSearchQuery, setRoomSearchQuery] = useState(''); 
    const [checkInDate, setCheckInDate] = useState('');
    const [checkOutDate, setCheckOutDate] = useState('');
    
    // WhatsApp Share Option State (Default to 'no')
    const [sendWhatsapp, setSendWhatsapp] = useState('no');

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

    // Edit Mode States
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingBookingId, setEditingBookingId] = useState(null);

    useEffect(() => {
        if (location.state) {
            if (location.state.roomId) {
                setSelectedRoomIds([String(location.state.roomId)]);
            }
            if (location.state.checkInDate) {
                setCheckInDate(location.state.checkInDate + "T12:00");
            }
            // Handle Edit Mode Data Injection
            if (location.state.editMode && location.state.bookingData) {
                setIsEditMode(true);
                setEditingBookingId(location.state.bookingId);
                
                const b = location.state.bookingData;
                setFullName(b.full_name || '');
                setPhone(b.phone || '');
                setEmail(b.email || '');
                setCompanyName(b.company_name || '');
                setCompanyAddress(b.company_address || '');
                setGstNumber(b.gst_number || '');
                setIdProofType(b.id_proof_type || 'Passport');
                setIdProofNumber(b.id_proof_number || '');
                setCustomerId(b.customer_id || null);
                
                // Populate payment fields for editing
                setAdvanceAmount(b.advance_amount || '');
                setAdvancePaymentMode(b.advance_payment_mode || 'cash');
                setCashAmount(b.cash_amount || '');
                setOnlineAmount(b.online_amount || '');
                
                if (b.check_in_date) {
                    setCheckInDate(b.check_in_date.replace(" ", "T").substring(0, 16));
                }
                if (b.check_out_date) {
                    setCheckOutDate(b.check_out_date.replace(" ", "T").substring(0, 16));
                }
                if (b.room_id) {
                    setSelectedRoomIds([String(b.room_id)]);
                }
                if (b.room_type) {
                    setActiveRoomType(b.room_type);
                }
                if (b.customer_id) {
                    setStep(2); // Jump directly to Step 2 for editing room/dates
                }
            }
        }
    }, [location.state]);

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
                    setActiveRoomType(matched.room_type);
                }
            }
        } else {
            setError(res?.error || 'Failed to load rooms availability.');
        }
        setIsLoadingRooms(false);
    };

    const roomTypes = [...new Set(rooms.map(room => room.room_type))];

    const handleRoomTypeSelect = (e, type) => {
        e.stopPropagation();
        setActiveRoomType(type);
        setIsTypeDropdownOpen(false);
        setIsRoomDropdownOpen(true);
        setRoomSearchQuery('');
    };

    const filteredRooms = rooms.filter(room => {
        if (activeRoomType && room.room_type !== activeRoomType) {
            return false;
        }

        if (roomSearchQuery.trim() !== '') {
            const query = roomSearchQuery.toLowerCase();
            const rNum = String(room.room_number).toLowerCase();
            const rType = String(room.room_type).toLowerCase();
            if (!rNum.includes(query) && !rType.includes(query)) {
                return false;
            }
        }

        if (checkInDate && checkOutDate) {
            const selectedStart = new Date(checkInDate);
            const selectedEnd = new Date(checkOutDate);

            if (selectedStart >= selectedEnd) return false;

            const isBooked = existingBookings.some(b => {
                if (String(b.room_id) !== String(room.room_id)) return false;
                if (isEditMode && String(b.booking_id) === String(editingBookingId)) return false;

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

    const handleRoomCheckboxChange = (e, roomIdStr) => {
        e.stopPropagation();
        if (selectedRoomIds.includes(roomIdStr)) {
            setSelectedRoomIds(selectedRoomIds.filter(id => id !== roomIdStr));
        } else {
            setSelectedRoomIds([...selectedRoomIds, roomIdStr]);
        }
    };

    const handleRegisterCustomer = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const payload = {
            full_name: fullName,
            phone: phone,
            email: email,
            company_name: companyName,
            company_address: companyAddress,
            gst_number: gstNumber,
            id_proof_type: idProofType,
            id_proof_number: idProofNumber
        };

        const res = await callApi('create_customer', payload);

        if (res && res.customer_id) {
            setCustomerId(res.customer_id);
            setSuccess(`Customer registered successfully! Customer ID: ${res.customer_id}. Proceeding to booking.`);
            setStep(2);
        } else {
            setError(res?.error || 'Failed to register customer.');
        }
    };

    const triggerApiSmsNotification = (bookingIdsString, customerPhone, customerFullName) => {
        const customerMobile = customerPhone || '';
        const customerName = encodeURIComponent(customerFullName || 'Guest');
        const companyName = encodeURIComponent('Metro Convention & Stay');
        const companyMobile = customerMobile;
        const bookingId = bookingIdsString;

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

        // Customer view link
        const currentUrl = `${window.location.origin}/${activeClientCode}/viewbooking/${bookingId}?view=customer`;
        const message = encodeURIComponent(`Hello ${customerFullName || 'Guest'}, please find your booking details and invoice link: ${currentUrl}`);

        // Backend WhatsApp SMS Gateway API URL (with client_code parameter appended)
        const apiUrl = `https://dzitalinfo-products.com/whatsapp-sms-api/send-sms?customer_mobile=${customerMobile}&customer_name=${customerName}&msg_from=dzitalinfo_test&company_name=${companyName}&company_mobile=${companyMobile}&action=send_room_booking_details&msg=${message}&booking_id=${bookingId}&client_code=${encodeURIComponent(activeClientCode)}`;

        // Background fetch trigger (No browser redirect/page opening)
        fetch(apiUrl, { 
            method: 'GET',
            mode: 'no-cors' 
        })
        .then(() => {
            console.log("WhatsApp SMS API triggered successfully in background.");
        })
        .catch(err => {
            console.error("WhatsApp API trigger error:", err);
        });
    };
	
    const handleCreateBooking = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (selectedRoomIds.length === 0) {
            setError('Please select at least one available room.');
            return;
        }

        if (checkInDate && checkOutDate) {
            const selectedStart = new Date(checkInDate);
            const selectedEnd = new Date(checkOutDate);

            if (selectedStart >= selectedEnd) {
                setError('Check-out date must be after Check-in date.');
                return;
            }
        }

        const formatDateTime = (dtStr) => {
    if (!dtStr) return "";
    // If it already has seconds or correct format, handle safely
    let cleanStr = dtStr.replace("T", " ");
    if (cleanStr.length === 16) {
        return cleanStr + ":00";
    }
    return cleanStr;
};
       // If Edit Mode is active, call update booking
        if (isEditMode) {
            const checkin = new Date(checkInDate);
            const checkout = new Date(checkOutDate);
            const diffTime = Math.abs(checkout - checkin);
            const totalNights = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;

            let totalAdvance = parseFloat(advanceAmount || 0);
            let paymentMode = advancePaymentMode;

            if (advancePaymentMode === 'both') {
                const cAmt = parseFloat(cashAmount || 0);
                const oAmt = parseFloat(onlineAmount || 0);
                totalAdvance = cAmt + oAmt;
            }

            const cAmount = advancePaymentMode === 'both' ? parseFloat(cashAmount || 0) : (advancePaymentMode === 'cash' ? totalAdvance : 0);
            const oAmount = advancePaymentMode === 'both' ? parseFloat(onlineAmount || 0) : (advancePaymentMode === 'online' ? totalAdvance : 0);

            // ✅ Multiple rooms array ni payload lo pampadaniki room_ids use chestunnamu
            const payload = {
                booking_id: editingBookingId,
                full_name: fullName,
                phone: phone,
                company_name: companyName,       
                company_address: companyAddress, 
                gst_number: gstNumber,
                room_ids: selectedRoomIds.length > 0 
                    ? selectedRoomIds.map(id => parseInt(id)) 
                    : (location.state?.bookingData?.room_id ? [parseInt(location.state.bookingData.room_id)] : []),
                check_in_date: formatDateTime(checkInDate),
                check_out_date: formatDateTime(checkOutDate),
                total_nights: totalNights,
                advance_amount: totalAdvance,
                advance_payment_mode: paymentMode,
                cash_amount: cAmount,
                online_amount: oAmount
            };

            const res = await callApi('update_booking', payload); 
            if (res && (res.success || res.message)) {
                if (sendWhatsapp && sendWhatsapp.toLowerCase() === 'yes') {
                    triggerApiSmsNotification(editingBookingId, phone, fullName);
                }

                setSuccess("Booking updated successfully!");
                setTimeout(() => {
                    navigate('/booking-history'); 
                }, 1500);
            } else {
                setError(res?.error || 'Failed to update booking.');
            }
            return;
        }
        // Normal New Booking Flow
        let totalAdvance = parseFloat(advanceAmount || 0);
        let paymentMode = advancePaymentMode;

        if (advancePaymentMode === 'both') {
            const cAmt = parseFloat(cashAmount || 0);
            const oAmt = parseFloat(onlineAmount || 0);
            totalAdvance = cAmt + oAmt;
        }

        const advancePerRoom = totalAdvance / selectedRoomIds.length;
        const cashPerRoom = (advancePaymentMode === 'both' ? parseFloat(cashAmount || 0) : (advancePaymentMode === 'cash' ? totalAdvance : 0)) / selectedRoomIds.length;
        const onlinePerRoom = (advancePaymentMode === 'both' ? parseFloat(onlineAmount || 0) : (advancePaymentMode === 'online' ? totalAdvance : 0)) / selectedRoomIds.length;

        const generatedTransactionId = "TXN_" + Date.now() + "_" + Math.floor(Math.random() * 1000);

        const baseTxn = "TXN_" + Date.now();
let successfulBookings = [];

for (let i = 0; i < selectedRoomIds.length; i++) {
    const rId = selectedRoomIds[i];
    const roomObj = rooms.find(r => String(r.room_id) === String(rId));
    
    const payload = {
        customer_id: customerId,
        transaction_id: `${baseTxn}_${i + 1}`, // Prati room ki unique transaction ID
        room_id: parseInt(rId),
        check_in_date: formatDateTime(checkInDate),
        check_out_date: formatDateTime(checkOutDate),
        advance_amount: advancePerRoom,
        advance_payment_mode: paymentMode,
        cash_amount: cashPerRoom,
        online_amount: onlineAmount
    };

    const res = await callApi('create_booking', payload);
    if (res && res.booking_id) {
        successfulBookings.push({ 
            booking_id: res.booking_id,
            room_number: roomObj ? roomObj.room_number : rId,
            room_type: roomObj ? roomObj.room_type : '',
            price_per_night: roomObj ? roomObj.price_per_night : 0
        });
    }
}
        if (successfulBookings.length > 0) {
            const combinedBookingIds = successfulBookings.map(b => b.booking_id).join(',');
            
            if (sendWhatsapp === 'yes') {
                triggerApiSmsNotification(combinedBookingIds, phone, fullName);
            }

            const bookingResult = {
                combined_booking_ids: combinedBookingIds,
                bookings_list: successfulBookings,
                full_name: fullName,
                phone: phone,
                email: email,
                check_in_date: checkInDate,
                check_out_date: checkOutDate,
                advance_amount: totalAdvance,
                advance_payment_mode: paymentMode
            };

            setCreatedBooking(bookingResult);
            setIsModalOpen(true);
            setSuccess(`Successfully booked ${successfulBookings.length} room(s)!`);
        } else {
            setError('Failed to create bookings for the selected rooms.');
        }
    };

    const handleCopyDetails = () => {
        if (!createdBooking) return;
        const ids = createdBooking.bookings_list.map(b => `#${b.booking_id}`).join(', ');
        const text = `--- HOTEL BOOKING CONFIRMATION ---\nBooking IDs: ${ids}\nGuest: ${createdBooking.full_name}\nPhone: ${createdBooking.phone}\nCheck-in: ${createdBooking.check_in_date}\nCheck-out: ${createdBooking.check_out_date}\nAdvance Paid: ₹${createdBooking.advance_amount} (${createdBooking.advance_payment_mode})`;
        navigator.clipboard.writeText(text);
        alert("Booking details copied to clipboard!");
    };

    const handleDownloadPDF = () => {
        window.print();
    };

    const getSelectedCountForType = (type) => {
        return rooms.filter(r => r.room_type === type && selectedRoomIds.includes(String(r.room_id))).length;
    };

    return (
        <div className="bookings-container" style={{ padding: '10px 20px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ marginBottom: '20px' }}>
                <h2 style={{ margin: '0 0 5px 0' }}>{isEditMode ? 'Edit Booking Information' : 'Bookings & Advance Payment Module'}</h2>
                <p className="subtext" style={{ margin: 0 }}>{isEditMode ? `Modifying Reservation ID #${editingBookingId}` : 'Register guest profiles and allocate future room reservations with advance payment tracking.'}</p>
            </div>

            {error && <p className="error-msg" style={{ background: '#fee2e2', color: '#991b1b', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{error}</p>}
            {success && <p className="success-msg" style={{ background: '#dcfce7', color: '#166534', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{success}</p>}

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

                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>ID Proof Number</label>
                        <input type="text" value={idProofNumber} onChange={e => setIdProofNumber(e.target.value)} placeholder="e.g. ABC123456" style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }} />
                    </div>

                    {/* Company Name */}
                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Company Name (Optional)</label>
                        <input 
                            type="text" 
                            value={companyName} 
                            onChange={e => setCompanyName(e.target.value)} 
                            placeholder="e.g. Metro Convention & Stay" 
                            style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }} 
                        />
                    </div>

                    {/* Company Address */}
                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Company Address (Optional)</label>
                        <textarea 
                            rows="2"
                            value={companyAddress} 
                            onChange={e => setCompanyAddress(e.target.value)} 
                            placeholder="e.g. Door no 8-18/1-108, Pradeep nagar, Vizianagaram" 
                            style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px', resize: 'vertical' }} 
                        />
                    </div>

                    {/* GST Number */}
                    <div className="form-group" style={{ marginBottom: '20px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>GSTIN / GST Number (Optional)</label>
                        <input 
                            type="text" 
                            value={gstNumber} 
                            onChange={e => setGstNumber(e.target.value)} 
                            placeholder="e.g. 37AAAAA0000A1Z5" 
                            style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }} 
                        />
                    </div>

                    <button type="submit" style={{ width: '100%', padding: '11px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '14px' }}>
                        {isEditMode ? 'Next: Proceed to Update Room &rarr;' : 'Next: Proceed to Booking &rarr;'}
                    </button>
                </form>
            )}

            {step === 2 && (
                <form onSubmit={handleCreateBooking} className="booking-form" style={{ background: 'var(--card-bg)', padding: '25px', borderRadius: '12px', border: '1px solid var(--border-color)', maxWidth: '500px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                    <h3 style={{ marginTop: 0, marginBottom: '5px' }}>{isEditMode ? 'Update Room Reservation' : 'Room Reservation & Payment Entry'}</h3>
                    <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '20px' }}>Registered Customer ID: <b>{customerId}</b></p>

                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Check-in Date & Time</label>
                        <input
                            type="datetime-local"
                            value={checkInDate}
                            onChange={e => setCheckInDate(e.target.value)}
                            disabled={Boolean(location.state?.checkInDate) && !isEditMode}
                            required
                            style={{ 
                                width: '100%', padding: '10px', boxSizing: 'border-box', 
                                border: '1px solid var(--border-color)', 
                                background: 'var(--bg-color)', color: 'var(--text-color)', 
                                borderRadius: '6px', fontSize: '14px'
                            }}
                        />
                    </div>
					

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

                    {/* Room Type Dropdown */}
                    <div className="form-group" style={{ marginBottom: '15px', position: 'relative' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Select Room Type</label>
                        <div 
                            onClick={() => {
                                setIsTypeDropdownOpen(!isTypeDropdownOpen);
                                setIsRoomDropdownOpen(false);
                            }}
                            style={{ 
                                width: '100%', padding: '10px', boxSizing: 'border-box', 
                                border: '1px solid var(--border-color)', 
                                background: 'var(--bg-color)', color: 'var(--text-color)', 
                                borderRadius: '6px', fontSize: '14px', cursor: 'pointer',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                            }}
                        >
                            <span>
                                {activeRoomType ? activeRoomType : '-- Select Room Type --'}
                            </span>
                            <span>&#9662;</span>
                        </div>

                        {isTypeDropdownOpen && (
                            <div 
                                onClick={e => e.stopPropagation()}
                                style={{
                                    position: 'absolute', top: '100%', left: 0, width: '100%',
                                    background: 'var(--card-bg)', border: '1px solid var(--border-color)',
                                    borderRadius: '6px', marginTop: '4px', padding: '8px', zIndex: 10,
                                    boxShadow: '0 4px 6px rgba(0,0,0,0.1)', maxHeight: '160px', overflowY: 'auto',
                                    boxSizing: 'border-box'
                                }}
                            >
                                {roomTypes.map(type => {
                                    const count = getSelectedCountForType(type);
                                    return (
                                        <div 
                                            key={type} 
                                            onClick={(e) => handleRoomTypeSelect(e, type)}
                                            style={{ 
                                                display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                                                padding: '8px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px',
                                                background: activeRoomType === type ? 'var(--bg-color)' : 'transparent',
                                                fontWeight: activeRoomType === type ? 'bold' : 'normal'
                                            }}
                                        >
                                            <span>{type}</span>
                                            {count > 0 ? (
                                                <span style={{ fontSize: '11px', background: '#3b82f6', color: '#fff', padding: '2px 6px', borderRadius: '10px' }}>
                                                    {count} selected
                                                </span>
                                            ) : activeRoomType === type ? (
                                                <span style={{ fontSize: '11px', color: '#10b981' }}>✓ Active</span>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Rooms Dropdown with Search Input Option */}
                    <div className="form-group" style={{ marginBottom: '15px', position: 'relative' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>Select Rooms</label>
                        <div 
                            onClick={() => {
                                setIsRoomDropdownOpen(!isRoomDropdownOpen);
                                setIsTypeDropdownOpen(false);
                            }}
                            style={{ 
                                width: '100%', padding: '10px', boxSizing: 'border-box', 
                                border: '1px solid var(--border-color)', 
                                background: 'var(--bg-color)', color: 'var(--text-color)', 
                                borderRadius: '6px', fontSize: '14px', cursor: 'pointer',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                            }}
                        >
                            <span>
                                {selectedRoomIds.length === 0 
                                    ? '-- Select Available Rooms --' 
                                    : `${selectedRoomIds.length} Total Room(s) Selected`}
                            </span>
                            <span>&#9662;</span>
                        </div>

                        {isRoomDropdownOpen && (
                            <div 
                                onClick={e => e.stopPropagation()}
                                style={{
                                    position: 'absolute', top: '100%', left: 0, width: '100%',
                                    background: 'var(--card-bg)', border: '1px solid var(--border-color)',
                                    borderRadius: '6px', marginTop: '4px', padding: '10px', zIndex: 10,
                                    boxShadow: '0 4px 6px rgba(0,0,0,0.1)', maxHeight: '220px', overflowY: 'auto',
                                    boxSizing: 'border-box'
                                }}
                            >
                                <div style={{ marginBottom: '8px' }}>
                                    <input
                                        type="text"
                                        placeholder="🔍 Search room number..."
                                        value={roomSearchQuery}
                                        onChange={e => setRoomSearchQuery(e.target.value)}
                                        style={{
                                            width: '100%', padding: '7px 10px', boxSizing: 'border-box',
                                            border: '1px solid var(--border-color)', borderRadius: '4px',
                                            fontSize: '12px', background: 'var(--bg-color)', color: 'var(--text-color)'
                                        }}
                                    />
                                </div>

                                {isLoadingRooms ? (
                                    <p style={{ fontSize: '13px', margin: '5px 0' }}>Loading rooms...</p>
                                ) : !activeRoomType ? (
                                    <p style={{ fontSize: '13px', margin: '5px 0', color: '#64748b' }}>Please select a Room Type first.</p>
                                ) : filteredRooms.length === 0 ? (
                                    <p style={{ fontSize: '13px', margin: '5px 0', color: '#64748b' }}>No rooms found matching your search.</p>
                                ) : (
                                    filteredRooms.map(room => (
                                        <label key={room.room_id} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', marginBottom: '8px', cursor: 'pointer' }}>
                                            <input
                                                type="checkbox"
                                                checked={selectedRoomIds.includes(String(room.room_id))}
                                                onChange={(e) => handleRoomCheckboxChange(e, String(room.room_id))}
                                            />
                                            <span>{room.room_type} - Room #{room.room_number} - ₹{room.price_per_night}/night</span>
                                        </label>
                                    ))
                                )}
                            </div>
                        )}
                    </div>

                    {/* WhatsApp Share Link Dropdown */}
                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500' }}>WhatsApp Share Link</label>
                        <select 
                            value={sendWhatsapp} 
                            onChange={e => setSendWhatsapp(e.target.value)} 
                            style={{ 
                                width: '100%', padding: '10px', boxSizing: 'border-box', 
                                border: '1px solid var(--border-color)', 
                                background: 'var(--bg-color)', color: 'var(--text-color)', 
                                borderRadius: '6px', fontSize: '14px' 
                            }}
                        >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                        </select>
                    </div>

                    {/* Payment Entry Panel */}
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
                        <button type="submit" style={{ width: '50%', padding: '11px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>
                            {isEditMode ? 'Update Booking' : 'Confirm Booking'}
                        </button>
                    </div>
                </form>
            )}

            {/* Success Modal */}
            {isModalOpen && createdBooking && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: 'var(--card-bg)', padding: '30px', borderRadius: '12px', border: '1px solid var(--border-color)', width: '100%', maxWidth: '450px', boxShadow: '0 10px 25px rgba(0,0,0,0.3)', color: 'var(--text-color)' }}>
                        <h3 style={{ marginTop: 0, color: '#16a34a', marginBottom: '15px' }}>🎉 Bookings Confirmed!</h3>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Guest Name:</b> {createdBooking.full_name}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Phone:</b> {createdBooking.phone}</p>
                        
                        <div style={{ margin: '10px 0', maxHeight: '140px', overflowY: 'auto', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)', padding: '8px 0' }}>
                            {createdBooking.bookings_list.map((b, idx) => (
                                <div key={idx} style={{ fontSize: '13px', marginBottom: '4px' }}>
                                    Room #{b.room_number} ({b.room_type}) - ID: #{b.booking_id}
                                </div>
                            ))}
                        </div>

                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Check-in:</b> {createdBooking.check_in_date}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Check-out:</b> {createdBooking.check_out_date}</p>
                        <p style={{ fontSize: '13px', margin: '6px 0' }}><b>Total Advance Paid:</b> ₹{createdBooking.advance_amount} ({createdBooking.advance_payment_mode})</p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '15px' }}>
                            <button 
    onClick={() => {
        let activeClientCode = 'mpdggnaz_dzitalinfo-hotel-rooms-bookings';
        try {
            const savedUser = localStorage.getItem('hotel_user');
            if (savedUser) {
                const parsed = JSON.parse(savedUser);
                if (parsed.client_code) {
                    activeClientCode = parsed.client_code;
                }
            }
        } catch (err) {}

        if (!activeClientCode.startsWith('mpdggnaz_')) {
            activeClientCode = `mpdggnaz_${activeClientCode}`;
        }

        navigate(`/${activeClientCode}/viewbooking/${createdBooking.combined_booking_ids}`);
    }} 
    style={{ padding: '9px', backgroundColor: '#8b5cf6', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}
>
    🔗 Open Combined Standalone View Link
</button>
                            <button onClick={handleCopyDetails} style={{ padding: '9px', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>📋 Copy All Details</button>
                            <button onClick={handleDownloadPDF} style={{ padding: '9px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>🖨️ Download PDF / Print All</button>
                            <button onClick={() => { setIsModalOpen(false); setStep(1); setFullName(''); setPhone(''); setEmail(''); setCompanyName(''); setCompanyAddress(''); setGstNumber(''); setIdProofNumber(''); setActiveRoomType(''); setSelectedRoomIds([]); setRoomSearchQuery(''); setCheckInDate(''); setCheckOutDate(''); setAdvanceAmount(''); setSendWhatsapp('no'); }} style={{ padding: '9px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>Close & New Booking</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );

}