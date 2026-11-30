import React, { useCallback, useMemo, useState } from "react";
import {
    Platform,
    StyleSheet,
    View,
    RefreshControl,
    Text,
    TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { IPost, PostCard } from "@/components/PostCard/PostCard";
import { MarketingPostCard } from "@/components/MarketingPostCard/MarketingPostCard";
import { useColors } from "@/hooks/useColors";
import { PostCardSkeleton } from "@/components/SkeletonLoader";
import { StatusRow } from "@/components/StatusRow/StatusRow";
import { useApp } from "@/context/AppContext";
import { useMainSearch } from "@/context/MainSearchContext";
import { FeedEmptyState } from "@/features/Feed/components";
import { FlashList } from "@shopify/flash-list";

/**
 * FeedScreen displays a community stream of posts and updates.
 */
export default function FeedScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { searchQuery } = useMainSearch();
    const {
        posts,
        fetchPosts,
        loadMorePosts,
        postsHasMore,
        toggleLike,
        toggleSavePost,
        savedPostIds,
        postsInitialLoading,
        postsLoadError,
    } = useApp();

    const [refreshing, setRefreshing] = useState(false);

    const onRefresh = async () => {
        setRefreshing(true);
        try {
            await fetchPosts(undefined, { refresh: true });
        } finally {
            setRefreshing(false);
        }
    };

    const filteredPosts = useMemo(() => {
        if (!searchQuery.trim()) return posts;
        const query = searchQuery.toLowerCase();
        return posts.filter(
            (post) =>
                post.caption?.toLowerCase().includes(query) ||
                post.userName?.toLowerCase().includes(query) ||
                post.title?.toLowerCase().includes(query) ||
                post.tags?.some((tag) => tag.toLowerCase().includes(query))
        );
    }, [posts, searchQuery]);

    const goCreatePost = () => navigation.navigate("CreatePost");

    const listHeader = (
        <>
            {postsLoadError ? (
                <TouchableOpacity
                    style={[styles.errorBanner, { backgroundColor: colors.destructive + "18" }]}
                    onPress={onRefresh}
                    activeOpacity={0.85}
                >
                    <Text style={[styles.errorText, { color: colors.destructive }]}>
                        {postsLoadError}
                    </Text>
                </TouchableOpacity>
            ) : null}
            <StatusRow />
        </>
    );

    // Build card props once per data change so memoized cards skip re-rendering while scrolling
    const savedSet = useMemo(() => new Set(savedPostIds), [savedPostIds]);
    const feedItems = useMemo(
        () =>
            filteredPosts.map((item: any) =>
                item.type === "marketing"
                    ? item
                    : ({
                        ...item,
                        id: item._id,
                        postImage: item.imageUrl,
                        savedByMe: item.savedByMe ?? savedSet.has(item._id),
                    } as IPost)
            ),
        [filteredPosts, savedSet]
    );
    const renderPost = useCallback(
        ({ item }: { item: any }) =>
            item.type === "marketing" ? (
                <MarketingPostCard post={item} />
            ) : (
                <PostCard post={item} onLike={toggleLike} onSave={toggleSavePost} onFollowChanged={fetchPosts} />
            ),
        [toggleLike, toggleSavePost, fetchPosts]
    );

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <FlashList
                getItemType={(item: any) => (item.type === "marketing" ? "marketing" : item.imageUrl || item.postImage ? "image" : "text")}
                data={feedItems}
                keyExtractor={(item, index) => item._id || `post-${index}`}
                ListHeaderComponent={listHeader}
                renderItem={renderPost}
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
                    { paddingBottom: 84 + insets.bottom },
                ]}
                showsVerticalScrollIndicator={false}
                onEndReached={() => {
                    if (postsHasMore && !searchQuery.trim()) {
                        loadMorePosts();
                    }
                }}
                onEndReachedThreshold={0.4}
                ListEmptyComponent={() => {
                    if (postsInitialLoading) {
                        return (
                            <View style={styles.skeletonWrap}>
                                <PostCardSkeleton />
                                <PostCardSkeleton />
                                <PostCardSkeleton />
                            </View>
                        );
                    }
                    return (
                        <FeedEmptyState
                            isSearch={!!searchQuery.trim()}
                            onCreatePost={goCreatePost}
                        />
                    );
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    listContent: {
        flexGrow: 1,
    },
    skeletonWrap: {},
    errorBanner: {
        marginHorizontal: 16,
        marginTop: 8,
        marginBottom: 4,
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
