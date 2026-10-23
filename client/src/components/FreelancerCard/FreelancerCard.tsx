import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useColors } from "@/hooks/useColors";
import { jobsListRowSurface } from "@/features/Jobs/jobsListLayout";

/**
 * Interface defining the properties for a Freelancer profile.
 */
export interface IFreelancerProfile {
    id: string;
    name: string;
    avatar?: string;
    title?: string;
    rating: number;
    skills: string[];
    bio: string;
    hourlyRate: string;
    location: string;
    isTopRated?: boolean;
    completedProjects?: number;
    /** Number of client reviews (from API freelancerReviews) */
    reviewsCount?: number;
}

/**
 * Properties for the FreelancerCard component.
 */
interface IFreelancerCardProps {
    freelancer: IFreelancerProfile;
    onPress: () => void;
    onHire?: () => void;
}

/**
 * Flat talent list row — white strip on gray list background, hairline divider below.
 */
export function FreelancerCard({ freelancer, onPress }: IFreelancerCardProps) {
    const colors = useColors();

    const statusLabel = freelancer.isTopRated ? "TOP RATED" : "AVAILABLE FOR HIRE";
    const reviewsLabel =
        freelancer.reviewsCount != null && freelancer.reviewsCount > 0
            ? `${freelancer.reviewsCount} reviews`
            : `${freelancer.completedProjects ?? 0} projects`;

    return (
        <TouchableOpacity
            style={jobsListRowSurface(colors)}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View style={styles.topRow}>
                <View style={[styles.statusBadge, { backgroundColor: colors.muted + "30" }]}>
                    <Text style={[styles.statusText, { color: colors.mutedForeground }]}>{statusLabel}</Text>
                </View>
                <View style={styles.ratingWrap}>
                    <Ionicons name="star" size={14} color={colors.warning} />
                    <Text style={[styles.ratingText, { color: colors.foreground }]}>{freelancer.rating.toFixed(1)}</Text>
                </View>
            </View>

            <Text style={[styles.subtitle, { color: colors.success }]} numberOfLines={1}>
                {freelancer.location}
            </Text>

            <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
                {freelancer.name}
            </Text>
            {!!freelancer.title?.trim() && (
                <Text style={[styles.tagline, { color: colors.mutedForeground }]} numberOfLines={1}>
                    {freelancer.title}
                </Text>
            )}

            <View style={styles.tagsWrapper}>
                {freelancer.skills.slice(0, 3).map((skill, idx) => (
                    <View key={`skill-${skill}-${idx}`} style={[styles.skillChip, { backgroundColor: "#10b98118" }]}>
                        <Feather name="arrow-up-circle" size={12} color={colors.success} />
                        <Text style={[styles.chipText, { color: colors.foreground }]}>{skill}</Text>
                    </View>
                ))}
                {freelancer.skills.length > 3 && (
                    <View style={[styles.skillChip, { backgroundColor: colors.muted + "25" }]}>
                        <Text style={[styles.chipText, { color: colors.mutedForeground }]}>...</Text>
                    </View>
                )}
            </View>

            <View style={styles.tagsWrapper}>
                <View style={[styles.industryChip, { backgroundColor: "#ef444418" }]}>
                    <MaterialCommunityIcons name="office-building" size={12} color={colors.mutedForeground} />
                    <Text style={[styles.chipText, { color: colors.foreground }]} numberOfLines={1}>
                        {freelancer.location}
                    </Text>
                </View>
                <View style={[styles.industryChip, { backgroundColor: "#ef444418" }]}>
                    <MaterialCommunityIcons name="account" size={12} color={colors.mutedForeground} />
                    <Text style={[styles.chipText, { color: colors.foreground }]}>Freelancer</Text>
                </View>
            </View>

            <View style={styles.footerGrid}>
                <View style={styles.footerCol}>
                    <Text style={[styles.footerLabel, { color: colors.mutedForeground }]}>
                        Rate: <Text style={[styles.footerValue, { color: colors.foreground }]}>{freelancer.hourlyRate}</Text>
                    </Text>
                    <Text style={[styles.footerLabel, { color: colors.mutedForeground, marginTop: 6 }]}>
                        Projects: <Text style={[styles.footerValue, { color: colors.foreground }]}>{freelancer.completedProjects ?? 0}</Text>
                    </Text>
                </View>
                <View style={[styles.footerCol, styles.footerColRight]}>
                    <Text style={[styles.footerLabel, { color: colors.mutedForeground }]}>
                        Rating: <Text style={[styles.footerValue, { color: colors.foreground }]}>{freelancer.rating}</Text>
                    </Text>
                    <Text style={[styles.footerLabel, { color: colors.mutedForeground, marginTop: 6 }]}>
                        <Text style={[styles.footerValue, { color: colors.foreground }]}>{reviewsLabel}</Text>
                    </Text>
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
        maxWidth: "75%",
    },
    statusText: {
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 0.4,
    },
    ratingWrap: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    ratingText: {
        fontSize: 14,
        fontWeight: "700",
    },
    subtitle: {
        fontSize: 12,
        fontWeight: "600",
        marginBottom: 8,
    },
    title: {
        fontSize: 17,
        fontWeight: "800",
        lineHeight: 23,
        marginBottom: 4,
        letterSpacing: -0.3,
    },
    tagline: {
        fontSize: 13,
        fontWeight: "500",
        marginBottom: 10,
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
    },
    chipText: {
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
