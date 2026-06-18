import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { ArrowLeft, CreditCard, Save, RefreshCw, IndianRupee } from 'lucide-react';

const PAID_KEYS = ['monthly', 'quarterly', 'annually'];

const PLAN_LABELS = {
    basic: 'Basic (free)',
    monthly: 'Monthly',
    quarterly: 'Quarterly',
    annually: 'Annually',
};

function savingsLabel(key, monthlyRupees, priceRupees) {
    if (key === 'quarterly') {
        const savings = Math.max(Math.round(monthlyRupees * 3 - priceRupees), 0);
        return `Saves ₹${savings} vs 3× monthly (₹${monthlyRupees * 3})`;
    }
    if (key === 'annually') {
        const savings = Math.max(Math.round(monthlyRupees * 12 - priceRupees), 0);
        return `Saves ₹${savings} vs 12× monthly (₹${monthlyRupees * 12})`;
    }
    return null;
}

export default function SubscriptionPlanPricing() {
    const navigate = useNavigate();
    const [plans, setPlans] = useState([]);
    const [monthlyRupees, setMonthlyRupees] = useState(249);
    const [drafts, setDrafts] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [busyKey, setBusyKey] = useState('');

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const res = await api.get('/api/admin/subscription-plans');
            const items = res.data.items || [];
            setPlans(items);
            const monthly = items.find((p) => p.key === 'monthly');
            if (monthly) setMonthlyRupees(monthly.displayAmountRupees);
            const nextDrafts = {};
            items.forEach((plan) => {
                nextDrafts[plan.key] = {
                    amountRupees: plan.displayAmountRupees,
                    name: plan.name,
                    description: plan.description,
                    isActive: plan.isActive !== false,
                };
            });
            setDrafts(nextDrafts);
            setError('');
        } catch (err) {
            setError(err?.response?.data?.message || 'Failed to load plans.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const basicPlan = useMemo(() => plans.find((p) => p.key === 'basic'), [plans]);
    const paidPlans = useMemo(() => plans.filter((p) => PAID_KEYS.includes(p.key)), [plans]);

    const updateDraft = (key, field, value) => {
        setDrafts((prev) => ({
            ...prev,
            [key]: { ...prev[key], [field]: value },
        }));
    };

    const handleSave = async (key) => {
        const draft = drafts[key];
        if (!draft) return;
        setBusyKey(key);
        setError('');
        setSuccess('');
        try {
            const res = await api.put(`/api/admin/subscription-plans/${key}`, {
                amountRupees: Number(draft.amountRupees),
                name: draft.name,
                description: draft.description,
                isActive: draft.isActive,
                autoDescription: false,
            });
            setPlans((prev) => prev.map((p) => (p.key === key ? { ...p, ...res.data } : p)));
            if (key === 'monthly') {
                setMonthlyRupees(Number(draft.amountRupees));
            }
            setSuccess(`${PLAN_LABELS[key]} plan saved. Razorpay plan synced.`);
            setTimeout(() => setSuccess(''), 3000);
            await load();
        } catch (err) {
            setError(err?.response?.data?.message || 'Save failed.');
        } finally {
            setBusyKey('');
        }
    };

    const handleAutoDescription = (key) => {
        const price = Number(drafts[key]?.amountRupees) || 0;
        const monthly = key === 'monthly' ? price : monthlyRupees;
        let description = 'Unlimited chat access billed monthly.';
        if (key === 'quarterly') {
            const savings = Math.max(Math.round(monthly * 3 - price), 0);
            description = `Unlimited chat access billed quarterly (saves ₹${savings}).`;
        } else if (key === 'annually') {
            const savings = Math.max(Math.round(monthly * 12 - price), 0);
            description = `Unlimited chat access billed annually (saves ₹${savings}).`;
        }
        updateDraft(key, 'description', description);
    };

    if (loading) {
        return (
            <div className="card" style={{ height: 360, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                <RefreshCw className="animate-spin" style={{ marginRight: 10 }} /> Loading plan pricing...
            </div>
        );
    }

    return (
        <div className="animate-fade-in">
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                    <button className="btn btn-secondary" onClick={() => navigate('/payments')} style={{ marginBottom: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <ArrowLeft size={16} /> Back to Payments
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ width: 42, height: 42, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', background: 'rgba(99,102,241,0.12)' }}>
                            <IndianRupee size={22} />
                        </div>
                        <div>
                            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>Plan Pricing</h1>
                            <p style={{ color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>Manage subscription prices shown in the mobile app. Changes sync a new Razorpay plan.</p>
                        </div>
                    </div>
                </div>
                <button className="btn btn-secondary" onClick={load} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <RefreshCw size={16} /> Refresh
                </button>
            </header>

            {error && <div className="card" style={{ marginBottom: '1rem', color: 'var(--danger)' }}>{error}</div>}
            {success && <div className="card" style={{ marginBottom: '1rem', color: 'var(--success)' }}>{success}</div>}

            {basicPlan && (
                <div className="card" style={{ padding: '1.25rem', marginBottom: '1rem', opacity: 0.85 }}>
                    <div style={{ fontWeight: 800, marginBottom: '0.35rem' }}>{basicPlan.name}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Free · 3 chat conversations · not editable</div>
                </div>
            )}

            <div style={{ display: 'grid', gap: '1rem' }}>
                {paidPlans.map((plan) => {
                    const draft = drafts[plan.key] || {};
                    const savings = savingsLabel(plan.key, monthlyRupees, Number(draft.amountRupees) || 0);
                    return (
                        <div key={plan.key} className="card" style={{ padding: '1.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
                                <div>
                                    <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{PLAN_LABELS[plan.key]}</div>
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>
                                        Interval: {plan.interval} × {plan.intervalCount}
                                    </div>
                                </div>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                                    <input
                                        type="checkbox"
                                        checked={draft.isActive !== false}
                                        onChange={(e) => updateDraft(plan.key, 'isActive', e.target.checked)}
                                    />
                                    Active
                                </label>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 600 }}>
                                    Price (₹)
                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={draft.amountRupees ?? ''}
                                        onChange={(e) => updateDraft(plan.key, 'amountRupees', e.target.value)}
                                        style={{ padding: '0.65rem 0.75rem', borderRadius: 8, border: '1px solid var(--border)' }}
                                    />
                                </label>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 600 }}>
                                    Display name
                                    <input
                                        type="text"
                                        value={draft.name ?? ''}
                                        onChange={(e) => updateDraft(plan.key, 'name', e.target.value)}
                                        style={{ padding: '0.65rem 0.75rem', borderRadius: 8, border: '1px solid var(--border)' }}
                                    />
                                </label>
                            </div>

                            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                                Description (shown in app)
                                <textarea
                                    rows={2}
                                    value={draft.description ?? ''}
                                    onChange={(e) => updateDraft(plan.key, 'description', e.target.value)}
                                    style={{ padding: '0.65rem 0.75rem', borderRadius: 8, border: '1px solid var(--border)', resize: 'vertical' }}
                                />
                            </label>
                            <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', marginBottom: '1rem' }} onClick={() => handleAutoDescription(plan.key)}>
                                Regenerate savings description
                            </button>

                            {savings && (
                                <div style={{ fontSize: '0.8rem', color: 'var(--success)', marginBottom: '1rem', fontWeight: 600 }}>{savings}</div>
                            )}

                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                                Razorpay plan: {plan.razorpayPlanId || 'Not synced yet'}
                            </div>

                            <button
                                className="btn btn-primary"
                                disabled={busyKey === plan.key}
                                onClick={() => handleSave(plan.key)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                            >
                                <Save size={16} />
                                {busyKey === plan.key ? 'Saving...' : 'Save plan'}
                            </button>
                        </div>
                    );
                })}
            </div>

            <div className="card" style={{ marginTop: '1.5rem', padding: '1rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                <CreditCard size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Recommended defaults: Monthly ₹249 · Quarterly ₹699 (saves ₹48) · Annually ₹2499 (saves ₹489).
                Existing subscribers keep their current Razorpay subscription until renewal.
            </div>
        </div>
    );
}
