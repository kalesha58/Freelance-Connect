import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../utils/api';
import { Save, RefreshCw } from 'lucide-react';

const PAID_KEYS = ['monthly', 'quarterly', 'annually'];

const PLAN_LABELS = {
    monthly: 'Monthly',
    quarterly: 'Quarterly',
    annually: 'Annually',
};

function savingsLabel(key, monthlyRupees, priceRupees) {
    if (key === 'quarterly') {
        const savings = Math.max(Math.round(monthlyRupees * 3 - priceRupees), 0);
        return `Saves ₹${savings} vs 3× monthly`;
    }
    if (key === 'annually') {
        const savings = Math.max(Math.round(monthlyRupees * 12 - priceRupees), 0);
        return `Saves ₹${savings} vs 12× monthly`;
    }
    return null;
}

export function PlanPricingPanel({ compact = true }) {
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
            setSuccess(`${PLAN_LABELS[key]} plan saved.`);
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
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                <RefreshCw className="animate-spin" style={{ marginRight: 8 }} /> Loading plans...
            </div>
        );
    }

    return (
        <div>
            {error && <div style={{ marginBottom: '0.75rem', color: 'var(--danger)', fontSize: '0.875rem' }}>{error}</div>}
            {success && <div style={{ marginBottom: '0.75rem', color: 'var(--success)', fontSize: '0.875rem' }}>{success}</div>}

            {basicPlan && (
                <div style={{ padding: '0.75rem 1rem', marginBottom: '1rem', borderRadius: 10, background: 'var(--bg-hover)', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    <strong style={{ color: 'var(--text-main)' }}>{basicPlan.name}</strong> — Free · 3 chat conversations (not editable)
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr', gap: '1rem' }}>
                {paidPlans.map((plan) => {
                    const draft = drafts[plan.key] || {};
                    const savings = savingsLabel(plan.key, monthlyRupees, Number(draft.amountRupees) || 0);
                    return (
                        <div key={plan.key} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: '1rem', background: 'var(--bg-card)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <div style={{ fontWeight: 800 }}>{PLAN_LABELS[plan.key]}</div>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem' }}>
                                    <input type="checkbox" checked={draft.isActive !== false} onChange={(e) => updateDraft(plan.key, 'isActive', e.target.checked)} />
                                    Active
                                </label>
                            </div>

                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                                Price (₹)
                                <input
                                    type="number"
                                    min="1"
                                    value={draft.amountRupees ?? ''}
                                    onChange={(e) => updateDraft(plan.key, 'amountRupees', e.target.value)}
                                    style={{ display: 'block', width: '100%', marginTop: 4, padding: '0.5rem 0.65rem', borderRadius: 8, border: '1px solid var(--border)' }}
                                />
                            </label>

                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                                App description
                                <textarea
                                    rows={2}
                                    value={draft.description ?? ''}
                                    onChange={(e) => updateDraft(plan.key, 'description', e.target.value)}
                                    style={{ display: 'block', width: '100%', marginTop: 4, padding: '0.5rem 0.65rem', borderRadius: 8, border: '1px solid var(--border)', resize: 'vertical' }}
                                />
                            </label>

                            <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', marginBottom: '0.5rem', padding: '0.3rem 0.6rem' }} onClick={() => handleAutoDescription(plan.key)}>
                                Auto savings text
                            </button>

                            {savings && <div style={{ fontSize: '0.75rem', color: 'var(--success)', marginBottom: '0.5rem', fontWeight: 600 }}>{savings}</div>}

                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '0.75rem', wordBreak: 'break-all' }}>
                                Razorpay: {plan.razorpayPlanId || 'Not synced'}
                            </div>

                            <button className="btn btn-primary" disabled={busyKey === plan.key} onClick={() => handleSave(plan.key)} style={{ width: '100%', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}>
                                <Save size={14} /> {busyKey === plan.key ? 'Saving...' : 'Save plan'}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
