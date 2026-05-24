import React, { useCallback, useEffect, useState } from 'react';
import api from '../utils/api';
import { Megaphone, Plus, Pencil, Trash2, Clock, ToggleLeft, ToggleRight, ExternalLink } from 'lucide-react';
import MarketingPostModal from '../components/MarketingPostModal';
import { formatDisplayDate } from '../utils/formatDisplayDate';

const thStyle = { padding: '0.75rem 1.25rem', fontWeight: 600 };
const tdStyle = { padding: '0.85rem 1.25rem', fontSize: '0.9rem', verticalAlign: 'middle' };

const MarketingPosts = () => {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [saving, setSaving] = useState(false);

    const fetchPosts = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            const response = await api.get('/api/admin/marketing-posts');
            setPosts(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || 'Failed to load marketing posts.');
            setPosts([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchPosts();
    }, [fetchPosts]);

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
                await api.put(`/api/admin/marketing-posts/${editing._id}`, payload);
            } else {
                await api.post('/api/admin/marketing-posts', payload);
            }
            setModalOpen(false);
            setEditing(null);
            await fetchPosts();
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || 'Save failed.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (item) => {
        if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
        try {
            setError('');
            await api.delete(`/api/admin/marketing-posts/${item._id}`);
            await fetchPosts();
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || 'Delete failed.');
        }
    };

    const handleToggleActive = async (item) => {
        try {
            setError('');
            await api.put(`/api/admin/marketing-posts/${item._id}`, { isActive: !item.isActive });
            await fetchPosts();
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || 'Update failed.');
        }
    };

    return (
        <div className="animate-fade-in">
            <header style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                    <Megaphone size={28} color="var(--primary)" />
                    <h1 style={{ fontSize: '1.75rem', fontWeight: '800', letterSpacing: '-0.02em', margin: 0 }}>
                        Marketing Posts
                    </h1>
                </div>
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>
                    Create promotional posts shown in the Community feed with WhatsApp and website CTAs.
                </p>
            </header>

            {error && (
                <div className="card" style={{ marginBottom: '1rem', borderColor: 'var(--danger)', color: 'var(--danger)' }}>
                    {error}
                </div>
            )}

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
                        <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>All marketing posts</h2>
                        <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                            {posts.length} post{posts.length === 1 ? '' : 's'}
                        </p>
                    </div>
                    <button type="button" className="btn btn-primary" onClick={openAdd}>
                        <Plus size={16} style={{ marginRight: '0.35rem' }} />
                        Create post
                    </button>
                </div>

                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-light)' }}>
                        <Clock className="animate-spin" style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                        Loading posts…
                    </div>
                ) : posts.length === 0 ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        No marketing posts yet. Create one to show in the Community feed.
                    </div>
                ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ background: 'var(--bg-muted)', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                <th style={thStyle}>Preview</th>
                                <th style={thStyle}>Title</th>
                                <th style={thStyle}>WhatsApp</th>
                                <th style={thStyle}>Link</th>
                                <th style={thStyle}>Status</th>
                                <th style={thStyle}>Created</th>
                                <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {posts.map((item) => (
                                <tr key={item._id} style={{ borderTop: '1px solid var(--border)' }}>
                                    <td style={tdStyle}>
                                        {item.imageUrl ? (
                                            <img
                                                src={item.imageUrl}
                                                alt=""
                                                style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover' }}
                                            />
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                    <td style={tdStyle}>
                                        <div style={{ fontWeight: 600 }}>{item.title}</div>
                                        {item.caption && (
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                                                {item.caption.length > 60 ? `${item.caption.slice(0, 60)}…` : item.caption}
                                            </div>
                                        )}
                                    </td>
                                    <td style={tdStyle}>{item.whatsappNumber || '—'}</td>
                                    <td style={tdStyle}>
                                        {item.externalLink ? (
                                            <a
                                                href={item.externalLink}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{ color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                            >
                                                Link <ExternalLink size={12} />
                                            </a>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                    <td style={tdStyle}>
                                        <span
                                            style={{
                                                display: 'inline-block',
                                                padding: '0.15rem 0.5rem',
                                                borderRadius: '999px',
                                                fontSize: '0.75rem',
                                                fontWeight: 600,
                                                background: item.isActive !== false ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                                                color: item.isActive !== false ? '#10b981' : '#ef4444',
                                            }}
                                        >
                                            {item.isActive !== false ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td style={{ ...tdStyle, color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                        {formatDisplayDate(item.createdAt)}
                                    </td>
                                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                                            <button
                                                type="button"
                                                className="btn btn-secondary"
                                                title={item.isActive !== false ? 'Deactivate' : 'Activate'}
                                                onClick={() => handleToggleActive(item)}
                                            >
                                                {item.isActive !== false ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                                            </button>
                                            <button type="button" className="btn btn-secondary" onClick={() => openEdit(item)}>
                                                <Pencil size={16} />
                                            </button>
                                            <button type="button" className="btn btn-secondary" onClick={() => handleDelete(item)}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <MarketingPostModal
                open={modalOpen}
                onClose={() => {
                    setModalOpen(false);
                    setEditing(null);
                }}
                onSave={handleSave}
                saving={saving}
                initial={editing}
            />
        </div>
    );
};

export default MarketingPosts;
