import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { callApi } from '../services/api';

export default function EditBooking() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

   const [formData, setFormData] = useState({
        full_name: '',
        phone: '',
        company_name: '',       
        company_address: '',    
        gst_number: '',        
        room_number: '',
        check_in_date: '',
        check_out_date: '',
        booking_status: 'confirmed',
        room_fare_total: ''
    });

    useEffect(() => {
        fetchBookingDetails();
    }, [id]);

    const fetchBookingDetails = async () => {
        setLoading(true);
        setError('');
        const res = await callApi('get_booking_details', { booking_id: id });
        if (res && res.booking) {
            const data = res.booking;
           setFormData({
                full_name: data.full_name || '',
                phone: data.phone || '',
                company_name: data.company_name || '',       
                company_address: data.company_address || '', 
                gst_number: data.gst_number || '',           
                room_number: data.room_number || '',
                check_in_date: data.check_in_date ? data.check_in_date.replace(' ', 'T').slice(0, 16) : '',
                check_out_date: data.check_out_date ? data.check_out_date.replace(' ', 'T').slice(0, 16) : '',
                booking_status: data.booking_status || 'confirmed',
                room_fare_total: data.room_fare_total || ''
            });
        } else {
            setError(res?.error || 'Failed to load booking details.');
        }
        setLoading(false);
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setSuccess('');

        const payload = {
            booking_id: id,
            ...formData
        };

        const res = await callApi('update_booking', payload);

        if (res && (res.message || res.success)) {
            setSuccess('Booking updated successfully!');
            setTimeout(() => navigate('/booking-history'), 1200);
        } else {
            setError(res?.error || 'Failed to update booking.');
        }
        setSaving(false);
    };

    if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading booking details...</div>;

    return (
        <div style={{ padding: '20px', maxWidth: '650px', margin: '20px auto', background: 'var(--card-bg, #fff)', borderRadius: '12px', border: '1px solid var(--border-color, #cbd5e1)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
            <h2 style={{ marginBottom: '5px', color: 'var(--text-color, #1e293b)' }}>Edit Booking #{id}</h2>
            <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '20px' }}>Modify guest details, room number, dates, or fare total.</p>

            {error && <p style={{ background: '#fee2e2', color: '#991b1b', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{error}</p>}
            {success && <p style={{ background: '#dcfce7', color: '#166534', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{success}</p>}

           <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Guest Name</label>
                    <input type="text" name="full_name" value={formData.full_name} onChange={handleChange} required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} />
                </div>
                
                <div style={{ display: 'flex', gap: '15px' }}>
                    <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Phone Number</label>
                        <input type="text" name="phone" value={formData.phone} onChange={handleChange} required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} />
                    </div>
                    <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Room Number</label>
                        <input type="text" name="room_number" value={formData.room_number} onChange={handleChange} required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} />
                    </div>
                </div>

                <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Company Name (Optional)</label>
                    <input type="text" name="company_name" value={formData.company_name} onChange={handleChange} placeholder="e.g. Metro Convention & Stay" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} />
                </div>

                <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Company Address (Optional)</label>
                    <textarea name="company_address" value={formData.company_address} onChange={handleChange} rows="2" placeholder="e.g. Door no 8-18/1-108, Pradeep nagar, Vizianagaram" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px', resize: 'vertical' }} />
                </div>

                <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>GSTIN / GST Number (Optional)</label>
                    <input type="text" name="gst_number" value={formData.gst_number} onChange={handleChange} placeholder="e.g. 37AAAAA0000A1Z5" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} />
                </div>

                <div style={{ display: 'flex', gap: '15px' }}>
                    <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Check-in Date & Time</label>
                        <input type="datetime-local" name="check_in_date" value={formData.check_in_date} onChange={handleChange} required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} />
                    </div>
                    <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Check-out Date & Time</label>
                        <input type="datetime-local" name="check_out_date" value={formData.check_out_date} onChange={handleChange} required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} />
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '15px' }}>
                    <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Booking Status</label>
                        <select name="booking_status" value={formData.booking_status} onChange={handleChange} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }}>
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="checked_in">Checked In</option>
                            <option value="cancelled">Cancelled</option>
                        </select>
                    </div>
                    <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px' }}>Total Fare (₹)</label>
                        <input type="number" name="room_fare_total" value={formData.room_fare_total} onChange={handleChange} required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} />
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                    <button type="button" onClick={() => navigate('/booking-history')} style={{ flex: 1, padding: '10px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>Cancel</button>
                    <button type="submit" disabled={saving} style={{ flex: 1, padding: '10px', background: 'var(--primary-color, #3b82f6)', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}>{saving ? 'Updating...' : 'Save Changes'}</button>
                </div>
            </form>
        </div>
    );
}