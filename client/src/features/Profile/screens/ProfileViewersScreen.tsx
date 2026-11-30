import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Platform, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { useColors } from "@/hooks/useColors";
import { apiClient } from "@/utils/apiClient";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { AppImage as Image } from "@/components/AppImage";
import { ErrorState } from "@/components/ErrorState";
import { ListSkeleton } from "@/components/SkeletonLoader";
import { Fonts } from "@/theme";

type Viewer = { userId: string; name: string; avatar?: string; tagline?: string; role?: string; at: string };
type ViewsResponse = { last7Days: number; last30Days: number; viewers: Viewer[] };

/** People who looked at your profile in the last 30 days. */
export default function ProfileViewersScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const [data, setData] = useState<ViewsResponse | null>(null);
    const [failed, setFailed] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        try {
            setFailed(false);
            setData(await apiClient("/profile/me/views"));
        } catch {
            setFailed(true);
        } finally {
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const topInset = Platform.OS === "ios" ? insets.top : 12;

    return (
        <View style={[styles.root, { backgroundColor: colors.card }]}>
            <View style={[styles.topBar, { paddingTop: topInset + 4, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.topBtn} accessibilityLabel="Go back">
                    <Feather name="chevron-left" size={28} color={colors.foreground} />
                </TouchableOpacity>
                <Text style={[styles.topTitle, { color: colors.foreground }]}>Profile views</Text>
                <View style={styles.topBtn} />
            </View>

            {!data && !failed ? (
                <ListSkeleton />
            ) : failed && !data ? (
                <ErrorState onRetry={load} />
            ) : (
                <FlatList
                    data={data?.viewers ?? []}
                    keyExtractor={(v) => String(v.userId)}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
                    contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
                    ListHeaderComponent={
                        <View style={styles.statsRow}>
                            <View style={[styles.stat, { backgroundColor: colors.muted }]}>
                                <Text style={[styles.statValue, { color: colors.foreground }]}>{data?.last7Days ?? 0}</Text>
                                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Past 7 days</Text>
                            </View>
                            <View style={[styles.stat, { backgroundColor: colors.muted }]}>
                                <Text style={[styles.statValue, { color: colors.foreground }]}>{data?.last30Days ?? 0}</Text>
                                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Past 30 days</Text>
                            </View>
                        </View>
                    }
                    ListEmptyComponent={
                        <Text style={[styles.empty, { color: colors.mutedForeground }]}>
                            No views yet. A complete profile and regular posts help people find you.
                        </Text>
                    }
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            style={styles.row}
                            activeOpacity={0.6}
                            onPress={() => navigation.navigate("UserProfile", { userId: String(item.userId) })}
                        >
                            {item.avatar ? (
                                <Image source={{ uri: item.avatar }} style={styles.avatar} />
                            ) : (
                                <View style={[styles.avatar, styles.center, { backgroundColor: colors.primaryLight }]}>
                                    <Text style={[styles.initial, { color: colors.primary }]}>{item.name?.charAt(0)?.toUpperCase()}</Text>
                                </View>
                            )}
                            <View style={styles.body}>
                                <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>{item.name}</Text>
                                <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                                    {[item.tagline || (item.role === "freelancer" ? "Freelancer" : "Hiring partner"), formatRelativeTime(item.at)]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </Text>
                            </View>
                            <Feather name="chevron-right" size={20} color={colors.textTertiary} />
                        </TouchableOpacity>
                    )}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
    topBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    topTitle: { fontSize: 17, fontWeight: "700" },
    statsRow: { flexDirection: "row", gap: 10, padding: 16 },
    stat: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
    statValue: { fontSize: 24, fontFamily: Fonts.heading },
    statLabel: { fontSize: 12, marginTop: 2 },
    empty: { textAlign: "center", paddingHorizontal: 40, paddingTop: 24, fontSize: 14, lineHeight: 20 },
    row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
    avatar: { width: 46, height: 46, borderRadius: 23 },
    center: { alignItems: "center", justifyContent: "center" },
    initial: { fontSize: 18, fontWeight: "700" },
    body: { flex: 1, minWidth: 0 },
    name: { fontSize: 15, fontWeight: "700" },
    meta: { fontSize: 13, marginTop: 2 },
});
