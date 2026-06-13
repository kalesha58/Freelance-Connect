import React, { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { useColors } from "@/hooks/useColors";
import { AppNotification, useApp } from "@/context/AppContext";
import { useMainSearch } from "@/context/MainSearchContext";
import {
    NotificationFilter,
    NotificationFilterChips,
} from "@/features/Common/components/NotificationFilterChips";
import { NotificationRow } from "@/features/Common/components/NotificationRow";

const JOB_FILTER_TYPES = new Set([
    "job_application",
    "job_hired",
    "job_rejected",
    "job_posted",
    "job",
    "hire",
]);

const MY_POSTS_FILTER_TYPES = new Set([
    "post_like",
    "post_comment",
    "post_reply",
    "like",
    "comment",
]);

const COMMUNITY_FILTER_TYPES = new Set(["new_post"]);

function matchesFilter(item: AppNotification, filter: NotificationFilter): boolean {
    if (filter === "all") return true;
    if (filter === "jobs") return JOB_FILTER_TYPES.has(item.type);
    if (filter === "myPosts") return MY_POSTS_FILTER_TYPES.has(item.type);
    if (filter === "community") return COMMUNITY_FILTER_TYPES.has(item.type);
    return true;
}

export default function NotificationsScreen() {
    const colors = useColors();
    const navigation = useNavigation<any>();
    const { searchQuery } = useMainSearch();
    const {
        fetchNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        refreshNotificationCount,
    } = useApp();

    const [items, setItems] = useState<AppNotification[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeFilter, setActiveFilter] = useState<NotificationFilter>("all");

    const showBack = navigation.canGoBack();

    const filteredItems = useMemo(() => {
        const byChip = items.filter((item) => matchesFilter(item, activeFilter));
        if (!searchQuery.trim()) return byChip;
        const q = searchQuery.toLowerCase();
        return byChip.filter(
            (item) =>
                item.title?.toLowerCase().includes(q) ||
                item.body?.toLowerCase().includes(q) ||
                (item.data?.actorName as string | undefined)?.toLowerCase().includes(q)
        );
    }, [items, activeFilter, searchQuery]);

    const load = useCallback(async () => {
        try {
            const { items: list } = await fetchNotifications();
            setItems(list);
        } catch (err: any) {
            console.warn("Notifications load error:", err?.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [fetchNotifications]);

    useFocusEffect(
        useCallback(() => {
            load();
            refreshNotificationCount();
        }, [load, refreshNotificationCount])
    );

    const onRefresh = () => {
        setRefreshing(true);
        load();
    };

    const navigateForNotification = (item: AppNotification) => {
        const data = item.data || {};
        const postId = data.postId as string | undefined;
        const jobId = data.jobId as string | undefined;
        const actorId = data.actorId as string | undefined;
        const postOwnerId = (data.postOwnerId as string | undefined) || actorId;

        if (jobId && JOB_FILTER_TYPES.has(item.type)) {
            navigation.navigate("JobDetail", { id: jobId });
            return;
        }

        if (postId) {
            navigation.navigate("PostComments", {
                postId,
                postOwnerId: postOwnerId || "",
                caption: (data.postPreview as string) || "",
                userName: (data.actorName as string) || "",
                userAvatar: data.actorAvatar as string | undefined,
                likesCount: 0,
            });
            return;
        }

        if (actorId) {
            navigation.navigate("UserProfile", { userId: actorId });
        }
    };

    const handleItemPress = async (item: AppNotification) => {
        if (!item.read) {
            setItems((prev) => prev.map((n) => (n._id === item._id ? { ...n, read: true } : n)));
            try {
                await markNotificationRead(item._id);
            } catch (err) {
                console.warn("Failed to mark read", err);
            }
        }
        navigateForNotification(item);
    };

    const handleMarkAll = async () => {
        const hadUnread = items.some((n) => !n.read);
        if (!hadUnread) return;
        setItems((prev) => prev.map((n) => ({ ...n, read: true })));
        try {
            await markAllNotificationsRead();
        } catch (err) {
            console.warn("Failed to mark all read", err);
        }
    };

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <View style={[styles.filterChipsRow, { borderBottomColor: colors.border }]}>
                <View style={styles.chipsWrapper}>
                    <NotificationFilterChips active={activeFilter} onChange={setActiveFilter} />
                </View>
                <TouchableOpacity onPress={handleMarkAll} style={styles.markAllBtn}>
                    <Text style={[styles.markAllText, { color: colors.primary }]}>Mark all read</Text>
                </TouchableOpacity>
            </View>

            {loading ? (
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            ) : filteredItems.length === 0 ? (
                <View style={styles.centered}>
                    <Feather name="bell-off" size={32} color={colors.mutedForeground} />
                    <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                        {activeFilter === "all" && !searchQuery.trim()
                            ? "You're all caught up."
                            : "No notifications in this filter."}
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={filteredItems}
                    keyExtractor={(item) => item._id}
                    contentContainerStyle={{ paddingBottom: 40 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                    renderItem={({ item }) => <NotificationRow item={item} onPress={handleItemPress} />}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    filterChipsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    chipsWrapper: {
        flex: 1,
    },
    markAllBtn: {
        paddingRight: 16,
        paddingVertical: 12,
        justifyContent: "center",
    },
    markAllText: {
        fontSize: 12,
        fontWeight: "700",
    },
    centered: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
    },
    emptyText: {
        fontSize: 14,
        fontStyle: "italic",
    },
});
