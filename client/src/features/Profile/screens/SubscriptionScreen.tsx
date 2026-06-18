import React, { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { BrowseScreenHeader } from "@/components/BrowseScreenHeader";
import { BrowseHeaderIconButton } from "@/features/Jobs/components";
import { useColors } from "@/hooks/useColors";
import { apiClient } from "@/utils/apiClient";

type Plan = {
    id: string;
    key: "basic" | "monthly" | "quarterly" | "annually";
    name: string;
    description: string;
    amount: number;
    displayAmount: number;
    currency: string;
    interval: "monthly";
    chatConversationLimit: number;
    isCurrent: boolean;
    paymentReady?: boolean;
    razorpayPlanReady?: boolean;
};

type CurrentSubscription = {
    plan: string;
    status: string;
    chatConversationLimit: number;
    isPaidActive: boolean;
    isPendingApproval?: boolean;
    isExpired?: boolean;
    adminApprovalStatus?: "none" | "pending" | "approved" | "rejected";
    currentPeriodEnd?: string;
};

type SubscriptionResponse = {
    plans: Plan[];
    current: CurrentSubscription;
    keyId: string;
};

const formatPrice = (plan: Plan) => {
    if (plan.amount === 0) return "Free";
    if (plan.key === "quarterly") return `₹${plan.displayAmount.toLocaleString("en-IN")} / 3 months`;
    if (plan.key === "annually") return `₹${plan.displayAmount.toLocaleString("en-IN")} / year`;
    return `₹${plan.displayAmount.toLocaleString("en-IN")} / month`;
};

const formatValidUntil = (value?: string) => {
    if (!value) return null;
    return new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const getPayButtonLabel = (plan: Plan, isActive: boolean, activePaid: boolean) => {
    if (plan.key === "monthly") return isActive && activePaid ? "Renew — 1 month" : "Pay for 1 month";
    if (plan.key === "quarterly") return isActive && activePaid ? "Renew — 3 months" : "Pay for 3 months";
    if (plan.key === "annually") return isActive && activePaid ? "Renew — 1 year" : "Pay for 1 year";
    return `Pay for ${plan.name}`;
};

const isPlanPaymentReady = (plan: Plan) =>
    plan.paymentReady ?? plan.razorpayPlanReady ?? (plan.amount > 0);

function loadRazorpayCheckout() {
    const mod = require("react-native-razorpay");
    return mod.default || mod;
}

export default function SubscriptionScreen() {
    const colors = useColors();
    const navigation = useNavigation<any>();
    const [plans, setPlans] = useState<Plan[]>([]);
    const [current, setCurrent] = useState<CurrentSubscription | null>(null);
    const [loading, setLoading] = useState(true);
    const [processingPlan, setProcessingPlan] = useState<string | null>(null);
    const [cancelling, setCancelling] = useState(false);

    const activePlanKey = current?.plan || "basic";
    const activePaid = !!current?.isPaidActive;
    const pendingApproval = !!current?.isPendingApproval || current?.adminApprovalStatus === "pending";
    const validUntil = formatValidUntil(current?.currentPeriodEnd);

    const load = useCallback(async () => {
        try {
            const data = await apiClient("/subscriptions/me") as SubscriptionResponse;
            setPlans(data.plans || []);
            setCurrent(data.current);
        } catch (err: any) {
            Alert.alert("Could not load subscriptions", err?.message || "Please try again.");
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            load();
        }, [load])
    );

    const sortedPlans = useMemo(
        () => [...plans].sort((a, b) => a.amount - b.amount),
        [plans]
    );

    const handleSubscribe = async (plan: Plan) => {
        if (plan.key === "basic") return;
        if (Platform.OS === "web") {
            Alert.alert("Use the mobile app", "Razorpay Checkout is available in the iOS and Android app for now.");
            return;
        }

        try {
            setProcessingPlan(plan.key);
            const created = await apiClient("/subscriptions/create", {
                method: "POST",
                body: { planKey: plan.key },
            });

            const RazorpayCheckout = loadRazorpayCheckout();
            const result = await RazorpayCheckout.open(created.checkout);
            await apiClient("/subscriptions/verify", {
                method: "POST",
                body: result,
            });
            await load();
            Alert.alert(
                "Payment received",
                `Your ${plan.name} payment was successful. Unlimited chat will unlock once an admin approves your plan.`
            );
        } catch (err: any) {
            const message = err?.description || err?.message || "Payment could not be completed.";
            Alert.alert("Payment not completed", message);
        } finally {
            setProcessingPlan(null);
        }
    };

    const handleCancel = async () => {
        Alert.alert(
            "End plan after current period?",
            validUntil
                ? `Access continues until ${validUntil}, then returns to Basic. No auto-debit or future charges.`
                : "Your prepaid access will end and you will return to Basic.",
            [
                { text: "Keep plan", style: "cancel" },
                {
                    text: "End plan",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setCancelling(true);
                            await apiClient("/subscriptions/cancel", { method: "POST" });
                            await load();
                            Alert.alert("Plan updated", validUntil ? `Access continues until ${validUntil}.` : "Your plan has been updated.");
                        } catch (err: any) {
                            Alert.alert("Could not update plan", err?.message || "Please try again.");
                        } finally {
                            setCancelling(false);
                        }
                    },
                },
            ]
        );
    };

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <BrowseScreenHeader
                title="Subscriptions"
                subtitle="Prepaid chat access"
                leftAction={
                    <BrowseHeaderIconButton onPress={() => navigation.goBack()} accessibilityLabel="Go back">
                        <Feather name="arrow-left" size={20} color="#fff" />
                    </BrowseHeaderIconButton>
                }
            />

            {loading ? (
                <View style={styles.loadingWrap}>
                    <ActivityIndicator color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading plans...</Text>
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={[styles.summaryIcon, { backgroundColor: colors.primary + "18" }]}>
                            <Feather name="message-circle" size={20} color={colors.primary} />
                        </View>
                        <View style={styles.summaryCopy}>
                            <Text style={[styles.summaryTitle, { color: colors.foreground }]}>
                                Current plan: {(activePlanKey || "basic").toUpperCase()}
                            </Text>
                            <Text style={[styles.summaryText, { color: colors.mutedForeground }]}>
                                {activePaid
                                    ? `Unlimited chat is active${validUntil ? ` until ${validUntil}` : ""}. Renew manually before expiry — no auto-debit.`
                                    : pendingApproval
                                    ? "Payment received — awaiting admin approval. You still have 3 chat conversations until approved."
                                    : current?.isExpired
                                    ? "Your prepaid plan expired. Choose a plan below to renew."
                                    : "Basic includes 3 distinct chat conversations. Pay once to unlock more — no auto-debit."}
                            </Text>
                            {validUntil && (activePaid || pendingApproval) && (
                                <Text style={[styles.validUntilText, { color: colors.primary }]}>Valid until {validUntil}</Text>
                            )}
                            {pendingApproval && (
                                <View style={[styles.pendingBadge, { backgroundColor: colors.warning + "22", borderColor: colors.warning }]}>
                                    <Text style={[styles.pendingBadgeText, { color: colors.warning }]}>Pending admin approval</Text>
                                </View>
                            )}
                        </View>
                    </View>

                    {sortedPlans.map((plan) => {
                        const isActive = plan.key === activePlanKey;
                        const isBusy = processingPlan === plan.key;
                        const isPaidPlan = plan.key !== "basic";
                        const paymentReady = isPlanPaymentReady(plan);
                        const renewBlocked = isActive && pendingApproval && !activePaid;

                        return (
                            <View
                                key={plan.key}
                                style={[
                                    styles.planCard,
                                    {
                                        backgroundColor: colors.card,
                                        borderColor: isActive ? colors.primary : colors.border,
                                    },
                                ]}
                            >
                                <View style={styles.planHeader}>
                                    <View>
                                        <Text style={[styles.planName, { color: colors.foreground }]}>{plan.name}</Text>
                                        <Text style={[styles.planPrice, { color: colors.primary }]}>{formatPrice(plan)}</Text>
                                    </View>
                                    {isActive && activePaid && (
                                        <View style={[styles.activeBadge, { backgroundColor: colors.primary }]}>
                                            <Text style={styles.activeBadgeText}>Active</Text>
                                        </View>
                                    )}
                                    {isActive && pendingApproval && !activePaid && (
                                        <View style={[styles.activeBadge, { backgroundColor: colors.warning }]}>
                                            <Text style={styles.activeBadgeText}>Pending</Text>
                                        </View>
                                    )}
                                </View>

                                <Text style={[styles.planDescription, { color: colors.mutedForeground }]}>
                                    {plan.description}
                                </Text>

                                <View style={styles.featureList}>
                                    <Feature label={plan.chatConversationLimit < 0 ? "Unlimited chat conversations" : `${plan.chatConversationLimit} chat conversations`} colors={colors} />
                                    <Feature label="One-time payment — no auto-debit" colors={colors} />
                                    <Feature label="Manual renewal when your period ends" colors={colors} />
                                </View>

                                {isPaidPlan && (
                                    <TouchableOpacity
                                        style={[
                                            styles.subscribeButton,
                                            (isBusy || !paymentReady || renewBlocked) && styles.disabledButton,
                                            {
                                                backgroundColor: renewBlocked ? colors.muted : colors.buttonPrimary,
                                            },
                                        ]}
                                        disabled={isBusy || !paymentReady || renewBlocked}
                                        onPress={() => handleSubscribe(plan)}
                                    >
                                        {isBusy ? (
                                            <ActivityIndicator color="#fff" />
                                        ) : (
                                            <Text style={[styles.subscribeButtonText, { color: colors.onButtonPrimary }]}>
                                                {getPayButtonLabel(plan, isActive, activePaid)}
                                            </Text>
                                        )}
                                    </TouchableOpacity>
                                )}
                            </View>
                        );
                    })}

                    {activePaid && (
                        <TouchableOpacity
                            style={[styles.cancelButton, { borderColor: colors.destructive }]}
                            onPress={handleCancel}
                            disabled={cancelling}
                        >
                            {cancelling ? (
                                <ActivityIndicator color={colors.destructive} />
                            ) : (
                                <Text style={[styles.cancelButtonText, { color: colors.destructive }]}>End plan after current period</Text>
                            )}
                        </TouchableOpacity>
                    )}
                </ScrollView>
            )}
        </View>
    );
}

