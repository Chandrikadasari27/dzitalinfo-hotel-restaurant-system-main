import React, { useState, useEffect } from 'react';

export default function CompanyDetails() {
    const [companies, setCompanies] = useState([]);
    const [formData, setFormData] = useState({
        company_name: '',
        tagline: '',
        address: '',
        phone: '',
        email: '',
        tax_number: '',
        currency: 'INR',
        proporator_name: '',
        aadhar_number: '',
        city: '',
        state: '',
        country: '',
        bank_name: '',
        account_number: '',
        IFSC_Code: '',
        UPI: '',
        status: 'active'
    });

    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState({ text: '', type: '' });

    useEffect(() => {
        fetchCompanies();
    }, []);

   const fetchCompanies = async () => {
        try {
            const savedUser = JSON.parse(localStorage.getItem('hotel_user') || '{}');
            const clientCode = savedUser.client_code || '';

            const response = await fetch(`http://localhost/dzitalinfo-hotel-rooms-bookings-api/api.php?action=get_company_details&client_code=${clientCode}`);
            if (response.ok) {
                const data = await response.json();
                console.log("Fetched Companies Data:", data); 
                
                if (data && Array.isArray(data.companies)) {
                    setCompanies(data.companies);
                } else if (data && data.company_name) {
                    setCompanies([data]);
                } else {
                    setCompanies([]);
                }
            }
        } catch (error) {
            console.error('Error fetching company details:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage({ text: '', type: '' });

        try {
            // లోకల్ స్టోరేజ్ నుండి client_code తీసుకోవడం
            const savedUser = JSON.parse(localStorage.getItem('hotel_user') || '{}');
            const clientCode = savedUser.client_code || '';

            // పేలోడ్‌లో client_code ని చేర్చడం
            const payload = {
                ...formData,
                client_code: clientCode
            };

            const response = await fetch('http://localhost/dzitalinfo-hotel-rooms-bookings-api/api.php?action=save_company_details', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                const result = await response.json();
                if (result.success) {
                    setMessage({ text: 'Company details added as a new row successfully!', type: 'success' });
                    setFormData({
                        company_name: '', tagline: '', address: '', phone: '', email: '',
                        tax_number: '', currency: 'INR', proporator_name: '', aadhar_number: '',
                        city: '', state: '', country: '', bank_name: '', account_number: '',
                        IFSC_Code: '', UPI: '', status: 'active'
                    });
                    fetchCompanies();
                } else {
                    setMessage({ text: result.error || 'Failed to add company details.', type: 'error' });
                }
            } else {
                setMessage({ text: 'Failed to add company details.', type: 'error' });
            }
        } catch (error) {
            console.error('Error saving company details:', error);
            setMessage({ text: 'An error occurred while saving.', type: 'error' });
        }
    };

    if (loading) return <div style={{ padding: '20px' }}>Loading company details...</div>;

    return (
        <div style={{ padding: '24px', maxWidth: '1100px', margin: '0 auto' }}>
            <h2 style={{ marginBottom: '20px', color: '#1e293b' }}>🏢 Company Profile & Details </h2>

            {message.text && (
                <div style={{
                    padding: '12px 16px',
                    marginBottom: '20px',
                    borderRadius: '6px',
                    backgroundColor: message.type === 'success' ? '#dcfce7' : '#fee2e2',
                    color: message.type === 'success' ? '#166534' : '#991b1b',
                    fontSize: '14px'
                }}>
                    {message.text}
                </div>
            )}

            {/* Add New Company Form */}
            <form onSubmit={handleSubmit} style={{
                background: '#fff',
                padding: '24px',
                borderRadius: '12px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '20px',
                marginBottom: '40px'
            }}>
                <div style={{ gridColumn: '1 / -1' }}>
                    <h3 style={{ fontSize: '16px', color: '#334155', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px', marginBottom: '15px' }}>Add New Company Details Entry</h3>
                </div>

                <div>
                    <label style={labelStyle}>Company Name</label>
                    <input type="text" name="company_name" value={formData.company_name} onChange={handleChange} required style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Tagline</label>
                    <input type="text" name="tagline" value={formData.tagline} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Email</label>
                    <input type="email" name="email" value={formData.email} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Phone</label>
                    <input type="text" name="phone" value={formData.phone} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Tax Number / GSTIN</label>
                    <input type="text" name="tax_number" value={formData.tax_number} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Currency</label>
                    <input type="text" name="currency" value={formData.currency} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Proprietor Name</label>
                    <input type="text" name="proporator_name" value={formData.proporator_name} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Aadhar Number</label>
                    <input type="text" name="aadhar_number" value={formData.aadhar_number} onChange={handleChange} style={inputStyle} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                    <label style={labelStyle}>Address</label>
                    <textarea name="address" value={formData.address} onChange={handleChange} rows="2" style={{ ...inputStyle, resize: 'vertical' }} />
                </div>
                <div>
                    <label style={labelStyle}>City</label>
                    <input type="text" name="city" value={formData.city} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>State</label>
                    <input type="text" name="state" value={formData.state} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Country</label>
                    <input type="text" name="country" value={formData.country} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Bank Name</label>
                    <input type="text" name="bank_name" value={formData.bank_name} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Account Number</label>
                    <input type="text" name="account_number" value={formData.account_number} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>IFSC Code</label>
                    <input type="text" name="IFSC_Code" value={formData.IFSC_Code} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>UPI ID</label>
                    <input type="text" name="UPI" value={formData.UPI} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Status</label>
                    <select name="status" value={formData.status} onChange={handleChange} style={inputStyle}>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>

                <div style={{ gridColumn: '1 / -1', marginTop: '10px', textAlign: 'right' }}>
                    <button type="submit" style={{
                        backgroundColor: '#2563eb',
                        color: '#fff',
                        border: 'none',
                        padding: '10px 24px',
                        fontSize: '14px',
                        fontWeight: '600',
                        borderRadius: '6px',
                        cursor: 'pointer'
                    }}>
                        Add New Row
                    </button>
                </div>
            </form>

            {/* Display Existing Company Rows in a Table with Horizontal Scroll */}
            <h3 style={{ marginBottom: '15px', color: '#1e293b' }}>Saved Company Records </h3>
            <div style={{ background: '#fff', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflowX: 'auto', maxWidth: '100%' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px', whiteSpace: 'nowrap' }}>
                    <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                            <th style={{ padding: '12px' }}>ID</th>
                            <th style={{ padding: '12px' }}>Company Name</th>
                            <th style={{ padding: '12px' }}>Tagline</th>
                            <th style={{ padding: '12px' }}>Phone</th>
                            <th style={{ padding: '12px' }}>Email</th>
                            <th style={{ padding: '12px' }}>Tax Number / GSTIN</th>
                            <th style={{ padding: '12px' }}>Currency</th>
                            <th style={{ padding: '12px' }}>Proprietor Name</th>
                            <th style={{ padding: '12px' }}>Aadhar Number</th>
                            <th style={{ padding: '12px' }}>Address</th>
                            <th style={{ padding: '12px' }}>City</th>
                            <th style={{ padding: '12px' }}>State</th>
                            <th style={{ padding: '12px' }}>Country</th>
                            <th style={{ padding: '12px' }}>Bank Name</th>
                            <th style={{ padding: '12px' }}>Account Number</th>
                            <th style={{ padding: '12px' }}>IFSC Code</th>
                            <th style={{ padding: '12px' }}>UPI ID</th>
                            <th style={{ padding: '12px' }}>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {companies.length > 0 ? (
                            companies.map((comp) => (
                                <tr key={comp.company_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                    <td style={{ padding: '12px' }}>{comp.company_id}</td>
                                    <td style={{ padding: '12px', fontWeight: '600' }}>{comp.company_name || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.tagline || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.phone || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.email || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.tax_number || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.currency || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.proporator_name || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.aadhar_number || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.address || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.city || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.state || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.country || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.bank_name || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.account_number || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.IFSC_Code || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.UPI || '-'}</td>
                                    <td style={{ padding: '12px' }}>{comp.status || 'active'}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="18" style={{ padding: '20px', textAlign: 'center', color: '#94a3b8' }}>No company records found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

const labelStyle = {
    display: 'block',
    fontSize: '13px',
    fontWeight: '600',
    marginBottom: '6px',
    color: '#475569'
};

const inputStyle = {
    width: '100%',
    padding: '10px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box'
};