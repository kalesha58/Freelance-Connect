import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    FlatList,
    Modal,
    ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { formatSafeLocaleDate } from "@/utils/formatRelativeTime";
import { logApplicationEvent } from "@/utils/applicationEvents";
import { AppImage as Image } from "@/components/AppImage";
import { ErrorState } from "@/components/ErrorState";

/**
 * Type for Applicants route parameters.
 */
type ApplicantsRouteProp = RouteProp<{ Applicants: { jobId: string; jobTitle: string } }, 'Applicants'>;


/**
 * ApplicantsScreen allows hiring partners to review proposals for their posted jobs.
 * CLI-optimised list with quick actions for hiring or declining candidates.
 */
type FilterKey = "open" | "shortlisted" | "decided" | "all";
type SortKey = "newest" | "lowest" | "fastest" | "rating";

const FILTERS: { key: FilterKey; label: string; match: (status: string) => boolean }[] = [
    { key: "open", label: "To review", match: (s) => s === "pending" },
    { key: "shortlisted", label: "Shortlisted", match: (s) => s === "shortlisted" },
    { key: "decided", label: "Hired / declined", match: (s) => s === "hired" || s === "rejected" || s === "withdrawn" },
    { key: "all", label: "All", match: () => true },
];

const SORTS: { key: SortKey; label: string }[] = [
    { key: "newest", label: "Newest" },
    { key: "lowest", label: "Lowest offer" },
    { key: "fastest", label: "Fastest delivery" },
    { key: "rating", label: "Highest rated" },
];

const DECLINE_REASONS = [
    { key: "budget", label: "Over budget" },
    { key: "experience", label: "Need more experience" },
    { key: "skills", label: "Skills not a match" },
    { key: "filled", label: "Role already filled" },
    { key: "other", label: "Other / no reason" },
];

