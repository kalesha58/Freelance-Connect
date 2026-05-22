import React, { useMemo, useState } from "react";
import {
    FlatList,
    Platform,
    StyleSheet,
    TouchableOpacity,
    View,
    StatusBar,
    RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { IPost, PostCard } from "@/components/PostCard/PostCard";
import { useColors } from "@/hooks/useColors";
import { PostCardSkeleton } from "@/components/SkeletonLoader";
import { StatusRow } from "@/components/StatusRow/StatusRow";
import { useApp } from "@/context/AppContext";
import { CommunityHeader, FeedEmptyState } from "@/features/Feed/components";

/**
 * FeedScreen displays a community stream of posts and updates.
 */
export default function FeedScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { posts, fetchPosts, loadMorePosts, postsHasMore, toggleLike, postsInitialLoading } = useApp();

    const [refreshing, setRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [isSearchActive, setIsSearchActive] = useState(false);

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchPosts(undefined, { refresh: true });
        setRefreshing(false);
    };

    const filteredPosts = useMemo(() => {
        if (!searchQuery.trim()) return posts;
        const query = searchQuery.toLowerCase();
        return posts.filter(
            (post) =>
                post.caption?.toLowerCase().includes(query) ||
                post.userName?.toLowerCase().includes(query) ||
                post.tags?.some((tag) => tag.toLowerCase().includes(query))
        );
    }, [posts, searchQuery]);

    const toggleSearch = () => {
        setIsSearchActive(!isSearchActive);
        if (isSearchActive) setSearchQuery("");
    };

    const goCreatePost = () => navigation.navigate("CreatePost");

    const listHeader = <StatusRow />;

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <StatusBar barStyle="light-content" backgroundColor={colors.headerBackground} />

            <CommunityHeader
                paddingTop={insets.top}
                isSearchActive={isSearchActive}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                onToggleSearch={toggleSearch}
                onCreatePost={goCreatePost}
                onMessages={() => navigation.navigate("Messages")}
            />

            <FlatList
                data={filteredPosts}
                keyExtractor={(item) => item._id}
                ListHeaderComponent={listHeader}
                renderItem={({ item }) => (
                    <PostCard
                        post={{
                            ...item,
                            id: item._id,
                            postImage: item.imageUrl,
                        } as IPost}
                        onLike={toggleLike}
                        onFollowChanged={fetchPosts}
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
                    { paddingBottom: 100 + insets.bottom + 56 },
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
                style={[
                    styles.fab,
                    {
                        backgroundColor: colors.buttonPrimary,
                        bottom: insets.bottom + 72,
                    },
                ]}
                onPress={goCreatePost}
                activeOpacity={0.9}
                accessibilityLabel="Create new post"
            >
                <Feather name="plus" size={26} color={colors.onButtonPrimary} />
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
    fab: {
        position: "absolute",
        right: 20,
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: "center",
        justifyContent: "center",
        ...Platform.select({
            ios: {
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.2,
                shadowRadius: 8,
            },
            android: { elevation: 6 },
        }),
    },
});
