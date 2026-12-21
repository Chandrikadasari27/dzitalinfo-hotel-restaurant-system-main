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
            const res = await callApi('get_company_details', {});
            console.log("--- HEADER COMPANY DETAILS RESPONSE ---", res);
            
            // Check if it returns an array of companies or a single company object
            if (res && Array.isArray(res.companies) && res.companies.length > 0) {
                const comp = res.companies[0];
                setCompanyInfo({
                    company_name: comp.company_name || comp.name || 'METRO CONVENTION & STAY',
                    phone: comp.phone || comp.mobile || '9013798945'
                });
            } else if (res && (res.company_name || res.name)) {
                setCompanyInfo({
                    company_name: res.company_name || res.name,
                    phone: res.phone || res.mobile || '9013798945'
                });
            } else {
                setCompanyInfo({
                    company_name: 'METRO CONVENTION & STAY', 
                    phone: '9013798945'                
                });
            }
        };
        fetchCompanyDetails();
    }, [user]);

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