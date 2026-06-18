const SubscriptionPlan = require('../models/SubscriptionPlan');
const {
    seedSubscriptionPlansOnly,
    ensureRazorpayPlan,
    buildSavingsDescription,
} = require('../services/subscriptionService');

const PAID_PLAN_KEYS = new Set(['monthly', 'quarterly', 'annually']);

function formatPlanForAdmin(plan) {
    const doc = plan.toObject ? plan.toObject() : plan;
    return {
        ...doc,
        displayAmountRupees: (doc.amount || 0) / 100,
        razorpayPlanReady: doc.key === 'basic' || !!doc.razorpayPlanId,
    };
}

const listSubscriptionPlans = async (req, res) => {
    try {
        await seedSubscriptionPlansOnly();
        const plans = await SubscriptionPlan.find().sort({ amount: 1 });
        const monthly = plans.find((p) => p.key === 'monthly');
        const monthlyPaise = monthly?.amount || 24900;

        const items = plans.map((plan) => {
            const formatted = formatPlanForAdmin(plan);
            if (PAID_PLAN_KEYS.has(plan.key) && plan.key !== 'monthly') {
                const baseline = monthlyPaise * (plan.key === 'quarterly' ? 3 : 12);
                formatted.savingsVsMonthlyRupees = Math.max(Math.round((baseline - plan.amount) / 100), 0);
            }
            return formatted;
        });

        res.json({ items, monthlyAmountPaise: monthlyPaise });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateSubscriptionPlan = async (req, res) => {
    try {
        const { key } = req.params;
        if (!PAID_PLAN_KEYS.has(key)) {
            return res.status(400).json({ message: 'Only monthly, quarterly, and annually plans can be updated.' });
        }

        await seedSubscriptionPlansOnly();
        const plan = await SubscriptionPlan.findOne({ key });
        if (!plan) {
            return res.status(404).json({ message: 'Plan not found.' });
        }

        const monthlyPlan = await SubscriptionPlan.findOne({ key: 'monthly' });
        const monthlyPaise = monthlyPlan?.amount || 24900;

        let amountPaise = plan.amount;
        if (req.body.amountRupees != null) {
            const rupees = Number(req.body.amountRupees);
            if (!Number.isFinite(rupees) || rupees < 1) {
                return res.status(400).json({ message: 'Price must be at least ₹1.' });
            }
            amountPaise = Math.round(rupees * 100);
        } else if (req.body.amount != null) {
            amountPaise = Math.round(Number(req.body.amount));
            if (!Number.isFinite(amountPaise) || amountPaise < 100) {
                return res.status(400).json({ message: 'Amount must be at least 100 paise (₹1).' });
            }
        }

        const amountChanged = plan.amount !== amountPaise;
        plan.amount = amountPaise;

        if (typeof req.body.name === 'string' && req.body.name.trim()) {
            plan.name = req.body.name.trim();
        }

        if (typeof req.body.description === 'string' && req.body.description.trim()) {
            plan.description = req.body.description.trim();
        } else if (req.body.autoDescription !== false) {
            const baselineMonthly = key === 'monthly' ? amountPaise : monthlyPaise;
            plan.description = buildSavingsDescription(key, baselineMonthly, amountPaise);
        }

        if (req.body.isActive != null) {
            plan.isActive = !!req.body.isActive;
        }

        if (amountChanged) {
            plan.razorpayPlanId = '';
        }

        await plan.save();
        await ensureRazorpayPlan(plan);

        const formatted = formatPlanForAdmin(plan);
        if (key !== 'monthly') {
            const baseline = (key === 'monthly' ? amountPaise : monthlyPaise) * (key === 'quarterly' ? 3 : 12);
            formatted.savingsVsMonthlyRupees = Math.max(Math.round((baseline - plan.amount) / 100), 0);
        }

        res.json(formatted);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = {
    listSubscriptionPlans,
    updateSubscriptionPlan,
};
