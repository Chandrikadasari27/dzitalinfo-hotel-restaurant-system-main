import React, { useState, useEffect } from 'react';
import { callApi } from '../services/api';

export default function Dashboard() {
    const [metrics, setMetrics] = useState({
        rooms: { total: 0, available: 0, occupied: 0 },
        collections: { cash: 0, online: 0, total: 0 },
        bookings_count: 0,
        services_allocation: []
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Date Range Filters
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');

    useEffect(() => {
        fetchDashboardData();
    }, [fromDate, toDate]);

    const fetchDashboardData = async () => {
        setLoading(true);
        setError('');

        const payload = {
            from_date: fromDate || null,
            to_date: toDate || null
        };

        const res = await callApi('get_dashboard_metrics', payload);

        if (res && res.rooms) {
            setMetrics(res);
        } else {
            setError(res?.error || 'Failed to fetch dashboard analytics.');
        }
        setLoading(false);
    };

    return (
        <div style={{ padding: '10px 20px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '15px' }}>
                <div>
                    <h2>System Dashboard & Analytics</h2>
                    <p className="subtext" style={{ margin: 0 }}>Overview of room status, financial collections, and service allocations.</p>
                </div>

                {/* Date Filter Toolbar */}
                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: '500', marginBottom: '3px' }}>From Date</label>
                        <input 
                            type="date" 
                            value={fromDate} 
                            onChange={e => setFromDate(e.target.value)} 
                            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '12px' }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: '500', marginBottom: '3px' }}>To Date</label>
                        <input 
                            type="date" 
                            value={toDate} 
                            onChange={e => setToDate(e.target.value)} 
                            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '12px' }}
                        />
                    </div>
                    {(fromDate || toDate) && (
                        <button 
                            onClick={() => { setFromDate(''); setToDate(''); }} 
                            style={{ padding: '7px 12px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {error && <p className="error-msg" style={{ background: '#fee2e2', color: '#991b1b', padding: '10px', borderRadius: '6px', marginBottom: '15px' }}>{error}</p>}

            {loading ? (
                <p style={{ textAlign: 'center', padding: '40px', opacity: 0.7 }}>Loading analytics dashboard...</p>
            ) : (
                <>
                    {/* Metric Cards Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px', marginBottom: '25px' }}>
                        
                        {/* Total Collection Card */}
                        <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                            <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Total Revenue</span>
                            <h2 style={{ margin: '8px 0 4px 0', color: '#0f172a', fontSize: '26px' }}>₹{metrics.collections.total.toFixed(2)}</h2>
                            <span style={{ fontSize: '11px', color: '#16a34a' }}>Combined Cash & Online</span>
                        </div>

                        {/* Cash Collection Card */}
                        <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                            <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Cash Collection</span>
                            <h2 style={{ margin: '8px 0 4px 0', color: '#16a34a', fontSize: '26px' }}>₹{metrics.collections.cash.toFixed(2)}</h2>
                            <span style={{ fontSize: '11px', opacity: 0.7 }}>Physical currency ledger</span>
                        </div>

                        {/* Online Collection Card */}
                        <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                            <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Online Collection</span>
                            <h2 style={{ margin: '8px 0 4px 0', color: '#2563eb', fontSize: '26px' }}>₹{metrics.collections.online.toFixed(2)}</h2>
                            <span style={{ fontSize: '11px', opacity: 0.7 }}>Digital / UPI transfers</span>
                        </div>

                        {/* Rooms Occupancy Status Card */}
                        <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                            <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Rooms Overview</span>
                            <h2 style={{ margin: '8px 0 4px 0', color: 'var(--text-color)', fontSize: '22px' }}>
                                {metrics.rooms.occupied} / {metrics.rooms.total} <span style={{ fontSize: '13px', fontWeight: 'normal', color: '#64748b' }}>Occupied</span>
                            </h2>
                            <span style={{ fontSize: '11px', color: '#10b981' }}>{metrics.rooms.available} Rooms Available</span>
                        </div>

                    </div>

                    {/* Service-wise Allocations Breakdown Section */}
                    <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '15px', fontSize: '16px' }}>Service-wise Allocation Summary</h3>
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                                <thead>
                                    <tr style={{ background: 'var(--header-bg)', color: 'var(--header-text)' }}>
                                        <th style={{ padding: '12px', textAlign: 'left' }}>Service Name</th>
                                        <th style={{ padding: '12px', textAlign: 'center' }}>Total Quantity Allocated</th>
                                        <th style={{ padding: '12px', textAlign: 'right' }}>Total Revenue Generated (₹)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {metrics.services_allocation.length === 0 ? (
                                        <tr>
                                            <td colSpan="3" style={{ textAlign: 'center', padding: '25px', color: '#64748b' }}>No service allocations recorded for this period.</td>
                                        </tr>
                                    ) : (
                                        metrics.services_allocation.map((s, idx) => (
                                            <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                                <td style={{ padding: '12px', fontWeight: '500' }}>{s.service_name}</td>
                                                <td style={{ padding: '12px', textAlign: 'center' }}>{s.total_qty}</td>
                                                <td style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold', color: '#16a34a' }}>₹{parseFloat(s.total_revenue || 0).toFixed(2)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}