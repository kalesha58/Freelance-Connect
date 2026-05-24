import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useColors } from "@/hooks/useColors";
import { jobsListRowSurface } from "@/features/Jobs/jobsListLayout";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { displayBudgetINR } from "@/utils/formatters";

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

/**
 * Flat job list row — white strip on gray list background, hairline divider below.
 */
export function JobCard({ job, onSave, isSaved, hasApplied }: IJobCardProps) {
    const colors = useColors();
    const navigation = useNavigation<any>();

    const handlePress = () => {
        const jobId = job._id || job.id;
        if (jobId) {
            navigation.navigate("JobDetail", { id: jobId });
        }
    };

    const isClosed = job.status === "closed";
    const statusLabel = isClosed
        ? "POSITION FILLED"
        : hasApplied
          ? "APPLICATION SUBMITTED"
          : "OPEN FOR APPLICATIONS";
    const budgetTypeLabel = job.budgetType === "hourly" ? "Hourly" : job.budgetType === "fixed" ? "Fixed price" : "Budget";
    const commitmentLabel = job.isRemote ? "Remote" : job.location || "On-site";
    const industryTags = [job.category, job.isRemote ? "Remote" : job.location].filter(Boolean);
    const uniqueIndustry = [...new Set(industryTags)].slice(0, 2);

    return (
        <TouchableOpacity
            style={jobsListRowSurface(colors)}
            onPress={handlePress}
            activeOpacity={0.7}
        >
            <View style={styles.topRow}>
                <View style={[styles.statusBadge, { backgroundColor: colors.muted + "30" }]}>
                    <Text style={[styles.statusText, { color: colors.mutedForeground }]}>{statusLabel}</Text>
                </View>
                <TouchableOpacity
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    onPress={() => onSave?.(job._id || job.id)}
                >
                    <Ionicons
                        name={isSaved ? "bookmark" : "bookmark-outline"}
                        size={22}
                        color={colors.primary}
                    />
                </TouchableOpacity>
            </View>

            <Text style={[styles.postedTime, { color: colors.success }]}>
                {formatRelativeTime(job.postedAt)}
            </Text>

            <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
                {job.title}
            </Text>

            <View style={styles.tagsWrapper}>
                {(job.skills ?? []).slice(0, 3).map((skill, idx) => (
                    <View key={`skill-${skill}-${idx}`} style={[styles.skillChip, { backgroundColor: "#10b98118" }]}>
                        <Feather name="arrow-up-circle" size={12} color="#10b981" />
                        <Text style={[styles.skillText, { color: colors.foreground }]}>{skill}</Text>
                    </View>
                ))}
                {(job.skills ?? []).length > 3 && (
                    <View style={[styles.skillChip, { backgroundColor: colors.muted + "25" }]}>
                        <Text style={[styles.skillText, { color: colors.mutedForeground }]}>...</Text>
                    </View>
                )}
            </View>

            <View style={styles.tagsWrapper}>
                {uniqueIndustry.map((tag, idx) => (
                    <View key={`ind-${tag}-${idx}`} style={[styles.industryChip, { backgroundColor: "#ef444418" }]}>
                        <MaterialCommunityIcons name="office-building" size={12} color="#ef4444" />
                        <Text style={[styles.skillText, { color: colors.foreground }]} numberOfLines={1}>
                            {tag}
                        </Text>
                    </View>
                ))}
            </View>

            <View style={styles.footerGrid}>
                <View style={styles.footerCol}>
                    <Text style={[styles.footerLabel, { color: colors.mutedForeground }]}>
                        Est. Length: <Text style={[styles.footerValue, { color: colors.foreground }]}>{formatDeadline(job.deadline, job.deadlineLabel)}</Text>
                    </Text>
                    <Text style={[styles.footerLabel, { color: colors.mutedForeground, marginTop: 6 }]}>
                        {commitmentLabel} · <Text style={[styles.footerValue, { color: colors.foreground }]}>{budgetTypeLabel}</Text>
                    </Text>
                </View>
                <View style={[styles.footerCol, styles.footerColRight]}>
                    <Text style={[styles.footerLabel, { color: colors.mutedForeground }]}>
                        Budget: <Text style={[styles.footerValue, { color: colors.success }]}>{displayBudgetINR(job.budget)}</Text>
                    </Text>
                    {(job.applicants != null && job.applicants >= 0) && (
                        <Text style={[styles.footerLabel, { color: colors.mutedForeground, marginTop: 6 }]}>
                            <Text style={[styles.footerValue, { color: colors.foreground }]}>{job.applicants}</Text> applicants
                        </Text>
                    )}
                </View>
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    topRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 6,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 4,
        maxWidth: "85%",
    },
    statusText: {
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 0.4,
    },
    postedTime: {
        fontSize: 12,
        fontWeight: "600",
        marginBottom: 8,
    },
    title: {
        fontSize: 17,
        fontWeight: "800",
        lineHeight: 23,
        marginBottom: 12,
        letterSpacing: -0.3,
    },
    tagsWrapper: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginBottom: 10,
    },
    skillChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 16,
    },
    industryChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 16,
        maxWidth: "48%",
    },
    skillText: {
        fontSize: 12,
        fontWeight: "600",
    },
    footerGrid: {
        flexDirection: "row",
        marginTop: 4,
    },
    footerCol: {
        flex: 1,
    },
    footerColRight: {
        alignItems: "flex-end",
    },
    footerLabel: {
        fontSize: 12,
        fontWeight: "500",
        lineHeight: 18,
    },
    footerValue: {
        fontWeight: "700",
    },
});
