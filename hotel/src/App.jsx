import React, { useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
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
import EditBooking from './components/EditBooking';
import './index.css';

export default function App() {
    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem('hotel_user');
        return savedUser ? JSON.parse(savedUser) : null;
    });
    
    const navigate = useNavigate();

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

   
   // Customer view detection logic: Trigger if ?view=customer is in URL OR if the path contains /viewbooking/ (even if logged out)
    const queryParams = new URLSearchParams(window.location.search);
    const isCustomerQuery = queryParams.get('view') === 'customer';
    const isViewBookingPath = window.location.pathname.includes('/viewbooking');
    
    const isCustomerViewMode = isCustomerQuery || (!user && isViewBookingPath);
    if (isCustomerViewMode) {
        return (
            <ThemeProvider>
                <Routes>
                    
                    <Route path="/:clientCode/viewbooking/:id" element={<ViewBooking />} />
                    <Route path="/viewbooking/:id" element={<ViewBooking />} />
                    <Route path="*" element={<ViewBooking />} />
                </Routes>
            </ThemeProvider>
        );
    }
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
                {/* Pass user prop so Header can access role, client_code, etc. */}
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
                            <Route path="/:clientCode/viewbooking/:id" element={<ViewBooking />} />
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