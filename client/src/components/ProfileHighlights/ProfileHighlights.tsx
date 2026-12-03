import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useColors } from "@/hooks/useColors";
import { apiClient } from "@/utils/apiClient";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { Fonts } from "@/theme";

type HiringStats = { jobsPosted: number; openJobs: number; hires: number; completed: number };
type Review = { _id?: string; clientName: string; rating: number; comment?: string; jobTitle?: string; createdAt: string };
type ReviewsResponse = { summary: { average: number; count: number }; reviews: Review[] };

interface ProfileHighlightsProps {
    userId: string;
    isHiring: boolean;
    /** Opens the full reviews list (own profile only) */
    onSeeAllReviews?: () => void;
}

/**
 * Hiring activity (for hiring partners) and recent reviews, shared by the own-profile and
 * other-person profile screens so both show the same real data.
 */
export function ProfileHighlights({ userId, isHiring, onSeeAllReviews }: ProfileHighlightsProps) {
    const colors = useColors();
    const [stats, setStats] = useState<HiringStats | null>(null);
    const [reviews, setReviews] = useState<ReviewsResponse | null>(null);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        if (isHiring) {
            apiClient(`/profile/${userId}/hiring-stats`).then((d: HiringStats) => !cancelled && setStats(d)).catch(() => undefined);
        }
        apiClient(`/reviews/${userId}`).then((d: ReviewsResponse) => !cancelled && setReviews(d)).catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [userId, isHiring]);

    return (
        <>
            {isHiring && stats ? (
                <View style={[styles.card, { backgroundColor: colors.card }]}>
                    <Text style={[styles.title, { color: colors.foreground }]}>Hiring activity</Text>
                    <View style={styles.statsRow}>
                        {[
                            { label: "Jobs posted", value: stats.jobsPosted },
                            { label: "Open now", value: stats.openJobs },
                            { label: "Hires", value: stats.hires },
                            { label: "Completed", value: stats.completed },
                        ].map((s) => (
                            <View key={s.label} style={[styles.stat, { backgroundColor: colors.muted }]}>
                                <Text style={[styles.statValue, { color: colors.foreground }]}>{s.value}</Text>
                                <Text style={[styles.statLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{s.label}</Text>
                            </View>
                        ))}
                    </View>
                </View>
            ) : null}

            {reviews ? (
                <View style={[styles.card, { backgroundColor: colors.card }]}>
                    <View style={styles.headRow}>
                        <Text style={[styles.title, { color: colors.foreground }]}>Reviews</Text>
                        {reviews.summary.count > 0 ? (
                            <View style={styles.inline}>
                                <Ionicons name="star" size={15} color={colors.warning} />
                                <Text style={[styles.avg, { color: colors.foreground }]}>
                                    {reviews.summary.average.toFixed(1)}
                                </Text>
                                <Text style={[styles.muted, { color: colors.mutedForeground }]}>({reviews.summary.count})</Text>
                            </View>
                        ) : null}
                    </View>
                    {reviews.reviews.length === 0 ? (
                        <Text style={[styles.muted, { color: colors.mutedForeground }]}>
                            {isHiring
                                ? "Freelancers can review this hiring partner after finishing a job together."
                                : "Clients can review after a job is completed."}
                        </Text>
                    ) : (
                        reviews.reviews.slice(0, 3).map((r, i) => (
                            <View key={r._id || i} style={[styles.review, i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                                <View style={styles.headRow}>
                                    <Text style={[styles.reviewer, { color: colors.foreground }]} numberOfLines={1}>{r.clientName}</Text>
                                    <View style={styles.inline}>
                                        {[1, 2, 3, 4, 5].map((n) => (
                                            <Ionicons key={n} name={n <= r.rating ? "star" : "star-outline"} size={12} color={colors.warning} />
                                        ))}
                                    </View>
                                </View>
                                <Text style={[styles.muted, { color: colors.mutedForeground }]} numberOfLines={1}>
                                    {[r.jobTitle, formatRelativeTime(r.createdAt)].filter(Boolean).join(" · ")}
                                </Text>
                                {r.comment ? <Text style={[styles.comment, { color: colors.foreground }]}>{r.comment}</Text> : null}
                            </View>
                        ))
                    )}
                    {onSeeAllReviews && reviews.summary.count > 3 ? (
                        <TouchableOpacity onPress={onSeeAllReviews}>
                            <Text style={[styles.link, { color: colors.primary }]}>See all {reviews.summary.count} reviews</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            ) : null}
        </>
    );
}

const styles = StyleSheet.create({
    card: { paddingHorizontal: 16, paddingVertical: 16, marginBottom: 8, gap: 10 },
    title: { fontSize: 18, fontFamily: Fonts.heading },
    statsRow: { flexDirection: "row", gap: 8 },
    stat: { flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
    statValue: { fontSize: 20, fontFamily: Fonts.heading },
    statLabel: { fontSize: 11, marginTop: 2 },
    headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    inline: { flexDirection: "row", alignItems: "center", gap: 3 },
    avg: { fontSize: 15, fontWeight: "700" },
    muted: { fontSize: 13, lineHeight: 18 },
    review: { paddingTop: 10, gap: 3 },
    reviewer: { flex: 1, fontSize: 14, fontWeight: "700" },
    comment: { fontSize: 14, lineHeight: 20, marginTop: 2 },
    link: { fontSize: 14, fontWeight: "700" },
});
