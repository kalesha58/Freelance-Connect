import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    CreditCard,
    RefreshCw,
    AlertTriangle,
    CheckCircle,
    Radio,
    Users,
    Clock,
    XCircle,
} from 'lucide-react';
import api from '../utils/api';
import { PlanPricingPanel } from './SubscriptionPlanPricing';

const VALID_TABS = new Set(['pending', 'ios-requests', 'activity', 'subscriptions', 'transactions', 'webhooks']);

const PLAN_LABELS = {
    monthly: 'Monthly',
    quarterly: 'Quarterly',
    annually: 'Annually',
};

const money = (paise = 0, currency = 'INR') =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format((paise || 0) / 100);

const date = (value) => (value ? new Date(value).toLocaleString() : '-');

const STATUS_COLORS = {
    active: ['var(--success)', 'rgba(34,197,94,0.12)'],
    authenticated: ['var(--success)', 'rgba(34,197,94,0.12)'],
    pending: ['var(--warning)', 'rgba(245,158,11,0.12)'],
    captured: ['var(--success)', 'rgba(34,197,94,0.12)'],
    authorized: ['var(--warning)', 'rgba(245,158,11,0.12)'],
    failed: ['var(--danger)', 'rgba(239,68,68,0.12)'],
    cancelled: ['var(--danger)', 'rgba(239,68,68,0.12)'],
    halted: ['var(--danger)', 'rgba(239,68,68,0.12)'],
    refunded: ['var(--danger)', 'rgba(239,68,68,0.12)'],
    processed: ['var(--success)', 'rgba(34,197,94,0.12)'],
    received: ['var(--warning)', 'rgba(245,158,11,0.12)'],
    approved: ['var(--success)', 'rgba(34,197,94,0.12)'],
    rejected: ['var(--danger)', 'rgba(239,68,68,0.12)'],
    contacted: ['var(--warning)', 'rgba(245,158,11,0.12)'],
    resolved: ['var(--success)', 'rgba(34,197,94,0.12)'],
    none: ['var(--text-muted)', 'var(--bg-hover)'],
};

