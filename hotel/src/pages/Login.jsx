import React, { useState } from 'react';
import { callApi } from '../services/api';

export default function Login({ onLoginSuccess }) {
    const [clientCode, setClientCode] = useState('');
    const [username, setUsername] = useState('admin');
    const [password, setPassword] = useState('1234');
    const [error, setError] = useState('');

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');

        const payload = { username, password, client_code: clientCode };
        
        console.log("--- TESTING LOGIN API REQUEST ---");
        console.log("Action: login");
        console.log("Payload sent to server:", payload);

        const res = await callApi('login', payload);

        console.log("Response received from server:", res);
        console.log("----------------------------------");

        if (res.user_id) {
            onLoginSuccess(res);
        } else {
            setError(res.error || 'Invalid username, password, or client code.');
        }
    };

    return (
        <div className="login-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg-color)' }}>
            <form onSubmit={handleLogin} className="login-form" style={{ background: 'var(--card-bg)', padding: '30px', borderRadius: '12px', border: '1px solid var(--border-color)', width: '100%', maxWidth: '380px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                <h2 style={{ marginTop: 0, marginBottom: '5px' }}>Hotel System Login</h2>
                <p className="subtext" style={{ marginBottom: '20px', fontSize: '12px', color: '#64748b' }}>dzitalinfo-hotel-rooms-bookings</p>
                
                {error && <p className="error-msg" style={{ background: '#fee2e2', color: '#991b1b', padding: '8px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{error}</p>}
                
                <div className="form-group" style={{ marginBottom: '15px' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '5px' }}>Client Code</label>
                    <input 
                        type="text" 
                        value={clientCode} 
                        onChange={e => setClientCode(e.target.value)} 
                        placeholder="e.g. mpdggnaz_dzitalinfo-hotel-rooms-bookings" 
                        required 
                        style={{ width: '100%', padding: '9px', boxSizing: 'border-box', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} 
                    />
                </div>

                <div className="form-group" style={{ marginBottom: '15px' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '5px' }}>Username</label>
                    <input 
                        type="text" 
                        value={username} 
                        onChange={e => setUsername(e.target.value)} 
                        required 
                        style={{ width: '100%', padding: '9px', boxSizing: 'border-box', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} 
                    />
                </div>

                <div className="form-group" style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '5px' }}>Password</label>
                    <input 
                        type="password" 
                        value={password} 
                        onChange={e => setPassword(e.target.value)} 
                        required 
                        style={{ width: '100%', padding: '9px', boxSizing: 'border-box', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', fontSize: '13px' }} 
                    />
                </div>

                <button type="submit" className="login-btn" style={{ width: '100%', padding: '11px', backgroundColor: 'var(--primary-color)', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '14px' }}>Login</button>
            </form>
        </div>
    );
}