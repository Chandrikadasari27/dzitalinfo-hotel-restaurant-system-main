import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { callApi } from '../services/api';

export default function ViewBooking() {
    const { clientCode, id } = useParams();
    const pathSegments = window.location.pathname.split('/').filter(Boolean);
    let rawClientCode = clientCode || pathSegments[pathSegments.indexOf('viewbooking') - 1] || 'mpdggnaz_dzitalinfo-hotel-rooms-bookings';
    
   
    let activeClientCode = rawClientCode.startsWith('mpdggnaz_') ? rawClientCode : `mpdggnaz_${rawClientCode}`;
    const navigate = useNavigate();
    const [bookingsList, setBookingsList] = useState([]);
    const [companyInfo, setCompanyInfo] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [hasHistory, setHasHistory] = useState(false);
	const isLoggedIn = Boolean(localStorage.getItem('hotel_user'));
    const isCustomerParam = new URLSearchParams(window.location.search).get('view') === 'customer';
    const isCustomerView = isCustomerParam || !isLoggedIn;

    // Add Payment Modal State (Interim Advance)
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [extraAmount, setExtraAmount] = useState('');
    const [extraPaymentMode, setExtraPaymentMode] = useState('cash');
    const [paymentError, setPaymentError] = useState('');

    // Checkout Modal State
    const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
    const [checkoutStep, setCheckoutStep] = useState(1);
    const [checkoutData, setCheckoutData] = useState(null);
    const [checkoutIdsString, setCheckoutIdsString] = useState('');
    const [checkoutPaymentMode, setCheckoutPaymentMode] = useState('cash');
    const [checkoutCashAmount, setCheckoutCashAmount] = useState('');
    const [checkoutOnlineAmount, setCheckoutOnlineAmount] = useState('');
    const [checkoutError, setCheckoutError] = useState('');
    const [checkoutSuccess, setCheckoutSuccess] = useState('');
	const [showAllRooms, setShowAllRooms] = useState(false);
    const ROOM_GST_RATE = 0.05; // 5% GST on room fare
	
   useEffect(() => {
        if (window.history.length > 1) {
            setHasHistory(true);
        }
        fetchAllBookingDetails();
        fetchCompanyDetails();

        if (isCustomerView) {
            document.body.classList.add('customer-view-mode');
        } else {
            document.body.classList.remove('customer-view-mode');
        }

        return () => {
            document.body.classList.remove('customer-view-mode');
        };
    }, [id, isCustomerView]);

   const fetchCompanyDetails = async () => {
        try {
            const compRes = await callApi('get_company_details', {
                client_code: activeClientCode
            });

            if (compRes && !compRes.error) {
                const resolvedCompany =
                    (compRes.company && typeof compRes.company === 'object' && Object.keys(compRes.company).length > 0)
                        ? compRes.company
                        : (Array.isArray(compRes.companies) && compRes.companies.length > 0)
                            ? compRes.companies[0]
                            : (compRes.data && typeof compRes.data === 'object')
                                ? compRes.data
                                : compRes;
                setCompanyInfo(resolvedCompany);
            }
        } catch (error) {
            console.error("Failed to fetch company details:", error);
        }
    };
    const fetchAllBookingDetails = async () => {
        setLoading(true);
        setError('');
        
        const bookingIds = id ? id.split(',').map(i => parseInt(i.trim())).filter(Boolean) : [];
        
        if (bookingIds.length === 0) {
            setError('Invalid booking IDs provided.');
            setLoading(false);
            return;
        }

        try {
            const promises = bookingIds.map(bId => callApi('get_invoice', { 
                booking_id: bId, 
                client_code: activeClientCode 
            }));
            
            const results = await Promise.all(promises);
            const fetchedBookings = results.filter(res => res && !res.error && res.booking);

            if (fetchedBookings.length > 0) {
                setBookingsList(fetchedBookings);
            } else {
                setError('Booking details not found.');
            }
        } catch (err) {
            setError('Failed to load booking details.');
        } finally {
            setLoading(false);
        }
    };
    const handleAddPaymentSubmit = async (e) => {
        e.preventDefault();
        setPaymentError('');

        const bookingIds = id ? id.split(',').map(i => parseInt(i.trim())).filter(Boolean) : [];
        const splitAmount = parseFloat(extraAmount) / bookingIds.length;

        try {
            const promises = bookingIds.map(bId => {
                const payload = {
                    booking_id: bId,
                    amount: splitAmount,
                    payment_mode: extraPaymentMode,
                    client_code: activeClientCode
                };
                return callApi('add_booking_payment', payload);
            });

            const results = await Promise.all(promises);
            const successCount = results.filter(res => res && res.payment_id).length;

            if (successCount > 0) {
                alert("Payment recorded successfully!");
                setExtraAmount('');
                setIsPaymentModalOpen(false);
                fetchAllBookingDetails();
            } else {
                setPaymentError('Failed to record payment.');
            }
        } catch (err) {
            setPaymentError('An error occurred while recording payment.');
        }
    };

    const handleOpenCheckoutModal = async () => {
        setCheckoutError('');
        setCheckoutSuccess('');
        setCheckoutStep(1);
        setIsCheckoutModalOpen(true);

        const bookingIds = id ? id.split(',').map(i => parseInt(i.trim())).filter(Boolean) : [];
        
        try {
            const calcPromises = bookingIds.map(bId => callApi('calculate_checkout', { 
                booking_id: bId, 
                client_code: activeClientCode 
            }));
            const calcResults = await Promise.all(calcPromises);

            let totalRoomCharges = 0;
            let totalServiceCharges = 0;
            let totalAdvanceDeduction = 0;

            calcResults.forEach(res => {
    if (res && res.subtotal !== undefined) {
        totalRoomCharges += parseFloat(res.total_room_charges || 0);
        totalServiceCharges += parseFloat(res.total_service_charges || 0);
        totalAdvanceDeduction += parseFloat(res.advance_paid_deduction || 0);
    }
});

const totalGst = totalRoomCharges * ROOM_GST_RATE;

const procPromises = bookingIds.map((bId, index) => {
    const res = calcResults[index];
    if (!res) return null;
    const roomGst = parseFloat(res.total_room_charges || 0) * ROOM_GST_RATE;
    return callApi('process_checkout', {
        booking_id: bId,
        total_room_charges: res.total_room_charges,
        total_service_charges: res.total_service_charges,
        subtotal: parseFloat(res.subtotal) + roomGst,
        advance_paid_deduction: res.advance_paid_deduction,
        final_payable_amount: parseFloat(res.final_payable_amount) + roomGst,
        client_code: activeClientCode
    });
});

const procResults = await Promise.all(procPromises);
let combinedCheckoutIds = [];
procResults.forEach((procRes, index) => {
    if (procRes && procRes.checkout_id) {
        combinedCheckoutIds.push({ booking_id: bookingIds[index], checkout_id: procRes.checkout_id });
    }
});

const subtotal = totalRoomCharges + totalGst + totalServiceCharges;
const finalPayable = subtotal - totalAdvanceDeduction;

setCheckoutData({
    total_room_charges: totalRoomCharges.toFixed(2),
    gst_amount: totalGst.toFixed(2),
    total_service_charges: totalServiceCharges.toFixed(2),
    subtotal: subtotal.toFixed(2),
    advance_paid_deduction: totalAdvanceDeduction.toFixed(2),
    final_payable_amount: finalPayable > 0 ? finalPayable.toFixed(2) : '0.00'
});
        } catch (err) {
            setCheckoutError('Failed to calculate checkout details.');
        }
    };
    const handleProcessCheckoutTransaction = async (e) => {
        e.preventDefault();
        setCheckoutError('');

        try {
            const checkoutIdsArr = JSON.parse(checkoutIdsString);
            const totalItems = checkoutIdsArr.length;

            const cashPerItem = checkoutCashAmount ? parseFloat(checkoutCashAmount) / totalItems : 0;
            const onlinePerItem = checkoutOnlineAmount ? parseFloat(checkoutOnlineAmount) / totalItems : 0;

            const promises = checkoutIdsArr.map(item => {
                const payload = {
                    booking_id: item.booking_id,
                    checkout_id: item.checkout_id,
                    payment_mode: checkoutPaymentMode,
                    cash_amount: cashPerItem,
                    online_amount: onlinePerItem,
                    client_code: activeClientCode
                };
                return callApi('process_transaction', payload);
            });

            const results = await Promise.all(promises);
            const successCount = results.filter(res => res && res.transaction_id).length;

            if (successCount > 0) {
                setCheckoutSuccess(`Payment settled successfully for all rooms!`);
                setTimeout(() => {
                    setIsCheckoutModalOpen(false);
                    fetchAllBookingDetails();
                }, 1500);
            } else {
                setCheckoutError('Failed to process transaction payment.');
            }
        } catch (err) {
            setCheckoutError('Invalid checkout structure or transaction failure.');
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(window.location.href);
        alert("Booking link copied to clipboard!");
    };

    const handleSendApiSms = () => {
    const primaryBooking = bookingsList[0];
    if (!primaryBooking) {
        alert("Booking details not available.");
        return;
    }

    const customerMobile = primaryBooking.booking?.phone || '';
    const customerName = encodeURIComponent(primaryBooking.booking?.full_name || 'Guest');
    const resolvedComp = companyInfo?.company || companyInfo || primaryBooking?.company || {};
    const companyName = encodeURIComponent(resolvedComp?.company_name || 'Hotel Management');
    const companyMobile = customerMobile;
    const bookingId = id;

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

    // Include the active client code and view parameter in the deep link URL
    const currentUrl = `${window.location.origin}/${activeClientCode}/viewbooking/${bookingId}?view=customer`;
    const message = encodeURIComponent(`Hello, please find your booking details and invoice link: ${currentUrl}`);

    // Append client_code parameter to the SMS API gateway URL
    const apiUrl = `https://dzitalinfo-products.com/whatsapp-sms-api/send-sms?customer_mobile=${customerMobile}&customer_name=${customerName}&msg_from=dzitalinfo_test&company_name=${companyName}&company_mobile=${companyMobile}&action=send_room_booking_details&msg=${message}&booking_id=${bookingId}&client_code=${encodeURIComponent(activeClientCode)}`;

    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = apiUrl;
    document.body.appendChild(iframe);

    setTimeout(() => {
        document.body.removeChild(iframe);
    }, 5000);

    alert("Message request sent successfully to customer!");
};

    const handlePrint = () => {
        window.print();
    };

    if (loading) return <div style={{ padding: '60px', textAlign: 'center', fontFamily: 'Arial, sans-serif' }}>Loading booking details...</div>;
    if (error) return <div style={{ padding: '60px', textAlign: 'center', color: '#ef4444', fontFamily: 'Arial, sans-serif' }}>{error}</div>;
    if (bookingsList.length === 0) return <div style={{ padding: '60px', textAlign: 'center', fontFamily: 'Arial, sans-serif' }}>No bookings found.</div>;

    const primaryBooking = bookingsList[0];

    let aggregateInitialAdvance = 0;
    let aggregateSubsequentPayments = [];
    let aggregateServices = [];
    let aggregateRoomFareTotal = 0;
    let aggregateTransactionsTotal = 0;

    bookingsList.forEach(item => {
        const initAdv = parseFloat(item.booking?.advance_amount || 0);
        aggregateInitialAdvance += initAdv;
        aggregateRoomFareTotal += parseFloat(item.booking?.room_fare_total || 0);

        if (item.services) {
            aggregateServices.push(...item.services);
        }

        const rawPayments = item.payments || [];
        rawPayments.forEach(p => {
            const isDuplicateAdvance = (p.payment_type === 'Initial Advance' || p.payment_date === item.booking?.created_at) && parseFloat(p.amount) === initAdv;
            if (!isDuplicateAdvance) {
                aggregateSubsequentPayments.push(p);
            }
        });

        const tCash = item.transaction?.cash_amount ? parseFloat(item.transaction.cash_amount) : 0;
        const tOnline = item.transaction?.online_amount ? parseFloat(item.transaction.online_amount) : 0;
        aggregateTransactionsTotal += (tCash + tOnline);
    });

    const subsequentPaymentsTotal = aggregateSubsequentPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    const totalPaidSoFar = aggregateInitialAdvance + subsequentPaymentsTotal + aggregateTransactionsTotal;

    const serviceCharges = aggregateServices.reduce((sum, s) => sum + parseFloat(s.total_service_expense || 0), 0);
const roomGstAmount = aggregateRoomFareTotal * ROOM_GST_RATE;
const roomFareWithGst = aggregateRoomFareTotal + roomGstAmount;
const subtotal = roomFareWithGst + serviceCharges;
const finalPayable = subtotal - totalPaidSoFar;
const extraPaidAmount = totalPaidSoFar > subtotal ? totalPaidSoFar - subtotal : 0;

    return (
        <div className="view-booking-wrapper" style={{ 
            minHeight: '100vh', 
            backgroundColor: '#f1f5f9', 
            padding: '40px 20px', 
            boxSizing: 'border-box',
            fontFamily: 'Arial, sans-serif'
        }}>
            <div className="invoice-print-area" style={{ 
                maxWidth: '700px', 
                margin: '0 auto', 
                background: '#ffffff', 
                color: '#000000', 
                padding: '30px', 
                borderRadius: '12px', 
                boxShadow: '0 4px 15px rgba(0,0,0,0.1)' 
            }}>
                <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                        {hasHistory && !isCustomerView && (
                            <button onClick={() => navigate(-1)} style={{ padding: '8px 14px', background: 'transparent', border: '1px solid #cbd5e1', color: '#334155', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>
                                &larr; Back
                            </button>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        {!isCustomerView && (
                            <>
                                <button onClick={() => setIsPaymentModalOpen(true)} style={{ padding: '8px 14px', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>💵 Pay More Cash</button>
                                <button onClick={handleOpenCheckoutModal} style={{ padding: '8px 14px', background: '#8b5cf6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>💳 Checkout All</button>
								<button onClick={() => setShowAllRooms(!showAllRooms)} style={{ padding: '8px 14px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>
    {showAllRooms ? '👁️ Hide Room Numbers' : '👁️ Show All'}
</button>
                            </>
                        )}
                        {!isCustomerView && (
                            <button onClick={handleSendApiSms} style={{ padding: '8px 14px', background: '#0284c7', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>📤 whatsapp share link</button>
                        )}
                        <button onClick={handleCopy} style={{ padding: '8px 14px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>🔗 Copy Link</button>
                        <button onClick={handlePrint} style={{ padding: '8px 14px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>🖨️ Print / PDF</button>
                    </div>
                </div>

                <div style={{ borderBottom: '2px solid #333', paddingBottom: '15px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                        <h2 style={{ margin: '0 0 5px 0', color: '#1e293b' }}>{(companyInfo?.company?.company_name || companyInfo?.company_name || primaryBooking?.company?.company_name || 'METRO CONVENTION & METRO STAY')}</h2>
                        <p style={{ margin: 0, fontSize: '13px', color: '#555' }}>Combined Booking Summary & Confirmation</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <p style={{ margin: 0, fontSize: '14px', fontWeight: 'bold' }}>Booking IDs: #{id}</p>
                        <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: '#666' }}>Status: {primaryBooking.booking?.booking_status}</p>
                    </div>
                </div>

               <div style={{
                    background: '#f8fafc',
                    padding: '15px',
                    borderRadius: '8px',
                    marginBottom: '20px',
                    border: '1px solid #e2e8f0',
                    textAlign: 'left'
                }}>
                    {(() => {
                        const rawComp =
                            (companyInfo?.company && typeof companyInfo.company === 'object' && Object.keys(companyInfo.company).length > 0)
                                ? companyInfo.company
                                : (Array.isArray(companyInfo?.companies) && companyInfo.companies.length > 0)
                                    ? companyInfo.companies[0]
                                    : (companyInfo?.data && typeof companyInfo.data === 'object')
                                        ? companyInfo.data
                                        : companyInfo;

                        const comp =
                            (rawComp && typeof rawComp === 'object' && (rawComp.company_name || rawComp.address || rawComp.email || rawComp.phone))
                                ? rawComp
                                : (primaryBooking?.company || {});

                        const gstNumber = comp?.gst_number || comp?.tax_number || comp?.gst;

                        return (
                            <>
                                <h4 style={{
                                    margin: '0 0 10px 0',
                                    color: '#1e293b'
                                }}>
                                    {comp?.company_name || 'METRO CONVENTION & STAY'}
                                </h4>

                                <p style={{ margin: '4px 0', fontSize: '13px' }}>
                                    <b>Address:</b> {comp?.address || 'N/A'}
                                </p>

                                <p style={{ margin: '4px 0', fontSize: '13px' }}>
                                    <b>Email:</b> {comp?.email || 'N/A'}
                                </p>

                                <p style={{ margin: '4px 0', fontSize: '13px' }}>
                                    <b>Contact Numbers:</b> {comp?.phone || 'N/A'}
                                </p>

                                {comp?.landline && (
                                    <p style={{ margin: '4px 0', fontSize: '13px' }}>
                                        <b>Landline Number:</b> {comp.landline}
                                    </p>
                                )}

                                {gstNumber && (
                                    <p style={{ margin: '4px 0', fontSize: '13px' }}>
                                        <b>GST Number:</b> {gstNumber}
                                    </p>
                                )}
                            </>
                        );
                    })()}
                </div>
                <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: '0 0 10px 0', color: '#1e293b' }}>Guest Information</h4>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px', flexWrap: 'wrap' }}>
                        <div style={{ flex: '1', minWidth: '240px' }}>
                            <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Name:</b> {primaryBooking.booking?.full_name}</p>
                            <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Phone:</b> {primaryBooking.booking?.phone}</p>
                            <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Email:</b> {primaryBooking.booking?.email || 'N/A'}</p>
                            <p style={{ margin: '4px 0', fontSize: '13px' }}><b>ID Proof:</b> {primaryBooking.booking?.id_proof_type} ({primaryBooking.booking?.id_proof_number})</p>
                        </div>
                        <div style={{ flex: '1', minWidth: '240px', textAlign: 'left' }}>
                            {primaryBooking.booking?.company_name && (
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Company Name:</b> {primaryBooking.booking?.company_name}</p>
                            )}
                            {primaryBooking.booking?.company_address && (
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Company Address:</b> {primaryBooking.booking?.company_address}</p>
                            )}
                            {primaryBooking.booking?.gst_number && (
                                <p style={{ margin: '4px 0', fontSize: '13px' }}><b>GSTIN / GST Number:</b> {primaryBooking.booking?.gst_number}</p>
                            )}
                        </div>
                    </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: '0 0 10px 0', color: '#1e293b' }}>Stay & Rooms Information ({bookingsList.length} Rooms Booked)</h4>
                    
                    {showAllRooms ? (
                        /* Show All click chesinappudu individual rooms list vastundi (URL lo unna IDs ki matrame match avvali) */
                        bookingsList
                            .filter(item => {
                                const urlBookingIds = id ? id.split(',').map(i => parseInt(i.trim())).filter(Boolean) : [];
                                return urlBookingIds.length === 0 || urlBookingIds.includes(parseInt(item.booking?.booking_id));
                            })
                            .map((item, idx, filteredArr) => (
                                <div key={idx} style={{ padding: '8px 0', borderBottom: idx < filteredArr.length - 1 ? '1px dashed #cbd5e1' : 'none' }}>
                                    <p style={{ margin: '2px 0', fontSize: '13px' }}><b>Room #{item.booking?.room_number}</b> ({item.booking?.room_type}) - ID: #{item.booking?.booking_id}</p>
                                    <p style={{ margin: '2px 0', fontSize: '12px', color: '#555' }}>Dates: {item.booking?.check_in_date} to {item.booking?.check_out_date} ({item.booking?.total_nights} Nights)</p>
                                    {(() => {
    const base = parseFloat(item.booking?.room_fare_total || 0);
    const gst = base * ROOM_GST_RATE;
    return (
        <p style={{ margin: '2px 0', fontSize: '12px', color: '#555' }}>
            Room Fare: ₹{base.toFixed(2)} + GST (5%): ₹{gst.toFixed(2)} = <b>₹{(base + gst).toFixed(2)}</b>
        </p>
    );
})()}
                                </div>
                            ))
                    ) : (
                        /* Default ga room type count and total amount for current active bookings */
                        <div style={{ padding: '4px 0' }}>
                            {Object.entries(
                                bookingsList
                                    .filter(item => {
                                        const urlBookingIds = id ? id.split(',').map(i => parseInt(i.trim())).filter(Boolean) : [];
                                        return urlBookingIds.length === 0 || urlBookingIds.includes(parseInt(item.booking?.booking_id));
                                    })
                                    .reduce((acc, item) => {
                                        const rType = item.booking?.room_type || 'Standard';
                                        const fare = parseFloat(item.booking?.room_fare_total || 0);
                                        if (!acc[rType]) {
                                            acc[rType] = { count: 0, totalFare: 0 };
                                        }
                                        acc[rType].count += 1;
                                        acc[rType].totalFare += fare;
                                        return acc;
                                    }, {})
                            ).map(([type, data], idx) => (
                                <p key={idx} style={{ margin: '4px 0', fontSize: '13px' }}>
                                    <b>{type}:</b> {data.count} {data.count > 1 ? 'Rooms' : 'Room'} — <b>₹{(data.totalFare * (1 + ROOM_GST_RATE)).toFixed(2)}</b> <span style={{ fontSize: '11px', color: '#666' }}>(incl. 5% GST)</span>
                                </p>
                            ))}
                        </div>
                    )}

                    <hr style={{ border: '0', borderTop: '1px solid #cbd5e1', margin: '10px 0' }} />
<p style={{ margin: '4px 0', fontSize: '13px' }}><b>Total Combined Room Fare:</b> ₹{aggregateRoomFareTotal.toFixed(2)}</p>
<p style={{ margin: '4px 0', fontSize: '13px' }}><b>GST (5%) on Room Fare:</b> ₹{roomGstAmount.toFixed(2)}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px' }}><b>Total Service Charges:</b> ₹{serviceCharges.toFixed(2)}</p>
                    <p style={{ margin: '4px 0', fontSize: '13px', color: '#16a34a' }}><b>Total Paid So Far:</b> ₹{totalPaidSoFar.toFixed(2)}</p>
                    {extraPaidAmount > 0 && (
                        <p style={{ margin: '4px 0', fontSize: '13px', color: '#d97706', fontWeight: 'bold' }}>
                            <b>Extra Amount Paid :</b> ₹{extraPaidAmount.toFixed(2)}
                        </p>
                    )}
                    <p style={{ margin: '4px 0', fontSize: '14px', color: finalPayable > 0 ? '#dc2626' : '#16a34a', fontWeight: 'bold' }}>
                        <b>Final Combined Payable:</b> ₹{finalPayable > 0 ? finalPayable.toFixed(2) : '0.00'}
                    </p>
                </div>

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
                            {aggregateInitialAdvance > 0 && (
                                <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                    <td style={{ padding: '8px' }}>Initial Advance ({primaryBooking.booking?.advance_payment_mode || 'None'})</td>
                                    <td style={{ padding: '8px' }}>At Booking</td>
                                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>₹{aggregateInitialAdvance.toFixed(2)}</td>
                                </tr>
                            )}
                            {aggregateSubsequentPayments.map((p, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                    <td style={{ padding: '8px' }}>Interim Payment ({p.payment_mode})</td>
                                    <td style={{ padding: '8px' }}>{p.payment_date}</td>
                                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>₹{parseFloat(p.amount).toFixed(2)}</td>
                                </tr>
                            ))}
                            {aggregateInitialAdvance === 0 && aggregateSubsequentPayments.length === 0 && aggregateTransactionsTotal === 0 && (
                                <tr>
                                    <td colSpan="3" style={{ padding: '12px', textAlign: 'center', color: '#64748b' }}>No payments recorded yet.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: '0 0 10px 0', color: '#1e293b' }}>Service Charges History</h4>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', color: '#475569' }}>
                                <th style={{ padding: '6px' }}>Service Name / Details</th>
                                <th style={{ padding: '6px' }}>Date</th>
                                <th style={{ padding: '6px', textAlign: 'right' }}>Amount (₹)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {aggregateServices.length > 0 ? (
                                aggregateServices.map((srv, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                        <td style={{ padding: '8px' }}>{srv.service_name || srv.service_details || 'Service Charge'}</td>
                                        <td style={{ padding: '8px' }}>{srv.usage_time || srv.created_at || 'N/A'}</td>
                                        <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>₹{parseFloat(srv.total_service_expense || 0).toFixed(2)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="3" style={{ padding: '12px', textAlign: 'center', color: '#64748b' }}>No service charges recorded yet.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal for Adding Payment */}
            {isPaymentModalOpen && !isCustomerView && (
                <div className="no-print" style={{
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
            {isCheckoutModalOpen && !isCustomerView && (
                <div className="no-print" style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: '#ffffff', padding: '25px', borderRadius: '12px', width: '100%', maxWidth: '420px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', color: '#000' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '15px', color: '#1e293b' }}>Checkout Module (All Rooms)</h3>
                        {checkoutError && <p style={{ color: '#ef4444', fontSize: '12px', marginBottom: '10px' }}>{checkoutError}</p>}
                        {checkoutSuccess && <p style={{ color: '#16a34a', fontSize: '12px', marginBottom: '10px' }}>{checkoutSuccess}</p>}

                        {checkoutStep === 1 && (
                            <div>
                                {checkoutData ? (
                                    <div>
                                        <p style={{ margin: '6px 0', fontSize: '13px' }}>Total Room Charges: ₹{checkoutData.total_room_charges}</p>
										<p style={{ margin: '6px 0', fontSize: '13px' }}>GST (5%): ₹{checkoutData.gst_amount}</p>
                                        <p style={{ margin: '6px 0', fontSize: '13px' }}>Total Service Charges: ₹{checkoutData.total_service_charges}</p>
                                        <p style={{ margin: '6px 0', fontSize: '13px' }}><b>Subtotal: ₹{checkoutData.subtotal}</b></p>
                                        <p style={{ margin: '6px 0', fontSize: '13px', color: '#16a34a' }}>Total Paid So Far: ₹{checkoutData.advance_paid_deduction}</p>
                                        <hr style={{ borderColor: '#cbd5e1', margin: '12px 0' }}/>
                                        <p style={{ margin: '6px 0', fontSize: '15px' }}><b>Final Payable Amount: ₹{checkoutData.final_payable_amount}</b></p>

                                        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                                            <button type="button" onClick={() => setIsCheckoutModalOpen(false)} style={{ width: '50%', padding: '10px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Cancel</button>
                                            <button type="button" onClick={() => setCheckoutStep(2)} style={{ width: '50%', padding: '10px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Proceed</button>
                                        </div>
                                    </div>
                                ) : (
                                    <p style={{ textAlign: 'center', padding: '20px' }}>Calculating bills...</p>
                                )}
                            </div>
                        )}

                        {checkoutStep === 2 && (
                            <form onSubmit={handleProcessCheckoutTransaction}>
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
                /* WhatsApp Share / Customer View: Hide Sidebar, Header, and Navigation */
                body.customer-view-mode header,
                body.customer-view-mode nav,
                body.customer-view-mode aside,
                body.customer-view-mode .sidebar,
                body.customer-view-mode .navbar,
                body.customer-view-mode .header,
                body.customer-view-mode .no-print {
                    display: none !important;
                }

                /* Adjust layout width when sidebar is hidden */
                body.customer-view-mode main,
                body.customer-view-mode .main-content,
                body.customer-view-mode .content-wrapper,
                body.customer-view-mode .view-booking-wrapper {
                    margin-left: 0 !important;
                    padding-left: 0 !important;
                    width: 100% !important;
                    max-width: 100% !important;
                }

                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 6mm;
                    }
                    body * {
                        visibility: hidden !important;
                    }
                    .no-print {
                        display: none !important;
                    }
                    .invoice-print-area, .invoice-print-area * {
                        visibility: visible !important;
                    }
                    html, body {
                        background: #ffffff !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        width: 100% !important;
                    }
                    .invoice-print-area {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        padding: 5px !important;
                        border: none !important;
                        box-shadow: none !important;
                    }
                }
            `}</style>
        </div>
    );
}