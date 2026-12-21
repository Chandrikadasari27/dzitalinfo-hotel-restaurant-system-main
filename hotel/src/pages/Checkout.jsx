import React, { useState } from 'react';
import { callApi } from '../services/api';

export default function Checkout() {
    const [bookingId, setBookingId] = useState('');
    const [checkoutData, setCheckoutData] = useState(null);
    const [checkoutId, setCheckoutId] = useState(null);
    
    // Payment form states
    const [paymentMode, setPaymentMode] = useState('cash');
    const [cashAmount, setCashAmount] = useState('');
    const [onlineAmount, setOnlineAmount] = useState('');

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [step, setStep] = useState(1); // Step 1: Calculate & Generate Checkout, Step 2: Process Payment

    // Step 1: Calculate Checkout
    const handleCalculateCheckout = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const payload = { booking_id: parseInt(bookingId) };

        console.log("--- TESTING CALCULATE CHECKOUT API REQUEST ---");
        console.log("Action: calculate_checkout");
        console.log("Payload sent to server:", payload);

        const res = await callApi('calculate_checkout', payload);

        console.log("Response received from server:", res);
        console.log("----------------------------------------------");

        if (res.subtotal !== undefined) {
            setCheckoutData(res);
            setSuccess('Bill calculated successfully!');
        } else {
            setError(res.error || 'Failed to calculate checkout bill.');
        }
    };

    // Step 2: Process Checkout Summary Generation
    const handleProcessCheckout = async () => {
        setError('');
        setSuccess('');

        const payload = {
            booking_id: parseInt(bookingId),
            total_room_charges: checkoutData.total_room_charges,
            total_service_charges: checkoutData.total_service_charges,
            subtotal: checkoutData.subtotal,
            advance_paid_deduction: checkoutData.advance_paid_deduction,
            final_payable_amount: checkoutData.final_payable_amount
        };

        console.log("--- TESTING PROCESS CHECKOUT API REQUEST ---");
        console.log("Action: process_checkout");
        console.log("Payload sent to server:", payload);

        const res = await callApi('process_checkout', payload);

        console.log("Response received from server:", res);
        console.log("--------------------------------------------");

        if (res.checkout_id) {
            setCheckoutId(res.checkout_id);
            setSuccess(`Check-out summary generated! Checkout ID: ${res.checkout_id}. Proceed to payment.`);
            setStep(2);
        } else {
            setError(res.error || 'Failed to process checkout summary.');
        }
    };

    // Step 3: Process Transaction (Cash, Online, or Both)
    const handleProcessTransaction = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const payload = {
            booking_id: parseInt(bookingId),
            checkout_id: parseInt(checkoutId),
            payment_mode: paymentMode,
            cash_amount: cashAmount ? parseFloat(cashAmount) : 0,
            online_amount: onlineAmount ? parseFloat(onlineAmount) : 0
        };

        console.log("--- TESTING PROCESS TRANSACTION API REQUEST ---");
        console.log("Action: process_transaction");
        console.log("Payload sent to server:", payload);

        const res = await callApi('process_transaction', payload);

        console.log("Response received from server:", res);
        console.log("----------------------------------------------");

        if (res.transaction_id) {
            setSuccess(`Payment settled successfully! Transaction ID: ${res.transaction_id}, Total Paid: ₹${res.total_paid}`);
        } else {
            setError(res.error || 'Failed to process transaction payment.');
        }
    };

    return (
        <div className="checkout-container">
            <h2>Check-out & Transactions Module</h2>
            <p className="subtext">Compute final guest bills and settle payments via cash, online, or split modes.</p>

            {error && <p className="error-msg">{error}</p>}
            {success && <p className="success-msg" style={{ color: '#22c55e', fontSize: '13px', marginBottom: '10px' }}>{success}</p>}

            {step === 1 && (
                <div>
                    <form onSubmit={handleCalculateCheckout} className="checkout-form" style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '8px', border: '1px solid var(--border-color)', maxWidth: '400px', marginBottom: '20px' }}>
                        <h3>Step 1: Calculate Bill</h3>
                        <div className="form-group" style={{ marginBottom: '15px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Booking ID</label>
                            <input 
                                type="number" 
                                value={bookingId} 
                                onChange={e => setBookingId(e.target.value)} 
                                placeholder="e.g. 1" 
                                required 
                                style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '4px' }}
                            />
                        </div>
                        <button type="submit" className="login-btn" style={{ width: '100%', padding: '10px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Calculate Charges</button>
                    </form>

                    {checkoutData && (
                        <div className="bill-summary" style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '8px', border: '1px solid var(--border-color)', maxWidth: '400px' }}>
                            <h4>Bill Summary</h4>
                            <p>Total Room Charges: ₹{checkoutData.total_room_charges}</p>
                            <p>Total Service Charges: ₹{checkoutData.total_service_charges}</p>
                            <p><b>Subtotal: ₹{checkoutData.subtotal}</b></p>
                            <p>Advance Paid Deduction: -₹{checkoutData.advance_paid_deduction}</p>
                            <hr style={{ borderColor: 'var(--border-color)' }}/>
                            <p><b>Final Payable Amount: ₹{checkoutData.final_payable_amount}</b></p>
                            
                            <button onClick={handleProcessCheckout} className="login-btn" style={{ width: '100%', padding: '10px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', marginTop: '15px' }}>Proceed to Checkout</button>
                        </div>
                    )}
                </div>
            )}

            {step === 2 && (
                <form onSubmit={handleProcessTransaction} className="transaction-form" style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '8px', border: '1px solid var(--border-color)', maxWidth: '400px', marginBottom: '20px' }}>
                    <h3>Step 2: Final Settlement Payment</h3>
                    <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '15px' }}>Checkout ID: <b>{checkoutId}</b></p>

                    <div className="form-group" style={{ marginBottom: '15px' }}>
                        <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Payment Mode</label>
                        <select 
                            value={paymentMode} 
                            onChange={e => setPaymentMode(e.target.value)} 
                            style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '4px' }}
                        >
                            <option value="cash">Cash Only</option>
                            <option value="online">Online Only</option>
                            <option value="both">Both (Split Payment)</option>
                        </select>
                    </div>

                    {(paymentMode === 'cash' || paymentMode === 'both') && (
                        <div className="form-group" style={{ marginBottom: '15px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Cash Amount (₹)</label>
                            <input 
                                type="number" 
                                value={cashAmount} 
                                onChange={e => setCashAmount(e.target.value)} 
                                placeholder="e.g. 1000.00" 
                                step="0.01" 
                                required={paymentMode === 'cash' || paymentMode === 'both'} 
                                style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '4px' }}
                            />
                        </div>
                    )}

                    {(paymentMode === 'online' || paymentMode === 'both') && (
                        <div className="form-group" style={{ marginBottom: '15px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Online Amount (₹)</label>
                            <input 
                                type="number" 
                                value={onlineAmount} 
                                onChange={e => setOnlineAmount(e.target.value)} 
                                placeholder="e.g. 500.00" 
                                step="0.01" 
                                required={paymentMode === 'online' || paymentMode === 'both'} 
                                style={{ width: '100%', padding: '8px', boxSizing: 'border-box', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-color)', borderRadius: '4px' }}
                            />
                        </div>
                    )}

                    <button type="submit" className="login-btn" style={{ width: '100%', padding: '10px', backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Complete Transaction</button>
                </form>
            )}
        </div>
    );
}