import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useColors } from "@/hooks/useColors";
import { jobsListRowSurface } from "@/features/Jobs/jobsListLayout";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { displayBudgetINR } from "@/utils/formatters";
import { Fonts } from "@/theme";
import { useApp } from "@/context/AppContext";

/**
 * Interface defining the properties for a Job.
 */
export interface IJob {
    id: string;
    _id?: string;
    title: string;
    clientName: string;
    clientRating: string;
    postedAt: string;
    budget: string;
    budgetType?: "fixed" | "hourly";
    location: string;
    category: string;
    skills?: string[];
    isRemote: boolean;
    description?: string;
    deadline?: string;
    deadlineLabel?: string;
    applicants?: number;
    status?: "open" | "pending" | "closed";
}

interface IJobCardProps {
    job: IJob;
    onSave?: (jobId: string) => void;
    isSaved?: boolean;
    hasApplied?: boolean;
}

function formatDeadline(deadline?: string, deadlineLabel?: string): string {
    if (deadlineLabel?.trim()) return deadlineLabel;
    if (!deadline) return "Flexible";
    try {
        const d = new Date(deadline);
        if (Number.isNaN(d.getTime())) return deadline;
        return `Due ${d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
    } catch {
        return deadline;
    }
}

function formatBudget(budget: string | undefined, type?: "fixed" | "hourly"): string {
    const raw = displayBudgetINR(budget).trim();
    if (!raw) return "Budget on request";
    const n = Number(raw.replace(/[₹,\s]/g, ""));
    const amount = Number.isFinite(n) && n > 0 ? `₹${n.toLocaleString("en-IN")}` : raw;
    return type === "hourly" ? `${amount}/hr` : amount;
}

function isNew(postedAt?: string): boolean {
    const t = postedAt ? new Date(postedAt).getTime() : NaN;
    return Number.isFinite(t) && Date.now() - t < 48 * 60 * 60 * 1000;
}

/**
 * Job list row: logo, title, client and place up top; budget, timeline and skills below.
 */
function JobCardInner({ job, onSave, isSaved, hasApplied }: IJobCardProps) {
    const colors = useColors();
    const navigation = useNavigation<any>();
    const { user } = useApp();
    const jobId = job._id || job.id;

    const handlePress = () => {
        if (jobId) navigation.navigate("JobDetail", { id: jobId });
    };

    const isClosed = job.status === "closed";
    const place = job.isRemote ? (job.location && job.location !== "Remote" ? `${job.location} · Remote` : "Remote") : job.location || "On-site";
    const skills = (job.skills ?? []).filter(Boolean);
    const mySkills = user?.role === "freelancer" ? new Set((user.skills ?? []).map((sk: string) => sk.trim().toLowerCase())) : null;
    const matchCount = mySkills ? skills.filter((sk) => mySkills.has(sk.trim().toLowerCase())).length : 0;
    const applicants = job.applicants ?? 0;
    const fresh = !isClosed && isNew(job.postedAt);
    const initial = (job.clientName || job.title || "?").trim().charAt(0).toUpperCase();

    let statusNode: React.ReactNode;
    if (isClosed) {
        statusNode = <Text style={[styles.statusText, { color: colors.mutedForeground }]}>No longer accepting applications</Text>;
    } else if (hasApplied) {
        statusNode = (
            <View style={styles.inlineRow}>
                <Feather name="check-circle" size={13} color={colors.success} />
                <Text style={[styles.statusText, { color: colors.success, fontWeight: "700" }]}>Applied</Text>
            </View>
        );
    } else if (applicants < 5) {
        statusNode = <Text style={[styles.statusText, { color: colors.success, fontWeight: "600" }]}>Be an early applicant</Text>;
    } else {
        statusNode = <Text style={[styles.statusText, { color: colors.mutedForeground }]}>{applicants} applicants</Text>;
    }

    return (
        <TouchableOpacity
            style={[jobsListRowSurface(colors), isClosed && styles.closed]}
            onPress={handlePress}
            activeOpacity={0.7}
        >
            <View style={styles.headRow}>
                <View style={[styles.logo, { backgroundColor: colors.primaryLight }]}>
                    <Text style={[styles.logoText, { color: colors.primary }]}>{initial}</Text>
                </View>
                <View style={styles.headBody}>
                    <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
                        {job.title}
                    </Text>
                    {job.clientName ? (
                        <Text style={[styles.client, { color: colors.foreground }]} numberOfLines={1}>{job.clientName}</Text>
                    ) : null}
                    <Text style={[styles.place, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {[job.category, place].filter(Boolean).join(" · ")}
                    </Text>
                </View>
                <TouchableOpacity
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    onPress={() => onSave?.(jobId)}
                    accessibilityLabel={isSaved ? "Remove from saved" : "Save job"}
                    style={styles.saveBtn}
                >
                    <Ionicons
                        name={isSaved ? "bookmark" : "bookmark-outline"}
                        size={22}
                        color={isSaved ? colors.primary : colors.mutedForeground}
                    />
                </TouchableOpacity>
            </View>

            <View style={styles.factsRow}>
                <View style={[styles.fact, { backgroundColor: colors.secondaryLight }]}>
                    <Text style={[styles.factStrong, { color: colors.success }]}>{formatBudget(job.budget, job.budgetType)}</Text>
                    {job.budgetType === "fixed" ? (
                        <Text style={[styles.factText, { color: colors.success }]}>fixed</Text>
                    ) : null}
                </View>
                <View style={[styles.fact, { backgroundColor: colors.muted }]}>
                    <Feather name="calendar" size={12} color={colors.mutedForeground} />
                    <Text style={[styles.factText, { color: colors.foreground }]} numberOfLines={1}>
                        {formatDeadline(job.deadline, job.deadlineLabel)}
                    </Text>
                </View>
            </View>

            {matchCount > 0 ? (
                <View style={styles.matchLine}>
                    <Feather name="zap" size={12} color={colors.success} />
                    <Text style={[styles.matchText, { color: colors.success }]}>
                        {matchCount === skills.length ? "All skills match your profile" : `${matchCount} of ${skills.length} skills match your profile`}
                    </Text>
                </View>
            ) : null}

            {skills.length > 0 ? (
                <Text style={[styles.skills, { color: colors.mutedForeground }]} numberOfLines={1}>
                    <Text style={{ color: colors.foreground, fontWeight: "600" }}>Skills: </Text>
                    {skills.slice(0, 4).join(", ")}
                    {skills.length > 4 ? ` +${skills.length - 4}` : ""}
                </Text>
            ) : null}

            <View style={styles.footRow}>
                {fresh ? (
                    <View style={[styles.newBadge, { backgroundColor: colors.primary }]}>
                        <Text style={[styles.newBadgeText, { color: colors.onButtonPrimary }]}>New</Text>
                    </View>
                ) : null}
                <Text style={[styles.statusText, { color: colors.mutedForeground }]}>{formatRelativeTime(job.postedAt)}</Text>
                <Text style={[styles.statusText, { color: colors.textTertiary }]}>·</Text>
                {statusNode}
            </View>
        </TouchableOpacity>
    );
}

/** Skips re-rendering rows whose job and saved state didn't change. */
export const JobCard = React.memo(JobCardInner);

const styles = StyleSheet.create({
    closed: { opacity: 0.6 },
    headRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    logo: { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    logoText: { fontSize: 20, fontFamily: Fonts.heading },
    headBody: { flex: 1, minWidth: 0 },
    title: { fontSize: 16, fontWeight: "700", lineHeight: 21, letterSpacing: -0.2 },
    client: { fontSize: 14, marginTop: 2 },
    place: { fontSize: 13, marginTop: 2 },
    saveBtn: { paddingTop: 2 },

    factsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12, marginLeft: 60 },
    fact: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        height: 28,
        paddingHorizontal: 10,
        borderRadius: 8,
        maxWidth: "100%",
    },
    factStrong: { fontSize: 13, fontWeight: "800" },
    factText: { fontSize: 12, fontWeight: "600" },

    skills: { fontSize: 13, marginTop: 10, marginLeft: 60 },
    matchLine: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 10, marginLeft: 60 },
    matchText: { fontSize: 13, fontWeight: "700" },

    footRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 10, marginLeft: 60 },
    inlineRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    newBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    newBadgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.3 },
    statusText: { fontSize: 12 },
});
