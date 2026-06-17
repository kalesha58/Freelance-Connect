import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CreditCard, RefreshCw, AlertTriangle, CheckCircle, Radio, Users } from 'lucide-react';
import api from '../utils/api';

const money = (paise = 0, currency = 'INR') =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format((paise || 0) / 100);

const date = (value) => value ? new Date(value).toLocaleString() : '-';

const STATUS_COLORS = {
    active: ['var(--success)', 'rgba(34,197,94,0.12)'],
    authenticated: ['var(--success)', 'rgba(34,197,94,0.12)'],
    pending: ['var(--warning)', 'rgba(245,158,11,0.12)'],
    captured: ['var(--success)', 'rgba(34,197,94,0.12)'],
    failed: ['var(--danger)', 'rgba(239,68,68,0.12)'],
    cancelled: ['var(--danger)', 'rgba(239,68,68,0.12)'],
    halted: ['var(--danger)', 'rgba(239,68,68,0.12)'],
    processed: ['var(--success)', 'rgba(34,197,94,0.12)'],
    received: ['var(--warning)', 'rgba(245,158,11,0.12)'],
};

function Badge({ value }) {
    const [color, bg] = STATUS_COLORS[value] || ['var(--text-muted)', 'var(--bg-hover)'];
    return (
        <span style={{ color, background: bg, borderRadius: 999, padding: '0.25rem 0.55rem', fontSize: '0.75rem', fontWeight: 700 }}>
            {value || 'unknown'}
        </span>
    );
}

