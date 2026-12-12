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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Feather from "react-native-vector-icons/Feather";

import { useColors } from "@/hooks/useColors";
import { AppNotification, useApp } from "@/context/AppContext";
import { useMainSearch } from "@/context/MainSearchContext";
import {
    NotificationFilter,
    NotificationFilterChips,
} from "@/features/Common/components/NotificationFilterChips";
import { NotificationRow } from "@/features/Common/components/NotificationRow";
import { hapticSuccess } from "@/utils/haptics";
import { ErrorState } from "@/components/ErrorState";
import { ListSkeleton } from "@/components/SkeletonLoader";
import { isHiringRole } from '@/utils/roles';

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
    const insets = useSafeAreaInsets();
    const colors = useColors();
    const navigation = useNavigation<any>();
    const { searchQuery } = useMainSearch();
    const {
        user,
        fetchNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        refreshNotificationCount,
    } = useApp();

    const [items, setItems] = useState<AppNotification[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [activeFilter, setActiveFilter] = useState<NotificationFilter>("all");

    const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items]);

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
            const { items: list, nextCursor: cursor } = await fetchNotifications();
            setItems(list);
            setNextCursor(cursor ?? null);
            setLoadFailed(false);
        } catch (err: any) {
            console.warn("Notifications load error:", err?.message);
            setLoadFailed(true);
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

    const loadMore = async () => {
        if (!nextCursor || loadingMore || loading) return;
        setLoadingMore(true);
        try {
            const { items: more, nextCursor: cursor } = await fetchNotifications(nextCursor);
            setItems((prev) => {
                const seen = new Set(prev.map((n) => n._id));
                return [...prev, ...more.filter((n) => !seen.has(n._id))];
            });
            setNextCursor(cursor ?? null);
        } catch {
            // keep what we have; user can scroll again to retry
        } finally {
            setLoadingMore(false);
        }
    };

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
            // New applications and hiring reminders take the job's owner straight to its applicants
            const isHiring = isHiringRole(user?.role);
            if (isHiring && (item.type === "job_application" || item.type === "job")) {
                navigation.navigate("Applicants", { jobId, jobTitle: (data.jobTitle as string) || "Applicants" });
                return;
            }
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
        hapticSuccess();
        setItems((prev) => prev.map((n) => ({ ...n, read: true })));
        try {
            await markAllNotificationsRead();
        } catch (err) {
            console.warn("Failed to mark all read", err);
        }
    };

    const renderRow = useCallback(
        ({ item }: { item: AppNotification }) => <NotificationRow item={item} onPress={handleItemPress} />,
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [items]
    );

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <View style={[styles.filterHeader, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                {unreadCount > 0 ? (
                    <View style={styles.titleRow}>
                        <Text style={[styles.title, { color: colors.mutedForeground }]}>
                            {unreadCount} unread
                        </Text>
                        <TouchableOpacity
                            onPress={handleMarkAll}
                            style={[styles.markAllBtn, { backgroundColor: colors.primaryLight }]}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                            <Feather name="check-circle" size={13} color={colors.primary} />
                            <Text style={[styles.markAllText, { color: colors.primary }]}>Mark all read</Text>
                        </TouchableOpacity>
                    </View>
                ) : null}
                <NotificationFilterChips active={activeFilter} onChange={setActiveFilter} />
            </View>

            {loading ? (
                <ListSkeleton />
            ) : loadFailed && items.length === 0 ? (
                <ErrorState onRetry={() => { setLoading(true); load(); }} />
            ) : filteredItems.length === 0 ? (
                <View style={styles.centered}>
                    <Feather name="bell-off" size={32} color={colors.mutedForeground} />
                    <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                        {activeFilter === "all" && !searchQuery.trim()
                            ? "Nothing new right now."
                            : "Nothing here yet."}
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={filteredItems}
                    keyExtractor={(item) => item._id}
                    contentContainerStyle={{ paddingBottom: 84 + insets.bottom }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                    renderItem={renderRow}
                    onEndReached={loadMore}
                    onEndReachedThreshold={0.5}
                    initialNumToRender={12}
                    maxToRenderPerBatch={10}
                    windowSize={9}
                    removeClippedSubviews
                    ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.primary} /> : null}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    filterHeader: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 12,
        gap: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 28,
    },
    title: {
        fontSize: 13,
        fontWeight: "600",
    },
    markAllBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 14,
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
            },
});
