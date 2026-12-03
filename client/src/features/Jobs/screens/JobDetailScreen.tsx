import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Modal,
    Platform,
    ScrollView,
    Share,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

import { useColors } from "@/hooks/useColors";
import { useApp, Job } from "@/context/AppContext";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { displayBudgetINR } from "@/utils/formatters";
import { Fonts } from "@/theme";
import { apiClient } from "@/utils/apiClient";
import { ReviewSheet } from "@/components/ReviewSheet";
import { completeWork, repostJob } from "@/utils/workApi";
import { ErrorState } from "@/components/ErrorState";
import { DetailSkeleton } from "@/components/SkeletonLoader";

function formatBudget(budget: string | undefined, type?: "fixed" | "hourly"): string {
    const raw = displayBudgetINR(budget).trim();
    if (!raw) return "Budget on request";
    const n = Number(raw.replace(/[₹,\s]/g, ""));
    const amount = Number.isFinite(n) && n > 0 ? `₹${n.toLocaleString("en-IN")}` : raw;
    return type === "hourly" ? `${amount}/hr` : `${amount} fixed`;
}

function formatDeadline(deadline?: string, deadlineLabel?: string): string {
    if (deadlineLabel?.trim()) return deadlineLabel;
    if (!deadline) return "Flexible deadline";
    const d = new Date(deadline);
    if (Number.isNaN(d.getTime())) return deadline;
    return `Due ${d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
}

type TimelineType = "applied" | "viewed" | "profile_viewed" | "resume_viewed" | "messaged" | "shortlisted" | "hired" | "completed" | "rejected" | "withdrawn";

type MyApplication = {
    _id: string;
    status: "pending" | "shortlisted" | "hired" | "rejected" | "withdrawn";
    createdAt: string;
    bidAmount?: number;
    deliveryDays?: number;
    workStatus?: "in_progress" | "completed";
    reviewedByFreelancer?: boolean;
    declineReason?: "budget" | "experience" | "skills" | "filled" | "other";
    timeline: { type: TimelineType; at: string }[];
};

const DECLINE_LABELS: Record<string, string> = {
    budget: "Not selected · went with an offer closer to budget",
    experience: "Not selected · looking for more experience",
    skills: "Not selected · needed different skills",
    filled: "Not selected · role already filled",
};

const TIMELINE_STEPS: { type: TimelineType; label: string; waiting: string }[] = [
    { type: "applied", label: "Applied", waiting: "" },
    { type: "viewed", label: "Application viewed", waiting: "Not viewed yet" },
    { type: "profile_viewed", label: "Profile checked", waiting: "Not yet" },
    { type: "resume_viewed", label: "Resume viewed", waiting: "Not yet" },
    { type: "messaged", label: "In conversation", waiting: "Not yet" },
    { type: "shortlisted", label: "Shortlisted", waiting: "Not yet" },
];

type TimelineRow = { key: string; label: string; at?: string; done: boolean; waiting: string; muted?: boolean };

function formatEventTime(at?: string): string {
    if (!at) return "";
    const d = new Date(at);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) +
        ", " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

type JobDetailRouteProp = RouteProp<{ JobDetail: { id: string } }, "JobDetail">;

export default function JobDetailScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<JobDetailRouteProp>();
    const { id } = route.params || {};
    const { user, jobs, fetchJobById, applyToJob, savedJobIds, appliedJobIds, toggleSaveJob, closeJob } = useApp();

    const cachedJob = jobs.find((j) => j._id === id || j.id === id);
    const [job, setJob] = useState<Job | null>(cachedJob ?? null);
    const [isLoading, setIsLoading] = useState(!cachedJob);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isApplying, setIsApplying] = useState(false);
    const [showCoverModal, setShowCoverModal] = useState(false);
    const [coverLetter, setCoverLetter] = useState("");
    const [descExpanded, setDescExpanded] = useState(false);
    const [retryKey, setRetryKey] = useState(0);
    const [myApplication, setMyApplication] = useState<MyApplication | null>(null);
    const [showReview, setShowReview] = useState(false);
    const [bidInput, setBidInput] = useState("");
    const [daysInput, setDaysInput] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    const jobId = job?._id || job?.id || id || "";
    const [serverApplication, setServerApplication] = useState(false);
    const hasApplied = appliedJobIds.includes(String(jobId)) || serverApplication;
    const isSaved = savedJobIds.includes(String(jobId));
    const isClosed = job?.status === "closed";
    const isFreelancer = user?.role === "freelancer";
    const isOwner = !!job?.clientId && !!user?._id && String(job.clientId) === String(user._id);

    // Owner view: applicant counts and the current hire for this job
    const [ownerApps, setOwnerApps] = useState<any[] | null>(null);
    useFocusEffect(
        useCallback(() => {
            if (!isOwner || !jobId) return;
            let cancelled = false;
            apiClient(`/jobs/${jobId}/applicants`)
                .then((list: any[]) => { if (!cancelled) setOwnerApps(list || []); })
                .catch(() => { if (!cancelled) setOwnerApps([]); });
            return () => { cancelled = true; };
        }, [isOwner, jobId])
    );
    const skills = job?.skills ?? [];

    useEffect(() => {
        let cancelled = false;
        (async () => {
            if (!id) {
                setLoadError("Invalid job");
                setIsLoading(false);
                return;
            }
            if (cachedJob) {
                setJob(cachedJob);
                setIsLoading(false);
            } else {
                setIsLoading(true);
            }
            let fetched: Job | null = null;
            let failed = false;
            try {
                fetched = await fetchJobById(id);
            } catch {
                failed = true;
            }
            if (cancelled) return;
            if (fetched) {
                setJob(fetched);
                setLoadError(null);
            } else if (!cachedJob) {
                setLoadError(failed ? "network" : "Job not found");
            }
            setIsLoading(false);
        })();
        return () => {
            cancelled = true;
        };
    }, [id, fetchJobById, retryKey]);

    // The applicant's own progress, refreshed whenever this screen is shown
    useFocusEffect(
        useCallback(() => {
            if (!jobId || (!hasApplied && user?.role !== "freelancer")) return;
            let cancelled = false;
            apiClient(`/jobs/${jobId}/my-application`)
                .then((data: MyApplication) => {
                    if (cancelled) return;
                    setMyApplication(data);
                    setServerApplication(true);
                })
                .catch(() => undefined);
            return () => {
                cancelled = true;
            };
        }, [hasApplied, jobId, reloadKey, user?.role])
    );

    const handleWithdraw = () => {
        Alert.alert("Withdraw application?", "The client will no longer see you as an applicant. You can't apply to this job again.", [
            { text: "Keep applying", style: "cancel" },
            {
                text: "Withdraw",
                style: "destructive",
                onPress: async () => {
                    try {
                        await apiClient(`/jobs/${jobId}/my-application/withdraw`, { method: "PUT" });
                        setReloadKey((k) => k + 1);
                    } catch (e: unknown) {
                        Alert.alert("Couldn't withdraw", e instanceof Error ? e.message : "Please try again.");
                    }
                },
            },
        ]);
    };

    const topInsetPadding = Platform.OS === "ios" ? insets.top : 20;

    const handleApply = async () => {
        if (!job || !jobId || isClosed || hasApplied) return;
        const letter = coverLetter.trim();
        if (letter.length < 10) return;
        setIsApplying(true);
        try {
            const bid = Number(bidInput.replace(/[^0-9]/g, ""));
            const days = Number(daysInput.replace(/[^0-9]/g, ""));
            await applyToJob(jobId, letter, {
                bidAmount: bid > 0 ? bid : undefined,
                deliveryDays: days > 0 ? days : undefined,
            });
            setShowCoverModal(false);
            setCoverLetter("");
        } catch {
            // toast handled in applyToJob
        } finally {
            setIsApplying(false);
        }
    };

    const handleShare = async () => {
        if (!job) return;
        try {
            await Share.share({
                message: `${job.title}\n${job.location} · ${displayBudgetINR(job.budget)}\n\n${job.description?.slice(0, 200) || ""}`,
            });
        } catch {
            // user dismissed
        }
    };

    if (isLoading) {
        return (
            <View style={[styles.jobDetailRoot, { backgroundColor: colors.card, paddingTop: topInsetPadding + 56 }]}>
                <DetailSkeleton />
            </View>
        );
    }

    if (!job || loadError) {
        return (
            <View style={[styles.jobDetailRoot, { backgroundColor: colors.background, justifyContent: "center", alignItems: "center", padding: 24 }]}>
                {loadError === "Job not found" || loadError === "Invalid job" ? (
                    <Text style={{ color: colors.foreground, textAlign: "center" }}>This job is no longer available.</Text>
                ) : (
                    <ErrorState onRetry={() => setRetryKey((k) => k + 1)} />
                )}
                <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 12 }}>
                    <Text style={{ color: colors.primary, fontWeight: "700" }}>Go back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const place = job.isRemote
        ? job.location && job.location !== "Remote" ? `${job.location} · Remote` : "Remote"
        : job.location || "On-site";
    const budgetText = formatBudget(job.budget, job.budgetType);
    const budgetNumber = Number(displayBudgetINR(job.budget).replace(/[^0-9]/g, ""));
    const budgetPlaceholder = budgetNumber > 0 ? `Budget ${budgetNumber.toLocaleString("en-IN")}` : "Optional";
    const deadlineText = formatDeadline(job.deadline, job.deadlineLabel);
    const mySkills = new Set((user?.skills ?? []).map((sk: string) => sk.trim().toLowerCase()));
    const matched = skills.filter((sk) => mySkills.has(sk.trim().toLowerCase()));
    const showMatch = user?.role === "freelancer" && skills.length > 0;
    const longDescription = (job.description?.length ?? 0) > 320;
    const initial = (job.clientName || job.title || "?").trim().charAt(0).toUpperCase();
    const applicantsText =
        job.applicants > 0
            ? `${job.applicants} ${job.applicants === 1 ? "applicant" : "applicants"}`
            : isFreelancer ? "Be the first to apply" : "No applicants yet";
    const newCount = (ownerApps ?? []).filter((a) => a.status === "pending").length;
    const shortlistedCount = (ownerApps ?? []).filter((a) => a.status === "shortlisted").length;
    const hire = (ownerApps ?? []).find((a) => a.status === "hired");

    const confirmClose = () =>
        Alert.alert("Close this job?", "It stops accepting applications. You can re-post it later.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Close job",
                style: "destructive",
                onPress: async () => {
                    try {
                        await closeJob(jobId);
                        setJob((j) => (j ? { ...j, status: "closed" } : j));
                    } catch (e: unknown) {
                        Alert.alert("Couldn't close", e instanceof Error ? e.message : "Please try again.");
                    }
                },
            },
        ]);
    const repost = () =>
        Alert.alert("Re-post this job?", "A new, open copy will be posted.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Re-post",
                onPress: async () => {
                    try {
                        const copy = await repostJob(jobId);
                        navigation.replace("JobDetail", { id: copy._id });
                    } catch (e: unknown) {
                        Alert.alert("Couldn't re-post", e instanceof Error ? e.message : "Please try again.");
                    }
                },
            },
        ]);
    const markCompleted = () =>
        hire &&
        Alert.alert("Mark as completed?", `Confirm that ${hire.applicantName} finished this job.`, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Mark completed",
                onPress: async () => {
                    try {
                        await completeWork(hire._id);
                        setOwnerApps((list) => (list ?? []).map((a) => (a._id === hire._id ? { ...a, workStatus: "completed" } : a)));
                    } catch (e: unknown) {
                        Alert.alert("Couldn't update", e instanceof Error ? e.message : "Please try again.");
                    }
                },
            },
        ]);

    return (
        <View style={[styles.jobDetailRoot, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={colors.background === "#F5F7FA" ? "dark-content" : "light-content"} backgroundColor={colors.card} />

            <View style={[styles.navBar, { backgroundColor: colors.card, paddingTop: topInsetPadding + 4, borderBottomColor: colors.border }]}>
                <TouchableOpacity style={styles.navBtn} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
                    <Feather name="chevron-left" size={28} color={colors.foreground} />
                </TouchableOpacity>
                <View style={styles.flexFill} />
                <TouchableOpacity style={styles.navBtn} onPress={handleShare} accessibilityLabel="Share job">
                    <Feather name="share" size={20} color={colors.foreground} />
                </TouchableOpacity>
                {isFreelancer ? (
                <TouchableOpacity style={styles.navBtn} onPress={() => toggleSaveJob(jobId)} accessibilityLabel={isSaved ? "Remove from saved" : "Save job"}>
                    <Ionicons name={isSaved ? "bookmark" : "bookmark-outline"} size={22} color={isSaved ? colors.primary : colors.foreground} />
                </TouchableOpacity>
                ) : null}
            </View>

            <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }} showsVerticalScrollIndicator={false}>
                {/* Top */}
                <View style={[styles.section, { backgroundColor: colors.card }]}>
                    <View style={styles.clientRow}>
                        <View style={[styles.logo, { backgroundColor: colors.primaryLight }]}>
                            <Text style={[styles.logoText, { color: colors.primary }]}>{initial}</Text>
                        </View>
                        <Text style={[styles.clientName, { color: colors.foreground }]} numberOfLines={1}>{job.clientName}</Text>
                    </View>

                    <Text style={[styles.boldJobTitle, { color: colors.foreground }]}>{job.title}</Text>
                    <Text style={[styles.metaLine, { color: colors.mutedForeground }]}>
                        {[place, `Posted ${formatRelativeTime(job.postedAt)}`].join(" · ")}
                        {" · "}
                        <Text style={{ color: job.applicants > 0 ? colors.mutedForeground : colors.success, fontWeight: job.applicants > 0 ? "400" : "600" }}>
                            {applicantsText}
                        </Text>
                    </Text>

                    <View style={styles.factsRow}>
                        <View style={[styles.fact, { backgroundColor: colors.secondaryLight }]}>
                            <Feather name="credit-card" size={14} color={colors.success} />
                            <Text style={[styles.factText, { color: colors.success, fontWeight: "800" }]}>{budgetText}</Text>
                        </View>
                        <View style={[styles.fact, { backgroundColor: colors.muted }]}>
                            <Feather name={job.isRemote ? "wifi" : "map-pin"} size={14} color={colors.mutedForeground} />
                            <Text style={[styles.factText, { color: colors.foreground }]}>{job.isRemote ? "Remote" : "On-site"}</Text>
                        </View>
                        <View style={[styles.fact, { backgroundColor: colors.muted }]}>
                            <Feather name="calendar" size={14} color={colors.mutedForeground} />
                            <Text style={[styles.factText, { color: colors.foreground }]}>{deadlineText}</Text>
                        </View>
                        {job.category ? (
                            <View style={[styles.fact, { backgroundColor: colors.muted }]}>
                                <Feather name="tag" size={14} color={colors.mutedForeground} />
                                <Text style={[styles.factText, { color: colors.foreground }]}>{job.category}</Text>
                            </View>
                        ) : null}
                    </View>

                    {isClosed ? (
                        <View style={[styles.notice, { backgroundColor: colors.muted }]}>
                            <Feather name="slash" size={14} color={colors.mutedForeground} />
                            <Text style={[styles.noticeText, { color: colors.mutedForeground }]}>No longer accepting applications</Text>
                        </View>
                    ) : null}
                </View>

                {/* Owner: manage this job */}
                {isOwner ? (
                    <View style={[styles.section, { backgroundColor: colors.card }]}>
                        <Text style={[styles.cardTitleText, { color: colors.foreground }]}>Your job</Text>
                        <View style={styles.ownerStats}>
                            {[
                                { label: "New", value: newCount, tone: newCount > 0 ? colors.primary : colors.foreground },
                                { label: "Shortlisted", value: shortlistedCount, tone: colors.foreground },
                                { label: "Total", value: (ownerApps ?? []).filter((a) => a.status !== "withdrawn").length, tone: colors.foreground },
                            ].map((c) => (
                                <TouchableOpacity
                                    key={c.label}
                                    style={[styles.ownerStat, { backgroundColor: colors.muted }]}
                                    onPress={() => navigation.navigate("Applicants", { jobId, jobTitle: job.title })}
                                >
                                    <Text style={[styles.ownerStatValue, { color: c.tone }]}>{ownerApps ? c.value : "–"}</Text>
                                    <Text style={[styles.ownerStatLabel, { color: colors.mutedForeground }]}>{c.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        {hire ? (
                            <View style={[styles.hireRow, { borderColor: colors.border }]}>
                                <TouchableOpacity
                                    style={styles.hireInfo}
                                    onPress={() => navigation.navigate("FreelancerProfile", { id: String(hire.applicantId), applicationId: hire._id })}
                                >
                                    <Text style={[styles.hireLabel, { color: colors.mutedForeground }]}>Hired</Text>
                                    <Text style={[styles.hireName, { color: colors.foreground }]} numberOfLines={1}>{hire.applicantName}</Text>
                                    <Text style={[styles.hireLabel, { color: hire.workStatus === "completed" ? colors.success : colors.primary }]}>
                                        {hire.workStatus === "completed" ? "Completed" : "In progress"}
                                        {hire.bidAmount ? ` · ₹${Number(hire.bidAmount).toLocaleString("en-IN")}` : ""}
                                        {hire.deliveryDays ? ` · ${hire.deliveryDays} days` : ""}
                                    </Text>
                                </TouchableOpacity>
                                {hire.workStatus !== "completed" ? (
                                    <TouchableOpacity style={[styles.smallBtn, { borderColor: colors.primary }]} onPress={markCompleted}>
                                        <Text style={[styles.smallBtnText, { color: colors.primary }]}>Mark completed</Text>
                                    </TouchableOpacity>
                                ) : null}
                            </View>
                        ) : null}

                        <View style={styles.ownerActions}>
                            {!isClosed ? (
                                <>
                                    <TouchableOpacity style={[styles.smallBtn, { borderColor: colors.border }]} onPress={() => navigation.navigate("CreateJob", { job })}>
                                        <Feather name="edit-2" size={14} color={colors.foreground} />
                                        <Text style={[styles.smallBtnText, { color: colors.foreground }]}>Edit</Text>
                                    </TouchableOpacity>
                                    {!hire ? (
                                        <TouchableOpacity style={[styles.smallBtn, { borderColor: colors.border }]} onPress={confirmClose}>
                                            <Feather name="slash" size={14} color={colors.mutedForeground} />
                                            <Text style={[styles.smallBtnText, { color: colors.mutedForeground }]}>Close job</Text>
                                        </TouchableOpacity>
                                    ) : null}
                                </>
                            ) : (
                                <TouchableOpacity style={[styles.smallBtn, { borderColor: colors.primary }]} onPress={repost}>
                                    <Feather name="repeat" size={14} color={colors.primary} />
                                    <Text style={[styles.smallBtnText, { color: colors.primary }]}>Re-post</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                ) : null}

                {/* Application status timeline */}
                {hasApplied ? (
                    <View style={[styles.section, { backgroundColor: colors.card }]}>
                        <Text style={[styles.cardTitleText, { color: colors.foreground }]}>Your application</Text>
                        {(() => {
                            const events = new Map((myApplication?.timeline ?? []).map((e) => [e.type, e.at]));
                            if (!events.has("applied")) events.set("applied", myApplication?.createdAt ?? "");
                            const decided = myApplication?.status === "hired" || myApplication?.status === "rejected" || myApplication?.status === "withdrawn";
                            const steps = TIMELINE_STEPS.filter(
                                // Skipped middle steps are hidden once a decision is made
                                (st) => !decided || st.type === "applied" || events.has(st.type)
                            ).map((st): TimelineRow => ({ key: st.type, label: st.label, at: events.get(st.type), done: events.has(st.type), waiting: st.waiting }));
                            if (myApplication?.status === "hired") {
                                steps.push({ key: "hired", label: "Hired", at: events.get("hired"), done: true, waiting: "" });
                                const completed = myApplication.workStatus === "completed";
                                steps.push({ key: "in_progress", label: "Work in progress", at: events.get("hired"), done: true, waiting: "" });
                                steps.push({
                                    key: "completed",
                                    label: "Completed",
                                    at: events.get("completed"),
                                    done: completed,
                                    waiting: "The client marks the job complete when the work is done",
                                });
                            } else if (myApplication?.status === "rejected") {
                                steps.push({
                                    key: "rejected",
                                    label: DECLINE_LABELS[myApplication.declineReason ?? ""] ?? "Not selected this time",
                                    at: events.get("rejected"),
                                    done: true,
                                    waiting: "",
                                    muted: true,
                                });
                            } else if (myApplication?.status === "withdrawn") {
                                steps.push({ key: "withdrawn", label: "You withdrew this application", at: events.get("withdrawn"), done: true, waiting: "", muted: true });
                            } else {
                                steps.push({ key: "decision", label: "Decision", at: undefined, done: false, waiting: "Waiting on the hiring manager" });
                            }
                            const lastDone = steps.map((st) => st.done).lastIndexOf(true);
                            return (
                                <View style={styles.timeline}>
                                    {steps.map((st, idx) => {
                                        const isLast = idx === steps.length - 1;
                                        const dotColor = !st.done
                                            ? colors.border
                                            : st.muted
                                              ? colors.mutedForeground
                                              : st.key === "hired"
                                                ? colors.success
                                                : colors.primary;
                                        const isCurrent = idx === lastDone;
                                        return (
                                            <View key={st.key} style={styles.tlRow}>
                                                <View style={styles.tlRail}>
                                                    <View
                                                        style={[
                                                            styles.tlDot,
                                                            st.done
                                                                ? { backgroundColor: dotColor, borderColor: dotColor }
                                                                : { backgroundColor: colors.card, borderColor: colors.border },
                                                            isCurrent && styles.tlDotCurrent,
                                                        ]}
                                                    >
                                                        {st.done ? (
                                                            <Feather
                                                                name={st.key === "rejected" ? "x" : "check"}
                                                                size={isCurrent ? 12 : 10}
                                                                color={colors.card}
                                                            />
                                                        ) : null}
                                                    </View>
                                                    {!isLast ? (
                                                        <View
                                                            style={[
                                                                styles.tlLine,
                                                                { backgroundColor: idx < lastDone ? colors.primary : colors.border },
                                                            ]}
                                                        />
                                                    ) : null}
                                                </View>
                                                <View style={[styles.tlBody, isLast && { paddingBottom: 0 }]}>
                                                    <Text
                                                        style={[
                                                            styles.tlLabel,
                                                            { color: st.done ? colors.foreground : colors.mutedForeground, fontWeight: isCurrent ? "700" : "600" },
                                                        ]}
                                                    >
                                                        {st.label}
                                                    </Text>
                                                    <Text style={[styles.tlMeta, { color: colors.mutedForeground }]}>
                                                        {st.done ? formatEventTime(st.at) : st.waiting}
                                                    </Text>
                                                </View>
                                            </View>
                                        );
                                    })}
                                </View>
                            );
                        })()}
                        {myApplication && (myApplication.status === "pending" || myApplication.status === "shortlisted") ? (
                            <TouchableOpacity style={styles.withdrawBtn} onPress={handleWithdraw} hitSlop={{ top: 8, bottom: 8 }}>
                                <Text style={[styles.withdrawText, { color: colors.mutedForeground }]}>Withdraw application</Text>
                            </TouchableOpacity>
                        ) : null}
                        {myApplication?.workStatus === "completed" && !myApplication.reviewedByFreelancer && job.clientId ? (
                            <TouchableOpacity
                                style={[styles.reviewCta, { borderColor: colors.primary }]}
                                onPress={() => setShowReview(true)}
                            >
                                <Ionicons name="star-outline" size={16} color={colors.primary} />
                                <Text style={[styles.reviewCtaText, { color: colors.primary }]}>Review {job.clientName || "the client"}</Text>
                            </TouchableOpacity>
                        ) : null}
                        {myApplication?.bidAmount ? (
                            <Text style={[styles.tlMeta, { color: colors.mutedForeground }]}>
                                Your offer: ₹{myApplication.bidAmount.toLocaleString("en-IN")}
                                {myApplication.deliveryDays ? ` · ${myApplication.deliveryDays} ${myApplication.deliveryDays === 1 ? "day" : "days"}` : ""}
                            </Text>
                        ) : null}
                    </View>
                ) : null}

                {/* Skills match */}
                {skills.length > 0 ? (
                    <View style={[styles.section, { backgroundColor: colors.card }]}>
                        <Text style={[styles.cardTitleText, { color: colors.foreground }]}>Skills</Text>
                        {showMatch ? (
                            <View style={styles.matchRow}>
                                <View style={[styles.matchTrack, { backgroundColor: colors.muted }]}>
                                    <View
                                        style={[
                                            styles.matchFill,
                                            { width: `${Math.round((matched.length / skills.length) * 100)}%`, backgroundColor: colors.success },
                                        ]}
                                    />
                                </View>
                                <Text style={[styles.matchText, { color: colors.foreground }]}>
                                    {matched.length} of {skills.length} match your profile
                                </Text>
                            </View>
                        ) : null}
                        <View style={styles.skillsFlowContainer}>
                            {skills.map((skill) => {
                                const isMatch = showMatch && mySkills.has(skill.trim().toLowerCase());
                                return (
                                    <View
                                        key={skill}
                                        style={[
                                            styles.skillChip,
                                            { borderColor: isMatch ? colors.success : colors.border, backgroundColor: isMatch ? colors.secondaryLight : colors.card },
                                        ]}
                                    >
                                        {isMatch ? <Feather name="check" size={13} color={colors.success} /> : null}
                                        <Text style={[styles.skillLabel, { color: colors.foreground }]}>{skill}</Text>
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                ) : null}

                {/* About the job */}
                {job.description ? (
                    <View style={[styles.section, { backgroundColor: colors.card }]}>
                        <Text style={[styles.cardTitleText, { color: colors.foreground }]}>About the job</Text>
                        <Text
                            style={[styles.descriptionText, { color: colors.foreground }]}
                            numberOfLines={descExpanded || !longDescription ? undefined : 8}
                        >
                            {job.description}
                        </Text>
                        {longDescription ? (
                            <TouchableOpacity onPress={() => setDescExpanded((v) => !v)} hitSlop={{ top: 8, bottom: 8 }}>
                                <Text style={[styles.seeMore, { color: colors.primary }]}>{descExpanded ? "Show less" : "See more"}</Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>
                ) : null}

                {/* About the client (not shown to the client themselves) */}
                {!isOwner ? (
                <View style={[styles.section, { backgroundColor: colors.card }]}>
                    <Text style={[styles.cardTitleText, { color: colors.foreground }]}>About the client</Text>
                    <TouchableOpacity
                        style={styles.clientCard}
                        activeOpacity={job.clientId ? 0.6 : 1}
                        disabled={!job.clientId}
                        onPress={() => job.clientId && navigation.navigate("UserProfile", { userId: job.clientId })}
                    >
                        <View style={[styles.clientAvatar, { backgroundColor: colors.primaryLight }]}>
                            <Text style={[styles.logoText, { color: colors.primary }]}>{initial}</Text>
                        </View>
                        <View style={styles.flexFill}>
                            <Text style={[styles.clientCardName, { color: colors.foreground }]} numberOfLines={1}>{job.clientName}</Text>
                            {job.clientRating > 0 ? (
                                <View style={styles.inlineRow}>
                                    <Ionicons name="star" size={13} color={colors.warning} />
                                    <Text style={[styles.clientCardMeta, { color: colors.mutedForeground }]}>{job.clientRating.toFixed(1)} rating</Text>
                                </View>
                            ) : (
                                <Text style={[styles.clientCardMeta, { color: colors.mutedForeground }]}>Hiring on Kaam Hub Connect</Text>
                            )}
                        </View>
                        {job.clientId ? <Feather name="chevron-right" size={20} color={colors.textTertiary} /> : null}
                    </TouchableOpacity>
                </View>
                ) : null}
            </ScrollView>

            {isOwner ? (
            <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 10 }]}>
                <TouchableOpacity
                    style={[styles.applyBtn, { backgroundColor: colors.buttonPrimary }]}
                    onPress={() => navigation.navigate("Applicants", { jobId, jobTitle: job.title })}
                >
                    <Feather name="users" size={18} color={colors.onButtonPrimary} />
                    <Text style={[styles.applyBtnText, { color: colors.onButtonPrimary }]}>
                        View applicants{newCount > 0 ? ` (${newCount} new)` : ""}
                    </Text>
                </TouchableOpacity>
            </View>
            ) : isFreelancer ? (
            <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 10 }]}>
                <TouchableOpacity
                    style={[styles.saveBtn, { borderColor: isSaved ? colors.primary : colors.border }]}
                    onPress={() => toggleSaveJob(jobId)}
                    accessibilityLabel={isSaved ? "Remove from saved" : "Save job"}
                >
                    <Ionicons name={isSaved ? "bookmark" : "bookmark-outline"} size={20} color={isSaved ? colors.primary : colors.foreground} />
                    <Text style={[styles.saveBtnText, { color: isSaved ? colors.primary : colors.foreground }]}>{isSaved ? "Saved" : "Save"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.applyBtn, { backgroundColor: isClosed || hasApplied ? colors.muted : colors.buttonPrimary }]}
                    onPress={() => {
                        if (isClosed || hasApplied) return;
                        setShowCoverModal(true);
                    }}
                    disabled={isClosed || hasApplied || isApplying}
                >
                    {hasApplied ? <Feather name="check" size={18} color={colors.mutedForeground} /> : null}
                    <Text style={[styles.applyBtnText, { color: isClosed || hasApplied ? colors.mutedForeground : colors.onButtonPrimary }]}>
                        {isApplying ? "Applying…" : isClosed ? "Closed" : hasApplied ? "Applied" : "Apply"}
                    </Text>
                </TouchableOpacity>
            </View>
            ) : null}

            <Modal visible={showCoverModal} animationType="slide" transparent onRequestClose={() => setShowCoverModal(false)}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={() => setShowCoverModal(false)} />
                    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
                        <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
                            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Apply to {job.title}</Text>
                            <Text style={[styles.modalHint, { color: colors.mutedForeground }]}>
                                Write a short note to {job.clientName || "the client"} about your experience with this kind of work.
                            </Text>
                            <View style={styles.offerRow}>
                                <View style={styles.offerField}>
                                    <Text style={[styles.offerLabel, { color: colors.foreground }]}>Your price (₹)</Text>
                                    <TextInput
                                        style={[styles.offerInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                                        placeholder={budgetPlaceholder}
                                        placeholderTextColor={colors.mutedForeground}
                                        keyboardType="number-pad"
                                        value={bidInput}
                                        onChangeText={setBidInput}
                                        maxLength={9}
                                    />
                                </View>
                                <View style={styles.offerField}>
                                    <Text style={[styles.offerLabel, { color: colors.foreground }]}>Delivery (days)</Text>
                                    <TextInput
                                        style={[styles.offerInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                                        placeholder="Optional"
                                        placeholderTextColor={colors.mutedForeground}
                                        keyboardType="number-pad"
                                        value={daysInput}
                                        onChangeText={setDaysInput}
                                        maxLength={3}
                                    />
                                </View>
                            </View>
                            <Text style={[styles.offerLabel, { color: colors.foreground }]}>Note to the client</Text>
                            <TextInput
                                style={[styles.coverInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                                placeholder="Your note"
                                placeholderTextColor={colors.mutedForeground}
                                multiline
                                maxLength={500}
                                value={coverLetter}
                                onChangeText={setCoverLetter}
                                textAlignVertical="top"
                            />
                            <Text style={[styles.coverCount, { color: colors.mutedForeground }]}>{coverLetter.length}/500</Text>
                            <View style={styles.modalActions}>
                                <TouchableOpacity style={[styles.modalCancel, { borderColor: colors.border }]} onPress={() => setShowCoverModal(false)}>
                                    <Text style={{ color: colors.foreground, fontWeight: "600" }}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.modalSubmit, { backgroundColor: coverLetter.trim().length >= 10 ? colors.buttonPrimary : colors.muted }]}
                                    onPress={handleApply}
                                    disabled={coverLetter.trim().length < 10 || isApplying}
                                >
                                    {isApplying ? (
                                        <ActivityIndicator color={colors.onButtonPrimary} size="small" />
                                    ) : (
                                        <Text style={{ color: colors.onButtonPrimary, fontWeight: "700" }}>Send application</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            {myApplication && job.clientId ? (
                <ReviewSheet
                    visible={showReview}
                    onClose={() => setShowReview(false)}
                    userId={job.clientId}
                    userName={job.clientName || "the client"}
                    applicationId={myApplication._id}
                    jobTitle={job.title}
                    onSubmitted={() => setReloadKey((k) => k + 1)}
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    jobDetailRoot: { flex: 1 },
    flexFill: { flex: 1, minWidth: 0 },
    inlineRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    navBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 6, paddingBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth },
    navBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },

    section: { paddingHorizontal: 16, paddingVertical: 18, marginBottom: 8, gap: 10 },
    clientRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    logo: { width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    logoText: { fontSize: 18, fontFamily: Fonts.heading },
    clientName: { flex: 1, fontSize: 15, fontWeight: "600" },
    boldJobTitle: { fontSize: 24, fontFamily: Fonts.heading, lineHeight: 30, marginTop: 4 },
    metaLine: { fontSize: 14, lineHeight: 20 },
    factsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
    fact: { flexDirection: "row", alignItems: "center", gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 8 },
    factText: { fontSize: 13, fontWeight: "600" },
    notice: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, marginTop: 4 },
    noticeText: { fontSize: 14, fontWeight: "600" },

    cardTitleText: { fontSize: 18, fontFamily: Fonts.heading },
    matchRow: { gap: 6 },
    matchTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
    matchFill: { height: "100%", borderRadius: 3 },
    matchText: { fontSize: 14, fontWeight: "600" },
    skillsFlowContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    skillChip: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1 },
    skillLabel: { fontSize: 13, fontWeight: "600" },
    descriptionText: { fontSize: 15, lineHeight: 23 },
    seeMore: { fontSize: 15, fontWeight: "700" },

    clientCard: { flexDirection: "row", alignItems: "center", gap: 12 },
    clientAvatar: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    clientCardName: { fontSize: 16, fontWeight: "700" },
    clientCardMeta: { fontSize: 13, marginTop: 2 },

    bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", paddingHorizontal: 16, paddingTop: 12, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
    saveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 48, paddingHorizontal: 20, borderRadius: 24, borderWidth: 1.5 },
    saveBtnText: { fontSize: 15, fontWeight: "700" },
    applyBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 48, borderRadius: 24 },
    applyBtnText: { fontSize: 16, fontWeight: "700" },
    timeline: { marginTop: 4 },
    tlRow: { flexDirection: "row" },
    tlRail: { width: 28, alignItems: "center" },
    tlDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: "center", justifyContent: "center" },
    tlDotCurrent: { width: 22, height: 22, borderRadius: 11 },
    tlLine: { width: 2, flex: 1, marginVertical: 2, minHeight: 18 },
    tlBody: { flex: 1, paddingLeft: 10, paddingBottom: 16 },
    tlLabel: { fontSize: 15 },
    tlMeta: { fontSize: 13, marginTop: 2 },
    reviewCta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 40, borderRadius: 20, borderWidth: 1.5 },
    reviewCtaText: { fontSize: 15, fontWeight: "700" },
    offerRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
    offerField: { flex: 1, gap: 6 },
    offerLabel: { fontSize: 13, fontWeight: "600", marginBottom: 6 },
    offerInput: { height: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 15 },
    withdrawBtn: { alignSelf: "flex-start", paddingVertical: 4 },
    withdrawText: { fontSize: 14, fontWeight: "600", textDecorationLine: "underline" },
    ownerStats: { flexDirection: "row", gap: 8 },
    ownerStat: { flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
    ownerStatValue: { fontSize: 20, fontFamily: Fonts.heading },
    ownerStatLabel: { fontSize: 12, marginTop: 2 },
    ownerActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    smallBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1.5 },
    smallBtnText: { fontSize: 13, fontWeight: "700" },
    hireRow: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 12, padding: 12 },
    hireInfo: { flex: 1, minWidth: 0 },
    hireLabel: { fontSize: 12, fontWeight: "600" },
    hireName: { fontSize: 15, fontWeight: "700", marginVertical: 2 },
    sheetHandle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 14 },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
    modalSheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, borderWidth: 1 },
    modalTitle: { fontSize: 18, fontWeight: "800", marginBottom: 4 },
    modalHint: { fontSize: 13, marginBottom: 12 },
    coverInput: { minHeight: 120, borderRadius: 12, borderWidth: 1, padding: 12, fontSize: 15 },
    coverCount: { fontSize: 11, alignSelf: "flex-end", marginTop: 4, marginBottom: 12 },
    modalActions: { flexDirection: "row", gap: 12 },
    modalCancel: { flex: 1, height: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    modalSubmit: { flex: 2, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
