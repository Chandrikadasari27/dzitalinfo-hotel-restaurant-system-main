import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';

export default function Sidebar() {
    const [isCollapsed, setIsCollapsed] = useState(false);

    // Automatically collapse sidebar on smaller viewports for better responsiveness
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth <= 768) {
                setIsCollapsed(true);
            }
        };
        handleResize(); // Check on initial load
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const menuItems = [
        { path: '/dashboard', label: 'Dashboard', icon: '📊' },
        { path: '/rooms', label: 'Rooms Inventory', icon: '🛏️' },
        { path: '/calendar', label: 'Availability Calendar', icon: '📅' },
        { path: '/bookings', label: 'Bookings & Advance', icon: '📅' },
        { path: '/services', label: 'Service Usages', icon: '🛎️' },
        { path: '/add-payment', label: 'Add Booking Payment', icon: '💵' },
        { path: '/checkout', label: 'Check-out & Transactions', icon: '💳' },
        { path: '/invoice', label: 'Print Invoice', icon: '🖨️' },
        { path: '/booking-history', label: 'Booking History', icon: '📜' },
        { path: '/payment-history', label: 'Payment History', icon: '💳' }
    ];

    return (
        <aside className="sidebar" style={{
            width: isCollapsed ? '70px' : '250px',
            minWidth: isCollapsed ? '70px' : '250px',
            transition: 'all 0.3s ease-in-out',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            boxSizing: 'border-box',
            backgroundColor: 'var(--sidebar-bg, #0f172a)',
            color: 'var(--sidebar-text, #94a3b8)',
            borderRight: '1px solid var(--border-color, #334155)',
            padding: '20px 10px',
            height: '100%', // Fills the main container height completely down to the footer
            alignSelf: 'stretch',
            overflowY: 'auto'
        }}>
            {/* Top Title & Collapse Toggle Button */}
            <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: isCollapsed ? 'center' : 'space-between', 
                marginBottom: '20px',
                paddingBottom: '12px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
            }}>
                {!isCollapsed && (
                    <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#fff', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                        Navigation
                    </span>
                )}
                <button 
                    onClick={() => setIsCollapsed(!isCollapsed)} 
                    title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                    style={{
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid var(--border-color, #334155)',
                        color: '#fff',
                        cursor: 'pointer',
                        padding: '6px 8px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'background 0.2s'
                    }}
                >
                    {isCollapsed ? '➡️' : '⬅️'}
                </button>
            </div>

            {/* Menu Navigation List */}
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {menuItems.map((item) => (
                    <li key={item.path} style={{ width: '100%', margin: 0, padding: 0 }}>
                        <NavLink 
                            to={item.path} 
                            style={({ isActive }) => ({
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                textDecoration: 'none',
                                color: isActive ? '#ffffff' : 'var(--sidebar-text, #94a3b8)',
                                padding: '10px 12px',
                                borderRadius: '8px',
                                backgroundColor: isActive ? 'var(--primary-color, #2563eb)' : 'transparent',
                                transition: 'all 0.2s ease',
                                justifyContent: isCollapsed ? 'center' : 'flex-start',
                                whiteSpace: 'nowrap',
                                boxShadow: isActive ? '0 2px 4px rgba(37, 99, 235, 0.3)' : 'none'
                            })}
                            title={isCollapsed ? item.label : ''}
                        >
                            <span style={{ fontSize: '16px', minWidth: '20px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {item.icon}
                            </span>
                            {!isCollapsed && (
                                <span style={{ fontSize: '13px', fontWeight: '500', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {item.label}
                                </span>
                            )}
                        </NavLink>
                    </li>
                ))}
            </ul>
        </aside>
    );
}