function StatCard({ icon, label, value, sub }) {
    return (
        <div className="card" style={{ padding: '1rem', display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
            <div style={{ width: 42, height: 42, borderRadius: 14, background: 'rgba(99,102,241,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                {icon}
            </div>
            <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
                <div style={{ color: 'var(--text-main)', fontSize: '1.25rem', fontWeight: 800 }}>{value}</div>
                {sub && <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{sub}</div>}
            </div>
        </div>
    );
}

const th = { textAlign: 'left', padding: '0.85rem 1rem', color: 'var(--text-muted)', fontSize: '0.72rem', letterSpacing: '0.05em' };
const td = { padding: '0.9rem 1rem', borderTop: '1px solid var(--border)', verticalAlign: 'top' };

export default function Payments() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [overview, setOverview] = useState(null);
    const [subscriptions, setSubscriptions] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [webhooks, setWebhooks] = useState([]);
    const [tab, setTab] = useState('subscriptions');

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const [overviewRes, subscriptionRes, transactionRes, webhookRes] = await Promise.all([
                api.get('/api/admin/payments/overview'),
                api.get('/api/admin/payments/subscriptions', { params: { limit: 50 } }),
                api.get('/api/admin/payments/transactions', { params: { limit: 50 } }),
                api.get('/api/admin/payments/webhooks', { params: { limit: 50 } }),
            ]);
            setOverview(overviewRes.data);
            setSubscriptions(subscriptionRes.data.items || []);
            setTransactions(transactionRes.data.items || []);
            setWebhooks(webhookRes.data.items || []);
            setError('');
        } catch (err) {
            setError(err?.response?.data?.message || 'Failed to load payment data.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const currentRows = useMemo(() => {
        if (tab === 'transactions') return transactions;
        if (tab === 'webhooks') return webhooks;
        return subscriptions;
    }, [tab, subscriptions, transactions, webhooks]);

    if (loading) {
        return (
            <div className="card" style={{ height: 360, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                <RefreshCw className="animate-spin" style={{ marginRight: 10 }} /> Loading payments...
            </div>
        );
    }

    return (
        <div className="animate-fade-in">
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                        <div style={{ width: 42, height: 42, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', background: 'rgba(99,102,241,0.12)' }}>
                            <CreditCard size={22} />
                        </div>
                        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>Payments & Subscriptions</h1>
                    </div>
                    <p style={{ color: 'var(--text-muted)' }}>Track Razorpay plans, subscription state, payments, and webhook health.</p>
                </div>
                <button className="btn btn-secondary" onClick={load} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <RefreshCw size={16} /> Refresh
                </button>
            </header>

            {error && (
                <div className="card" style={{ marginBottom: '1rem', color: 'var(--danger)', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <AlertTriangle size={16} /> {error}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <StatCard icon={<CreditCard size={19} />} label="Revenue" value={money(overview?.revenueAmount || 0)} sub={`${overview?.capturedPaymentCount || 0} captured payments`} />
                <StatCard icon={<Users size={19} />} label="Active subs" value={overview?.activeSubscriptions || 0} />
                <StatCard icon={<AlertTriangle size={19} />} label="Failed payments" value={overview?.failedPayments || 0} />
                <StatCard icon={<Radio size={19} />} label="Failed webhooks" value={overview?.failedWebhooks || 0} />
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                {[
                    ['subscriptions', 'Subscriptions'],
                    ['transactions', 'Transactions'],
                    ['webhooks', 'Webhooks'],
                ].map(([id, label]) => (
                    <button key={id} className={`btn ${tab === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(id)}>
                        {label}
                    </button>
                ))}
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {currentRows.length === 0 ? (
                    <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        <CheckCircle size={44} style={{ opacity: 0.25, marginBottom: '0.75rem' }} />
                        <p>No {tab} found yet.</p>
                    </div>
                ) : tab === 'subscriptions' ? (
                    <SubscriptionsTable rows={subscriptions} />
                ) : tab === 'transactions' ? (
                    <TransactionsTable rows={transactions} />
                ) : (
                    <WebhooksTable rows={webhooks} />
                )}
            </div>
        </div>
    );
}

function UserCell({ user }) {
    return (
        <div>
            <div style={{ fontWeight: 800, color: 'var(--text-main)' }}>{user?.name || 'Unknown user'}</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{user?.email || '-'}</div>
        </div>
    );
}

function SubscriptionsTable({ rows }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr style={{ background: 'var(--bg-hover)' }}><th style={th}>USER</th><th style={th}>PLAN</th><th style={th}>STATUS</th><th style={th}>AMOUNT</th><th style={th}>RAZORPAY SUBSCRIPTION</th><th style={th}>UPDATED</th></tr></thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row._id}>
                        <td style={td}><UserCell user={row.userId} /></td>
                        <td style={td}>{row.planKey}</td>
                        <td style={td}><Badge value={row.status} /></td>
                        <td style={td}>{money(row.amount, row.currency)}</td>
                        <td style={{ ...td, fontFamily: 'monospace', fontSize: '0.8rem' }}>{row.razorpaySubscriptionId}</td>
                        <td style={td}>{date(row.updatedAt)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function TransactionsTable({ rows }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr style={{ background: 'var(--bg-hover)' }}><th style={th}>USER</th><th style={th}>PLAN</th><th style={th}>STATUS</th><th style={th}>AMOUNT</th><th style={th}>METHOD</th><th style={th}>PAYMENT ID</th><th style={th}>CREATED</th></tr></thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row._id}>
                        <td style={td}><UserCell user={row.userId} /></td>
                        <td style={td}>{row.planKey}</td>
                        <td style={td}><Badge value={row.status} /></td>
                        <td style={td}>{money(row.amount, row.currency)}</td>
                        <td style={td}>{row.method || '-'}</td>
                        <td style={{ ...td, fontFamily: 'monospace', fontSize: '0.8rem' }}>{row.razorpayPaymentId || '-'}</td>
                        <td style={td}>{date(row.createdAt)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function WebhooksTable({ rows }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr style={{ background: 'var(--bg-hover)' }}><th style={th}>EVENT</th><th style={th}>STATUS</th><th style={th}>HASH</th><th style={th}>ERROR</th><th style={th}>CREATED</th></tr></thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row._id}>
                        <td style={td}>{row.event}</td>
                        <td style={td}><Badge value={row.status} /></td>
                        <td style={{ ...td, fontFamily: 'monospace', fontSize: '0.8rem' }}>{row.bodyHash?.slice(0, 16)}...</td>
                        <td style={td}>{row.errorMessage || '-'}</td>
                        <td style={td}>{date(row.createdAt)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
