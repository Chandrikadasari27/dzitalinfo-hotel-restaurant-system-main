import React, { useState } from 'react';
import { callApi } from '../services/api';

export default function Login({ onLoginSuccess }) {
    const [username, setUsername] = useState('admin');
    const [password, setPassword] = useState('1234');
    const [error, setError] = useState('');

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');

        const payload = { username, password };
        
        console.log("--- TESTING LOGIN API REQUEST ---");
        console.log("Action: login");
        console.log("Payload sent to server:", payload);

        const res = await callApi('login', payload);

        console.log("Response received from server:", res);
        console.log("Debug Query from Backend:", res.debug_query);
        console.log("----------------------------------");

        if (res.user_id) {
            onLoginSuccess(res);
        } else {
            setError(res.error || 'Invalid username or password');
        }
    };

    return (
        <div className="login-container">
            <form onSubmit={handleLogin} className="login-form">
                <h2>Hotel System Login</h2>
                <p className="subtext">dzitalinfo-hotel-rooms-bookings</p>
                {error && <p className="error-msg">{error}</p>}
                <div className="form-group">
                    <label>Username</label>
                    <input type="text" value={username} onChange={e => setUsername(e.target.value)} required />
                </div>
                <div className="form-group">
                    <label>Password</label>
                    <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
                </div>
                <button type="submit" className="login-btn">Login</button>
            </form>
        </div>
    );
}