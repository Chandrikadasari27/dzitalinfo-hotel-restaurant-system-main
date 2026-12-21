import React, { useState } from 'react';
import { callApi } from '../services/api';

export default function Services() {
    const [bookingId, setBookingId] = useState('');
    const [serviceId, setServiceId] = useState('');
    const [quantity, setQuantity] = useState(1);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const handleAddService = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const payload = {
            booking_id: parseInt(bookingId),
            service_id: parseInt(serviceId),
            quantity: parseInt(quantity)
        };

        console.log("--- TESTING ADD SERVICE USAGE API REQUEST ---");
        console.log("Action: add_service_usage");
        console.log("Payload sent to server:", payload);

        const res = await callApi('add_service_usage', payload);

        console.log("Response received from server:", res);
        console.log("---------------------------------------------");

        if (res.usage_id) {
            setSuccess(`Service allocated successfully! Usage ID: ${res.usage_id}, Total Expense: ₹${res.total_service_expense}`);
            setServiceId('');
            setQuantity(1);
        } else {
            setError(res.error || 'Failed to allocate service usage.');
        }
    };

    return (
        <div className="services-container">
            <h2>Service Usages Management</h2>
            <p className="subtext">Allocate additional services to active guest bookings.</p>

            {error && <p className="error-msg">{error}</p>}
            {success && <p className="success-msg" style={{ color: '#22c55e', fontSize: '13px', marginBottom: '10px' }}>{success}</p>}

            <form onSubmit={handleAddService} className="service-form" style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '8px', border: '1px solid var(--border-color)', maxWidth: '400px', marginBottom: '20px' }}>
                <h3>Allocate Service</h3>
                
                <div className="form-group" style={{ marginBottom: '15px' }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Booking ID</label>
                    <input 
                        type="number" 
                        value={bookingId} 
                        onChange={e => setBookingId(e.target.value)} 
                        placeholder="e.g. 1" 
                        required 
                        style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '4px' }}
                    />
                </div>

                <div className="form-group" style={{ marginBottom: '15px' }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Service ID</label>
                    <input 
                        type="number" 
                        value={serviceId} 
                        onChange={e => setServiceId(e.target.value)} 
                        placeholder="e.g. 1" 
                        required 
                        style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '4px' }}
                    />
                </div>

                <div className="form-group" style={{ marginBottom: '15px' }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Quantity</label>
                    <input 
                        type="number" 
                        value={quantity} 
                        onChange={e => setQuantity(e.target.value)} 
                        min="1"
                        required 
                        style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '4px' }}
                    />
                </div>

                <button type="submit" className="login-btn" style={{ width: '100%', padding: '10px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Allocate Service</button>
            </form>
        </div>
    );
}