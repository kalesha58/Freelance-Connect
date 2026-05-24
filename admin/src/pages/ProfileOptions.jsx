import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../utils/api';
import { List, Plus, Pencil, Trash2, Clock, ToggleLeft, ToggleRight } from 'lucide-react';
import ProfileOptionModal from '../components/ProfileOptionModal';

const SECTIONS = [
    { key: 'location', label: 'Location' },
    { key: 'industry', label: 'Industry' },
    { key: 'education_degree', label: 'Education degree' },
    { key: 'experience_role', label: 'Experience role' },
];

const ProfileOptions = () => {
    const [activeKey, setActiveKey] = useState('location');
    const [options, setOptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [saving, setSaving] = useState(false);

    const activeSection = useMemo(
        () => SECTIONS.find((s) => s.key === activeKey) || SECTIONS[0],
        [activeKey]
    );

    const fetchOptions = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            const response = await api.get('/api/admin/profile-options', { params: { key: activeKey } });
            setOptions(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || 'Failed to load profile options.');
            setOptions([]);
        } finally {
            setLoading(false);
        }
    }, [activeKey]);

    useEffect(() => {
        fetchOptions();
    }, [fetchOptions]);

    const openAdd = () => {
        setEditing(null);
        setModalOpen(true);
    };

    const openEdit = (item) => {
        setEditing(item);
        setModalOpen(true);
    };

    const handleSave = async (payload) => {
        setSaving(true);
        setError('');
        try {
            if (editing?._id) {
                await api.put(`/api/admin/profile-options/${editing._id}`, payload);
            } else {
                await api.post('/api/admin/profile-options', { key: activeKey, ...payload });
            }
            setModalOpen(false);
            setEditing(null);
            await fetchOptions();
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || 'Save failed.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (item) => {
        if (!window.confirm(`Delete "${item.label}"? This cannot be undone.`)) return;
        try {
            setError('');
            await api.delete(`/api/admin/profile-options/${item._id}`);
            await fetchOptions();
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || 'Delete failed.');
        }
    };

    const handleToggleActive = async (item) => {
        try {
            setError('');
            await api.put(`/api/admin/profile-options/${item._id}`, { active: !item.active });
            await fetchOptions();
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || 'Update failed.');
        }
    };

    const isOther = (label) => String(label || '').trim().toLowerCase() === 'other';

    return (
        <div className="animate-fade-in">
            <header style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                    <SectionIcon />
                    <h1 style={{ fontSize: '1.75rem', fontWeight: '800', letterSpacing: '-0.02em', margin: 0 }}>
                        Profile Options
                    </h1>
                </div>
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>
                    Manage Complete Profile dropdown lists shown in the mobile app.
                </p>
            </header>

            {error && (
                <div className="card" style={{ marginBottom: '1rem', borderColor: 'var(--danger)', color: 'var(--danger)' }}>
                    {error}
                </div>
            )}

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                {SECTIONS.map((section) => (
                    <button
                        key={section.key}
                        type="button"
                        className={`btn ${activeKey === section.key ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setActiveKey(section.key)}
                    >
                        {section.label}
                    </button>
                ))}
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '1rem 1.25rem',
                        borderBottom: '1px solid var(--border)',
                    }}
                >
                    <div>
                        <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>{activeSection.label}</h2>
                        <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                            {options.length} option{options.length === 1 ? '' : 's'}
                        </p>
                    </div>
                    <button type="button" className="btn btn-primary" onClick={openAdd}>
                        <Plus size={16} style={{ marginRight: '0.35rem' }} />
                        Add option
                    </button>
                </div>

                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-light)' }}>
                        <Clock className="animate-spin" style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                        Loading options…
                    </div>
                ) : options.length === 0 ? (
                    <EmptyState />
                ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ background: 'var(--bg-muted)', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                <th style={thStyle}>Label</th>
                                <th style={thStyle}>Order</th>
                                <th style={thStyle}>Status</th>
                                <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {options.map((item) => (
                                <tr key={item._id} style={{ borderTop: '1px solid var(--border)' }}>
                                    <td style={tdStyle}>{item.label}</td>
                                    <td style={tdStyle}>{item.sortOrder ?? 0}</td>
                                    <td style={tdStyle}>
                                        <span
                                            style={{
                                                display: 'inline-block',
                                                padding: '0.15rem 0.5rem',
                                                borderRadius: '999px',
                                                fontSize: '0.75rem',
                                                fontWeight: 600,
                                                background: item.active ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                                                color: item.active ? '#10b981' : '#ef4444',
                                            }}
                                        >
                                            {item.active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                                            {!isOther(item.label) && (
                                                <button
                                                    type="button"
                                                    className="btn btn-secondary"
                                                    title={item.active ? 'Deactivate' : 'Activate'}
                                                    onClick={() => handleToggleActive(item)}
                                                    style={{ padding: '0.4rem 0.55rem' }}
                                                >
                                                    {item.active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                className="btn btn-secondary"
                                                onClick={() => openEdit(item)}
                                                style={{ padding: '0.4rem 0.55rem' }}
                                            >
                                                <Pencil size={16} />
                                            </button>
                                            {!isOther(item.label) && (
                                                <button
                                                    type="button"
                                                    className="btn btn-secondary"
                                                    onClick={() => handleDelete(item)}
                                                    style={{ padding: '0.4rem 0.55rem', color: 'var(--danger)' }}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <ProfileOptionModal
                open={modalOpen}
                onClose={() => {
                    setModalOpen(false);
                    setEditing(null);
                }}
                onSave={handleSave}
                saving={saving}
                initial={editing}
                keyLabel={activeSection.label}
            />
        </div>
    );
};

function SectionIcon() {
    return (
        <div
            style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'rgba(99,102,241,0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(99,102,241,0.2)',
            }}
        >
            <List size={22} color="#6366f1" />
        </div>
    );
}

function EmptyState() {
    return (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            No options yet. Add the first one for this section.
        </div>
    );
}

const thStyle = { padding: '0.75rem 1rem', fontWeight: 600 };
const tdStyle = { padding: '0.85rem 1rem', fontSize: '0.9rem' };

export default ProfileOptions;
