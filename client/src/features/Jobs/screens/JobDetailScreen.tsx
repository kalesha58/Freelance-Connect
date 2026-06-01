import React, { useEffect, useState } from "react";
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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

import { useColors } from "@/hooks/useColors";
import { useApp, Job } from "@/context/AppContext";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { displayBudgetINR } from "@/utils/formatters";

type JobDetailRouteProp = RouteProp<{ JobDetail: { id: string } }, "JobDetail">;

export default function JobDetailScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<JobDetailRouteProp>();
    const { id } = route.params || {};
    const { jobs, fetchJobById, applyToJob, savedJobIds, appliedJobIds, toggleSaveJob } = useApp();

    const cachedJob = jobs.find((j) => j._id === id || j.id === id);
    const [job, setJob] = useState<Job | null>(cachedJob ?? null);
    const [isLoading, setIsLoading] = useState(!cachedJob);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isApplying, setIsApplying] = useState(false);
    const [showCoverModal, setShowCoverModal] = useState(false);
    const [coverLetter, setCoverLetter] = useState("");

    const jobId = job?._id || job?.id || id || "";
    const hasApplied = appliedJobIds.includes(String(jobId));
    const isSaved = savedJobIds.includes(String(jobId));
    const isClosed = job?.status === "closed";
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
            const fetched = await fetchJobById(id);
            if (cancelled) return;
            if (fetched) {
                setJob(fetched);
                setLoadError(null);
            } else if (!cachedJob) {
                setLoadError("Job not found");
            }
            setIsLoading(false);
        })();
        return () => {
            cancelled = true;
        };
    }, [id, fetchJobById]);

    const topInsetPadding = Platform.OS === "ios" ? insets.top : 20;

    const handleApply = async () => {
        if (!job || !jobId || isClosed || hasApplied) return;
        const letter = coverLetter.trim();
        if (letter.length < 10) return;
        setIsApplying(true);
        try {
            await applyToJob(jobId, letter);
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
            <View style={[styles.jobDetailRoot, { backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (!job || loadError) {
        return (
            <View style={[styles.jobDetailRoot, { backgroundColor: colors.background, justifyContent: "center", alignItems: "center", padding: 24 }]}>
                <Text style={{ color: colors.foreground, textAlign: "center" }}>{loadError || "Job not found"}</Text>
                <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 20 }}>
                    <Text style={{ color: colors.primary, fontWeight: "700" }}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const statusLabel = isClosed ? "Position Filled" : hasApplied ? "Application Submitted" : "Accepting Applications";
    const statusColor = isClosed ? colors.mutedForeground : hasApplied ? colors.warning : colors.primary;

    return (
        <View style={[styles.jobDetailRoot, { backgroundColor: colors.background }]}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

            <View style={[styles.navBar, { backgroundColor: colors.headerBackground, paddingTop: topInsetPadding + 10 }]}>
                <TouchableOpacity style={styles.backCircleBtn} onPress={() => navigation.goBack()}>
                    <Feather name="chevron-left" size={24} color="#fff" />
                </TouchableOpacity>
                <Text style={[styles.navBarTitle, { color: "#fff" }]}>Job Details</Text>
                <TouchableOpacity style={styles.backCircleBtn} onPress={handleShare}>
                    <Feather name="share-2" size={20} color="#fff" />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.titleHeaderRow}>
                        <Text style={[styles.boldJobTitle, { color: colors.foreground }]}>{job.title}</Text>
                        <TouchableOpacity onPress={() => toggleSaveJob(jobId)}>
                            <Ionicons name={isSaved ? "bookmark" : "bookmark-outline"} size={26} color={colors.primary} />
                        </TouchableOpacity>
                    </View>
                    <View style={styles.statusMetaRow}>
                        <Text style={[styles.statusActiveLabel, { color: statusColor }]}>{statusLabel}</Text>
                        <Text style={[styles.postedTimeMeta, { color: colors.success }]}>Posted {formatRelativeTime(job.postedAt)}</Text>
                    </View>
                    <Text style={[styles.budgetLine, { color: colors.foreground }]}>
                        {displayBudgetINR(job.budget)}
                        {job.budgetType === "hourly" ? "/hr" : ""} · {job.isRemote ? "Remote" : job.location}
                    </Text>
                </View>

                <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.cardHeaderWithIcon}>
                        <Text style={[styles.cardTitleText, { color: colors.foreground }]}>Job Details</Text>
                        <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
                    </View>
                    {[
                        { label: "Specialization:", value: job.category },
                        { label: "Work Setup:", value: job.isRemote ? "Remote" : "On-site" },
                        { label: "Location:", value: job.location },
                        { label: "Deadline:", value: job.deadlineLabel || (job.deadline ? formatRelativeTime(job.deadline) : "Flexible") },
                        { label: "Posted by:", value: job.clientName },
                    ].map((item, idx) => (
                        <View key={idx} style={styles.detailTableRow}>
                            <Text style={[styles.detailTableLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                            <Text style={[styles.detailTableValue, { color: colors.foreground }]}>{item.value}</Text>
                        </View>
                    ))}
                </View>

                {skills.length > 0 ? (
                    <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={styles.cardHeaderWithIcon}>
                            <Text style={[styles.cardTitleText, { color: colors.foreground }]}>Required Skills</Text>
                        </View>
                        <View style={styles.skillsFlowContainer}>
                            {skills.map((skill) => (
                                <View key={skill} style={[styles.matcherSkillChip, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                    <Feather name="arrow-up-circle" size={14} color={colors.success} />
                                    <Text style={[styles.matcherSkillLabel, { color: colors.foreground }]}>{skill}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                ) : null}

                <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.cardTitleText, { color: colors.foreground }]}>Job Description</Text>
                    <Text style={[styles.matcherDescriptionText, { color: colors.mutedForeground }]}>{job.description}</Text>
                </View>
            </ScrollView>

            <View style={[styles.matcherBottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 10 }]}>
                <TouchableOpacity
                    style={[styles.hideJobBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                    onPress={() => toggleSaveJob(jobId)}
                >
                    <Text style={[styles.hideJobBtnText, { color: colors.foreground }]}>{isSaved ? "Unsave" : "Save Job"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[
                        styles.interestedBtn,
                        { backgroundColor: isClosed || hasApplied ? colors.muted : colors.buttonPrimary },
                    ]}
                    onPress={() => {
                        if (isClosed || hasApplied) return;
                        setShowCoverModal(true);
                    }}
                    disabled={isClosed || hasApplied || isApplying}
                >
                    <Text style={[styles.interestedBtnText, { color: colors.onButtonPrimary }]}>
                        {isApplying ? "Applying..." : isClosed ? "Closed" : hasApplied ? "Applied" : "I'm Interested"}
                    </Text>
                </TouchableOpacity>
            </View>

            <Modal visible={showCoverModal} animationType="slide" transparent onRequestClose={() => setShowCoverModal(false)}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={() => setShowCoverModal(false)} />
                    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
                        <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Cover Letter</Text>
                            <Text style={[styles.modalHint, { color: colors.mutedForeground }]}>Tell the client why you're a great fit (min 10 characters)</Text>
                            <TextInput
                                style={[styles.coverInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                                placeholder="I'm interested because..."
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
                                        <Text style={{ color: colors.onButtonPrimary, fontWeight: "700" }}>Submit Application</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    jobDetailRoot: { flex: 1 },
    navBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 15 },
    backCircleBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
    navBarTitle: { fontSize: 17, fontWeight: "700" },
    scrollContent: { paddingHorizontal: 16, paddingBottom: 120 },
    infoCard: { borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1 },
    titleHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 12 },
    boldJobTitle: { flex: 1, fontSize: 22, fontWeight: "800", lineHeight: 28, letterSpacing: -0.5 },
    statusMetaRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
    statusActiveLabel: { fontSize: 14, fontWeight: "700" },
    postedTimeMeta: { fontSize: 13, fontWeight: "500" },
    budgetLine: { fontSize: 15, fontWeight: "600" },
    cardHeaderWithIcon: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
    cardTitleText: { fontSize: 17, fontWeight: "700" },
    detailTableRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12, gap: 12 },
    detailTableLabel: { fontSize: 14, fontWeight: "500", flex: 1 },
    detailTableValue: { fontSize: 14, fontWeight: "700", flex: 1, textAlign: "right" },
    skillsFlowContainer: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    matcherSkillChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
    matcherSkillLabel: { fontSize: 13, fontWeight: "600" },
    matcherDescriptionText: { fontSize: 15, lineHeight: 22, fontWeight: "400", marginTop: 8 },
    matcherBottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", paddingHorizontal: 20, paddingTop: 15, gap: 15, borderTopWidth: 1 },
    hideJobBtn: { flex: 1, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: 1 },
    hideJobBtnText: { fontSize: 15, fontWeight: "700" },
    interestedBtn: { flex: 1.2, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
    interestedBtnText: { fontSize: 16, fontWeight: "700" },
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
