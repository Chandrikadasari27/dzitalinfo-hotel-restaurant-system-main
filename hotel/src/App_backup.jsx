kkimport React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Login from './pages/Login';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import Footer from './components/Footer';
import Dashboard from './pages/Dashboard';
import RoomsInventory from './pages/RoomsInventory';
import RoomCalendar from './pages/RoomCalendar';
import Bookings from './pages/Bookings';
import Services from './pages/Services';
import Checkout from './pages/Checkout';
import Invoice from './pages/Invoice';
import ViewBooking from './pages/ViewBooking';
import BookingHistory from './pages/BookingHistory';
import PaymentHistory from './pages/PaymentHistory';
import AddPayment from './pages/AddPayment';
import './index.css';

export default function App() {
    // Initialize user state from localStorage so it persists on page reload
    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem('hotel_user');
        return savedUser ? JSON.parse(savedUser) : null;
    });
    
    const navigate = useNavigate();
    const location = useLocation();

    const handleLoginSuccess = (userData) => {
        setUser(userData);
        localStorage.setItem('hotel_user', JSON.stringify(userData)); // Save session
        navigate('/dashboard');
    };

    const handleLogout = () => {
        setUser(null);
        localStorage.removeItem('hotel_user'); // Clear session
        navigate('/');
    };

    if (!user) {
        return (
            <ThemeProvider>
                <Routes>
                    <Route path="*" element={<Login onLoginSuccess={handleLoginSuccess} />} />
                </Routes>
            </ThemeProvider>
        );
    }

    return (
        <ThemeProvider>
            <div className="app-layout">
                <Header user={user} onLogout={handleLogout} />
                <div className="main-container">
                    <Sidebar />
                    <main className="content-area">
                        <Routes>
                            <Route path="/dashboard" element={<Dashboard />} />
                            <Route path="/rooms" element={<RoomsInventory />} />
                            <Route path="/calendar" element={<RoomCalendar />} />
                            <Route path="/bookings" element={<Bookings />} />
                            <Route path="/services" element={<Services />} />
                            <Route path="/checkout" element={<Checkout />} />
                            <Route path="/invoice" element={<Invoice />} />
                            <Route path="*" element={<Navigate to="/dashboard" replace />} />
							<Route path="/viewbooking/:id" element={<ViewBooking />} />
							<Route path="/booking-history" element={<BookingHistory />} />
							<Route path="/payment-history" element={<PaymentHistory />} />
							<Route path="/add-payment" element={<AddPayment />} />
                        </Routes>
                    </main>
                </div>
                <Footer />
            </div>
        </ThemeProvider>
    );
}