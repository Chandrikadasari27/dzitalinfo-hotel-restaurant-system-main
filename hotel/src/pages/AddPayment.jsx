import React, { useState } from 'react';
import { callApi } from '../services/api';

export default function AddPayment() {
    const [bookingId, setBookingId] = useState('');
    const [bookingDetails, setBookingDetails] = useState(null);
    
    // Payment entry fields
    const [amount, setAmount] = useState('');
    const [paymentMode, setPaymentMode] = useState('cash'); // 'cash' or 'online'
    
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const handleLookupBooking = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setBookingDetails(null);

        if (!bookingId) return;

        setLoading(true);
        const res = await callApi('get_invoice', { booking_id: parseInt(bookingId) });
        
        if (res.booking) {
            setBookingDetails(res);
        } else {
            setError(res.error || 'Booking ID not found.');
        }
        setLoading(false);
    };

    const handlePaymentSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const payload = {
            booking_id: parseInt(bookingId),
            amount: parseFloat(amount),
            payment_mode: paymentMode
        };

        const res = await callApi('add_booking_payment', payload);

        if (res.payment_id) {
            setSuccess(`Successfully recorded ₹${amount} (${paymentMode.toUpperCase()} payment) for Booking #${bookingId}!`);
            setAmount('');
            // Refresh details to show updated ledger if available
            handleLookupBooking({ preventDefault: () => {} });
        } else {
            setError(res.error || 'Failed to record payment.');
        }
    };

    return (
        <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', boxSizing: 'border-box' }}>
            <h2>Booking Payment Entry Panel</h2>
            <p className="subtext" style={{ margin: '0 0 20px 0' }}>Record interim cash or online payments for active bookings.</p>

            {error && <p style={{ background: '#fee2e2', color: '#991b1b', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{error}</p>}
            {success && <p style={{ background: '#dcfce7', color: '#166534', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{success}</p>}

            {/* Step 1: Lookup Booking ID */}
            <form onSubmit={handleLookupBooking} style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '20px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                <h3 style={{ marginTop: 0, marginBottom: '12px', fontSize: '15px' }}>1. Find Booking</h3>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <input 
                        type="number" 
                        value={bookingId} 
                        onChange={e => setBookingId(e.target.value)} 
                        placeholder="Enter Booking ID (e.g. 5)" 
                        required 
                        style={{ flex: 1, padding: '9px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }}
                    />
                    <button type="submit" disabled={loading} style={{ padding: '9px 16px', backgroundColor: 'var(--primary-color)', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}>
                        {loading ? 'Searching...' : 'Lookup'}
                    </button>
                </div>
            </form>

            {/* Step 2: Payment Entry Panel (Appears once booking is loaded) */}
            {bookingDetails && (
                <div style={{ background: 'var(--card-bg)', padding: '25px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                    <h3 style={{ marginTop: 0, marginBottom: '15px', fontSize: '16px' }}>2. Record Payment for Booking #{bookingDetails.booking?.booking_id}</h3>
                    
                    {/* Guest Quick Summary Card */}
                    <div style={{ background: 'var(--bg-color)', padding: '12px 15px', borderRadius: '8px', marginBottom: '20px', fontSize: '13px', border: '1px solid var(--border-color)' }}>
                        <p style={{ margin: '3px 0' }}><b>Guest:</b> {bookingDetails.booking?.full_name} ({bookingDetails.booking?.phone})</p>
                        <p style={{ margin: '3px 0' }}><b>Room:</b> #{bookingDetails.booking?.room_number} ({bookingDetails.booking?.room_type})</p>
                        <p style={{ margin: '3px 0' }}><b>Total Fare:</b> ₹{bookingDetails.booking?.room_fare_total}</p>
                        <p style={{ margin: '3px 0', color: '#16a34a' }}><b>Initial Advance:</b> ₹{bookingDetails.booking?.advance_amount || 0} ({bookingDetails.booking?.advance_payment_mode})</p>
                    </div>

                    <form onSubmit={handlePaymentSubmit}>
                        <div className="form-group" style={{ marginBottom: '15px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Payment Amount (₹)</label>
                            <input 
                                type="number" 
                                value={amount} 
                                onChange={e => setAmount(e.target.value)} 
                                placeholder="e.g. 1000.00" 
                                step="0.01" 
                                required 
                                style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }}
                            />
                        </div>

                        <div className="form-group" style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '500' }}>Payment Mode</label>
                            <select 
                                value={paymentMode} 
                                onChange={e => setPaymentMode(e.target.value)} 
                                style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '6px', fontSize: '14px' }}
                            >
                                <option value="cash">Cash</option>
                                <option value="online">Online</option>
                            </select>
                        </div>

                        <button type="submit" style={{ width: '100%', padding: '11px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '14px' }}>
                            Submit Payment Entry
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}