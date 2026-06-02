import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

const SUPPORT_EMAIL = 'kaleshabox8@gmail.com';

/**
 * Public page: how to delete account and data (no admin login required).
 */
const AccountDeletionInfo = () => {
    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            padding: '1.5rem',
        }}>
            <div className="card glass animate-fade-in" style={{
                width: '100%',
                maxWidth: '520px',
                padding: '2rem',
                borderRadius: 'var(--radius-xl)',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}>
                <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    <div style={{
                        width: '56px',
                        height: '56px',
                        backgroundColor: 'var(--primary)',
                        borderRadius: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1rem',
                        color: 'white',
                        boxShadow: 'var(--shadow-lg)',
                    }}>
                        <ShieldAlert size={28} />
                    </div>
                    <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem', fontWeight: 700 }}>
                        Account &amp; data deletion
                    </h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.6, margin: 0 }}>
                        Freelancers and hiring partners can delete their own account at any time.
                    </p>
                </div>

                <p style={{ color: 'var(--text-main)', fontSize: '0.9rem', lineHeight: 1.65, marginBottom: '0.75rem' }}>
                    <strong>In the Kaam Hub Connect app:</strong>
                </p>
                <ol style={{ color: 'var(--text-main)', fontSize: '0.9rem', lineHeight: 1.65, paddingLeft: '1.25rem', marginBottom: '1rem' }}>
                    <li>Open <strong>Settings</strong>.</li>
                    <li>Tap <strong>Delete account</strong>.</li>
                    <li>Confirm and enter your current password.</li>
                    <li>Tap <strong>Delete my account</strong>.</li>
                </ol>
                <p style={{ color: 'var(--text-main)', fontSize: '0.9rem', lineHeight: 1.65, marginBottom: '1rem' }}>
                    Deletion is permanent and takes effect immediately. Some information may be retained only where required by law.
                </p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1.55, marginBottom: '1.25rem' }}>
                    If you cannot access the app, email{' '}
                    <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                        {SUPPORT_EMAIL}
                    </a>{' '}
                    for assistance.
                </p>
                <Link
                    to="/login"
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        color: 'var(--text-muted)',
                        fontSize: '0.9rem',
                        textDecoration: 'none',
                    }}
                >
                    <ArrowLeft size={16} />
                    Admin login
                </Link>
            </div>
        </div>
    );
};

export default AccountDeletionInfo;
