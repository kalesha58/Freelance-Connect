import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Image,
    StatusBar,
    Dimensions,
    Modal,
    Alert,
    ActivityIndicator,
    RefreshControl,
    Linking,
    ImageBackground,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
const MCI = MaterialCommunityIcons;

import { IPost, PostCard } from "@/components/PostCard/PostCard";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useColors } from "@/hooks/useColors";
import { PostCardSkeleton } from "@/components/SkeletonLoader";
import CustomActionSheet from "@/components/CustomActionSheet";
import { useApp } from "@/context/AppContext";
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { uploadImage, apiClient } from "@/utils/apiClient";
import { formatNumber, formatCurrency } from "@/utils/formatters";
import { normalizeHttpUrl } from "@/utils/urlHelpers";
import { openPdfViewer } from "@/navigation/openPdfViewer";
const { width } = Dimensions.get('window');

const COVER_HEIGHT = 180;

// --- Social Link Helpers ---
const SOCIAL_PLATFORM_META: Record<string, { icon: string; iconSet: 'feather' | 'ionicons' | 'mci'; color: string; label: string }> = {
    github: { icon: 'logo-github', iconSet: 'ionicons', color: '#333', label: 'GitHub' },
    linkedin: { icon: 'logo-linkedin', iconSet: 'ionicons', color: '#0A66C2', label: 'LinkedIn' },
    twitter: { icon: 'logo-twitter', iconSet: 'ionicons', color: '#1DA1F2', label: 'Twitter' },
    instagram: { icon: 'logo-instagram', iconSet: 'ionicons', color: '#E4405F', label: 'Instagram' },
    website: { icon: 'globe', iconSet: 'feather', color: '#6366F1', label: 'Website' },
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

function getAchievements(user: any, postCount: number): Achievement[] {
    const achievements: Achievement[] = [];
    if (user?.isProfileComplete) {
        achievements.push({ id: 'profile', icon: 'checkmark-circle', iconSet: 'ionicons', label: 'Profile Complete', color: '#10B981' });
    }
    if (user?.isVerified) {
        achievements.push({ id: 'verified', icon: 'shield-checkmark', iconSet: 'ionicons', label: 'Verified', color: '#3B82F6' });
    }
    if (postCount > 0) {
        achievements.push({ id: 'first_post', icon: 'create-outline', iconSet: 'ionicons', label: 'First Post', color: '#F59E0B' });
    }
    if ((user?.projectsCompleted || 0) >= 5) {
        achievements.push({ id: 'projects5', icon: 'trophy', iconSet: 'ionicons', label: '5+ Projects', color: '#8B5CF6' });
    }
    if ((user?.followers || 0) >= 10) {
        achievements.push({ id: 'followers10', icon: 'people', iconSet: 'ionicons', label: '10+ Followers', color: '#EC4899' });
    }
    return achievements;
}


/**
 * ProfileScreen manages the user's professional profile, skills, and portfolio.
 * Redesigned to match Reddit-style reference with cover photo, tabs, social links, and achievements.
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
            userAvatar: user?.avatar,
            caption: post.caption || post.label || "Check out my latest work!",
            postImage: post.imageUrl || post.image,
            likes: post.likes || 0,
            comments: post.comments || 0,
            isLiked: false,
            createdAt: post.createdAt || "Recently",
            tags: post.tags || ["Work", "Design", "Freelance"]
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
    const achievements = useMemo(() => getAchievements(user, userPosts.length), [user, userPosts.length]);

    const handlePostLongPress = (postId: string) => {
        // Mocking the delete/hide functionality
        Platform.OS === "android" || Platform.OS === "ios"
            ? console.log(`Post actions for ${postId}`)
            : null;

        // Simple filter to simulate deletion (stubbed for now as we use context)
        console.log(`Deleting ${postId}`);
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
                {/* ===== COVER PHOTO BANNER ===== */}
                <View style={styles.coverSection}>
                    {navigation.canGoBack() && (
                        <TouchableOpacity
                            style={[
                                styles.floatingBackBtn,
                                { top: insets.top > 0 ? insets.top + 8 : 12 }
                            ]}
                            onPress={() => navigation.goBack()}
                            accessibilityLabel="Go back"
                        >
                            <Feather name="arrow-left" size={20} color="#fff" />
                        </TouchableOpacity>
                    )}

                    {user.coverPhoto ? (
                        <ImageBackground
                            source={{ uri: user.coverPhoto }}
                            style={styles.coverImage}
                            resizeMode="cover"
                        >
                            <View style={styles.coverGradientOverlay} />
                            {isOwnProfile && (
                                <TouchableOpacity
                                    style={[styles.coverEditBtn, { top: insets.top > 0 ? insets.top + 8 : 12 }]}
                                    onPress={handleUpdateCover}
                                    disabled={isCoverUploading}
                                >
                                    {isCoverUploading ? (
                                        <ActivityIndicator size="small" color="#fff" />
                                    ) : (
                                        <Feather name="camera" size={16} color="#fff" />
                                    )}
                                </TouchableOpacity>
                            )}
                        </ImageBackground>
                    ) : (
                        <View style={[styles.coverPlaceholder, { backgroundColor: roleAccentColor + '25' }]}>
                            <View style={[styles.coverPlaceholderGradient, { backgroundColor: roleAccentColor + '10' }]} />
                            {isOwnProfile && (
                                <TouchableOpacity
                                    style={[styles.coverEditBtn, { backgroundColor: 'rgba(0,0,0,0.4)', top: insets.top > 0 ? insets.top + 8 : 12 }]}
                                    onPress={handleUpdateCover}
                                    disabled={isCoverUploading}
                                >
                                    {isCoverUploading ? (
                                        <ActivityIndicator size="small" color="#fff" />
                                    ) : (
                                        <>
                                            <Feather name="camera" size={16} color="#fff" />
                                        </>
                                    )}
                                </TouchableOpacity>
                            )}
                            {!isOwnProfile && (
                                <View style={styles.coverPlaceholderContent}>
                                    <Feather name="image" size={32} color={roleAccentColor + '40'} />
                                </View>
                            )}
                        </View>
                    )}

                    {/* Avatar overlapping cover photo */}
                    <View style={styles.avatarOverlapWrapper}>
                        <View style={[styles.avatarBorder, { borderColor: colors.card, backgroundColor: colors.card }]}>
                            {isUploading ? (
                                <View style={[styles.mainAvatarImg, { backgroundColor: colors.muted + "20", alignItems: 'center', justifyContent: 'center' }]}>
                                    <ActivityIndicator color={colors.primary} />
                                </View>
                            ) : user.avatar || user.profilePic ? (
                                <Image source={{ uri: user.avatar || user.profilePic }} style={styles.mainAvatarImg} />
                            ) : (
                                <View style={[styles.avatarFallback, { backgroundColor: roleAccentColor }]}>
                                    <Text style={styles.avatarInitialText}>{user.name.charAt(0)}</Text>
                                </View>
                            )}
                        </View>
                        {isOwnProfile && (
                            <TouchableOpacity 
                                style={[styles.editAvatarBadge, { backgroundColor: colors.headerBackground }]}
                                onPress={handleUpdateAvatar}
                                disabled={isUploading}
                            >
                                {isUploading ? (
                                    <ActivityIndicator size="small" color="#fff" />
                                ) : (
                                    <Feather name="camera" size={12} color="#fff" />
                                )}
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* ===== IDENTITY CARD (below cover) ===== */}
                <View style={[styles.identityCard, { backgroundColor: colors.card, borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
                    {/* Name + Verified + Edit */}
                    <View style={styles.profileNameRow}>
                        <Text style={[styles.profileNameBold, { color: colors.foreground }]}>{user.name}</Text>
                        <VerifiedBadge isVerified={user.isVerified} size={18} style={styles.verifiedBadge} />
                        {isOwnProfile && (
                            <TouchableOpacity style={styles.editTextBtn} onPress={() => navigation.navigate("EditProfile")}>
                                <Text style={[styles.editTextBtnLabel, { color: colors.mutedForeground }]}>Edit</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {/* Username/handle */}
                    {user.username ? (
                        <Text style={[styles.usernameText, { color: colors.mutedForeground }]}>@{user.username}</Text>
                    ) : null}

                    {/* Follower count link */}
                    <TouchableOpacity 
                        style={styles.followersLink}
                        onPress={() => navigation.navigate("FollowList", { mode: "followers" })}
                    >
                        <Text style={[styles.followersLinkText, { color: colors.mutedForeground }]}>
                            {formatNumber(user.followers || 0)} Followers
                        </Text>
                        <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
                    </TouchableOpacity>

                    {/* Tagline */}
                    {user.tagline ? (
                        <Text style={[styles.taglineText, { color: colors.primary }]}>{user.tagline}</Text>
                    ) : null}

                    {/* Role + Location */}
                    <View style={styles.roleBadgeCompact}>
                        <View style={[styles.roleDot, { backgroundColor: roleAccentColor }]} />
                        <Text style={[styles.roleTextCompact, { color: roleAccentColor }]}>{roleName}</Text>
                        {user.location ? (
                            <Text style={[styles.locationText, { color: colors.mutedForeground }]}> • {user.location}</Text>
                        ) : null}
                    </View>

                    {/* Company info for hiring role */}
                    {user.role === 'hiring' || user.role === 'requester' ? (
                        <View style={styles.companyInfoRow}>
                            <Feather name="briefcase" size={14} color={colors.mutedForeground} />
                            <Text style={[styles.companyText, { color: colors.foreground }]}>
                                {user.companyName || "Independent Hirer"} {user.industry ? `• ${user.industry}` : ""}
                            </Text>
                        </View>
                    ) : null}

                    {/* Bio */}
                    <Text style={[styles.bioBodyText, { color: colors.foreground }]} numberOfLines={3} ellipsizeMode="tail">
                        {user.bio || (isOwnProfile 
                            ? "You haven't added a bio yet. Tell the world about your skills!" 
                            : "This user hasn't added a bio yet.")}
                    </Text>

                    {/* Social Links Row */}
                    {(user.socialLinks && user.socialLinks.length > 0) || isOwnProfile ? (
                        <View style={styles.socialLinksSection}>
                            {user.socialLinks && user.socialLinks.length > 0 ? (
                                <View style={styles.socialLinksRow}>
                                    {user.socialLinks.map((link: { platform: string; url: string }, idx: number) => (
                                        <TouchableOpacity
                                            key={`social-${idx}`}
                                            style={[styles.socialLinkIcon, { backgroundColor: colors.muted + '15' }]}
                                            onPress={() => handleOpenSocialLink(link.url)}
                                        >
                                            <SocialIcon platform={link.platform} size={18} />
                                        </TouchableOpacity>
                                    ))}
                                    {isOwnProfile && user.socialLinks.length < 5 && (
                                        <TouchableOpacity
                                            style={[styles.addSocialBtn, { borderColor: colors.border }]}
                                            onPress={() => navigation.navigate("EditProfile")}
                                        >
                                            <Feather name="plus" size={14} color={colors.mutedForeground} />
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ) : isOwnProfile ? (
                                <TouchableOpacity
                                    style={styles.addSocialLinkRow}
                                    onPress={() => navigation.navigate("EditProfile")}
                                >
                                    <Feather name="link" size={14} color={colors.primary} />
                                    <Text style={[styles.addSocialLinkText, { color: colors.primary }]}>Add Social Link</Text>
                                    <Feather name="chevron-right" size={14} color={colors.primary} />
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    ) : null}

                    {/* Achievements Row */}
                    {achievements.length > 0 && (
                        <View style={styles.achievementsSection}>
                            <View style={styles.achievementsRow}>
                                {achievements.slice(0, 4).map((ach) => (
                                    <View key={ach.id} style={[styles.achievementBadge, { backgroundColor: ach.color + '15' }]}>
                                        <Ionicons name={ach.icon as any} size={14} color={ach.color} />
                                    </View>
                                ))}
                                <Text style={[styles.achievementsCountText, { color: colors.mutedForeground }]}>
                                    {achievements.length} {achievements.length === 1 ? 'achievement' : 'achievements'}
                                </Text>
                                <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
                            </View>
                        </View>
                    )}

                    {/* Stats Row */}
                    <View style={styles.statsRow}>
                        {[
                            { label: "Followers", value: formatNumber(user.followers || 0) },
                            { label: "Completed", value: formatNumber(user.projectsCompleted || 0) },
                            { label: "Account Age", value: getAccountAge(user.createdAt) },
                            { label: "Earnings", value: formatCurrency(user.earnings || 0) },
                        ].map((stat) => (
                            <View key={stat.label} style={styles.statItem}>
                                <Text style={[styles.statValueCompact, { color: colors.foreground }]}>{stat.value}</Text>
                                <Text style={[styles.statLabelCompact, { color: colors.mutedForeground }]}>{stat.label}</Text>
                            </View>
                        ))}
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.profileActionRow}>
                        {isOwnProfile ? (
                            <>
                                <TouchableOpacity style={[styles.primaryActionBtn, { backgroundColor: colors.buttonPrimary }]} onPress={() => navigation.navigate("EditProfile")}>
                                    <Text style={[styles.primaryActionBtnText, { color: colors.onButtonPrimary }]}>Edit Profile</Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <>
                                <TouchableOpacity
                                    style={[styles.primaryActionBtn, { backgroundColor: colors.buttonPrimary }]}
                                    onPress={() => navigation.navigate("Messages")}
                                >
                                    <Text style={[styles.primaryActionBtnText, { color: colors.onButtonPrimary }]}>Message</Text>
                                </TouchableOpacity>

                                <TouchableOpacity style={[styles.secondaryActionBtn, { backgroundColor: colors.muted + "15", borderColor: colors.border }]}>
                                    <Text style={[styles.secondaryActionBtnText, { color: colors.foreground }]}>Hire Now</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </View>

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
                            <View style={[styles.postsGrid, { marginHorizontal: -16 }]}>
                                {userPosts.map((post) => (
                                    <TouchableOpacity
                                        key={post._id}
                                        style={styles.postGridItem}
                                        activeOpacity={0.8}
                                        onPress={() => openPostDetail(post)}
                                        onLongPress={() => handlePostLongPress(post._id)}
                                    >
                                        <Image 
                                            source={{ uri: post.imageUrl || "https://images.unsplash.com/photo-1498050108023-c5249f4df085?q=80&w=1000&auto=format&fit=crop" }} 
                                            style={styles.postGridImage} 
                                        />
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
                        {/* Services Section */}
                        {user.services && user.services.length > 0 && (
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
                        {!!(user.resumeUrl?.trim() || (isOwnProfile && user.role === "freelancer")) && (
                            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <View style={styles.experienceHeaderRow}>
                                    <Text style={[styles.sectionHeader, { color: colors.foreground }]}>Resume</Text>
                                </View>
                                {user.resumeUrl?.trim() ? (
                                    <TouchableOpacity
                                        style={[styles.viewPortfolioBtn, { borderColor: colors.primary }]}
                                        onPress={() => {
                                            openPdfViewer(navigation, {
                                                url: user.resumeUrl!.trim(),
                                                publicId: user.resumePublicId,
                                                fileName: user.resumeFileName,
                                                title: "Resume",
                                            });
                                        }}
                                    >
                                        <Feather name="file-text" size={16} color={colors.primary} />
                                        <Text style={[styles.viewPortfolioBtnText, { color: colors.primary }]}>
                                            {user.resumeFileName?.trim() || "View resume (PDF)"}
                                        </Text>
                                    </TouchableOpacity>
                                ) : (
                                    <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>
                                        Upload a PDF resume from Edit Profile.
                                    </Text>
                                )}
                            </View>
                        )}

                        {/* Professional Portfolio URL */}
                        {!!(user.portfolioUrl?.trim() || isOwnProfile) && (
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

                        {/* Social Links (About tab detail) */}
                        {user.socialLinks && user.socialLinks.length > 0 && (
                            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.sectionHeader, { color: colors.foreground }]}>Social Links</Text>
                                {user.socialLinks.map((link: { platform: string; url: string }, idx: number) => (
                                    <TouchableOpacity
                                        key={`about-social-${idx}`}
                                        style={[styles.socialLinkDetailRow, { borderBottomColor: idx < user.socialLinks!.length - 1 ? colors.border : 'transparent' }]}
                                        onPress={() => handleOpenSocialLink(link.url)}
                                    >
                                        <View style={[styles.socialLinkDetailIcon, { backgroundColor: (SOCIAL_PLATFORM_META[link.platform]?.color || '#6366F1') + '15' }]}>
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
        paddingHorizontal: 16,
        paddingTop: 16,
    },

    // ===== SECTION CARDS =====
    sectionCard: {
        backgroundColor: '#fff',
        borderRadius: 24,
        padding: 20,
        marginBottom: 20,
        borderWidth: 1,
    },
    sectionHeader: {
        fontSize: 16,
        fontWeight: '800',
        marginBottom: 16,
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
        gap: 8,
        alignSelf: 'flex-start',
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 12,
        borderWidth: 1.5,
    },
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
