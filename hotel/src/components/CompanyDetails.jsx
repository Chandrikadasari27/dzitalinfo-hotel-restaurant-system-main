import React, { useState, useEffect } from 'react';
import { callApi } from '../services/api';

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
        landline: '',
        gst_number: '',
        status: 'active'
    });

    const emptyForm = {
        company_name: '', tagline: '', address: '', phone: '', email: '',
        tax_number: '', currency: 'INR', proporator_name: '', aadhar_number: '',
        city: '', state: '', country: '', bank_name: '', account_number: '',
        IFSC_Code: '', UPI: '', landline: '', gst_number: '', status: 'active'
    };

    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState({ text: '', type: '' });

    useEffect(() => {
        fetchCompanies();
    }, []);

    // REPLACE FROM HERE: fetchCompanies
    const fetchCompanies = async () => {
        setLoading(true);
        try {
            const data = await callApi('get_company_details', {});
            console.log("Fetched Companies Data:", data);

            if (Array.isArray(data)) {
                setCompanies(data);
            } else if (data && Array.isArray(data.companies)) {
                setCompanies(data.companies);
            } else if (data && Array.isArray(data.data)) {
                setCompanies(data.data);
            } else if (data && data.company && typeof data.company === 'object' && Object.keys(data.company).length > 0) {
                setCompanies([data.company]);
            } else if (data && typeof data === 'object' && data.company_name) {
                setCompanies([data]);
            } else {
                setCompanies([]);
            }
        } catch (error) {
            console.error('Error fetching company details:', error);
            setCompanies([]);
        } finally {
            setLoading(false);
        }
    };
    // REPLACE TO HERE

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleEdit = (comp) => {
        const targetId = comp.company_id ?? comp.id;
        setEditingId(targetId);
        setFormData({
            company_name: comp.company_name || '',
            tagline: comp.tagline || '',
            address: comp.address || '',
            phone: comp.phone || '',
            email: comp.email || '',
            tax_number: comp.tax_number || '',
            currency: comp.currency || 'INR',
            proporator_name: comp.proporator_name || '',
            aadhar_number: comp.aadhar_number || '',
            city: comp.city || '',
            state: comp.state || '',
            country: comp.country || '',
            bank_name: comp.bank_name || '',
            account_number: comp.account_number || '',
            IFSC_Code: comp.IFSC_Code || '',
            UPI: comp.UPI || '',
            landline: comp.landline || '',
            gst_number: comp.gst_number || '',
            status: comp.status || 'active'
        });
        setMessage({ text: '', type: '' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setFormData(emptyForm);
        setMessage({ text: '', type: '' });
    };

    const handleDelete = async (comp) => {
        const targetId = comp.company_id ?? comp.id;
        if (!targetId) {
            setMessage({ text: 'Company ID not found for deletion.', type: 'error' });
            return;
        }
        if (!window.confirm(`Are you sure you want to delete "${comp.company_name || 'this company'}"?`)) {
            return;
        }

        setMessage({ text: '', type: '' });
        try {
            const result = await callApi('delete_company_details', { company_id: targetId });
            if (result && (result.success || result.status === 'success' || result.message)) {
                if (editingId === targetId) {
                    handleCancelEdit();
                }
                setMessage({ text: 'Company record deleted successfully!', type: 'success' });
                await fetchCompanies();
            } else {
                setMessage({ text: result?.error || 'Failed to delete company record.', type: 'error' });
            }
        } catch (error) {
            console.error('Error deleting company details:', error);
            setMessage({ text: 'An error occurred while deleting.', type: 'error' });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage({ text: '', type: '' });

        try {
            const isUpdate = Boolean(editingId);
            const actionName = isUpdate ? 'update_company_details' : 'save_company_details';
            const payload = isUpdate ? { ...formData, company_id: editingId } : formData;
            const result = await callApi(actionName, payload);

            // REPLACE FROM HERE: success condition & fetchCompanies
            if (result && (result.success || result.status === 'success' || result.id || result.message)) {
                setMessage({
                    text: isUpdate ? 'Company details updated successfully!' : 'Company details added as a new row successfully!',
                    type: 'success'
                });
                setEditingId(null);
                setFormData(emptyForm);
                await fetchCompanies();
            } else {
                setMessage({ text: result?.error || 'Failed to save company details.', type: 'error' });
            }
            // REPLACE TO HERE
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
                    <h3 style={{ fontSize: '16px', color: '#334155', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px', marginBottom: '15px' }}>
                        {editingId ? `Edit Company Details (#${editingId})` : 'Add New Company Details Entry'}
                    </h3>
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
                    <input type="text" name="aadhar_number" value={formData.aadhar_number} onChange={handleChange} placeholder="[Aadhaar Redacted]" style={inputStyle} />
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
                    <label style={labelStyle}>Landline</label>
                    <input type="text" name="landline" value={formData.landline} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>GST Number</label>
                    <input type="text" name="gst_number" value={formData.gst_number} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                    <label style={labelStyle}>Status</label>
                    <select name="status" value={formData.status} onChange={handleChange} style={inputStyle}>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>

                <div style={{ gridColumn: '1 / -1', marginTop: '10px', textAlign: 'right', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    {editingId && (
                        <button type="button" onClick={handleCancelEdit} style={{
                            backgroundColor: '#e2e8f0',
                            color: '#334155',
                            border: 'none',
                            padding: '10px 20px',
                            fontSize: '14px',
                            fontWeight: '600',
                            borderRadius: '6px',
                            cursor: 'pointer'
                        }}>
                            Cancel
                        </button>
                    )}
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
                        {editingId ? 'Update Row' : 'Add New Row'}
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
                            <th style={{ padding: '12px' }}>Landline</th>
                            <th style={{ padding: '12px' }}>GST Number</th>
                            <th style={{ padding: '12px' }}>Status</th>
                            <th style={{ padding: '12px' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {companies.length > 0 ? (
                            companies.map((comp, index) => {
                                const rowId = comp.company_id ?? comp.id ?? index;
                                return (
                                    <tr key={rowId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '12px' }}>{comp.company_id ?? comp.id ?? '-'}</td>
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
                                        <td style={{ padding: '12px' }}>{comp.landline || '-'}</td>
                                        <td style={{ padding: '12px' }}>{comp.gst_number || '-'}</td>
                                        <td style={{ padding: '12px' }}>{comp.status || 'active'}</td>
                                        <td style={{ padding: '12px' }}>
                                            <div style={{ display: 'flex', gap: '6px' }}>
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(comp)}
                                                    style={{
                                                        backgroundColor: '#0284c7',
                                                        color: '#fff',
                                                        border: 'none',
                                                        padding: '5px 10px',
                                                        borderRadius: '4px',
                                                        fontSize: '12px',
                                                        cursor: 'pointer',
                                                        fontWeight: '500'
                                                    }}
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(comp)}
                                                    style={{
                                                        backgroundColor: '#dc2626',
                                                        color: '#fff',
                                                        border: 'none',
                                                        padding: '5px 10px',
                                                        borderRadius: '4px',
                                                        fontSize: '12px',
                                                        cursor: 'pointer',
                                                        fontWeight: '500'
                                                    }}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan="21" style={{ padding: '20px', textAlign: 'center', color: '#94a3b8' }}>No company records found.</td>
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