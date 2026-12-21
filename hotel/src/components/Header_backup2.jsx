import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { callApi } from '../services/api';

export default function Header({ user, onLogout }) {
    const { theme, toggleTheme } = useTheme();
    const [companyInfo, setCompanyInfo] = useState({
        company_name: 'METRO CONVENTION & STAY',
        phone: '9013798945'
    });

    useEffect(() => {
        const fetchCompanyDetails = async () => {
            const res = await callApi('get_company_info');
            if (res && res.company_name) {
                setCompanyInfo(res);
            }
        };
        fetchCompanyDetails();
    }, []);

    return (
        <header className="header-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 25px' }}>
            <div className="header-brand">
                <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 'bold', color: '#ffffff', letterSpacing: '0.5px' }}>
                    {companyInfo.company_name}
                </h2>
                {companyInfo.phone && (
                    <span style={{ fontSize: '13px', color: '#cbd5e1', display: 'block', marginTop: '4px', fontWeight: '500' }}>
                        📞 Phone: {companyInfo.phone}
                    </span>
                )}
            </div>
            <div className="header-right" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <button onClick={toggleTheme} className="theme-btn">
                    {theme === 'light' ? '🌙 Dark Mode' : '☀️ Light Mode'}
                </button>
                <span className="user-welcome">Role: <b>{user?.role}</b></span>
                <button onClick={onLogout} className="logout-btn">Logout</button>
            </div>
        </header>
    );
}