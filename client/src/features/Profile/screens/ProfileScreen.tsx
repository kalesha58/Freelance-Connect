import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    StatusBar,
    Dimensions,
    Modal,
    Alert,
    ActivityIndicator,
    RefreshControl,
    Linking,
    ImageBackground,
    Share,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
const MCI = MaterialCommunityIcons;

import { IPost, PostCard } from "@/components/PostCard/PostCard";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useColors } from "@/hooks/useColors";
import { COLORS_LIGHT, ColorsType } from "@/theme/colors";
import { Fonts } from "@/theme";
import { ProfileHighlights } from "@/components/ProfileHighlights";
import { PostCardSkeleton } from "@/components/SkeletonLoader";
import CustomActionSheet from "@/components/CustomActionSheet";
import { useApp } from "@/context/AppContext";
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { uploadImage, apiClient } from "@/utils/apiClient";
import { formatNumber, formatCurrency } from "@/utils/formatters";
import { normalizeHttpUrl } from "@/utils/urlHelpers";
import { openPdfViewer } from "@/navigation/openPdfViewer";
import { VerifyEmailBanner } from "@/components/VerifyEmailBanner";
const { width } = Dimensions.get('window');

const COVER_HEIGHT = 180;

// --- Social Link Helpers ---
const SOCIAL_PLATFORM_META: Record<string, { icon: string; iconSet: 'feather' | 'ionicons' | 'mci'; color: string; label: string }> = {
    github: { icon: 'logo-github', iconSet: 'ionicons', color: '#333', label: 'GitHub' },
    linkedin: { icon: 'logo-linkedin', iconSet: 'ionicons', color: '#0A66C2', label: 'LinkedIn' },
    twitter: { icon: 'logo-twitter', iconSet: 'ionicons', color: '#1DA1F2', label: 'Twitter' },
    instagram: { icon: 'logo-instagram', iconSet: 'ionicons', color: '#E4405F', label: 'Instagram' },
    website: { icon: 'globe', iconSet: 'feather', color: COLORS_LIGHT.primary, label: 'Website' },
    youtube: { icon: 'logo-youtube', iconSet: 'ionicons', color: '#FF0000', label: 'YouTube' },
    dribbble: { icon: 'dribbble', iconSet: 'feather', color: '#EA4C89', label: 'Dribbble' },
    behance: { icon: 'color-palette-outline', iconSet: 'ionicons', color: '#1769FF', label: 'Behance' },
};

function SocialIcon({ platform, size = 20, color }: { platform: string; size?: number; color?: string }) {
    const meta = SOCIAL_PLATFORM_META[platform] || SOCIAL_PLATFORM_META.website;
    const c = color || meta.color;
    if (meta.iconSet === 'ionicons') return <Ionicons name={meta.icon as any} size={size} color={c} />;
    if (meta.iconSet === 'mci') return <MCI name={meta.icon as any} size={size} color={c} />;
    return <Feather name={meta.icon as any} size={size} color={c} />;
}

