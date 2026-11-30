import React from "react";
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    ActivityIndicator,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import Animated, { 
    useAnimatedStyle, 
    useSharedValue, 
    withSpring, 
    withTiming, 
    withDelay 
} from "react-native-reanimated";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";

import { useColors } from "@/hooks/useColors";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { UserRole } from "@/types/auth";
import { useApp } from "@/context/AppContext";
import { apiClient } from "@/utils/apiClient";
import { ShareBottomSheet } from "@/components/ShareBottomSheet/ShareBottomSheet";
import { showActionSheet, showAlert, toast } from "@/components/AppFeedback";
import { hapticLight } from '@/utils/haptics';


/**
 * Interface representing content shared by users in the activity feed.
 */
export interface IPost {
    id: string;
    _id?: string;
    userId: string;
    userName: string;
    userRole: UserRole;
    userAvatar?: string;
    caption: string;
    postImage?: string;
    imageUrl?: string;
    likes: string[];      // array of user IDs
    likedByMe: boolean;
    comments: any[];      // raw comment objects
    isLiked?: boolean;    // legacy fallback
    createdAt: string;
    tags: string[];
    /** From GET /posts when viewer is a freelancer — whether they follow the author. */
    isFollowingAuthor?: boolean;
    savedByMe?: boolean;
    imageWidth?: number;
    imageHeight?: number;
    editedAt?: string;
}

/**
 * Properties for the PostCard component.
 */
interface IPostCardProps {
    post: IPost;
    onLike: (id: string) => void;
    /** Refetch feed after follow/unfollow so counts and flags stay in sync. */
    onFollowChanged?: () => void | Promise<void>;
    onSave?: (postId: string) => void;
}

/**
 * Component for rendering an Instagram-style community card.
 */