const EVENT_LABELS = {
    subscription_started: 'Subscription started',
    payment_authorized: 'Payment authorized',
    payment_captured: 'Payment captured',
    payment_failed: 'Payment failed',
    payment_refunded: 'Payment refunded',
    subscription_cancelled: 'Subscription cancelled',
    subscription_halted: 'Subscription halted',
    subscription_expired: 'Subscription expired',
    admin_approved: 'Admin approved',
    admin_rejected: 'Admin rejected',
    webhook_received: 'Webhook received',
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

function UserCell({ user }) {
    if (!user) return <span style={{ color: 'var(--text-muted)' }}>Unknown</span>;
    const userId = user._id || user;
    return (
        <div>
            <Link to={`/users/${userId}`} style={{ fontWeight: 800, color: 'var(--text-main)', textDecoration: 'none' }}>
                {user.name || 'Unknown user'}
            </Link>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{user.email || '-'}</div>
        </div>
    );
}

function Pagination({ page, pages, onChange }) {
    if (pages <= 1) return null;
    return (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', padding: '1rem' }}>
            <button className="btn btn-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Prev</button>
            <span style={{ alignSelf: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Page {page} of {pages}</span>
            <button className="btn btn-secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
        </div>
    );
}

export default function Payments() {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialTab = searchParams.get('tab');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [overview, setOverview] = useState(null);
    const [pendingApprovals, setPendingApprovals] = useState([]);
    const [events, setEvents] = useState([]);
    const [subscriptions, setSubscriptions] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [webhooks, setWebhooks] = useState([]);
    const [upgradeRequests, setUpgradeRequests] = useState([]);
    const [tab, setTab] = useState(VALID_TABS.has(initialTab) ? initialTab : 'pending');
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState(1);
    const [statusFilter, setStatusFilter] = useState('all');
    const [busyId, setBusyId] = useState('');
    const [rejectModal, setRejectModal] = useState(null);
    const [rejectReason, setRejectReason] = useState('');
    const [refundModal, setRefundModal] = useState(null);
    const [refundReason, setRefundReason] = useState('');

    const loadOverview = useCallback(async () => {
        const res = await api.get('/api/admin/payments/overview');
        setOverview(res.data);
    }, []);

    const loadTabData = useCallback(async () => {
        const params = { page, limit: 25 };
        if (statusFilter !== 'all') params.status = statusFilter;

        if (tab === 'pending') {
            const res = await api.get('/api/admin/payments/pending-approvals', { params });
            setPendingApprovals(res.data.items || []);
            setPages(res.data.pages || 1);
        } else if (tab === 'activity') {
            const eventParams = { page, limit: 25 };
            if (statusFilter !== 'all') eventParams.type = statusFilter;
            const res = await api.get('/api/admin/payments/events', { params: eventParams });
            setEvents(res.data.items || []);
            setPages(res.data.pages || 1);
        } else if (tab === 'subscriptions') {
            const subParams = { ...params };
            if (statusFilter !== 'all') subParams.approval = statusFilter;
            const res = await api.get('/api/admin/payments/subscriptions', { params: subParams });
            setSubscriptions(res.data.items || []);
            setPages(res.data.pages || 1);
        } else if (tab === 'transactions') {
            const res = await api.get('/api/admin/payments/transactions', { params });
            setTransactions(res.data.items || []);
            setPages(res.data.pages || 1);
        } else if (tab === 'webhooks') {
            const res = await api.get('/api/admin/payments/webhooks', { params });
            setWebhooks(res.data.items || []);
            setPages(res.data.pages || 1);
        } else if (tab === 'ios-requests') {
            const res = await api.get('/api/admin/payments/upgrade-requests', { params });
            setUpgradeRequests(res.data.items || []);
            setPages(res.data.pages || 1);
        }
    }, [tab, page, statusFilter]);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            await loadOverview();
            await loadTabData();
            setError('');
        } catch (err) {
            setError(err?.response?.data?.message || 'Failed to load payment data.');
        } finally {
            setLoading(false);
        }
    }, [loadOverview, loadTabData, tab]);

    useEffect(() => {
        const urlTab = searchParams.get('tab');
        if (urlTab === 'plans') {
            setSearchParams({});
            return;
        }
        if (urlTab && VALID_TABS.has(urlTab) && urlTab !== tab) {
            setTab(urlTab);
        }
    }, [searchParams, tab, setSearchParams]);

    const changeTab = (nextTab) => {
        setTab(nextTab);
        if (nextTab === 'pending') {
            setSearchParams({});
        } else {
            setSearchParams({ tab: nextTab });
        }
    };

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        setPage(1);
        setStatusFilter('all');
    }, [tab]);

    useEffect(() => {
        setPage(1);
    }, [statusFilter]);

    const handleApprove = async (subscriptionId) => {
        if (!window.confirm('Approve this subscription and unlock unlimited chat for the user?')) return;
        setBusyId(subscriptionId);
        try {
            await api.post(`/api/admin/payments/subscriptions/${subscriptionId}/approve`);
            await load();
        } catch (err) {
            alert(err?.response?.data?.message || 'Approve failed');
        } finally {
            setBusyId('');
        }
    };

    const handleReject = async () => {
        if (!rejectModal) return;
        setBusyId(rejectModal);
        try {
            await api.post(`/api/admin/payments/subscriptions/${rejectModal}/reject`, { reason: rejectReason });
            setRejectModal(null);
            setRejectReason('');
            await load();
        } catch (err) {
            alert(err?.response?.data?.message || 'Reject failed');
        } finally {
            setBusyId('');
        }
    };

    const handleRefund = async () => {
        if (!refundModal) return;
        setBusyId(refundModal);
        try {
            await api.post(`/api/admin/payments/transactions/${refundModal}/refund`, { reason: refundReason });
            setRefundModal(null);
            setRefundReason('');
            await load();
        } catch (err) {
            alert(err?.response?.data?.message || 'Refund failed');
        } finally {
            setBusyId('');
        }
    };

    const handleUpgradeRequestStatus = async (requestId, status) => {
        setBusyId(requestId);
        try {
            await api.patch(`/api/admin/payments/upgrade-requests/${requestId}`, { status });
            await load();
        } catch (err) {
            alert(err?.response?.data?.message || 'Update failed');
        } finally {
            setBusyId('');
        }
    };

    const currentRows = useMemo(() => {
        if (tab === 'pending') return pendingApprovals;
        if (tab === 'ios-requests') return upgradeRequests;
        if (tab === 'activity') return events;
        if (tab === 'transactions') return transactions;
        if (tab === 'webhooks') return webhooks;
        return subscriptions;
    }, [tab, pendingApprovals, upgradeRequests, events, subscriptions, transactions, webhooks]);

    const filterOptions = useMemo(() => {
        if (tab === 'activity') {
            return [
                ['all', 'All events'],
                ['payment_captured', 'Captured'],
                ['payment_failed', 'Failed'],
                ['payment_refunded', 'Refunded'],
                ['subscription_cancelled', 'Cancelled'],
                ['admin_approved', 'Approved'],
                ['admin_rejected', 'Rejected'],
            ];
        }
        if (tab === 'subscriptions') {
            return [
                ['all', 'All approval'],
                ['pending', 'Pending'],
                ['approved', 'Approved'],
                ['rejected', 'Rejected'],
            ];
        }
        if (tab === 'ios-requests') {
            return [
                ['all', 'All status'],
                ['pending', 'Pending'],
                ['contacted', 'Contacted'],
                ['resolved', 'Resolved'],
            ];
        }
        if (tab === 'transactions' || tab === 'webhooks') {
            return [
                ['all', 'All status'],
                ['captured', 'Captured'],
                ['failed', 'Failed'],
                ['refunded', 'Refunded'],
                ['authorized', 'Authorized'],
            ];
        }
        return [];
    }, [tab]);

    if (loading && !overview) {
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
                    <p style={{ color: 'var(--text-muted)' }}>Manage subscription plans, review payments, and approve access.</p>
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

            <section className="card" style={{ padding: '1.25rem 1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ marginBottom: '1rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 800, margin: '0 0 0.25rem' }}>Subscription plans</h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>Prices used for one-time prepaid checkout in the mobile app.</p>
                </div>
                <PlanPricingPanel />
            </section>

            <section>
                <div style={{ marginBottom: '1rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 800, margin: '0 0 0.25rem' }}>Payment activity</h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>Approvals, transactions, subscriptions, and webhook logs.</p>
                </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                <StatCard icon={<CreditCard size={19} />} label="Revenue" value={money(overview?.revenueAmount || 0)} sub={`${overview?.capturedPaymentCount || 0} captured payments`} />
                <StatCard icon={<Clock size={19} />} label="Pending approvals" value={overview?.pendingApprovals || 0} sub="Awaiting admin action" />
                <StatCard icon={<Users size={19} />} label="Active subs" value={overview?.activeSubscriptions || 0} />
                <StatCard icon={<AlertTriangle size={19} />} label="Failed payments" value={overview?.failedPayments || 0} />
                <StatCard icon={<Radio size={19} />} label="Failed webhooks" value={overview?.failedWebhooks || 0} />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem', alignItems: 'center' }}>
                {[
                    ['pending', 'Pending Approvals'],
                    ['ios-requests', 'iOS Requests'],
                    ['activity', 'Activity Log'],
                    ['subscriptions', 'Subscriptions'],
                    ['transactions', 'Transactions'],
                    ['webhooks', 'Webhooks'],
                ].map(([id, label]) => (
                    <button key={id} className={`btn ${tab === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => changeTab(id)}>
                        {label}
                        {id === 'pending' && overview?.pendingApprovals > 0 && (
                            <span style={{ marginLeft: 6, background: 'var(--danger)', color: '#fff', borderRadius: 999, padding: '0 6px', fontSize: '0.7rem' }}>
                                {overview.pendingApprovals}
                            </span>
                        )}
                        {id === 'ios-requests' && overview?.pendingUpgradeRequests > 0 && (
                            <span style={{ marginLeft: 6, background: 'var(--danger)', color: '#fff', borderRadius: 999, padding: '0 6px', fontSize: '0.7rem' }}>
                                {overview.pendingUpgradeRequests}
                            </span>
                        )}
                    </button>
                ))}
                {filterOptions.length > 0 && (
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{ marginLeft: 'auto', padding: '0.5rem 0.75rem', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-card)', color: 'var(--text-main)' }}
                    >
                        {filterOptions.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                )}
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        <RefreshCw className="animate-spin" style={{ marginRight: 8 }} /> Loading...
                    </div>
                ) : currentRows.length === 0 ? (
                    <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        <CheckCircle size={44} style={{ opacity: 0.25, marginBottom: '0.75rem' }} />
                        <p>No {tab.replace('-', ' ')} found yet.</p>
                    </div>
                ) : tab === 'pending' ? (
                    <PendingTable rows={pendingApprovals} busyId={busyId} onApprove={handleApprove} onReject={(id) => setRejectModal(id)} />
                ) : tab === 'ios-requests' ? (
                    <UpgradeRequestsTable rows={upgradeRequests} busyId={busyId} onUpdateStatus={handleUpgradeRequestStatus} />
                ) : tab === 'activity' ? (
                    <ActivityTable rows={events} />
                ) : tab === 'subscriptions' ? (
                    <SubscriptionsTable rows={subscriptions} />
                ) : tab === 'transactions' ? (
                    <TransactionsTable rows={transactions} busyId={busyId} onRefund={(id) => setRefundModal(id)} />
                ) : (
                    <WebhooksTable rows={webhooks} />
                )}
                <Pagination page={page} pages={pages} onChange={setPage} />
            </div>
            </section>

            {rejectModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div className="card" style={{ width: 420, padding: '1.5rem' }}>
                        <h3 style={{ marginTop: 0 }}>Reject subscription</h3>
                        <textarea
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Reason for rejection (optional)"
                            rows={3}
                            style={{ width: '100%', marginBottom: '1rem', padding: '0.75rem', borderRadius: 8, border: '1px solid var(--border)' }}
                        />
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button className="btn btn-secondary" onClick={() => { setRejectModal(null); setRejectReason(''); }}>Cancel</button>
                            <button className="btn btn-primary" style={{ background: 'var(--danger)' }} onClick={handleReject} disabled={busyId === rejectModal}>Reject</button>
                        </div>
                    </div>
                </div>
            )}

            {refundModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div className="card" style={{ width: 420, padding: '1.5rem' }}>
                        <h3 style={{ marginTop: 0 }}>Refund payment</h3>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>This will initiate a full refund via Razorpay and revoke subscription access if fully refunded.</p>
                        <textarea
                            value={refundReason}
                            onChange={(e) => setRefundReason(e.target.value)}
                            placeholder="Refund reason (optional)"
                            rows={3}
                            style={{ width: '100%', marginBottom: '1rem', padding: '0.75rem', borderRadius: 8, border: '1px solid var(--border)' }}
                        />
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button className="btn btn-secondary" onClick={() => { setRefundModal(null); setRefundReason(''); }}>Cancel</button>
                            <button className="btn btn-primary" style={{ background: 'var(--danger)' }} onClick={handleRefund} disabled={busyId === refundModal}>Refund</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function UpgradeRequestsTable({ rows, busyId, onUpdateStatus }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
                <tr style={{ background: 'var(--bg-hover)' }}>
                    <th style={th}>USER</th>
                    <th style={th}>PHONE</th>
                    <th style={th}>PLAN</th>
                    <th style={th}>REQUESTED</th>
                    <th style={th}>STATUS</th>
                    <th style={th}>ACTIONS</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => {
                    const userId = row.userId?._id || row.userId;
                    const phone = row.userPhone || row.userId?.phone || '';
                    return (
                        <tr key={row._id}>
                            <td style={td}><UserCell user={row.userId || { _id: userId, name: row.userName, email: row.userEmail }} /></td>
                            <td style={td}>
                                {phone ? (
                                    <a href={`tel:${phone}`} style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>
                                        {phone}
                                    </a>
                                ) : (
                                    <span style={{ color: 'var(--text-muted)' }}>-</span>
                                )}
                            </td>
                            <td style={td}>{PLAN_LABELS[row.planKey] || row.planKey}</td>
                            <td style={td}>{date(row.updatedAt || row.createdAt)}</td>
                            <td style={td}><Badge value={row.status} /></td>
                            <td style={td}>
                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    {userId && (
                                        <Link to={`/users/${userId}`} className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem', textDecoration: 'none' }}>
                                            View user
                                        </Link>
                                    )}
                                    {row.status === 'pending' && (
                                        <button className="btn btn-primary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }} disabled={busyId === row._id} onClick={() => onUpdateStatus(row._id, 'contacted')}>
                                            Mark contacted
                                        </button>
                                    )}
                                    {row.status !== 'resolved' && (
                                        <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }} disabled={busyId === row._id} onClick={() => onUpdateStatus(row._id, 'resolved')}>
                                            Mark resolved
                                        </button>
                                    )}
                                </div>
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

function PendingTable({ rows, busyId, onApprove, onReject }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
                <tr style={{ background: 'var(--bg-hover)' }}>
                    <th style={th}>USER</th>
                    <th style={th}>PLAN</th>
                    <th style={th}>PAYMENT</th>
                    <th style={th}>AMOUNT</th>
                    <th style={th}>SUBMITTED</th>
                    <th style={th}>ACTIONS</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row._id}>
                        <td style={td}><UserCell user={row.userId} /></td>
                        <td style={td}>{row.planKey}</td>
                        <td style={td}>
                            <Badge value={row.latestPayment?.status || row.status} />
                            <div style={{ fontFamily: 'monospace', fontSize: '0.75rem', marginTop: 4, color: 'var(--text-muted)' }}>
                                {row.latestPayment?.razorpayPaymentId || row.razorpayOrderId || '-'}
                            </div>
                        </td>
                        <td style={td}>{money(row.amount, row.currency)}</td>
                        <td style={td}>{date(row.updatedAt)}</td>
                        <td style={td}>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <button className="btn btn-primary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }} disabled={busyId === row._id} onClick={() => onApprove(row._id)}>
                                    <CheckCircle size={14} style={{ marginRight: 4 }} /> Approve
                                </button>
                                <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem', color: 'var(--danger)' }} disabled={busyId === row._id} onClick={() => onReject(row._id)}>
                                    <XCircle size={14} style={{ marginRight: 4 }} /> Reject
                                </button>
                            </div>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function ActivityTable({ rows }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
                <tr style={{ background: 'var(--bg-hover)' }}>
                    <th style={th}>EVENT</th>
                    <th style={th}>USER</th>
                    <th style={th}>PLAN</th>
                    <th style={th}>AMOUNT</th>
                    <th style={th}>NOTES</th>
                    <th style={th}>WHEN</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row._id}>
                        <td style={td}>
                            <Badge value={row.type?.replace(/_/g, ' ').split(' ')[0]} />
                            <div style={{ fontSize: '0.8rem', marginTop: 4 }}>{EVENT_LABELS[row.type] || row.type}</div>
                        </td>
                        <td style={td}><UserCell user={row.userId} /></td>
                        <td style={td}>{row.planKey}</td>
                        <td style={td}>{row.amount ? money(row.amount, row.currency) : '-'}</td>
                        <td style={{ ...td, maxWidth: 220, fontSize: '0.8rem' }}>{row.notes || row.razorpayEvent || '-'}</td>
                        <td style={td}>{date(row.createdAt)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function SubscriptionsTable({ rows }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr style={{ background: 'var(--bg-hover)' }}><th style={th}>USER</th><th style={th}>PLAN</th><th style={th}>STATUS</th><th style={th}>APPROVAL</th><th style={th}>AMOUNT</th><th style={th}>UPDATED</th></tr></thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row._id}>
                        <td style={td}><UserCell user={row.userId} /></td>
                        <td style={td}>{row.planKey}</td>
                        <td style={td}><Badge value={row.status} /></td>
                        <td style={td}><Badge value={row.adminApprovalStatus || 'none'} /></td>
                        <td style={td}>{money(row.amount, row.currency)}</td>
                        <td style={td}>{date(row.updatedAt)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function TransactionsTable({ rows, busyId, onRefund }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr style={{ background: 'var(--bg-hover)' }}><th style={th}>USER</th><th style={th}>PLAN</th><th style={th}>STATUS</th><th style={th}>AMOUNT</th><th style={th}>METHOD</th><th style={th}>PAYMENT ID</th><th style={th}>CREATED</th><th style={th}>ACTIONS</th></tr></thead>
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
                        <td style={td}>
                            {row.status === 'captured' && (
                                <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem', color: 'var(--danger)' }} disabled={busyId === row._id} onClick={() => onRefund(row._id)}>
                                    Refund
                                </button>
                            )}
                        </td>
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
