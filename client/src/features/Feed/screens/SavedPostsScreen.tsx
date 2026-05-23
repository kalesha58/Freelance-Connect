import React, { useCallback, useState } from "react";
import {
    FlatList,
    Platform,
    RefreshControl,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { IPost, PostCard } from "@/components/PostCard/PostCard";
import { useColors } from "@/hooks/useColors";
import { PostCardSkeleton } from "@/components/SkeletonLoader";
import { FeedEmptyState } from "@/features/Feed/components";
import { useApp, Post } from "@/context/AppContext";

export default function SavedPostsScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { fetchSavedPosts, toggleLike, toggleSavePost } = useApp();

    const [savedPosts, setSavedPosts] = useState<Post[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    const load = useCallback(async (isRefresh = false) => {
        if (!isRefresh) setLoading(true);
        setLoadError(null);
        try {
            const items = await fetchSavedPosts();
            setSavedPosts(items);
        } catch {
            setLoadError("Could not load saved posts. Pull down to try again.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [fetchSavedPosts]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    const onRefresh = () => {
        setRefreshing(true);
        load(true);
    };

    const onUnsave = async (postId: string) => {
        await toggleSavePost(postId);
        setSavedPosts((prev) => prev.filter((p) => p._id !== postId));
    };

    const topInset = Platform.OS === "ios" ? insets.top : 20;

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <StatusBar barStyle="light-content" backgroundColor={colors.headerBackground} />

            <View
                style={[
                    styles.header,
                    { backgroundColor: colors.headerBackground, paddingTop: topInset + 8 },
                ]}
            >
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.backBtn}
                    accessibilityLabel="Go back"
                >
                    <Feather name="arrow-left" size={22} color="#fff" />
                </TouchableOpacity>
                <View style={styles.headerTitles}>
                    <Text style={styles.headerTitle}>Saved posts</Text>
                    <Text style={styles.headerSubtitle}>Posts you bookmarked</Text>
                </View>
            </View>

            {loadError ? (
                <TouchableOpacity
                    style={[styles.errorBanner, { backgroundColor: colors.destructive + "18" }]}
                    onPress={onRefresh}
                >
                    <Text style={[styles.errorText, { color: colors.destructive }]}>{loadError}</Text>
                </TouchableOpacity>
            ) : null}

            <FlatList
                data={savedPosts}
                keyExtractor={(item, index) => item._id || `saved-${index}`}
                renderItem={({ item }) => (
                    <PostCard
                        post={{
                            ...item,
                            id: item._id,
                            postImage: item.imageUrl,
                            savedByMe: true,
                        } as IPost}
                        onLike={toggleLike}
                        onSave={onUnsave}
                    />
                )}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                    />
                }
                contentContainerStyle={[
                    styles.listContent,
                    { paddingBottom: 24 + insets.bottom },
                ]}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={() => {
                    if (loading) {
                        return (
                            <View>
                                <PostCardSkeleton />
                                <PostCardSkeleton />
                            </View>
                        );
                    }
                    return (
                        <FeedEmptyState
                            isSearch={false}
                            isSavedFilter
                            onCreatePost={() =>
                                navigation.navigate("Main", { screen: "Feed" })
                            }
                        />
                    );
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 14,
        gap: 12,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitles: { flex: 1 },
    headerTitle: {
        fontSize: 22,
        fontWeight: "800",
        color: "#fff",
        letterSpacing: -0.4,
    },
    headerSubtitle: {
        fontSize: 13,
        color: "rgba(255,255,255,0.75)",
        marginTop: 2,
    },
    listContent: { flexGrow: 1 },
    errorBanner: {
        marginHorizontal: 16,
        marginTop: 8,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 10,
    },
    errorText: {
        fontSize: 13,
        fontWeight: "600",
        textAlign: "center",
    },
});