export default function ApplicantsScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<ApplicantsRouteProp>();
    const { jobId, jobTitle } = route.params || { jobId: "", jobTitle: "Project Title" };
    const { fetchApplicants, updateApplicationStatus } = useApp();

    const [applicants, setApplicants] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);

    const topInsetOffset = Platform.OS === "ios" ? insets.top : 20;

    useEffect(() => {
        loadApplicants();
    }, [jobId]);

    const loadApplicants = async () => {
        if (!jobId) return;
        try {
            setLoadFailed(false);
            const data = await fetchApplicants(jobId);
            setApplicants(data);
            // Opening the list counts as the hiring manager seeing each open application
            (data || [])
                .filter((a: any) => a.status === "pending" || a.status === "shortlisted")
                .forEach((a: any) => logApplicationEvent(a._id, "viewed"));
        } catch (error) {
            console.error("Load Applicants Error:", error);
            setLoadFailed(true);
        } finally {
            setIsLoading(false);
        }
    };

    const [filter, setFilter] = useState<FilterKey>(((route.params as any)?.initialFilter as FilterKey) || "open");
    const [sort, setSort] = useState<SortKey>("newest");

    const visibleApplicants = React.useMemo(() => {
        const match = FILTERS.find((f) => f.key === filter)!.match;
        const list = applicants.filter((a) => filter === "all" || match(a.status));
        const byDate = (a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        return [...list].sort((a, b) => {
            if (sort === "lowest") return (a.bidAmount || Infinity) - (b.bidAmount || Infinity) || byDate(a, b);
            if (sort === "fastest") return (a.deliveryDays || Infinity) - (b.deliveryDays || Infinity) || byDate(a, b);
            if (sort === "rating") return (b.applicantRating || 0) - (a.applicantRating || 0) || byDate(a, b);
            return byDate(a, b);
        });
    }, [applicants, filter, sort]);

    const openSortPicker = () => {
        Alert.alert("Sort applicants", undefined, [
            ...SORTS.map((x) => ({ text: x.label, onPress: () => setSort(x.key) })),
            { text: "Cancel", style: "cancel" as const },
        ]);
    };

    const askDeclineReason = (applicationId: string, name: string) => {
        Alert.alert(`Decline ${name || "applicant"}?`, "Pick a reason. It's shared with them so they know why.", [
            ...DECLINE_REASONS.map((r) => ({ text: r.label, onPress: () => handleUpdateStatus(applicationId, "rejected", r.key) })),
            { text: "Cancel", style: "cancel" as const },
        ]);
    };

    const handleUpdateStatus = async (applicationId: string, status: 'shortlisted' | 'rejected', reason?: string) => {
        try {
            await updateApplicationStatus(applicationId, status, reason);
            loadApplicants(); // Refresh list
        } catch (error) {
            Alert.alert("Couldn't update", error instanceof Error ? error.message : "Please try again.");
        }
    };

    const [detail, setDetail] = useState<any | null>(null);

    const openBids = applicants
        .filter((a) => (a.status === "pending" || a.status === "shortlisted") && a.bidAmount > 0)
        .map((a) => a.bidAmount as number);
    const lowestBid = openBids.length > 1 ? Math.min(...openBids) : null;

    return (
        <View style={[styles.applicantsRoot, { backgroundColor: colors.background }]}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            <View style={[styles.stickyHeader, { backgroundColor: colors.headerBackground, paddingTop: topInsetOffset + 6 }]}>
                <TouchableOpacity
                    style={[styles.circularBackBtn, { backgroundColor: 'transparent' }]}
                    onPress={() => navigation.goBack()}
                >
                    <Feather name="arrow-left" size={20} color="#fff" />
                </TouchableOpacity>
                <View style={{ flex: 1, marginHorizontal: 12, alignItems: 'center' }}>
                    <Text style={[styles.headerHeading, { color: '#fff' }]}>Applicants</Text>
                    <Text style={[styles.headerContextLabel, { color: 'rgba(255,255,255,0.7)' }]} numberOfLines={1}>{jobTitle}</Text>
                </View>
                <View style={[styles.totalCountBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                    <Text style={[styles.totalCountVal, { color: '#fff' }]}>{applicants.length}</Text>
                </View>
            </View>

            <FlatList
                data={isLoading || loadFailed ? [] : visibleApplicants}
                keyExtractor={(item) => item._id}
                contentContainerStyle={{ paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
                initialNumToRender={6}
                windowSize={7}
                ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
                ListHeaderComponent={
                    <View style={styles.controls}>
                        <View style={styles.filterRow}>
                            {FILTERS.map((f) => {
                                const active = filter === f.key;
                                const count = f.key === "all" ? applicants.length : applicants.filter((a) => f.match(a.status)).length;
                                return (
                                    <TouchableOpacity
                                        key={f.key}
                                        onPress={() => setFilter(f.key)}
                                        style={[
                                            styles.filterChip,
                                            active
                                                ? { backgroundColor: colors.primary, borderColor: colors.primary }
                                                : { backgroundColor: colors.card, borderColor: colors.border },
                                        ]}
                                    >
                                        <Text style={[styles.filterChipText, { color: active ? colors.onButtonPrimary : colors.foreground }]}>
                                            {f.label} {count > 0 ? count : ""}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        <TouchableOpacity onPress={openSortPicker} style={styles.sortBtn} hitSlop={{ top: 8, bottom: 8 }}>
                            <Feather name="sliders" size={14} color={colors.primary} />
                            <Text style={[styles.sortText, { color: colors.primary }]}>{SORTS.find((x) => x.key === sort)?.label}</Text>
                        </TouchableOpacity>
                    </View>
                }
                ListEmptyComponent={
                    isLoading ? (
                        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
                    ) : loadFailed ? (
                        <ErrorState onRetry={() => { setIsLoading(true); loadApplicants(); }} />
                    ) : (
                        <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                            {applicants.length === 0 ? "No applications yet." : "No applicants in this filter."}
                        </Text>
                    )
                }
                renderItem={({ item }) => {
                            const status: string = item.status;
                            const statusMeta =
                                status === "hired"
                                    ? { label: "Hired", fg: colors.success, bg: colors.secondaryLight }
                                    : status === "rejected"
                                      ? { label: "Not selected", fg: colors.mutedForeground, bg: colors.muted }
                                      : status === "withdrawn"
                                      ? { label: "Withdrew", fg: colors.mutedForeground, bg: colors.muted }
                                      : status === "shortlisted"
                                        ? { label: "Shortlisted", fg: colors.primary, bg: colors.primaryLight }
                                        : { label: "New", fg: colors.warning, bg: colors.muted };
                            const openProfile = () =>
                                navigation.navigate("FreelancerProfile", { id: item.applicantId, applicationId: item._id });
                            const isOpen = status === "pending" || status === "shortlisted";
                            return (
                                <View key={item._id} style={[styles.proposalCardSurface, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    <TouchableOpacity style={styles.proposalCardHeader} onPress={openProfile} activeOpacity={0.7}>
                                        {item.applicantAvatar ? (
                                            <Image source={{ uri: item.applicantAvatar }} style={styles.proposalAvatarCircle} />
                                        ) : (
                                            <View style={[styles.proposalAvatarCircle, { backgroundColor: colors.primaryLight }]}>
                                                <Text style={[styles.proposalAvatarInitials, { color: colors.primary }]}>
                                                    {item.applicantName?.charAt(0)?.toUpperCase()}
                                                </Text>
                                            </View>
                                        )}
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.candidateNameLabel, { color: colors.foreground }]}>{item.applicantName}</Text>
                                            {item.applicantTagline ? (
                                                <Text style={[styles.submissionAgeLabel, { color: colors.foreground }]} numberOfLines={1}>
                                                    {item.applicantTagline}
                                                </Text>
                                            ) : null}
                                            <Text style={[styles.submissionAgeLabel, { color: colors.mutedForeground }]}>
                                                {item.applicantRating > 0 ? `★ ${Number(item.applicantRating).toFixed(1)} · ` : ""}Applied {formatSafeLocaleDate(item.createdAt)}
                                            </Text>
                                        </View>
                                        <View style={[styles.statusChip, { backgroundColor: statusMeta.bg }]}>
                                            <Text style={[styles.statusChipText, { color: statusMeta.fg }]}>{statusMeta.label}</Text>
                                        </View>
                                    </TouchableOpacity>

                                    {item.bidAmount || item.deliveryDays ? (
                                        <View style={styles.offerRow}>
                                            {item.bidAmount ? (
                                                <Text style={[styles.offerAmount, { color: colors.foreground }]}>
                                                    ₹{Number(item.bidAmount).toLocaleString("en-IN")}
                                                </Text>
                                            ) : null}
                                            {item.deliveryDays ? (
                                                <Text style={[styles.offerMeta, { color: colors.mutedForeground }]}>
                                                    {item.bidAmount ? "· " : ""}{item.deliveryDays} {item.deliveryDays === 1 ? "day" : "days"}
                                                </Text>
                                            ) : null}
                                            {lowestBid != null && item.bidAmount === lowestBid ? (
                                                <View style={[styles.lowestBadge, { backgroundColor: colors.secondaryLight }]}>
                                                    <Text style={[styles.lowestBadgeText, { color: colors.success }]}>Lowest offer</Text>
                                                </View>
                                            ) : null}
                                        </View>
                                    ) : null}

                                    {item.coverLetter ? (
                                        <TouchableOpacity
                                            style={[styles.pitchTextContainer, { backgroundColor: colors.muted }]}
                                            onPress={() => setDetail(item)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.proposalBodyText, { color: colors.foreground }]} numberOfLines={3}>{item.coverLetter}</Text>
                                            <Text style={[styles.readMore, { color: colors.primary }]}>Read full proposal</Text>
                                        </TouchableOpacity>
                                    ) : null}

                                    {isOpen && (
                                        <View style={styles.proposalActionsRow}>
                                            <TouchableOpacity
                                                style={[styles.messageBtn, { borderColor: colors.border }]}
                                                accessibilityLabel={`Message ${item.applicantName}`}
                                                onPress={() => {
                                                    logApplicationEvent(item._id, "messaged");
                                                    navigation.navigate("Chat", {
                                                        participantId: item.applicantId,
                                                        participantName: item.applicantName,
                                                        participantAvatar: item.applicantAvatar,
                                                        jobId,
                                                        jobTitle,
                                                    });
                                                }}
                                            >
                                                <Feather name="message-circle" size={18} color={colors.primary} />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                style={[styles.declineActionBtn, { borderColor: colors.border }]}
                                                onPress={() => askDeclineReason(item._id, item.applicantName)}
                                            >
                                                <Text style={[styles.declineActionLabel, { color: colors.mutedForeground }]}>Decline</Text>
                                            </TouchableOpacity>
                                            {status === "pending" ? (
                                                <TouchableOpacity
                                                    style={[styles.reviewProfileBtn, { borderColor: colors.primary }]}
                                                    onPress={() => handleUpdateStatus(item._id, "shortlisted")}
                                                >
                                                    <Text style={[styles.reviewProfileLabel, { color: colors.primary }]}>Shortlist</Text>
                                                </TouchableOpacity>
                                            ) : (
                                                <TouchableOpacity style={[styles.reviewProfileBtn, { borderColor: colors.border }]} onPress={openProfile}>
                                                    <Text style={[styles.reviewProfileLabel, { color: colors.foreground }]}>Profile</Text>
                                                </TouchableOpacity>
                                            )}
                                            <TouchableOpacity
                                                style={[styles.acceptHireBtn, { backgroundColor: colors.buttonPrimary }]}
                                                onPress={() => navigation.navigate("HireConfirm", {
                                                    applicationId: item._id,
                                                    freelancerId: item.applicantId,
                                                    freelancerName: item.applicantName,
                                                    freelancerAvatar: item.applicantAvatar,
                                                    freelancerTagline: item.applicantTagline,
                                                    freelancerRating: item.applicantRating,
                                                    bidAmount: item.bidAmount,
                                                    deliveryDays: item.deliveryDays,
                                                    jobTitle,
                                                })}
                                            >
                                                <Text style={[styles.acceptHireLabel, { color: colors.onButtonPrimary }]}>Hire</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>
                            );
                }}
            />
            <Modal visible={!!detail} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDetail(null)}>
                {detail ? (
                    <View style={[styles.detailRoot, { backgroundColor: colors.card }]}>
                        <View style={[styles.detailBar, { borderBottomColor: colors.border }]}>
                            <TouchableOpacity onPress={() => setDetail(null)} style={styles.detailClose} accessibilityLabel="Close">
                                <Feather name="x" size={24} color={colors.foreground} />
                            </TouchableOpacity>
                            <Text style={[styles.detailTitle, { color: colors.foreground }]}>Proposal</Text>
                            <View style={styles.detailClose} />
                        </View>
                        <ScrollView contentContainerStyle={styles.detailBody}>
                            <View style={styles.detailPerson}>
                                {detail.applicantAvatar ? (
                                    <Image source={{ uri: detail.applicantAvatar }} style={styles.detailAvatar} />
                                ) : (
                                    <View style={[styles.detailAvatar, { backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center" }]}>
                                        <Text style={[styles.proposalAvatarInitials, { color: colors.primary }]}>{detail.applicantName?.charAt(0)?.toUpperCase()}</Text>
                                    </View>
                                )}
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.candidateNameLabel, { color: colors.foreground, fontSize: 18 }]}>{detail.applicantName}</Text>
                                    {detail.applicantTagline ? (
                                        <Text style={[styles.submissionAgeLabel, { color: colors.foreground }]}>{detail.applicantTagline}</Text>
                                    ) : null}
                                    <Text style={[styles.submissionAgeLabel, { color: colors.mutedForeground }]}>
                                        {detail.applicantRating > 0 ? `★ ${Number(detail.applicantRating).toFixed(1)} · ` : "No reviews yet · "}Applied {formatSafeLocaleDate(detail.createdAt)}
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.detailFacts}>
                                <View style={[styles.detailFact, { backgroundColor: colors.muted }]}>
                                    <Text style={[styles.detailFactLabel, { color: colors.mutedForeground }]}>Offer</Text>
                                    <Text style={[styles.detailFactValue, { color: colors.foreground }]}>
                                        {detail.bidAmount ? `₹${Number(detail.bidAmount).toLocaleString("en-IN")}` : "Not given"}
                                    </Text>
                                </View>
                                <View style={[styles.detailFact, { backgroundColor: colors.muted }]}>
                                    <Text style={[styles.detailFactLabel, { color: colors.mutedForeground }]}>Delivery</Text>
                                    <Text style={[styles.detailFactValue, { color: colors.foreground }]}>
                                        {detail.deliveryDays ? `${detail.deliveryDays} days` : "Not given"}
                                    </Text>
                                </View>
                            </View>
                            <Text style={[styles.detailSection, { color: colors.foreground }]}>Their note</Text>
                            <Text style={[styles.detailNote, { color: colors.foreground }]}>{detail.coverLetter}</Text>
                            <TouchableOpacity
                                style={[styles.detailProfileBtn, { borderColor: colors.primary }]}
                                onPress={() => {
                                    const d = detail;
                                    setDetail(null);
                                    navigation.navigate("FreelancerProfile", { id: String(d.applicantId), applicationId: d._id });
                                }}
                            >
                                <Feather name="user" size={16} color={colors.primary} />
                                <Text style={[styles.readMore, { color: colors.primary, marginTop: 0 }]}>View profile, resume and portfolio</Text>
                            </TouchableOpacity>
                        </ScrollView>
                        {detail.status === "pending" || detail.status === "shortlisted" ? (
                            <View style={[styles.detailActions, { borderTopColor: colors.border }]}>
                                <TouchableOpacity
                                    style={[styles.declineActionBtn, { borderColor: colors.border }]}
                                    onPress={() => { const d = detail; setDetail(null); askDeclineReason(d._id, d.applicantName); }}
                                >
                                    <Text style={[styles.declineActionLabel, { color: colors.mutedForeground }]}>Decline</Text>
                                </TouchableOpacity>
                                {detail.status === "pending" ? (
                                    <TouchableOpacity
                                        style={[styles.reviewProfileBtn, { borderColor: colors.primary }]}
                                        onPress={() => { const d = detail; setDetail(null); handleUpdateStatus(d._id, "shortlisted"); }}
                                    >
                                        <Text style={[styles.reviewProfileLabel, { color: colors.primary }]}>Shortlist</Text>
                                    </TouchableOpacity>
                                ) : null}
                                <TouchableOpacity
                                    style={[styles.acceptHireBtn, { backgroundColor: colors.buttonPrimary }]}
                                    onPress={() => {
                                        const d = detail;
                                        setDetail(null);
                                        navigation.navigate("HireConfirm", {
                                            applicationId: d._id,
                                            freelancerId: d.applicantId,
                                            freelancerName: d.applicantName,
                                            freelancerAvatar: d.applicantAvatar,
                                            freelancerTagline: d.applicantTagline,
                                            freelancerRating: d.applicantRating,
                                            bidAmount: d.bidAmount,
                                            deliveryDays: d.deliveryDays,
                                            jobTitle,
                                        });
                                    }}
                                >
                                    <Text style={[styles.acceptHireLabel, { color: colors.onButtonPrimary }]}>Hire</Text>
                                </TouchableOpacity>
                            </View>
                        ) : null}
                    </View>
                ) : null}
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    applicantsRoot: { flex: 1 },
    stickyHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 14 },
    circularBackBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    infoBanner: {
        margin: 16,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        gap: 12,
    },
    infoTitle: {
        fontSize: 14,
        fontWeight: '700',
    },
    infoStepsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    infoStepItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    infoStepIcon: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    infoStepLabel: {
        fontSize: 12,
        fontWeight: '600',
    },
    headerHeading: { fontSize: 16, fontWeight: '700' },
    headerContextLabel: { fontSize: 12, fontWeight: '400' },
    totalCountBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
    totalCountVal: { color: "#fff", fontSize: 13, fontWeight: '700' },
    applicantListArea: { padding: 16, gap: 12 },
    proposalCardSurface: { marginHorizontal: 16, borderRadius: 16, padding: 16, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
    proposalCardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 },
    proposalAvatarCircle: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    proposalAvatarInitials: { fontSize: 20, fontWeight: '700' },
    candidateNameLabel: { fontSize: 15, fontWeight: '700', marginBottom: 1 },
    candidateProfessionalTitle: { fontSize: 12, fontWeight: '400', marginBottom: 3 },
    ratingInfoRow: { flexDirection: "row", alignItems: "center", gap: 3 },
    ratingValCopy: { fontSize: 12, fontWeight: '700' },
    reviewsCountCopy: { fontSize: 11, fontWeight: '400' },
    bidContextBox: { alignItems: "flex-end" },
    bidValueLabel: { fontSize: 16, fontWeight: '700' },
    submissionAgeLabel: { fontSize: 11, fontWeight: '400', marginTop: 2 },
    pitchTextContainer: { borderRadius: 10, padding: 12, marginBottom: 12 },
    proposalHeadingLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
    proposalBodyText: { fontSize: 13, fontWeight: '400', lineHeight: 19 },
    proposalActionsRow: { flexDirection: "row", gap: 8 },
    declineActionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderWidth: 1.5, borderRadius: 10, paddingVertical: 9 },
    declineActionLabel: { fontSize: 13, fontWeight: '600' },
    reviewProfileBtn: { flex: 1.2, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderRadius: 10, paddingVertical: 9 },
    reviewProfileLabel: { fontSize: 13, fontWeight: '600' },
    acceptHireBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 10, paddingVertical: 9 },
    acceptHireLabel: { fontSize: 13, fontWeight: '700' },
    messageBtn: { width: 40, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderRadius: 10 },
    offerRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },
    offerAmount: { fontSize: 17, fontWeight: "800" },
    offerMeta: { fontSize: 14, fontWeight: "500" },
    lowestBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: 4 },
    lowestBadgeText: { fontSize: 11, fontWeight: "700" },
    readMore: { fontSize: 13, fontWeight: "700", marginTop: 6 },
    detailRoot: { flex: 1 },
    detailBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
    detailClose: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    detailTitle: { fontSize: 17, fontWeight: "700" },
    detailBody: { padding: 16, gap: 14 },
    detailPerson: { flexDirection: "row", alignItems: "center", gap: 12 },
    detailAvatar: { width: 56, height: 56, borderRadius: 28 },
    detailFacts: { flexDirection: "row", gap: 10 },
    detailFact: { flex: 1, borderRadius: 12, padding: 12 },
    detailFactLabel: { fontSize: 12 },
    detailFactValue: { fontSize: 17, fontWeight: "800", marginTop: 2 },
    detailSection: { fontSize: 15, fontWeight: "700" },
    detailNote: { fontSize: 15, lineHeight: 22 },
    detailProfileBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 42, borderRadius: 21, borderWidth: 1.5 },
    detailActions: { flexDirection: "row", gap: 8, padding: 16, borderTopWidth: StyleSheet.hairlineWidth },
    controls: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, gap: 10 },
    filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    filterChip: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    filterChipText: { fontSize: 13, fontWeight: "600" },
    sortBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
    sortText: { fontSize: 13, fontWeight: "700" },
    statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    statusChipText: { fontSize: 12, fontWeight: '700' },
    emptyText: { textAlign: 'center', fontSize: 14, marginTop: 24 },
});
