import React, { useMemo, useState } from "react";
import {
    FlatList,
    StyleSheet,
    View,
    RefreshControl,
    Text,
    TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import { IPost, PostCard } from "@/components/PostCard/PostCard";
import { MarketingPostCard } from "@/components/MarketingPostCard/MarketingPostCard";
import { useColors } from "@/hooks/useColors";
import { PostCardSkeleton } from "@/components/SkeletonLoader";
import { StatusRow } from "@/components/StatusRow/StatusRow";
import { useApp } from "@/context/AppContext";
import { useMainSearch } from "@/context/MainSearchContext";
import { FeedEmptyState } from "@/features/Feed/components";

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

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <FlatList
                data={filteredPosts}
                keyExtractor={(item, index) => item._id || `post-${index}`}
                ListHeaderComponent={listHeader}
                renderItem={({ item }) =>
                    item.type === "marketing" ? (
                        <MarketingPostCard post={item} />
                    ) : (
                        <PostCard
                            post={{
                                ...item,
                                id: item._id,
                                postImage: item.imageUrl,
                                savedByMe: item.savedByMe ?? savedPostIds.includes(item._id),
                            } as IPost}
                            onLike={toggleLike}
                            onSave={toggleSavePost}
                            onFollowChanged={fetchPosts}
                        />
                    )
                }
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
                    { paddingBottom: 88 + insets.bottom },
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

            <TouchableOpacity
                style={[styles.fab, { backgroundColor: colors.primary, bottom: 16 + insets.bottom }]}
                onPress={goCreatePost}
                accessibilityLabel="Create post"
                activeOpacity={0.9}
            >
                <Feather name="plus" size={24} color="#fff" />
            </TouchableOpacity>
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
    fab: {
        position: "absolute",
        right: 20,
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: "center",
        justifyContent: "center",
        elevation: 6,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
    },
});