const Feature = ({ label, colors }: { label: string; colors: any }) => (
    <View style={styles.featureRow}>
        <Feather name="check-circle" size={15} color={colors.success} />
        <Text style={[styles.featureText, { color: colors.foreground }]}>{label}</Text>
    </View>
);

const styles = StyleSheet.create({
    root: { flex: 1 },
    loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
    loadingText: { fontSize: 13, fontWeight: "500" },
    scrollContent: { padding: 16, paddingBottom: 48, gap: 14 },
    summaryCard: { flexDirection: "row", gap: 12, padding: 16, borderRadius: 18, borderWidth: 1 },
    summaryIcon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    summaryCopy: { flex: 1 },
    summaryTitle: { fontSize: 15, fontWeight: "800" },
    summaryText: { fontSize: 12, lineHeight: 18, marginTop: 4 },
    validUntilText: { fontSize: 12, fontWeight: "700", marginTop: 8 },
    pendingBadge: { marginTop: 10, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
    pendingBadgeText: { fontSize: 11, fontWeight: '800' },
    planCard: { borderRadius: 20, borderWidth: 1.5, padding: 16 },
    planHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
    planName: { fontSize: 18, fontWeight: "800" },
    planPrice: { fontSize: 16, fontWeight: "800", marginTop: 4 },
    activeBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
    activeBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
    planDescription: { fontSize: 12, lineHeight: 18, marginTop: 12 },
    featureList: { marginTop: 14, gap: 8 },
    featureRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    featureText: { fontSize: 13, fontWeight: "500" },
    subscribeButton: { borderRadius: 14, paddingVertical: 13, alignItems: "center", marginTop: 16 },
    disabledButton: { opacity: 0.7 },
    subscribeButtonText: { fontSize: 14, fontWeight: "800" },
    cancelButton: { borderWidth: 1.5, borderRadius: 14, paddingVertical: 13, alignItems: "center", marginTop: 4 },
    cancelButtonText: { fontSize: 14, fontWeight: "800" },
});