// --- Account Age Helper ---
function getAccountAge(createdAt?: string): string {
    if (!createdAt) return "New";
    const created = new Date(createdAt);
    const now = new Date();
    const diffMs = now.getTime() - created.getTime();
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (days < 1) return "Today";
    if (days < 30) return `${days}d`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months}mo`;
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    if (remainingMonths === 0) return `${years}y`;
    return `${years}y ${remainingMonths}mo`;
}

// --- Achievements Helper ---
interface Achievement {
    id: string;
    icon: string;
    iconSet: 'ionicons' | 'feather' | 'mci';
    label: string;
    color: string;
}

function getAchievements(user: any, postCount: number, colors: ColorsType): Achievement[] {
    const achievements: Achievement[] = [];
    if (user?.isProfileComplete) {
        achievements.push({ id: 'profile', icon: 'checkmark-circle', iconSet: 'ionicons', label: 'Profile Complete', color: colors.success });
    }
    if (user?.isVerified) {
        achievements.push({ id: 'verified', icon: 'shield-checkmark', iconSet: 'ionicons', label: 'Verified', color: colors.primary });
    }
    if (postCount > 0) {
        achievements.push({ id: 'first_post', icon: 'create-outline', iconSet: 'ionicons', label: 'First Post', color: colors.warning });
    }
    if ((user?.projectsCompleted || 0) >= 5) {
        achievements.push({ id: 'projects5', icon: 'trophy', iconSet: 'ionicons', label: '5+ Projects', color: colors.purpleAccent });
    }
    if ((user?.followers || 0) >= 10) {
        achievements.push({ id: 'followers10', icon: 'people', iconSet: 'ionicons', label: '10+ Followers', color: colors.primary });
    }
    return achievements;
}


/**
 * ProfileScreen manages the user's professional profile, skills, and portfolio.
 */
type ProfileRouteProp = RouteProp<{ Profile: { id?: string } }, 'Profile'>;

export default function ProfileScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<ProfileRouteProp>();
    const { id: targetUserId } = route.params || {};

    const { user: currentUser, signOut, posts: allPosts, updateProfile, isLoading, refreshCurrentUser, savedPostIds } = useApp();
    const [targetUser, setTargetUser] = useState<any>(null);
    const [loading, setLoading] = useState(!!targetUserId);
    const [isUploading, setIsUploading] = useState(false);
    const [isCoverUploading, setIsCoverUploading] = useState(false);
    const [isAvatarSheetVisible, setIsAvatarSheetVisible] = useState(false);
    const [isCoverSheetVisible, setIsCoverSheetVisible] = useState(false);
    const [listRefreshing, setListRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState<'posts' | 'about'>('posts');
    const [bioExpanded, setBioExpanded] = useState(false);
    const [profileViews, setProfileViews] = useState<{ last7Days: number } | null>(null);

    // If viewing own profile, use currentUser, else use targetUser
    const isOwnProfile = !targetUserId || targetUserId === currentUser?._id;
    const user = isOwnProfile ? currentUser : (targetUser || currentUser);

    const onPullRefresh = useCallback(async () => {
        if (!isOwnProfile) return;
        setListRefreshing(true);
        try {
            await refreshCurrentUser();
        } finally {
            setListRefreshing(false);
        }
    }, [isOwnProfile, refreshCurrentUser]);

    useEffect(() => {
        if (targetUserId && targetUserId !== currentUser?._id) {
            loadTargetUser();
        }
    }, [targetUserId]);

    const loadTargetUser = async () => {
        setLoading(true);
        try {
            const data = await apiClient(`/profile/${targetUserId}`);
            setTargetUser(data);
        } catch (error) {
            console.error("Load Target User Error:", error);
        } finally {
            setLoading(false);
        }
    };

    const [selectedPost, setSelectedPost] = useState<any>(null);
    const [isSheetVisible, setIsSheetVisible] = useState(false);

    const openPostDetail = (post: any) => {
        // Map local post data to full IPost format for PostCard
        const fullPost = {
            id: post._id,
            userName: user?.name || "User",
            userRole: user?.role || "freelancer",
            userAvatar: user?.avatar || user?.profilePic,
            caption: post.caption || post.label || "",
            postImage: post.imageUrl || post.image,
            likes: post.likes || 0,
            comments: post.comments || 0,
            isLiked: false,
            createdAt: post.createdAt || "Recently",
            tags: post.tags || []
        };
        setSelectedPost(fullPost);
        setIsSheetVisible(true);
    };

    const handleUpdateAvatar = async () => {
        setIsAvatarSheetVisible(true);
    };

    const handleUpdateCover = () => {
        setIsCoverSheetVisible(true);
    };

    const pickImage = async (useCamera: boolean) => {
        const options: any = {
            mediaType: 'photo',
            quality: 0.5,
            maxWidth: 1000,
            maxHeight: 1000,
        };

        try {
            const result = useCamera ? await launchCamera(options) : await launchImageLibrary(options);
            if (result.didCancel) return;
            if (result.errorCode) {
                Alert.alert(
                    useCamera ? 'Camera unavailable' : 'Photos unavailable',
                    result.errorMessage ||
                        'Please allow camera and photo access in Settings, then try again.',
                );
                return;
            }
            if (!result.assets || result.assets.length === 0) return;

            const imageUri = result.assets[0].uri;
            if (!imageUri) return;

            setIsUploading(true);
            const uploadResult = await uploadImage(imageUri);
            
            // Update profile with both fields to ensure compatibility
            await updateProfile({ 
                profilePic: uploadResult.url, 
                avatar: uploadResult.url 
            });

            Alert.alert("Success", "Profile picture updated successfully!");
        } catch (error: any) {
            console.error("Update Avatar Error:", error);
            Alert.alert("Error", error.message || "Failed to update profile picture");
        } finally {
            setIsUploading(false);
        }
    };

    const pickCoverImage = async (useCamera: boolean) => {
        const options: any = {
            mediaType: 'photo',
            quality: 0.7,
            maxWidth: 1600,
            maxHeight: 600,
        };

        try {
            const result = useCamera ? await launchCamera(options) : await launchImageLibrary(options);
            if (result.didCancel) return;
            if (result.errorCode) {
                Alert.alert(
                    useCamera ? 'Camera unavailable' : 'Photos unavailable',
                    result.errorMessage ||
                        'Please allow camera and photo access in Settings, then try again.',
                );
                return;
            }
            if (!result.assets || result.assets.length === 0) return;

            const imageUri = result.assets[0].uri;
            if (!imageUri) return;

            setIsCoverUploading(true);
            const uploadResult = await uploadImage(imageUri);
            await updateProfile({ coverPhoto: uploadResult.url });
            Alert.alert("Success", "Cover photo updated!");
        } catch (error: any) {
            console.error("Update Cover Error:", error);
            Alert.alert("Error", error.message || "Failed to update cover photo");
        } finally {
            setIsCoverUploading(false);
        }
    };

    const userPosts = user ? allPosts.filter(p => p.userId === user._id) : [];

    // Achievements
    const achievements = useMemo(() => getAchievements(user, userPosts.length, colors), [user, userPosts.length, colors]);

    const handlePostLongPress = (postId: string) => {
        // Mocking the delete/hide functionality
        Platform.OS === "android" || Platform.OS === "ios"
            ? console.log(`Post actions for ${postId}`)
            : null;

        // Simple filter to simulate deletion (stubbed for now as we use context)
        console.log(`Deleting ${postId}`);
    };

    const profileStrength = useMemo(() => {
        const checks: [boolean, string][] = [
            [!!(user?.avatar || user?.profilePic), "A photo"],
            [!!user?.tagline, "A headline"],
            [!!user?.bio, "An about section"],
            [!!user?.location, "A location"],
            [!!user?.coverPhoto, "A cover photo"],
            ...(user?.role === "freelancer"
                ? ([[!!(user?.skills && user.skills.length > 0), "Skills"], [!!(user?.socialLinks && user.socialLinks.length > 0), "A portfolio link"]] as [boolean, string][])
                : // Hiring partners: what freelancers look for before applying
                ([[!!user?.companyName, "Your company name"], [!!user?.industry, "Your industry"], [!!user?.companyWebsite, "A company website"]] as [boolean, string][])),
        ];
        const done = checks.filter(([ok]) => ok).length;
        return {
            percent: Math.round((done / checks.length) * 100),
            missing: checks.filter(([ok]) => !ok).map(([, label]) => label),
        };
    }, [user]);

    useEffect(() => {
        if (!isOwnProfile || !currentUser?._id) return;
        apiClient("/profile/me/views").then(setProfileViews).catch(() => undefined);
    }, [isOwnProfile, currentUser?._id]);

    const handleShareProfile = () => {
        if (!user) return;
        Share.share({
            message: `${user.name}${user.tagline ? ` – ${user.tagline}` : ""} on Kaam Hub Connect`,
        }).catch(() => undefined);
    };

    const statusBarInset =
        Platform.OS === "android"
            ? Math.max(insets.top, StatusBar.currentHeight ?? 0)
            : insets.top;
    const isHiringRole = user?.role === "hiring" || user?.role === "requester";

    if (!user) {
        return (
            <View style={[styles.emptyView, { backgroundColor: colors.background }]}>
                <Ionicons name="person-circle-outline" size={80} color={colors.mutedForeground} />
                <Text style={[styles.loginPrompt, { color: colors.foreground }]}>Sign in to view your profile</Text>
                <TouchableOpacity
                    style={[styles.loginBtn, { backgroundColor: colors.buttonPrimary }]}
                    onPress={() => navigation.navigate("Login")}
                >
                    <Text style={[styles.loginBtnLabel, { color: colors.onButtonPrimary }]}>Sign In</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const roleAccentColor = user.role === "freelancer" ? colors.primary : colors.purpleAccent;
    const roleName = user.role === "freelancer" ? "Freelancer" : "Hiring Partner";
    // Only show the back header when viewing another user's profile (not own profile tab)
    const showStackHeader = !isOwnProfile;

    const handleOpenSocialLink = (url: string) => {
        const normalized = normalizeHttpUrl(url);
        if (normalized) {
            navigation.navigate("WebContent", { url: normalized, title: "Social Link" });
        }
    };

    return (
        <View style={[styles.mainContainer, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={colors.background === "#F5F7FA" ? "dark-content" : "light-content"} backgroundColor={colors.card} />
            <View style={[styles.liTopBar, { paddingTop: statusBarInset + 4, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                {navigation.canGoBack() ? (
                    <TouchableOpacity
                        style={styles.liTopBarBtn}
                        onPress={() => navigation.goBack()}
                        accessibilityLabel="Go back"
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Feather name="chevron-left" size={28} color={colors.foreground} />
                    </TouchableOpacity>
                ) : (
                    <View style={styles.liTopBarBtn} />
                )}
                <Text style={[styles.liTopBarTitle, { color: colors.foreground }]} numberOfLines={1}>
                    {user.name}
                </Text>
                <TouchableOpacity
                    style={styles.liTopBarBtn}
                    onPress={handleShareProfile}
                    accessibilityLabel="Share profile"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="share" size={20} color={colors.foreground} />
                </TouchableOpacity>
            </View>
            <ScrollView
                style={styles.mainView}
                contentContainerStyle={[
                    styles.scrollContentLayout,
                    { paddingBottom: 100 + insets.bottom }
                ]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    isOwnProfile ? (
                        <RefreshControl refreshing={listRefreshing} onRefresh={onPullRefresh} tintColor={colors.primary} />
                    ) : undefined
                }
            >
                {/* ===== COVER ===== */}
                <View style={styles.liCoverWrap}>
                    {user.coverPhoto ? (
                        <Image source={{ uri: user.coverPhoto }} style={styles.liCover} resizeMode="cover" />
                    ) : (
                        <View style={[styles.liCover, { backgroundColor: colors.primaryLight }]} />
                    )}
                    {isOwnProfile && (
                        <TouchableOpacity
                            style={[styles.liCoverBtn, styles.liCoverBtnBottomRight, { backgroundColor: colors.card }]}
                            onPress={handleUpdateCover}
                            disabled={isCoverUploading}
                            accessibilityLabel="Change cover photo"
                        >
                            {isCoverUploading ? (
                                <ActivityIndicator size="small" color={colors.primary} />
                            ) : (
                                <Feather name="camera" size={16} color={colors.primary} />
                            )}
                        </TouchableOpacity>
                    )}
                </View>

                {/* ===== INTRO CARD ===== */}
                <View style={[styles.liIntro, { backgroundColor: colors.card }]}>
                    <View style={styles.liAvatarRow}>
                        <TouchableOpacity
                            activeOpacity={isOwnProfile ? 0.8 : 1}
                            onPress={isOwnProfile ? handleUpdateAvatar : undefined}
                            disabled={isUploading}
                            style={[styles.liAvatarRing, { backgroundColor: colors.card }]}
                            accessibilityLabel={isOwnProfile ? "Change profile photo" : undefined}
                        >
                            {isUploading ? (
                                <View style={[styles.liAvatar, styles.liCenter, { backgroundColor: colors.muted }]}>
                                    <ActivityIndicator color={colors.primary} />
                                </View>
                            ) : user.avatar || user.profilePic ? (
                                <Image source={{ uri: user.avatar || user.profilePic }} style={styles.liAvatar} />
                            ) : (
                                <View style={[styles.liAvatar, styles.liCenter, { backgroundColor: colors.primaryLight }]}>
                                    <Text style={[styles.liAvatarInitial, { color: colors.primary }]}>{user.name.charAt(0).toUpperCase()}</Text>
                                </View>
                            )}
                            {isOwnProfile && !isUploading ? (
                                <View style={[styles.liAvatarPlus, { backgroundColor: colors.primary, borderColor: colors.card }]}>
                                    <Feather name="plus" size={14} color={colors.onButtonPrimary} />
                                </View>
                            ) : null}
                        </TouchableOpacity>
                        <View style={styles.flexFill} />
                        {isOwnProfile ? (
                            <TouchableOpacity
                                style={styles.liPencil}
                                onPress={() => navigation.navigate("EditProfile")}
                                accessibilityLabel="Edit intro"
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                <Feather name="edit-2" size={20} color={colors.mutedForeground} />
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    <View style={styles.liNameRow}>
                        <Text style={[styles.liName, { color: colors.foreground }]}>{user.name}</Text>
                        <VerifiedBadge isVerified={user.isVerified} size={18} style={styles.verifiedBadge} />
                    </View>
                    {user.username ? (
                        <Text style={[styles.liHandle, { color: colors.mutedForeground }]}>@{user.username}</Text>
                    ) : null}

                    {user.tagline ? (
                        <Text style={[styles.liHeadline, { color: colors.foreground }]}>{user.tagline}</Text>
                    ) : isOwnProfile ? (
                        <TouchableOpacity onPress={() => navigation.navigate("EditProfile")}>
                            <Text style={[styles.liHeadline, { color: colors.primary }]}>Add a headline</Text>
                        </TouchableOpacity>
                    ) : null}

                    {isHiringRole && (user.companyName || user.industry) ? (
                        <Text style={[styles.liMeta, { color: colors.foreground }]}>
                            {[user.companyName, user.industry].filter(Boolean).join(" · ")}
                        </Text>
                    ) : null}

                    <Text style={[styles.liMeta, { color: colors.mutedForeground }]}>
                        {[roleName, user.location, `Joined ${getAccountAge(user.createdAt)} ago`.replace("Joined New ago", "New member").replace("Joined Today ago", "Joined today")].filter(Boolean).join(" · ")}
                    </Text>

                    <TouchableOpacity
                        style={styles.liFollowersLine}
                        onPress={() => navigation.navigate("FollowList", { mode: "followers" })}
                    >
                        <Text style={[styles.liFollowersText, { color: colors.primary }]}>
                            {formatNumber(user.followers || 0)} {(user.followers || 0) === 1 ? "follower" : "followers"}
                        </Text>
                        {user.role === "freelancer" ? (
                            <Text style={[styles.liFollowersText, { color: colors.mutedForeground }]}>
                                {"  ·  "}{formatNumber(user.projectsCompleted || 0)} completed
                            </Text>
                        ) : null}
                    </TouchableOpacity>

                    {/* Actions */}
                    <View style={styles.liActions}>
                        {isOwnProfile ? (
                            <>
                                <TouchableOpacity
                                    style={[styles.liBtn, { backgroundColor: colors.buttonPrimary, borderColor: colors.buttonPrimary }]}
                                    onPress={() => navigation.navigate("EditProfile")}
                                >
                                    <Text style={[styles.liBtnText, { color: colors.onButtonPrimary }]}>Edit profile</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.liBtn, { borderColor: colors.primary }]}
                                    onPress={handleShareProfile}
                                >
                                    <Text style={[styles.liBtnText, { color: colors.primary }]}>Share profile</Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <>
                                <TouchableOpacity
                                    style={[styles.liBtn, { backgroundColor: colors.buttonPrimary, borderColor: colors.buttonPrimary }]}
                                    onPress={() =>
                                        navigation.navigate("Chat", {
                                            participantId: user._id,
                                            participantName: user.name,
                                            participantAvatar: user.avatar || user.profilePic,
                                        })
                                    }
                                >
                                    <Feather name="send" size={15} color={colors.onButtonPrimary} />
                                    <Text style={[styles.liBtnText, { color: colors.onButtonPrimary }]}>Message</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.liBtn, { borderColor: colors.primary }]} onPress={handleShareProfile}>
                                    <Text style={[styles.liBtnText, { color: colors.primary }]}>Share</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </View>

                {isOwnProfile ? <VerifyEmailBanner /> : null}

                {/* ===== PROFILE VIEWS (own profile) ===== */}
                {isOwnProfile && profileViews ? (
                    <TouchableOpacity
                        style={[styles.liViewsRow, { backgroundColor: colors.card }]}
                        activeOpacity={0.6}
                        onPress={() => navigation.navigate("ProfileViewers")}
                    >
                        <Feather name="eye" size={20} color={colors.foreground} />
                        <View style={styles.flexFill}>
                            <Text style={[styles.liViewsTitle, { color: colors.foreground }]}>
                                {profileViews.last7Days} profile {profileViews.last7Days === 1 ? "view" : "views"}
                            </Text>
                            <Text style={[styles.liViewsSub, { color: colors.mutedForeground }]}>Past 7 days · see who viewed you</Text>
                        </View>
                        <Feather name="chevron-right" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                ) : null}

                {/* ===== PROFILE STRENGTH (own profile, until complete) ===== */}
                {isOwnProfile && profileStrength.missing.length > 0 ? (
                    <View style={[styles.liCard, { backgroundColor: colors.card }]}>
                        <View style={styles.liCardHeadRow}>
                            <Text style={[styles.liCardTitle, { color: colors.foreground }]}>Profile strength</Text>
                            <Text style={[styles.liStrengthPct, { color: colors.primary }]}>{profileStrength.percent}%</Text>
                        </View>
                        <View style={[styles.liBarTrack, { backgroundColor: colors.muted }]}>
                            <View style={[styles.liBarFill, { width: `${profileStrength.percent}%`, backgroundColor: colors.primary }]} />
                        </View>
                        <Text style={[styles.liCardBody, { color: colors.mutedForeground }]}>
                            Profiles with {profileStrength.missing.slice(0, 2).join(" and ").toLowerCase()} {isHiringRole ? "get more and better applications." : "get noticed more by clients."}
                        </Text>
                        <TouchableOpacity
                            style={[styles.liBtnSmall, { borderColor: colors.border }]}
                            onPress={() => navigation.navigate("EditProfile")}
                        >
                            <Feather name="plus" size={14} color={colors.foreground} />
                            <Text style={[styles.liBtnSmallText, { color: colors.foreground }]}>Add {profileStrength.missing[0].toLowerCase()}</Text>
                        </TouchableOpacity>
                    </View>
                ) : null}

                {/* ===== HIRING ACTIVITY + REVIEWS ===== */}
                <ProfileHighlights
                    userId={String(user._id)}
                    isHiring={isHiringRole}
                    onSeeAllReviews={isOwnProfile ? () => navigation.navigate("Ratings") : undefined}
                />

                {/* ===== AT A GLANCE ===== */}
                {user.role === "freelancer" ? (
                    <View style={[styles.liCard, { backgroundColor: colors.card }]}>
                        <Text style={[styles.liCardTitle, { color: colors.foreground }]}>At a glance</Text>
                        <View style={styles.liGlanceRow}>
                            {[
                                { icon: "check-circle", value: formatNumber(user.projectsCompleted || 0), label: "Projects done" },
                                { icon: "image", value: formatNumber(userPosts.length), label: "Posts" },
                                ...(isOwnProfile
                                    ? [{ icon: "trending-up", value: formatCurrency(user.earnings || 0), label: "Earned" }]
                                    : [{ icon: "award", value: String(achievements.length), label: "Badges" }]),
                            ].map((stat) => (
                                <View key={stat.label} style={[styles.liGlanceCell, { backgroundColor: colors.muted }]}>
                                    <Feather name={stat.icon as any} size={16} color={colors.primary} />
                                    <Text style={[styles.liGlanceValue, { color: colors.foreground }]}>{stat.value}</Text>
                                    <Text style={[styles.liGlanceLabel, { color: colors.mutedForeground }]}>{stat.label}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                ) : null}

                {/* ===== ABOUT (bio + links) ===== */}
                {user.bio || isOwnProfile || (user.socialLinks && user.socialLinks.length > 0) ? (
                    <View style={[styles.liCard, { backgroundColor: colors.card }]}>
                        <View style={styles.liCardHeadRow}>
                            <Text style={[styles.liCardTitle, { color: colors.foreground }]}>About</Text>
                            {isOwnProfile ? (
                                <TouchableOpacity onPress={() => navigation.navigate("EditProfile")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    <Feather name="edit-2" size={18} color={colors.mutedForeground} />
                                </TouchableOpacity>
                            ) : null}
                        </View>
                        {user.bio ? (
                            <Text
                                style={[styles.liBio, { color: colors.foreground }]}
                                numberOfLines={bioExpanded ? undefined : 4}
                                onPress={() => setBioExpanded((v) => !v)}
                            >
                                {user.bio}
                            </Text>
                        ) : (
                            <Text style={[styles.liCardBody, { color: colors.mutedForeground }]}>
                                {isOwnProfile ? "Write a few lines about what you do and who you work with." : "No bio yet."}
                            </Text>
                        )}

                        {user.socialLinks && user.socialLinks.length > 0 ? (
                            <View style={styles.liLinksRow}>
                                {user.socialLinks.map((link: { platform: string; url: string }, idx: number) => (
                                    <TouchableOpacity
                                        key={`social-${idx}`}
                                        style={[styles.liLinkChip, { borderColor: colors.border }]}
                                        onPress={() => handleOpenSocialLink(link.url)}
                                    >
                                        <SocialIcon platform={link.platform} size={16} />
                                        <Text style={[styles.liLinkChipText, { color: colors.foreground }]}>
                                            {SOCIAL_PLATFORM_META[link.platform]?.label || "Link"}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        ) : isOwnProfile && user.role === "freelancer" ? (
                            <TouchableOpacity style={styles.liInlineLink} onPress={() => navigation.navigate("EditProfile")}>
                                <Feather name="link" size={14} color={colors.primary} />
                                <Text style={[styles.liInlineLinkText, { color: colors.primary }]}>Add your website or portfolio</Text>
                            </TouchableOpacity>
                        ) : null}
                        {isOwnProfile && user.role === "freelancer" ? (
                            <TouchableOpacity style={styles.liInlineLink} onPress={() => navigation.navigate("PortfolioEditor")}>
                                <Feather name="grid" size={14} color={colors.primary} />
                                <Text style={[styles.liInlineLinkText, { color: colors.primary }]}>
                                    {(user.portfolioItems?.length ?? 0) > 0 ? "Manage portfolio projects" : "Add portfolio projects"}
                                </Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>
                ) : null}

                {/* ===== TABS: Posts | About ===== */}
                <View style={[styles.tabBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <TouchableOpacity
                        style={[styles.tabItem, activeTab === 'posts' && { borderBottomColor: colors.primary }]}
                        onPress={() => setActiveTab('posts')}
                    >
                        <Text style={[
                            styles.tabItemText,
                            { color: activeTab === 'posts' ? colors.primary : colors.mutedForeground }
                        ]}>Posts</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tabItem, activeTab === 'about' && { borderBottomColor: colors.primary }]}
                        onPress={() => setActiveTab('about')}
                    >
                        <Text style={[
                            styles.tabItemText,
                            { color: activeTab === 'about' ? colors.primary : colors.mutedForeground }
                        ]}>About</Text>
                    </TouchableOpacity>
                </View>

                {/* ===== TAB CONTENT ===== */}
                {activeTab === 'posts' ? (
                    <View style={styles.tabContent}>
                        {/* Saved Posts Row (own profile only) */}
                        {isOwnProfile && (
                            <TouchableOpacity
                                style={[styles.sectionCard, styles.savedPostsRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                                activeOpacity={0.85}
                                onPress={() => navigation.navigate("SavedPosts")}
                            >
                                <View style={[styles.savedPostsIconWrap, { backgroundColor: colors.primary + "15" }]}>
                                    <Ionicons name="bookmark-outline" size={22} color={colors.primary} />
                                </View>
                                <View style={styles.savedPostsTextWrap}>
                                    <Text style={[styles.savedPostsTitle, { color: colors.foreground }]}>Saved posts</Text>
                                    <Text style={[styles.savedPostsSubtitle, { color: colors.mutedForeground }]}>
                                        {savedPostIds.length === 0
                                            ? "Bookmark posts from Community to see them here"
                                            : `${savedPostIds.length} saved ${savedPostIds.length === 1 ? "post" : "posts"}`}
                                    </Text>
                                </View>
                                <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
                            </TouchableOpacity>
                        )}

                        {/* Post Grid */}
                        {userPosts.length === 0 ? (
                            <View style={styles.emptyGridState}>
                                <Feather name="image" size={48} color={colors.mutedForeground} />
                                <Text style={[styles.emptyGridText, { color: colors.mutedForeground }]}>No posts yet</Text>
                                {isOwnProfile && (
                                    <TouchableOpacity 
                                        style={[styles.addPostBtn, { backgroundColor: colors.headerBackground || colors.primary }]}
                                        onPress={() => navigation.navigate("CreatePost")}
                                    >
                                        <Text style={[styles.addPostBtnLabel, { color: "#fff" }]}>Create First Post</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : (
                            <View style={styles.postsGrid}>
                                {userPosts.map((post) => (
                                    <TouchableOpacity
                                        key={post._id}
                                        style={styles.postGridItem}
                                        activeOpacity={0.8}
                                        onPress={() => openPostDetail(post)}
                                        onLongPress={() => handlePostLongPress(post._id)}
                                    >
                                        {post.imageUrl ? (
                                            <Image source={{ uri: post.imageUrl }} style={styles.postGridImage} />
                                        ) : (
                                            <View style={[styles.postGridImage, styles.postGridTextTile, { backgroundColor: colors.primaryLight }]}>
                                                <Text style={[styles.postGridTextTileText, { color: colors.foreground }]} numberOfLines={5}>
                                                    {post.caption}
                                                </Text>
                                            </View>
                                        )}
                                        {(post.likes || []).length > 0 && (
                                            <View style={styles.postGridStats}>
                                                <View style={styles.postGridStatItem}>
                                                    <Ionicons name="heart" size={10} color="#fff" />
                                                    <Text style={styles.postGridStatText}>{(post.likes || []).length}</Text>
                                                </View>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>
                ) : (
                    /* ===== ABOUT TAB ===== */
                    <View style={styles.tabContent}>
                        {/* Company Details (Hiring/Requester Only) */}
                        {(user.role === "hiring" || user.role === "requester") && (
                            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.sectionHeader, { color: colors.foreground, marginBottom: 12 }]}>Company Details</Text>
                                <View style={{ gap: 12 }}>
                                    <View style={styles.socialLinkDetailRow}>
                                        <View style={[styles.socialLinkDetailIcon, { backgroundColor: colors.primary + '15' }]}>
                                            <Feather name="briefcase" size={18} color={colors.primary} />
                                        </View>
                                        <View style={styles.socialLinkDetailInfo}>
                                            <Text style={[styles.socialLinkDetailLabel, { color: colors.foreground }]}>Company Name</Text>
                                            <Text style={[styles.socialLinkDetailUrl, { color: colors.mutedForeground }]}>
                                                {user.companyName || "Independent Hirer"}
                                            </Text>
                                        </View>
                                    </View>

                                    {user.companyWebsite ? (
                                        <TouchableOpacity
                                            style={styles.socialLinkDetailRow}
                                            onPress={() => {
                                                const url = normalizeHttpUrl(user.companyWebsite);
                                                if (url) Linking.openURL(url).catch(err => console.error("Couldn't open URL", err));
                                            }}
                                        >
                                            <View style={[styles.socialLinkDetailIcon, { backgroundColor: colors.primary + '15' }]}>
                                                <Feather name="globe" size={18} color={colors.primary} />
                                            </View>
                                            <View style={styles.socialLinkDetailInfo}>
                                                <Text style={[styles.socialLinkDetailLabel, { color: colors.foreground }]}>Company Website</Text>
                                                <Text style={[styles.socialLinkDetailUrl, { color: colors.primary }]} numberOfLines={1}>
                                                    {user.companyWebsite}
                                                </Text>
                                            </View>
                                            <Feather name="external-link" size={16} color={colors.mutedForeground} />
                                        </TouchableOpacity>
                                    ) : (
                                        <View style={styles.socialLinkDetailRow}>
                                            <View style={[styles.socialLinkDetailIcon, { backgroundColor: colors.primary + '15' }]}>
                                                <Feather name="globe" size={18} color={colors.primary} />
                                            </View>
                                            <View style={styles.socialLinkDetailInfo}>
                                                <Text style={[styles.socialLinkDetailLabel, { color: colors.foreground }]}>Company Website</Text>
                                                <Text style={[styles.socialLinkDetailUrl, { color: colors.mutedForeground }]}>
                                                    Not specified
                                                </Text>
                                            </View>
                                        </View>
                                    )}

                                    <View style={styles.socialLinkDetailRow}>
                                        <View style={[styles.socialLinkDetailIcon, { backgroundColor: colors.primary + '15' }]}>
                                            <Feather name="activity" size={18} color={colors.primary} />
                                        </View>
                                        <View style={styles.socialLinkDetailInfo}>
                                            <Text style={[styles.socialLinkDetailLabel, { color: colors.foreground }]}>Industry</Text>
                                            <Text style={[styles.socialLinkDetailUrl, { color: colors.mutedForeground }]}>
                                                {user.industry || "Not specified"}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            </View>
                        )}

                        {/* Services Section */}
                        {user.role === "freelancer" && user.services && user.services.length > 0 && (
                            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.sectionHeader, { color: colors.foreground }]}>Services</Text>
                                <View style={styles.servicesGrid}>
                                    {user.services.map((service: string, idx: number) => (
                                        <View key={idx} style={[styles.serviceBadge, { backgroundColor: colors.primary + "15" }]}>
                                            <Text style={[styles.serviceBadgeText, { color: colors.primary }]}>{service}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        )}

                        {/* Resume Section */}
                        {user.role === "freelancer" && !!(user.resumeUrl?.trim() || isOwnProfile) && (
                            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <View style={styles.experienceHeaderRow}>
                                    <Text style={[styles.sectionHeader, { color: colors.foreground }]}>Resume</Text>
                                </View>
                                {user.resumeUrl?.trim() ? (
                                    <TouchableOpacity
                                        style={styles.fileRow}
                                        activeOpacity={0.6}
                                        onPress={() => {
                                            openPdfViewer(navigation, {
                                                url: user.resumeUrl!.trim(),
                                                publicId: user.resumePublicId,
                                                fileName: user.resumeFileName,
                                                title: "Resume",
                                            });
                                        }}
                                    >
                                        <View style={[styles.fileIcon, { backgroundColor: colors.primaryLight }]}>
                                            <Feather name="file-text" size={22} color={colors.primary} />
                                        </View>
                                        <View style={styles.flexFill}>
                                            <Text style={[styles.fileName, { color: colors.foreground }]} numberOfLines={1} ellipsizeMode="middle">
                                                {user.resumeFileName?.trim() || "Resume"}
                                            </Text>
                                            <Text style={[styles.fileMeta, { color: colors.mutedForeground }]}>PDF · Tap to open</Text>
                                        </View>
                                        <Feather name="chevron-right" size={20} color={colors.textTertiary} />
                                    </TouchableOpacity>
                                ) : (
                                    <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>
                                        Upload a PDF resume from Edit Profile.
                                    </Text>
                                )}
                            </View>
                        )}

                        {/* Professional Portfolio URL */}
                        {user.role === "freelancer" && !!(user.portfolioUrl?.trim() || isOwnProfile) && (
                            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <View style={styles.experienceHeaderRow}>
                                    <Text style={[styles.sectionHeader, { color: colors.foreground }]}>Online portfolio</Text>
                                </View>
                                {user.portfolioUrl?.trim() ? (
                                    <View>
                                        <Text style={[styles.portfolioUrlText, { color: colors.mutedForeground }]} numberOfLines={2}>
                                            {user.portfolioUrl.trim()}
                                        </Text>
                                        <TouchableOpacity
                                            style={[styles.viewPortfolioBtn, { borderColor: colors.primary }]}
                                            onPress={() => {
                                                const u = normalizeHttpUrl(user.portfolioUrl);
                                                if (u) {
                                                    navigation.navigate("WebContent", { url: u, title: "Portfolio" });
                                                }
                                            }}
                                        >
                                            <Feather name="eye" size={16} color={colors.primary} />
                                            <Text style={[styles.viewPortfolioBtnText, { color: colors.primary }]}>View portfolio</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>
                                        {isOwnProfile
                                            ? "Add a Behance, Dribbble, or personal site link — tap Edit above or open Edit Profile."
                                            : "This freelancer has not shared a portfolio link yet."}
                                    </Text>
                                )}
                            </View>
                        )}

                        {/* Education & Experience Section */}
                        {user.role === "freelancer" && (
                            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <View style={styles.experienceHeaderRow}>
                                    <Text style={[styles.sectionHeader, { color: colors.foreground }]}>Experience & Education</Text>
                                </View>

                                {!user.experience?.length && !user.education?.length ? (
                                    <Text style={{ color: colors.mutedForeground, fontSize: 13, marginBottom: 8 }}>
                                        {isOwnProfile
                                            ? "No experience or education yet. Tap Manage to add entries."
                                            : "No experience or education listed yet."}
                                    </Text>
                                ) : null}

                                {user.experience && user.experience.map((exp: any, idx: number) => (
                                    <View key={`exp-${idx}`} style={styles.linkedinItem}>
                                        <View style={styles.timelineColumn}>
                                            <View style={[styles.timelineDot, { backgroundColor: colors.primary }]} />
                                            {idx !== user.experience!.length - 1 && <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />}
                                        </View>
                                        <View style={styles.linkedinContent}>
                                            <Text style={[styles.linkedinTitle, { color: colors.foreground }]}>{exp.company}</Text>
                                            <Text style={[styles.linkedinSubTitle, { color: colors.foreground, opacity: 0.9 }]}>{exp.role}</Text>
                                            <Text style={[styles.linkedinDate, { color: colors.mutedForeground }]}>
                                                {exp.startYear} — {exp.endYear === new Date().getFullYear().toString() ? "Present" : exp.endYear}
                                            </Text>
                                            {exp.description ? (
                                                <Text style={[styles.linkedinDescription, { color: colors.foreground }]}>{exp.description}</Text>
                                            ) : null}
                                            <View style={styles.linkedinSkillsRow}>
                                                <MCI name="diamond-outline" size={14} color={colors.foreground} style={{ opacity: 0.6 }} />
                                                <Text style={[styles.linkedinSkillsText, { color: colors.foreground }]}>Professional Experience</Text>
                                            </View>
                                        </View>
                                    </View>
                                ))}

                                {user.education && user.education.map((edu: any, idx: number) => (
                                    <View key={`edu-${idx}`} style={styles.linkedinItem}>
                                        <View style={styles.timelineColumn}>
                                            <View style={[styles.timelineDot, { backgroundColor: colors.purpleAccent }]} />
                                            {idx !== user.education!.length - 1 && <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />}
                                        </View>
                                        <View style={styles.linkedinContent}>
                                            <Text style={[styles.linkedinTitle, { color: colors.foreground }]}>{edu.institution}</Text>
                                            <Text style={[styles.linkedinSubTitle, { color: colors.foreground, opacity: 0.9 }]}>{edu.degree}</Text>
                                            <Text style={[styles.linkedinDate, { color: colors.mutedForeground }]}>
                                                {edu.startYear} — {edu.endYear === new Date().getFullYear().toString() ? "Present" : edu.endYear}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Social Links (About tab detail) */}
                        {user.role === 'freelancer' && user.socialLinks && user.socialLinks.length > 0 && (
                            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.sectionHeader, { color: colors.foreground }]}>Social Links</Text>
                                {user.socialLinks.map((link: { platform: string; url: string }, idx: number) => (
                                    <TouchableOpacity
                                        key={`about-social-${idx}`}
                                        style={[styles.socialLinkDetailRow, { borderBottomColor: idx < user.socialLinks!.length - 1 ? colors.border : 'transparent' }]}
                                        onPress={() => handleOpenSocialLink(link.url)}
                                    >
                                        <View style={[styles.socialLinkDetailIcon, { backgroundColor: (SOCIAL_PLATFORM_META[link.platform]?.color || colors.primary) + '15' }]}>
                                            <SocialIcon platform={link.platform} size={18} />
                                        </View>
                                        <View style={styles.socialLinkDetailInfo}>
                                            <Text style={[styles.socialLinkDetailLabel, { color: colors.foreground }]}>
                                                {SOCIAL_PLATFORM_META[link.platform]?.label || link.platform}
                                            </Text>
                                            <Text style={[styles.socialLinkDetailUrl, { color: colors.mutedForeground }]} numberOfLines={1}>
                                                {link.url}
                                            </Text>
                                        </View>
                                        <Feather name="external-link" size={16} color={colors.mutedForeground} />
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>
                )}

            </ScrollView>

            {/* Post Detail "Bottom Sheet" Modal */}
            <Modal
                visible={isSheetVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setIsSheetVisible(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setIsSheetVisible(false)}
                >
                    <View style={[styles.sheetContent, { backgroundColor: colors.background }]}>
                        <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
                        <View style={styles.sheetHeader}>
                            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>Post Details</Text>
                        </View>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            {selectedPost && (
                                <PostCard 
                                    post={selectedPost} 
                                    onLike={() => {}} // Read-only in detail for now
                                />
                            )}
                            <View style={{ height: 20 }} />
                        </ScrollView>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Custom ActionSheet for Avatar Update */}
            <CustomActionSheet
                visible={isAvatarSheetVisible}
                onClose={() => setIsAvatarSheetVisible(false)}
                title="Update Profile Picture"
                description="Choose how you'd like to update your professional avatar"
                actions={[
                    { 
                        label: "Take Photo", 
                        icon: "camera", 
                        onPress: () => pickImage(true) 
                    },
                    { 
                        label: "Choose from Library", 
                        icon: "image", 
                        onPress: () => pickImage(false) 
                    },
                    {
                        label: "Remove Photo",
                        icon: "trash-2",
                        destructive: true,
                        onPress: () => {
                            // Logic to remove photo can go here
                            updateProfile({ avatar: "", profilePic: "" });
                        }
                    }
                ]}
            />

            {/* Custom ActionSheet for Cover Photo Update */}
            <CustomActionSheet
                visible={isCoverSheetVisible}
                onClose={() => setIsCoverSheetVisible(false)}
                title="Update Cover Photo"
                description="Choose a banner image for your profile"
                actions={[
                    { 
                        label: "Take Photo", 
                        icon: "camera", 
                        onPress: () => pickCoverImage(true) 
                    },
                    { 
                        label: "Choose from Library", 
                        icon: "image", 
                        onPress: () => pickCoverImage(false) 
                    },
                    {
                        label: "Remove Cover",
                        icon: "trash-2",
                        destructive: true,
                        onPress: () => {
                            updateProfile({ coverPhoto: "" });
                        }
                    }
                ]}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    flexFill: { flex: 1, minWidth: 0 },
    liTopBar: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 8,
        paddingBottom: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    liTopBarBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    liTopBarTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700" },
    liCenter: { alignItems: "center", justifyContent: "center" },
    liCoverWrap: { width: "100%", aspectRatio: 3 },
    liCover: { width: "100%", height: "100%" },
    liCoverBtn: {
        position: "absolute",
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000",
        shadowOpacity: 0.15,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 1 },
        elevation: 2,
    },
    liCoverBtnLeft: { left: 12 },
    liCoverBtnBottomRight: { right: 12, bottom: 12 },
    liIntro: { paddingHorizontal: 16, paddingBottom: 16, marginBottom: 8 },
    liAvatarRow: { flexDirection: "row", alignItems: "flex-end", marginTop: -52 },
    liAvatarRing: { width: 112, height: 112, borderRadius: 56, padding: 4 },
    liAvatar: { width: "100%", height: "100%", borderRadius: 52 },
    liAvatarInitial: { fontSize: 40, fontFamily: Fonts.heading },
    liAvatarPlus: {
        position: "absolute",
        right: 4,
        bottom: 6,
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 3,
        alignItems: "center",
        justifyContent: "center",
    },
    liPencil: { padding: 6, marginBottom: 8 },
    liNameRow: { flexDirection: "row", alignItems: "center", marginTop: 10 },
    liName: { fontSize: 24, fontFamily: Fonts.heading, flexShrink: 1 },
    liHandle: { fontSize: 14, marginTop: 1 },
    liHeadline: { fontSize: 16, lineHeight: 22, marginTop: 6 },
    liMeta: { fontSize: 13, marginTop: 6 },
    liFollowersLine: { flexDirection: "row", alignItems: "center", marginTop: 8 },
    liFollowersText: { fontSize: 14, fontWeight: "600" },
    liActions: { flexDirection: "row", gap: 8, marginTop: 16 },
    liBtn: {
        flex: 1,
        height: 38,
        borderRadius: 19,
        borderWidth: 1.5,
        flexDirection: "row",
        gap: 6,
        alignItems: "center",
        justifyContent: "center",
    },
    liBtnText: { fontSize: 15, fontWeight: "700" },
    liViewsRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 8 },
    liViewsTitle: { fontSize: 15, fontWeight: "700" },
    liViewsSub: { fontSize: 13, marginTop: 2 },
    liCard: { paddingHorizontal: 16, paddingVertical: 16, marginBottom: 8, gap: 10 },
    liCardHeadRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    liCardTitle: { fontSize: 18, fontFamily: Fonts.heading },
    liCardBody: { fontSize: 14, lineHeight: 20 },
    liStrengthPct: { fontSize: 15, fontWeight: "700" },
    liBarTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
    liBarFill: { height: "100%", borderRadius: 3 },
    liBtnSmall: {
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        height: 32,
        paddingHorizontal: 14,
        borderRadius: 16,
        borderWidth: 1,
    },
    liBtnSmallText: { fontSize: 13, fontWeight: "700" },
    liGlanceRow: { flexDirection: "row", gap: 8 },
    liGlanceCell: { flex: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 10, gap: 4 },
    liGlanceValue: { fontSize: 18, fontFamily: Fonts.heading },
    liGlanceLabel: { fontSize: 12 },
    liBio: { fontSize: 15, lineHeight: 22 },
    liLinksRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    liLinkChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        height: 32,
        paddingHorizontal: 12,
        borderRadius: 16,
        borderWidth: 1,
    },
    liLinkChipText: { fontSize: 13, fontWeight: "600" },
    liInlineLink: { flexDirection: "row", alignItems: "center", gap: 6 },
    liInlineLinkText: { fontSize: 14, fontWeight: "600" },
    postGridTextTile: { padding: 8, justifyContent: "center" },
    postGridTextTileText: { fontSize: 11, lineHeight: 14 },
    mainContainer: { flex: 1 },
    stackHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    stackBackBtn: {
        width: 40,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
    },
    stackHeaderTitle: {
        flex: 1,
        textAlign: "center",
        fontSize: 17,
        fontWeight: "700",
    },
    mainView: { flex: 1 },
    scrollContentLayout: { paddingBottom: 120 },
    emptyView: { flex: 1, alignItems: "center", justifyContent: "center", gap: 20 },
    loginPrompt: { fontSize: 18, fontWeight: '600' },
    loginBtn: { paddingHorizontal: 36, paddingVertical: 14, borderRadius: 16 },
    loginBtnLabel: { fontSize: 16, fontWeight: '700' },

    // ===== COVER PHOTO =====
    coverSection: {
        position: 'relative',
        marginBottom: 0,
    },
    coverImage: {
        width: '100%',
        height: COVER_HEIGHT,
        resizeMode: 'cover',
    },
    coverGradientOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.15)',
    },
    coverPlaceholder: {
        width: '100%',
        height: COVER_HEIGHT,
        justifyContent: 'center',
        alignItems: 'center',
    },
    coverPlaceholderGradient: {
        ...StyleSheet.absoluteFillObject,
    },
    coverPlaceholderContent: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    coverEditBtn: {
        position: 'absolute',
        top: 12,
        right: 12,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    floatingBackBtn: {
        position: 'absolute',
        left: 12,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10,
    },
    avatarOverlapWrapper: {
        position: 'absolute',
        bottom: -40,
        left: 16,
        zIndex: 10,
    },
    avatarBorder: {
        width: 88,
        height: 88,
        borderRadius: 44,
        borderWidth: 4,
        padding: 2,
        alignItems: "center",
        justifyContent: "center",
    },
    mainAvatarImg: { width: 76, height: 76, borderRadius: 38 },
    avatarFallback: { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center" },
    avatarInitialText: { color: "#fff", fontSize: 32, fontWeight: '700' },
    editAvatarBadge: {
        position: "absolute",
        bottom: 2,
        right: 2,
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#fff",
    },

    // ===== IDENTITY CARD =====
    identityCard: {
        backgroundColor: '#fff',
        paddingHorizontal: 16,
        paddingTop: 50, // space for the overlapping avatar
        paddingBottom: 16,
    },
    profileNameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 2,
    },
    profileNameBold: {
        fontSize: 20,
        fontWeight: '800',
    },
    verifiedBadge: {
        marginTop: 1,
    },
    editTextBtn: {
        marginLeft: 8,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    editTextBtnLabel: {
        fontSize: 14,
        fontWeight: '600',
    },
    usernameText: {
        fontSize: 13,
        fontWeight: '500',
        marginBottom: 4,
    },
    followersLink: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        marginBottom: 8,
    },
    followersLinkText: {
        fontSize: 13,
        fontWeight: '500',
    },
    taglineText: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 6,
    },
    roleBadgeCompact: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 8,
        gap: 6,
    },
    roleDot: { width: 6, height: 6, borderRadius: 3 },
    roleTextCompact: {
        fontSize: 11,
        fontWeight: '800',
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    locationText: {
        fontSize: 12,
        fontWeight: '500',
    },
    companyInfoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8,
        backgroundColor: 'rgba(0,0,0,0.03)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        alignSelf: 'flex-start',
    },
    companyText: {
        fontSize: 13,
        fontWeight: '600',
    },
    bioBodyText: {
        fontSize: 14,
        fontWeight: '400',
        lineHeight: 20,
        marginBottom: 12,
    },

    // ===== SOCIAL LINKS =====
    socialLinksSection: {
        marginBottom: 12,
    },
    socialLinksRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap',
    },
    socialLinkIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    addSocialBtn: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderStyle: 'dashed',
    },
    addSocialLinkRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    addSocialLinkText: {
        fontSize: 13,
        fontWeight: '600',
    },

    // ===== ACHIEVEMENTS =====
    achievementsSection: {
        marginBottom: 12,
    },
    achievementsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    achievementBadge: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    achievementsCountText: {
        fontSize: 12,
        fontWeight: '600',
        marginLeft: 4,
    },

    // ===== STATS ROW =====
    statsRow: {
        flexDirection: "row",
        justifyContent: "space-around",
        paddingVertical: 12,
        marginBottom: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: 'rgba(0,0,0,0.08)',
    },
    statItem: {
        alignItems: "center",
    },
    statValueCompact: {
        fontSize: 16,
        fontWeight: '800',
    },
    statLabelCompact: {
        fontSize: 10,
        fontWeight: '500',
        marginTop: 2,
    },

    // ===== ACTION BUTTONS =====
    profileActionRow: {
        flexDirection: "row",
        gap: 10,
    },
    primaryActionBtn: {
        flex: 1,
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    primaryActionBtnText: {
        fontSize: 14,
        fontWeight: '700',
    },
    secondaryActionBtn: {
        flex: 1,
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
    },
    secondaryActionBtnText: {
        fontSize: 14,
        fontWeight: '700',
    },

    // ===== TABS =====
    tabBar: {
        flexDirection: 'row',
        borderBottomWidth: 1,
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    tabItemText: {
        fontSize: 15,
        fontWeight: '700',
    },
    tabContent: {
        paddingTop: 8,
    },

    // ===== SECTION CARDS =====
    // Full-width flat sections separated by the page background, like LinkedIn
    sectionCard: {
        paddingHorizontal: 16,
        paddingVertical: 16,
        marginBottom: 8,
    },
    sectionHeader: {
        fontSize: 18,
        fontFamily: Fonts.heading,
        marginBottom: 12,
    },
    servicesGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    serviceBadge: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
    },
    serviceBadgeText: {
        fontSize: 13,
        fontWeight: '700',
    },
    experienceHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    portfolioUrlText: {
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 12,
    },
    viewPortfolioBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        height: 34,
        paddingHorizontal: 16,
        borderRadius: 17,
        borderWidth: 1.5,
    },
    fileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    fileIcon: { width: 44, height: 52, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    fileName: { fontSize: 15, fontWeight: '600' },
    fileMeta: { fontSize: 12, marginTop: 2 },
    viewPortfolioBtnText: {
        fontSize: 14,
        fontWeight: '600',
    },

    // ===== TIMELINE =====
    linkedinItem: {
        flexDirection: 'row',
        marginBottom: 4,
    },
    timelineColumn: {
        width: 20,
        alignItems: 'center',
        paddingTop: 10,
    },
    timelineDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        zIndex: 2,
    },
    timelineLine: {
        flex: 1,
        width: 2,
        marginTop: 4,
        marginBottom: -10,
        opacity: 0.3,
    },
    linkedinContent: {
        flex: 1,
        paddingLeft: 12,
        paddingBottom: 24,
    },
    linkedinTitle: {
        fontSize: 16,
        fontWeight: '800',
        lineHeight: 20,
    },
    linkedinSubTitle: {
        fontSize: 14,
        fontWeight: '600',
        marginTop: 2,
    },
    linkedinDate: {
        fontSize: 13,
        fontWeight: '500',
        marginTop: 4,
    },
    linkedinDescription: {
        fontSize: 14,
        lineHeight: 20,
        marginTop: 10,
        opacity: 0.8,
    },
    linkedinSkillsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12,
        gap: 6,
    },
    linkedinSkillsText: {
        fontSize: 13,
        fontWeight: '600',
        opacity: 0.7,
    },

    // ===== SOCIAL LINKS (About tab detail rows) =====
    socialLinkDetailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 12,
    },
    socialLinkDetailIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    socialLinkDetailInfo: {
        flex: 1,
    },
    socialLinkDetailLabel: {
        fontSize: 14,
        fontWeight: '700',
    },
    socialLinkDetailUrl: {
        fontSize: 12,
        marginTop: 2,
    },

    // ===== SAVED POSTS ROW =====
    savedPostsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
    },
    savedPostsIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    savedPostsTextWrap: {
        flex: 1,
    },
    savedPostsTitle: {
        fontSize: 16,
        fontWeight: "700",
    },
    savedPostsSubtitle: {
        fontSize: 13,
        marginTop: 2,
    },

    // ===== POST GRID =====
    emptyGridState: {
        width: '100%',
        paddingVertical: 40,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
    },
    emptyGridText: {
        fontSize: 14,
        fontWeight: '500',
    },
    addPostBtn: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 12,
        marginTop: 8,
    },
    addPostBtnLabel: {
        fontSize: 14,
        fontWeight: '700',
    },
    postsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 1,
        marginBottom: 24,
    },
    postGridItem: {
        width: width / 3 - 0.7,
        aspectRatio: 1,
        position: "relative",
    },
    postGridImage: {
        width: "100%",
        height: "100%",
    },
    postGridStats: {
        position: "absolute",
        bottom: 6,
        left: 6,
        backgroundColor: "rgba(0,0,0,0.4)",
        paddingHorizontal: 5,
        paddingVertical: 1.5,
        borderRadius: 3,
    },
    postGridStatItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    postGridStatText: {
        color: "#fff",
        fontSize: 12,
        fontWeight: "700",
    },

    // ===== MODALS =====
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "flex-end",
    },
    sheetContent: {
        height: '85%',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingTop: 12,
    },
    sheetHandle: {
        width: 40,
        height: 5,
        borderRadius: 2.5,
        alignSelf: "center",
        marginBottom: 12,
    },
    sheetHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingBottom: 15,
    },
    sheetTitle: {
        fontSize: 18,
        fontWeight: "700",
    },
});
