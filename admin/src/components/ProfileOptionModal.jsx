import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const labelStyle = {
    display: 'block',
    fontSize: '0.875rem',
    fontWeight: 600,
    color: 'var(--text-main)',
};

const ProfileOptionModal = ({ open, onClose, onSave, saving, initial, keyLabel }) => {
    const [label, setLabel] = useState('');
    const [sortOrder, setSortOrder] = useState('0');
    const [active, setActive] = useState(true);
    const isEdit = !!initial?._id;
    const isOther = String(initial?.label || '').trim().toLowerCase() === 'other';

    useEffect(() => {
        if (open) {
            setLabel(initial?.label || '');
            setSortOrder(String(initial?.sortOrder ?? 0));
            setActive(initial?.active !== false);
        }
    }, [open, initial]);

    if (!open) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave({
            label: label.trim(),
            sortOrder: Number(sortOrder) || 0,
            active,
        });
    };

    return (
        <motionBackdrop onClose={onClose}>
            <div
                className="card"
                style={{ width: '100%', maxWidth: '440px', padding: '1.5rem', borderRadius: '16px' }}
                onClick={(e) => e.stopPropagation()}
            >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>
                            {isEdit ? 'Edit option' : 'Add option'}
                        </h2>
                        <p style={{ margin: '0.35rem 0 0', color: 'var(--text-muted)', fontSize: '0.875rem' }}>{keyLabel}</p>
                    </div>
                    <button type="button" className="btn btn-secondary" onClick={onClose} style={{ padding: '0.5rem' }}>
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <label style={labelStyle}>
                        Label
                        <input
                            className="input"
                            value={label}
                            onChange={(e) => setLabel(e.target.value)}
                            placeholder="e.g. Karnataka"
                            required
                            disabled={isOther}
                            style={{ marginTop: '0.35rem', width: '100%' }}
                        />
                        {isOther && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
                                The &quot;Other&quot; label cannot be changed.
                            </span>
                        )}
                    </label>

                    <label style={{ ...labelStyle, marginTop: '1rem' }}>
                        Sort order
                        <input
                            className="input"
                            type="number"
                            value={sortOrder}
                            onChange={(e) => setSortOrder(e.target.value)}
                            style={{ marginTop: '0.35rem', width: '100%' }}
                        />
                    </label>

                    {isEdit && !isOther && (
                        <label style={{ ...labelStyle, marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                            Active (visible in app)
                        </label>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={saving || !label.trim()}>
                            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add option'}
                        </button>
                    </div>
                </form>
            </div>
        </motionBackdrop>
    );
};

function motionBackdrop({ children, onClose }) {
    return (
        <div
            role="presentation"
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 2000,
                padding: '1rem',
            }}
        >
            {children}
        </div>
    );
}

export default ProfileOptionModal;
