import React, { useState, useEffect } from "react";
import {
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Alert,
    RefreshControl,
    ActivityIndicator,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { useMainSearch } from "@/context/MainSearchContext";
import { Fonts } from "@/theme";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { ReviewSheet } from "@/components/ReviewSheet";
import { apiClient } from "@/utils/apiClient";
import { cancelHire, completeWork, repostJob } from "@/utils/workApi";
import { hapticSuccess } from "@/utils/haptics";
import { JobCardSkeleton } from "@/components/SkeletonLoader.tsx";
import { jobsListContentBackground } from "@/features/Jobs/jobsListLayout";
import { isHiringRole as checkHiringRole } from '@/utils/roles';



/**
 * MyJobsScreen: applied / saved jobs for freelancers; hires / postings / saved for hiring roles.
 */
/** Latest step of an application, matching the timeline on Job Details. */
/** "Due 12 Dec" or "Overdue by 3 days" for a hire with a delivery estimate. */
function dueLabel(hiredAt: string, days: number): string {
    const due = new Date(new Date(hiredAt).getTime() + days * 86400000);
    const diff = Math.ceil((due.getTime() - Date.now()) / 86400000);
    if (diff < 0) return `Overdue by ${-diff} ${diff === -1 ? "day" : "days"}`;
    return `Due ${due.toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}

function appliedStatusLabel(item: any): string {
    if (item.applicationStatus === "hired") return item.workStatus === "completed" ? "Completed" : "Hired · Work in progress";
    if (item.applicationStatus === "rejected") return "Not selected";
    if (item.applicationStatus === "withdrawn") return "Withdrawn";
    if (item.applicationStatus === "shortlisted") return "Shortlisted";
    const types = new Set((item.applicationTimeline ?? []).map((e: any) => e.type));
    if (types.has("resume_viewed")) return "Applied · Resume viewed";
    if (types.has("profile_viewed")) return "Applied · Profile checked";
    if (types.has("viewed")) return "Applied · Application viewed";
    return "Applied";
}

type HiringSummary = {
    openJobs: number;
    newApplicants: number;
    shortlisted: number;
    inProgress: number;
    completed: number;
    jobs: { _id: string; title: string; newApplicants: number; totalApplicants: number }[];
};

const PAGE_SIZE = 20;

export default function MyJobsScreen() {
    const colors = useColors();
        const navigation = useNavigation<any>();
    const { user, fetchMyPostings, fetchMyAppliedJobs, fetchMyHires, fetchJobsByIds, closeJob, savedJobIds, toggleSaveJob } = useApp();
    const { searchQuery } = useMainSearch();
    
    const [jobs, setJobs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const isHiringRole = checkHiringRole(user?.role);
    const [summary, setSummary] = useState<HiringSummary | null>(null);
    // To review / Shortlisted: jump straight to that job's applicants when only one job has some
    const openApplicantsTile = (filter: "open" | "shortlisted") => {
        const jobsWith = (summary?.jobs ?? []).filter((j) => (filter === "open" ? j.newApplicants > 0 : j.totalApplicants > 0));
        if (jobsWith.length === 1) {
            navigation.navigate("Applicants", { jobId: String(jobsWith[0]._id), jobTitle: jobsWith[0].title, initialFilter: filter });
        } else {
            setActiveTab("posted");
        }
    };
    const loadSummary = React.useCallback(() => {
        if (!isHiringRole) return;
        apiClient("/jobs/my/dashboard").then(setSummary).catch(() => undefined);
    }, [isHiringRole]);
    const [reviewTarget, setReviewTarget] = useState<{ userId: string; userName: string; applicationId: string; jobTitle?: string } | null>(null);

    const handleRepost = (jobId: string, title: string) => {
        Alert.alert("Re-post this job?", `A new, open copy of "${title}" will be posted.`, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Re-post",
                onPress: async () => {
                    try {
                        await repostJob(jobId);
                        hapticSuccess();
                        await fetchData();
                    } catch (e: unknown) {
                        Alert.alert("Couldn't re-post", e instanceof Error ? e.message : "Please try again.");
                    }
                },
            },
        ]);
    };

    const handleCancelHire = (applicationId: string, name: string, jobTitle: string) => {
        Alert.alert(
            "Cancel this hire?",
            `${name} will be told the hire was cancelled, and "${jobTitle}" will reopen for applications.`,
            [
                { text: "Keep hire", style: "cancel" },
                {
                    text: "Cancel hire",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await cancelHire(applicationId);
                            await fetchData();
                        } catch (e: unknown) {
                            Alert.alert("Couldn't cancel", e instanceof Error ? e.message : "Please try again.");
                        }
                    },
                },
            ]
        );
    };

    const handleComplete = (applicationId: string, name: string, jobTitle: string) => {
        Alert.alert("Mark as completed?", `Confirm that ${name} finished "${jobTitle}". You can then leave a review.`, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Mark completed",
                onPress: async () => {
                    try {
                        await completeWork(applicationId);
                        hapticSuccess();
                        await fetchData();
                    } catch (e: unknown) {
                        Alert.alert("Couldn't update", e instanceof Error ? e.message : "Please try again.");
                    }
                },
            },
        ]);
    };
    const [activeTab, setActiveTab] = useState<"applied" | "saved" | "posted" | "hired">(
        checkHiringRole(user?.role) ? "hired" : "applied"
    );

    const lastLoadedTab = React.useRef<string | null>(null);
    const fetchData = async () => {
        // Show the skeleton only for a new tab; refreshes (e.g. after saving a job) update quietly
        const isNewTab = lastLoadedTab.current !== activeTab;
        if (isNewTab) {
            lastLoadedTab.current = activeTab;
            setJobs([]);
            if (!refreshing) setLoading(true);
        }
        setFetchError(null);
        try {
            if (activeTab === 'hired') {
                const results = await fetchMyHires();
                setJobs(results || []);
            } else if (activeTab === 'applied') {
                const results = await fetchMyAppliedJobs();
                setJobs(results || []);
                setHasMore((results || []).length >= PAGE_SIZE);
            } else if (activeTab === 'saved') {
                const results = await fetchJobsByIds(savedJobIds);
                setJobs(results || []);
            } else {
                const results = await fetchMyPostings();
                setJobs(results || []);
                setHasMore((results || []).length >= PAGE_SIZE);
            }
            if (activeTab === 'hired' || activeTab === 'saved') setHasMore(false);
        } catch (error) {
            console.error("Fetch My Jobs Error:", error);
            setFetchError("Could not load jobs. Pull to refresh.");
            setJobs([]);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // Load the next page of applications / postings when scrolling near the end
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const loadMore = async () => {
        if (!hasMore || loadingMore || loading || jobs.length === 0) return;
        if (activeTab !== 'applied' && activeTab !== 'posted') return;
        const last = jobs[jobs.length - 1];
        const cursor = activeTab === 'applied' ? last?.appliedAt : last?.postedAt;
        if (!cursor) return;
        setLoadingMore(true);
        try {
            const more = activeTab === 'applied' ? await fetchMyAppliedJobs(String(cursor)) : await fetchMyPostings(String(cursor));
            const list = more || [];
            setJobs((prev) => {
                const seen = new Set(prev.map((j: any) => j._id || j.id));
                return [...prev, ...list.filter((j: any) => !seen.has(j._id || j.id))];
            });
            setHasMore(list.length >= PAGE_SIZE);
        } catch {
            // keep the current list; scrolling again retries
        } finally {
            setLoadingMore(false);
        }
    };

    const handleCloseListing = (jobId: string, title: string) => {
        Alert.alert("Close listing?", `Stop accepting applications for "${title}"?`, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Close",
                style: "destructive",
                onPress: async () => {
                    try {
                        await closeJob(jobId);
                        fetchData();
                    } catch (e: unknown) {
                        Alert.alert("Error", e instanceof Error ? e.message : "Could not close listing");
                    }
                },
            },
        ]);
    };

    useEffect(() => {
        fetchData();
    }, [activeTab, savedJobIds]);

    useEffect(() => {
        loadSummary();
    }, [loadSummary]);

    // Quietly refresh when coming back (e.g. after editing a job or hiring someone)
    const hasFocusedOnce = React.useRef(false);
    useFocusEffect(
        React.useCallback(() => {
            if (hasFocusedOnce.current) {
                fetchData();
                loadSummary();
            }
            hasFocusedOnce.current = true;
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [activeTab])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const filteredJobs = jobs.filter(j => {
        const query = searchQuery.toLowerCase();
        const isSearchMatch = searchQuery === "" || 
            j.title?.toLowerCase().includes(query) || 
            j.description?.toLowerCase().includes(query) ||
            j.name?.toLowerCase().includes(query);
            
        return isSearchMatch;
    });

    const tabs: { key: typeof activeTab; label: string }[] = isHiringRole
        ? [
            { key: "hired", label: "Hires" },
            { key: "posted", label: "Postings" },
            { key: "saved", label: "Saved" },
        ]
        : [
            { key: "applied", label: "Applied" },
            { key: "saved", label: "Saved" },
        ];

    const EMPTY_COPY: Record<typeof activeTab, { icon: string; title: string; body: string; cta?: { label: string; onPress: () => void } }> = {
        applied: {
            icon: "send",
            title: "No applications yet",
            body: "Jobs you apply to will show up here with their status.",
            cta: { label: "Find jobs", onPress: () => navigation.navigate("Jobs") },
        },
        saved: {
            icon: "bookmark",
            title: "No saved jobs",
            body: "Tap the bookmark on any job to keep it here for later.",
            cta: { label: "Find jobs", onPress: () => navigation.navigate("Jobs") },
        },
        posted: {
            icon: "clipboard",
            title: "No job posts yet",
            body: "Post a job to start getting applications from freelancers.",
            cta: { label: "Post a job", onPress: () => navigation.navigate("CreateJob") },
        },
        hired: {
            icon: "users",
            title: "No hires yet",
            body: "People you hire from your job posts will appear here.",
        },
    };

    const renderHeader = () => (
        <View style={styles.headerBlock}>
            <Text style={[styles.screenTitle, { color: colors.foreground }]}>
                My jobs
            </Text>
            {isHiringRole && summary ? (
                <View style={styles.summaryBlock}>
                    <View style={styles.summaryRow}>
                        {[
                            { label: "To review", value: summary.newApplicants, tone: summary.newApplicants > 0 ? colors.primary : colors.foreground, onPress: () => openApplicantsTile("open") },
                            { label: "Shortlisted", value: summary.shortlisted, tone: colors.foreground, onPress: () => openApplicantsTile("shortlisted") },
                            { label: "In progress", value: summary.inProgress, tone: colors.foreground, onPress: () => setActiveTab("hired") },
                            { label: "Completed", value: summary.completed, tone: colors.foreground, onPress: () => setActiveTab("hired") },
                        ].map((cell) => (
                            <TouchableOpacity key={cell.label} style={[styles.summaryCell, { backgroundColor: colors.muted }]} onPress={cell.onPress} activeOpacity={0.7}>
                                <Text style={[styles.summaryValue, { color: cell.tone }]}>{cell.value}</Text>
                                <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{cell.label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                    {summary.jobs
                        .filter((j) => j.newApplicants > 0)
                        .slice(0, 3)
                        .map((j) => (
                            <TouchableOpacity
                                key={String(j._id)}
                                style={[styles.attentionRow, { borderColor: colors.border }]}
                                onPress={() => navigation.navigate("Applicants", { jobId: String(j._id), jobTitle: j.title })}
                            >
                                <View style={[styles.attentionDot, { backgroundColor: colors.primary }]} />
                                <Text style={[styles.attentionText, { color: colors.foreground }]} numberOfLines={1}>
                                    <Text style={{ fontWeight: "700" }}>{j.newApplicants} new</Text> on {j.title}
                                </Text>
                                <Feather name="chevron-right" size={16} color={colors.textTertiary} />
                            </TouchableOpacity>
                        ))}
                </View>
            ) : null}
            <View style={styles.pillRow}>
                {tabs.map((tab) => {
                    const active = activeTab === tab.key;
                    return (
                        <TouchableOpacity
                            key={tab.key}
                            onPress={() => setActiveTab(tab.key)}
                            style={[
                                styles.pill,
                                active
                                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                                    : { backgroundColor: colors.card, borderColor: colors.border },
                            ]}
                            activeOpacity={0.8}
                        >
                            <Text style={[styles.pillText, { color: active ? colors.onButtonPrimary : colors.mutedForeground }]}>
                                {tab.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
            {filteredJobs.length > 0 ? (
                <Text style={[styles.countLine, { color: colors.mutedForeground }]}>
                    {filteredJobs.length} {filteredJobs.length === 1 ? "job" : "jobs"}
                </Text>
            ) : null}
        </View>
    );

    const listBg = jobsListContentBackground(colors);
    const empty = EMPTY_COPY[activeTab];

    const renderSeparator = () => <View style={[styles.separator, { backgroundColor: colors.border }]} />;

    return (
        <View style={[styles.root, { backgroundColor: listBg }]}>
            <FlatList
                style={{ backgroundColor: listBg }}
                data={loading && !refreshing ? [] : filteredJobs}
                keyExtractor={(item) => item._id || item.id}
                ListHeaderComponent={renderHeader()}
                ItemSeparatorComponent={renderSeparator}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                onEndReached={loadMore}
                onEndReachedThreshold={0.5}
                ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.primary} /> : null}
                contentContainerStyle={{ paddingBottom: 100, flexGrow: 1 }}
                renderItem={({ item }) => {
                    if (activeTab === "hired") {
                        return (
                            <View>
                            <View style={styles.row}>
                                <View style={[styles.personAvatar, { backgroundColor: colors.primaryLight }]}>
                                    <Text style={[styles.logoInitial, { color: colors.primary }]}>{item.name?.charAt(0)?.toUpperCase()}</Text>
                                </View>
                                <View style={styles.rowBody}>
                                    <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={1}>{item.name}</Text>
                                    {item.title ? (
                                        <Text style={[styles.rowSub, { color: colors.foreground }]} numberOfLines={1}>{item.title}</Text>
                                    ) : null}
                                    <Text style={[styles.rowMeta, { color: colors.mutedForeground }]} numberOfLines={1}>
                                        Hired for {item.jobTitle}
                                    </Text>
                                    {item.bidAmount || item.deliveryDays ? (
                                        <Text style={[styles.rowMeta, { color: colors.foreground }]} numberOfLines={1}>
                                            {[
                                                item.bidAmount ? `₹${Number(item.bidAmount).toLocaleString("en-IN")}` : null,
                                                item.deliveryDays ? `${item.deliveryDays} days` : null,
                                                item.workStatus !== "completed" && item.deliveryDays && item.hiredAt ? dueLabel(item.hiredAt, item.deliveryDays) : null,
                                            ].filter(Boolean).join(" · ")}
                                        </Text>
                                    ) : null}
                                </View>
                                <TouchableOpacity
                                    style={styles.rowIconBtn}
                                    onPress={() => navigation.navigate("Chat", { participantId: item.freelancerId, participantName: item.name, jobId: item.jobId ? String(item.jobId) : undefined, jobTitle: item.jobTitle })}
                                    accessibilityLabel={`Message ${item.name}`}
                                >
                                    <Feather name="message-circle" size={20} color={colors.primary} />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.postedActions}>
                                {item.workStatus === "completed" ? (
                                    <>
                                        <View style={[styles.stateChip, { backgroundColor: colors.secondaryLight }]}>
                                            <Feather name="check-circle" size={12} color={colors.success} />
                                            <Text style={[styles.stateChipText, { color: colors.success }]}>Completed</Text>
                                        </View>
                                        {!item.reviewedByClient ? (
                                            <TouchableOpacity
                                                style={[styles.outlineBtn, { borderColor: colors.primary }]}
                                                onPress={() =>
                                                    setReviewTarget({ userId: item.freelancerId, userName: item.name, applicationId: item._id, jobTitle: item.jobTitle })
                                                }
                                            >
                                                <Text style={[styles.outlineBtnText, { color: colors.primary }]}>Leave review</Text>
                                            </TouchableOpacity>
                                        ) : null}
                                    </>
                                ) : (
                                    <>
                                        <View style={[styles.stateChip, { backgroundColor: colors.primaryLight }]}>
                                            <Text style={[styles.stateChipText, { color: colors.primary }]}>In progress</Text>
                                        </View>
                                        <TouchableOpacity
                                            style={[styles.outlineBtn, { borderColor: colors.primary }]}
                                            onPress={() => handleComplete(item._id, item.name, item.jobTitle)}
                                        >
                                            <Text style={[styles.outlineBtnText, { color: colors.primary }]}>Mark completed</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.outlineBtn, { borderColor: colors.border }]}
                                            onPress={() => handleCancelHire(item._id, item.name, item.jobTitle)}
                                        >
                                            <Text style={[styles.outlineBtnText, { color: colors.mutedForeground }]}>Cancel hire</Text>
                                        </TouchableOpacity>
                                    </>
                                )}
                            </View>
                            </View>
                        );
                    }

                    const jobId = item._id || item.id;
                    const isSaved = savedJobIds.includes(jobId);
                    const isClosed = item.status === "closed";
                    // No duplicate "Remote · Remote" when the location itself is "Remote"
                    const loc = String(item.location || "").trim();
                    const place = [item.category, loc, item.isRemote && loc.toLowerCase() !== "remote" ? "Remote" : null]
                        .filter(Boolean)
                        .join(" · ");
                    const isMine = activeTab === "posted";
                    return (
                        <View>
                            <TouchableOpacity
                                style={styles.row}
                                activeOpacity={0.6}
                                onPress={() => navigation.navigate("JobDetail", { id: jobId })}
                            >
                                <View style={[styles.logo, { backgroundColor: colors.primaryLight }]}>
                                    <Text style={[styles.logoInitial, { color: colors.primary }]}>
                                        {((isMine ? item.title : item.clientName) || item.title || "?").charAt(0).toUpperCase()}
                                    </Text>
                                </View>
                                <View style={styles.rowBody}>
                                    <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={2}>{item.title}</Text>
                                    {/* Your own postings don't repeat your name; others show who posted */}
                                    {isMine ? (
                                        item.postedAt ? (
                                            <Text style={[styles.rowSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                                                Posted {formatRelativeTime(item.postedAt)}
                                            </Text>
                                        ) : null
                                    ) : item.clientName ? (
                                        <Text style={[styles.rowSub, { color: colors.foreground }]} numberOfLines={1}>{item.clientName}</Text>
                                    ) : null}
                                    {place ? (
                                        <Text style={[styles.rowMeta, { color: colors.mutedForeground }]} numberOfLines={1}>{place}</Text>
                                    ) : null}
                                    <Text
                                        style={[
                                            styles.rowStatus,
                                            { color: activeTab === "applied" && item.applicationStatus !== "rejected" && item.applicationStatus !== "withdrawn" ? colors.success : colors.mutedForeground },
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {activeTab === "applied"
                                            ? appliedStatusLabel(item)
                                            : activeTab === "posted"
                                                ? `${isClosed ? "Closed" : "Open"} · ${item.applicants ?? 0} ${item.applicants === 1 ? "applicant" : "applicants"}`
                                                : item.postedAt || ""}
                                    </Text>
                                </View>
                                {activeTab !== "posted" ? (
                                    <TouchableOpacity
                                        style={styles.rowIconBtn}
                                        onPress={() => toggleSaveJob(jobId)}
                                        accessibilityLabel={isSaved ? "Remove from saved" : "Save job"}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                    >
                                        <Ionicons name={isSaved ? "bookmark" : "bookmark-outline"} size={20} color={isSaved ? colors.primary : colors.mutedForeground} />
                                    </TouchableOpacity>
                                ) : null}
                            </TouchableOpacity>

                            {activeTab === "applied" && item.workStatus === "completed" && !item.reviewedByFreelancer && item.clientId && item.applicationId ? (
                                <View style={styles.postedActions}>
                                    <TouchableOpacity
                                        style={[styles.outlineBtn, { borderColor: colors.primary }]}
                                        onPress={() =>
                                            setReviewTarget({
                                                userId: String(item.clientId),
                                                userName: item.clientName || "the client",
                                                applicationId: String(item.applicationId),
                                                jobTitle: item.title,
                                            })
                                        }
                                    >
                                        <Text style={[styles.outlineBtnText, { color: colors.primary }]}>Review client</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : null}
                            {activeTab === "posted" ? (
                                <View style={styles.postedActions}>
                                    <TouchableOpacity
                                        style={[styles.outlineBtn, { borderColor: colors.primary }]}
                                        onPress={() => navigation.navigate("Applicants", { jobId, jobTitle: item.title })}
                                    >
                                        <Text style={[styles.outlineBtnText, { color: colors.primary }]}>View applicants</Text>
                                    </TouchableOpacity>
                                    {!isClosed ? (
                                        <>
                                            <TouchableOpacity
                                                style={[styles.outlineBtn, { borderColor: colors.border }]}
                                                onPress={() => navigation.navigate("CreateJob", { job: item })}
                                            >
                                                <Text style={[styles.outlineBtnText, { color: colors.foreground }]}>Edit</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                style={[styles.outlineBtn, { borderColor: colors.border }]}
                                                onPress={() => handleCloseListing(jobId, item.title)}
                                            >
                                                <Text style={[styles.outlineBtnText, { color: colors.mutedForeground }]}>Close job</Text>
                                            </TouchableOpacity>
                                        </>
                                    ) : (
                                        <TouchableOpacity
                                            style={[styles.outlineBtn, { borderColor: colors.primary }]}
                                            onPress={() => handleRepost(jobId, item.title)}
                                        >
                                            <Text style={[styles.outlineBtnText, { color: colors.primary }]}>Re-post</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ) : null}
                        </View>
                    );
                }}
                ListEmptyComponent={() =>
                    loading && !refreshing ? (
                        <View style={{ padding: 16 }}>
                            <JobCardSkeleton />
                            <JobCardSkeleton />
                            <JobCardSkeleton />
                        </View>
                    ) : (
                        <View style={styles.emptyContainer}>
                            <View style={[styles.emptyIcon, { backgroundColor: colors.primaryLight }]}>
                                <Feather name={(fetchError ? "wifi-off" : empty.icon) as any} size={28} color={colors.primary} />
                            </View>
                            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                                {fetchError ? "Couldn't load your jobs" : empty.title}
                            </Text>
                            <Text style={[styles.emptyBody, { color: colors.mutedForeground }]}>
                                {fetchError ? "Check your connection and try again." : empty.body}
                            </Text>
                            {fetchError ? (
                                <TouchableOpacity style={[styles.emptyCta, { borderColor: colors.primary }]} onPress={fetchData}>
                                    <Text style={[styles.emptyCtaText, { color: colors.primary }]}>Try again</Text>
                                </TouchableOpacity>
                            ) : empty.cta ? (
                                <TouchableOpacity style={[styles.emptyCta, { borderColor: colors.primary }]} onPress={empty.cta.onPress}>
                                    <Text style={[styles.emptyCtaText, { color: colors.primary }]}>{empty.cta.label}</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    )
                }
            />
            {reviewTarget ? (
                <ReviewSheet
                    visible
                    onClose={() => setReviewTarget(null)}
                    userId={reviewTarget.userId}
                    userName={reviewTarget.userName}
                    applicationId={reviewTarget.applicationId}
                    jobTitle={reviewTarget.jobTitle}
                    onSubmitted={fetchData}
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    headerBlock: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
    screenTitle: { fontSize: 24, fontFamily: Fonts.heading, marginBottom: 12 },
    pillRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
    pill: {
        height: 34,
        paddingHorizontal: 16,
        borderRadius: 17,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    pillText: { fontSize: 14, fontWeight: "600" },
    countLine: { fontSize: 13, marginTop: 16 },

    separator: { height: StyleSheet.hairlineWidth, marginLeft: 76 },
    row: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    logo: { width: 48, height: 48, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    personAvatar: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    logoInitial: { fontSize: 18, fontWeight: "700" },
    rowBody: { flex: 1, minWidth: 0, gap: 2 },
    rowTitle: { fontSize: 16, fontWeight: "600", lineHeight: 21 },
    rowSub: { fontSize: 14 },
    rowMeta: { fontSize: 13 },
    rowStatus: { fontSize: 12, fontWeight: "600", marginTop: 4 },
    rowIconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },

    postedActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingLeft: 76, paddingRight: 16, paddingBottom: 14, marginTop: -4 },
    summaryBlock: { marginBottom: 14, gap: 8 },
    summaryRow: { flexDirection: "row", gap: 8 },
    summaryCell: { flex: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 8, alignItems: "center" },
    summaryValue: { fontSize: 20, fontFamily: Fonts.heading },
    summaryLabel: { fontSize: 11, marginTop: 2 },
    attentionRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 44, borderWidth: 1, borderRadius: 12 },
    attentionDot: { width: 8, height: 8, borderRadius: 4 },
    attentionText: { flex: 1, fontSize: 14 },
    stateChip: { flexDirection: "row", alignItems: "center", gap: 4, height: 32, paddingHorizontal: 10, borderRadius: 16 },
    stateChipText: { fontSize: 12, fontWeight: "700" },
    outlineBtn: { height: 32, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    outlineBtnText: { fontSize: 13, fontWeight: "700" },

    emptyContainer: { alignItems: "center", paddingHorizontal: 40, paddingTop: 72 },
    emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginBottom: 16 },
    emptyTitle: { fontSize: 18, fontFamily: Fonts.heading, textAlign: "center" },
    emptyBody: { fontSize: 14, lineHeight: 20, textAlign: "center", marginTop: 6 },
    emptyCta: { marginTop: 20, height: 38, paddingHorizontal: 22, borderRadius: 19, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
    emptyCtaText: { fontSize: 15, fontWeight: "700" },
});
