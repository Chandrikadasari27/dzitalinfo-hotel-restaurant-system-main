hlo
import React from 'react';
import { useTheme } from '../context/ThemeContext';

export default function Header({ user, onLogout }) {
    const { theme, toggleTheme } = useTheme();

    return (
        <header className="header-bar">
            <h2>dzitalinfo-hotel-rooms-bookings</h2>
            <div className="header-right">
                <button onClick={toggleTheme} className="theme-btn">
                    {theme === 'light' ? '🌙 Dark Mode' : '☀️ Light Mode'}
                </button>
                <span className="user-welcome">Role: <b>{user?.role}</b></span>
                <button onClick={onLogout} className="logout-btn">Logout</button>
            </div>
        </header>
    );
}