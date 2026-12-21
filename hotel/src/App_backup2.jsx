import React, { useState, useEffect } from 'react';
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
import CompanyDetails from './components/CompanyDetails';
import './index.css';
import EditBooking from './components/EditBooking';

export default function App() {
    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem('hotel_user');
        return savedUser ? JSON.parse(savedUser) : null;
    });
    
    const navigate = useNavigate();
    const location = useLocation();

    const handleLoginSuccess = (userData) => {
        setUser(userData);
        localStorage.setItem('hotel_user', JSON.stringify(userData));
        navigate('/dashboard');
    };

    const handleLogout = () => {
        setUser(null);
        localStorage.removeItem('hotel_user');
        navigate('/');
    };

    // Customer View ni detect cheyyadaniki:
    // 1. URL lo ?view=customer unna
    // 2. Leda user login avvakunda direct ga /viewbooking URL open chesina
    const queryParams = new URLSearchParams(window.location.search);
    const isCustomerQuery = queryParams.get('view') === 'customer';
    const isViewBookingPath = window.location.pathname.includes('/viewbooking');
    
    // Asalu customer view ah kaada ani final check (User login unte idhi false avtundi, lekapothe true avtundi)
    const isCustomerViewMode = isCustomerQuery || (!user && isViewBookingPath);

    // Customer view mode ayithe, header/sidebar lekunda kevalam ViewBooking page matrame render avtundi
    if (isCustomerViewMode) {
        return (
            <ThemeProvider>
                <Routes>
                    <Route path="/viewbooking/:id" element={<ViewBooking />} />
                    <Route path="*" element={<ViewBooking />} />
                </Routes>
            </ThemeProvider>
        );
    }

    // User login lekapote Login page chupinchali
    if (!user) {
        return (
            <ThemeProvider>
                <Routes>
                    <Route path="*" element={<Login onLoginSuccess={handleLoginSuccess} />} />
                </Routes>
            </ThemeProvider>
        );
    }

    // Admin login ayi unte -> Header, Sidebar tho saha anni pages (ViewBooking tho patu) kanipistayi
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
                            <Route path="/viewbooking/:id" element={<ViewBooking />} />
							<Route path="/editbooking/:id" element={<EditBooking />} />
                            <Route path="/booking-history" element={<BookingHistory />} />
                            <Route path="/payment-history" element={<PaymentHistory />} />
                            <Route path="/add-payment" element={<AddPayment />} />
							<Route path="/company-details" element={<CompanyDetails />} />
                            <Route path="*" element={<Navigate to="/dashboard" replace />} />
                        </Routes>
                    </main>
                </div>
                <Footer />
            </div>
        </ThemeProvider>
    );
}