function PostCardInner({ post, onLike, onFollowChanged, onSave }: IPostCardProps) {
    const colors = useColors();
    const { user, refreshCurrentUser, deletePost } = useApp();
    const navigation = useNavigation<any>();
    const [following, setFollowing] = React.useState(post.isFollowingAuthor ?? false);
    const [followLoading, setFollowLoading] = React.useState(false);
    const [showShareSheet, setShowShareSheet] = React.useState(false);
    const [captionExpanded, setCaptionExpanded] = React.useState(false);
    const imageUri = post.postImage || post.imageUrl;
    /** width / height of the uploaded image, so it's shown whole instead of cropped to a square. */
    // Size saved at upload wins; otherwise read it from the image as it loads
    const storedRatio = post.imageWidth && post.imageHeight ? post.imageWidth / post.imageHeight : null;
    const [imageRatio, setImageRatio] = React.useState<number | null>(() =>
        storedRatio ?? (imageUri ? imageRatioCache.get(imageUri) ?? null : null)
    );
    const handleImageLoad = React.useCallback(
        (e: { nativeEvent: { width: number; height: number } }) => {
            const { width, height } = e.nativeEvent;
            if (!imageUri || !(width > 0 && height > 0)) return;
            const ratio = width / height;
            imageRatioCache.set(imageUri, ratio);
            setImageRatio(ratio);
        },
        [imageUri]
    );

    React.useEffect(() => {
        setFollowing(post.isFollowingAuthor ?? false);
    }, [post.isFollowingAuthor, post.userId]);
    const iconScaleValue = useSharedValue(1);
    const bigHeartScale = useSharedValue(0);
    const bigHeartOpacity = useSharedValue(0);

    const heartAnimationStyle = useAnimatedStyle(() => ({
        transform: [{ scale: iconScaleValue.value }],
    }));

    const bigHeartStyle = useAnimatedStyle(() => ({
        transform: [{ scale: bigHeartScale.value }],
        opacity: bigHeartOpacity.value,
    }));

    const triggerBigHeartAnimation = () => {
        // Initial state
        bigHeartScale.value = 0;
        bigHeartOpacity.value = 1;

        // Snappy pop-in
        bigHeartScale.value = withSpring(1.2, { damping: 10, stiffness: 100 }, () => {
            bigHeartScale.value = withSpring(1.0, { damping: 10, stiffness: 100 });
        });

        // Fade out after a delay (Total visible time: 2s)
        bigHeartOpacity.value = withDelay(1500, withTiming(0, { duration: 500 }));
    };

    const handleLikeInteraction = () => {
        hapticLight();
        const isCurrentlyLiked = post.likedByMe ?? post.isLiked ?? false;
        
        // Only trigger big heart when liking (not unliking)
        if (!isCurrentlyLiked) {
            triggerBigHeartAnimation();
        }

        iconScaleValue.value = withSpring(1.5, { damping: 10, stiffness: 100 }, () => {
            iconScaleValue.value = withSpring(1);
        });
        
        onLike(post.id || post._id || '');
    };

    // Double tap detection
    const lastTap = React.useRef(0);
    const handleImagePress = () => {
        const now = Date.now();
        if (lastTap.current && (now - lastTap.current) < 300) {
            // Only like on double tap if NOT already liked
            const isCurrentlyLiked = post.likedByMe ?? post.isLiked ?? false;
            if (!isCurrentlyLiked) {
                handleLikeInteraction();
            } else {
                // If already liked, still show big heart but don't toggle
                triggerBigHeartAnimation();
            }
        } else {
            lastTap.current = now;
        }
    };

    const handleCommentPress = () => {
        navigation.navigate("PostComments", {
            postId: post.id || post._id,
            postOwnerId: post.userId,
            caption: post.caption,
            userName: post.userName,
            userAvatar: post.userAvatar,
            likesCount: Array.isArray(post.likes) ? post.likes.length : 0,
        });
    };
    
    const handleProfilePress = () => {
        navigation.navigate("UserProfile", { userId: post.userId });
    };

    const formattedRoleLabel = post.userRole === "freelancer" ? "Freelancer" : "Hiring Partner";
    const isLiked = post.likedByMe ?? post.isLiked ?? false;
    const isSaved = post.savedByMe ?? false;
    const postId = post.id || post._id || "";
    const rawLikes = post.likes as any;
    const likesCount = Array.isArray(rawLikes) ? rawLikes.length : (Number(rawLikes) || 0);
    const commentsCount = Array.isArray(post.comments) ? post.comments.length : (Number(post.comments) || 0);

    const authorId = String(post.userId ?? "");
    const myId = user?._id ? String(user._id) : "";
    const showFollow =
        user?.role === "freelancer" &&
        post.userRole === "freelancer" &&
        !!authorId &&
        !!myId &&
        authorId !== myId;

    const handleFollowPress = async () => {
        if (!showFollow || followLoading || !authorId) return;
        hapticLight();
        setFollowLoading(true);
        const next = !following;
        setFollowing(next);
        try {
            if (next) {
                await apiClient(`/follow/${authorId}`, { method: "POST" });
            } else {
                await apiClient(`/follow/${authorId}`, { method: "DELETE" });
            }
            await refreshCurrentUser();
            await onFollowChanged?.();
        } catch (e: unknown) {
            setFollowing(!next);
            const msg = e instanceof Error ? e.message : "Try again.";
            toast.error(msg);
        } finally {
            setFollowLoading(false);
        }
    };

    const handleMorePress = () => {
        const isOwner = myId === authorId;
        const postId = post.id || post._id || "";

        if (isOwner) {
            showActionSheet({
                title: "Post Options",
                description: "What would you like to do with this post?",
                actions: [
                    {
                        label: "Edit post",
                        icon: "edit-2",
                        onPress: () =>
                            navigation.navigate("CreatePost", {
                                post: { _id: postId, caption: post.caption, imageUrl: post.postImage || post.imageUrl },
                            }),
                    },
                    {
                        label: "Delete Post",
                        icon: "trash-2",
                        destructive: true,
                        onPress: () => {
                            showAlert({
                                title: "Delete Post",
                                message:
                                    "Are you sure you want to delete this post? This action cannot be undone.",
                                buttons: [
                                    { text: "Cancel", style: "cancel" },
                                    {
                                        text: "Delete",
                                        style: "destructive",
                                        onPress: async () => {
                                            try {
                                                await deletePost(postId);
                                            } catch (e: unknown) {
                                                const msg =
                                                    e instanceof Error
                                                        ? e.message
                                                        : "Failed to delete post";
                                                toast.error(msg);
                                            }
                                        },
                                    },
                                ],
                            });
                        },
                    },
                ],
            });
        } else {
            showActionSheet({
                title: "Post Options",
                description: "Report this post if it violates our community guidelines.",
                actions: [
                    {
                        label: "Report Post",
                        icon: "flag",
                        onPress: () =>
                            navigation.navigate("Report", {
                                targetId: postId,
                                targetType: "post",
                                targetName: post.userName,
                            }),
                    },
                    {
                        label: "Block User",
                        icon: "user-x",
                        destructive: true,
                        onPress: () =>
                            navigation.navigate("Report", {
                                targetId: post.userId,
                                targetType: "user",
                                targetName: post.userName,
                            }),
                    },
                ],
            });
        }
    };

    // Very tall images are capped at 4:5 and letterboxed (never cropped), like Instagram's portrait limit.
    const frameRatio = imageRatio ? Math.max(imageRatio, 0.8) : 1;
    const isLongCaption = (post.caption?.length ?? 0) > 140;
    const hasImage = !!imageUri;

    const captionBlock = post.caption ? (
        <Text
            style={[hasImage ? styles.captionContent : styles.captionTextOnly, { color: colors.foreground }]}
            numberOfLines={captionExpanded || !isLongCaption ? undefined : hasImage ? 2 : 5}
            onPress={isLongCaption ? () => setCaptionExpanded((v) => !v) : undefined}
        >
            {hasImage ? <Text style={styles.captionUser}>{post.userName} </Text> : null}
            {post.caption}
        </Text>
    ) : null;

    return (
        <View style={[styles.cardSurface, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            {/* Header */}
            <View style={styles.cardHeaderArea}>
                <TouchableOpacity style={styles.userInfoRow} onPress={handleProfilePress} activeOpacity={0.7}>
                    {post.userAvatar ? (
                        <Image source={{ uri: post.userAvatar }} style={styles.profileAvatarImg} />
                    ) : (
                        <View style={[styles.profileAvatarPlaceholder, { backgroundColor: colors.primaryLight }]}>
                            <Text style={[styles.avatarLabel, { color: colors.primary }]}>
                                {post.userName.charAt(0).toUpperCase()}
                            </Text>
                        </View>
                    )}
                    <View style={styles.headerMetaData}>
                        <View style={styles.nameLine}>
                            <Text style={[styles.postAuthorName, { color: colors.foreground }]} numberOfLines={1}>
                                {post.userName}
                            </Text>
                            {showFollow && !following ? (
                                <>
                                    <Text style={[styles.dot, { color: colors.mutedForeground }]}>·</Text>
                                    <TouchableOpacity onPress={handleFollowPress} disabled={followLoading} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}>
                                        {followLoading ? (
                                            <ActivityIndicator size="small" color={colors.primary} />
                                        ) : (
                                            <Text style={[styles.followLink, { color: colors.primary }]}>Follow</Text>
                                        )}
                                    </TouchableOpacity>
                                </>
                            ) : null}
                        </View>
                        <Text style={[styles.postSubline, { color: colors.mutedForeground }]} numberOfLines={1}>
                            {formattedRoleLabel} · {formatRelativeTime(post.createdAt)}{post.editedAt ? " · Edited" : ""}
                        </Text>
                    </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.moreBtn} onPress={handleMorePress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="more-horizontal" size={20} color={colors.foreground} />
                </TouchableOpacity>
            </View>

            {/* Text-only posts read as text first */}
            {!hasImage && captionBlock ? <View style={styles.textOnlyWrap}>{captionBlock}</View> : null}

            {/* Image: full width, original proportions */}
            {hasImage && (
                <TouchableOpacity
                    activeOpacity={1}
                    onPress={handleImagePress}
                    style={[styles.imageContainer, { aspectRatio: frameRatio, backgroundColor: colors.muted }]}
                >
                    <Image source={{ uri: imageUri }} style={styles.postMediaImage} resizeMode="contain" onLoad={handleImageLoad} />
                    <Animated.View style={[styles.bigHeartContainer, bigHeartStyle]} pointerEvents="none">
                        <Ionicons name="heart" size={88} color={colors.white} />
                    </Animated.View>
                </TouchableOpacity>
            )}

            {/* Actions */}
            <View style={styles.postEngagementActions}>
                <View style={styles.actionGroupLeft}>
                    <TouchableOpacity style={styles.actionItemBtn} onPress={handleLikeInteraction} activeOpacity={0.7} accessibilityLabel={isLiked ? "Unlike" : "Like"}>
                        <Animated.View style={heartAnimationStyle}>
                            <Ionicons
                                name={isLiked ? "heart" : "heart-outline"}
                                size={26}
                                color={isLiked ? colors.destructive : colors.foreground}
                            />
                        </Animated.View>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionItemBtn} activeOpacity={0.7} onPress={handleCommentPress} accessibilityLabel="Comment">
                        <Ionicons name="chatbubble-outline" size={23} color={colors.foreground} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionItemBtn} activeOpacity={0.7} onPress={() => setShowShareSheet(true)} accessibilityLabel="Share">
                        <Feather name="send" size={22} color={colors.foreground} />
                    </TouchableOpacity>
                </View>
                <TouchableOpacity
                    style={styles.actionItemBtn}
                    activeOpacity={0.7}
                    onPress={() => onSave?.(postId)}
                    accessibilityLabel={isSaved ? "Remove from saved" : "Save post"}
                >
                    <Ionicons name={isSaved ? "bookmark" : "bookmark-outline"} size={24} color={colors.foreground} />
                </TouchableOpacity>
            </View>

            <View style={styles.captionSection}>
                {likesCount > 0 ? (
                    <Text style={[styles.likesCountText, { color: colors.foreground }]}>
                        {likesCount.toLocaleString()} {likesCount === 1 ? "like" : "likes"}
                    </Text>
                ) : null}

                {hasImage ? captionBlock : null}

                {post.tags && post.tags.length > 0 ? (
                    <Text style={[styles.tagsLine, { color: colors.primary }]} numberOfLines={2}>
                        {/* Very long tags come from older posts where spaces were stripped into one word */}
                        {post.tags.filter((t) => t.length <= 40).map((t) => `#${t}`).join(" ")}
                    </Text>
                ) : null}

                {commentsCount > 0 ? (
                    <TouchableOpacity style={styles.viewCommentsBtn} onPress={handleCommentPress}>
                        <Text style={[styles.viewCommentsText, { color: colors.mutedForeground }]}>
                            {commentsCount === 1 ? "View 1 comment" : `View all ${commentsCount} comments`}
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </View>

            {/* Share Bottom Sheet */}
            <ShareBottomSheet
                visible={showShareSheet}
                onClose={() => setShowShareSheet(false)}
                postImageUrl={post.postImage || post.imageUrl}
                postCaption={post.caption}
                postUserName={post.userName}
                postId={post.id || post._id}
            />
        </View>
    );
}


export const PostCard = React.memo(PostCardInner);

/** Remembers image shapes across scrolls so cards keep their height when re-mounted. */
const imageRatioCache = new Map<string, number>();

const styles = StyleSheet.create({
    cardSurface: {
        paddingBottom: 14,
        marginBottom: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    cardHeaderArea: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    userInfoRow: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minWidth: 0,
    },
    profileAvatarPlaceholder: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
    },
    profileAvatarImg: { width: 36, height: 36, borderRadius: 18 },
    avatarLabel: { fontSize: 15, fontWeight: "700" },
    headerMetaData: { flex: 1, minWidth: 0 },
    nameLine: { flexDirection: "row", alignItems: "center", gap: 5 },
    postAuthorName: { fontSize: 14, fontWeight: "700", flexShrink: 1 },
    dot: { fontSize: 14, fontWeight: "700" },
    followLink: { fontSize: 14, fontWeight: "700" },
    postSubline: { fontSize: 12, marginTop: 1 },
    moreBtn: { padding: 4 },

    textOnlyWrap: { paddingHorizontal: 14, paddingBottom: 4 },
    captionTextOnly: { fontSize: 16, lineHeight: 23 },

    imageContainer: { width: "100%" },
    postMediaImage: { width: "100%", height: "100%" },
    bigHeartContainer: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
    },

    postEngagementActions: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 4,
        paddingTop: 2,
    },
    actionGroupLeft: { flexDirection: "row", alignItems: "center" },
    actionItemBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },

    captionSection: { paddingHorizontal: 14, gap: 4 },
    likesCountText: { fontSize: 14, fontWeight: "700" },
    captionContent: { fontSize: 14, lineHeight: 20 },
    captionUser: { fontWeight: "700" },
    tagsLine: { fontSize: 14, lineHeight: 20 },
    viewCommentsBtn: { marginTop: 2 },
    viewCommentsText: { fontSize: 14 },
});
