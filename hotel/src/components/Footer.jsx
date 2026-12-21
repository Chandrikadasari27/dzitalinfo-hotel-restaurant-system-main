import React, { useEffect, useState } from 'react';
import { callApi } from '../services/api';

export default function Footer() {
    const [company, setCompany] = useState({ company_name: 'dzitalinfo', phone: '8019726260' });

    useEffect(() => {
        callApi('get_company_details').then(res => {
            if (res && res.company_name) setCompany(res);
        });
    }, []);

    return (
        <footer className="footer-bar">
            <p>&copy; 2026 {company.company_name} - Hotel Rooms Bookings System | Support Hotline: {company.phone}</p>
        </footer>
    );
}