import React, { useCallback, useEffect, useState } from "react";
import {
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    StatusBar,
    Dimensions,
    ActivityIndicator,
    RefreshControl,
    Linking,
    Alert,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { PostCard } from "@/components/PostCard/PostCard";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { apiClient } from "@/utils/apiClient";
import { formatNumber } from "@/utils/formatters";
import { normalizeHttpUrl } from "@/utils/urlHelpers";
import { RootStackParamList } from "@/navigation/types";
import { BrowseHeaderIconButton, JobsBrowseChrome, JobsBrowseHeader } from "@/features/Jobs/components";
import { ProfileSkeleton } from "@/components/SkeletonLoader";
import { ProfileHighlights } from "@/components/ProfileHighlights";

const { width } = Dimensions.get('window');

type UserProfileRouteProp = RouteProp<RootStackParamList, 'UserProfile'>;

/**
 * UserProfileScreen shows another user's public profile.
 * Displays their bio, stats, portfolio pieces, and communal posts.
 */
export default function UserProfileScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<UserProfileRouteProp>();
    const { userId } = route.params;

    const { user: currentUser, posts: allPosts, refreshCurrentUser, blockUser } = useApp();
    const [targetUser, setTargetUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [currentTab, setCurrentTab] = useState<"posts" | "portfolio">("posts");
    const [isFollowing, setIsFollowing] = useState(false);
    const [followLoading, setFollowLoading] = useState(false);

    const isOwnProfile = userId === currentUser?._id;

    const loadProfile = useCallback(async () => {
        setLoading(true);
        try {
            const data = await apiClient(`/profile/${userId}`);
            setTargetUser(data);
            
            // Check follow status if not own profile and user is a freelancer
            if (!isOwnProfile && currentUser && currentUser.role === "freelancer") {
                try {
                    const status = await apiClient(`/follow/status/${userId}`);
                    setIsFollowing(!!status.isFollowing);
                } catch (e) {
                    console.error("Follow Status Error:", e);
                }
            }
        } catch (error) {
            console.error("Load User Profile Error:", error);
            Alert.alert("Error", "Could not load profile. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [userId, isOwnProfile, currentUser]);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    const onRefresh = async () => {
        setRefreshing(true);
        await loadProfile();
        setRefreshing(false);
    };

    const handleFollowToggle = async () => {
        if (!userId || followLoading || currentUser?.role !== "freelancer") return;
        setFollowLoading(true);
        try {
            if (isFollowing) {
                await apiClient(`/follow/${userId}`, { method: "DELETE" });
                setIsFollowing(false);
                setTargetUser((prev: any) => prev ? { ...prev, followers: Math.max(0, (prev.followers || 0) - 1) } : prev);
            } else {
                await apiClient(`/follow/${userId}`, { method: "POST" });
                setIsFollowing(true);
                setTargetUser((prev: any) => prev ? { ...prev, followers: (prev.followers || 0) + 1 } : prev);
            }
            await refreshCurrentUser();
        } catch (e: any) {
            Alert.alert("Follow Error", e.message || "Something went wrong.");
        } finally {
            setFollowLoading(false);
        }
    };

    const handleMessagePress = () => {
        navigation.navigate("Chat", {
            participantId: userId,
            participantName: targetUser?.name,
            participantAvatar: targetUser?.avatar || targetUser?.profilePic,
        });
    };

    const handleMorePress = () => {
        navigation.navigate("Report", {
            targetId: userId,
            targetType: "user",
            targetName: targetUser?.name,
        });
    };

    if (loading && !targetUser) {
        return (
            <View style={{ flex: 1, backgroundColor: colors.card }}>
                <ProfileSkeleton />
            </View>
        );
    }

    if (!targetUser) {
        return (
            <View style={[styles.centered, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.foreground }}>User not found.</Text>
                <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 20 }}>
                    <Text style={{ color: colors.primary }}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const userPosts = allPosts.filter(p => p.userId === userId && p.type !== "portfolio" && p.type !== "marketing");
    const portfolioPosts = allPosts.filter(p => p.userId === userId && p.type === "portfolio");
    
    const roleAccentColor = targetUser.role === "freelancer" ? colors.primary : colors.purpleAccent;
    const roleName = targetUser.role === "freelancer" ? "Freelancer" : "Hiring Partner";
    const canFollow = currentUser?.role === "freelancer";

    const statusBarInset =
        Platform.OS === "android"
            ? Math.max(insets.top, StatusBar.currentHeight ?? 0)
            : insets.top;

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar
                barStyle="light-content"
                backgroundColor={Platform.OS === "android" ? "transparent" : colors.headerBackground}
                translucent
            />
            {Platform.OS === "android" && statusBarInset > 0 ? (
                <View
                    pointerEvents="none"
                    style={[
                        styles.statusBarFill,
                        {
                            height: statusBarInset,
                            backgroundColor: colors.headerBackground,
                        },
                    ]}
                />
            ) : null}

            <JobsBrowseChrome
                header={
                    <JobsBrowseHeader
                        paddingTop={statusBarInset}
                        paddingBottom={14}
                        title="Profile"
                        subtitle={targetUser.name}
                        leftAction={
                            <BrowseHeaderIconButton onPress={() => navigation.goBack()} accessibilityLabel="Go back">
                                <Feather name="arrow-left" size={20} color="#fff" />
                            </BrowseHeaderIconButton>
                        }
                        rightActions={
                            !isOwnProfile ? (
                                <BrowseHeaderIconButton onPress={handleMorePress} accessibilityLabel="More options">
                                    <Feather name="more-horizontal" size={20} color="#fff" />
                                </BrowseHeaderIconButton>
                            ) : undefined
                        }
                    />
                }
            />

            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
                contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
            >
                {/* Profile Identity Section */}
                <View style={[styles.profileInfo, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <View style={styles.topRow}>
                        <View style={[styles.avatarBorder, { borderColor: roleAccentColor }]}>
                            {targetUser.avatar || targetUser.profilePic ? (
                                <Image source={{ uri: targetUser.avatar || targetUser.profilePic }} style={styles.avatar} />
                            ) : (
                                <View style={[styles.avatarPlaceholder, { backgroundColor: roleAccentColor }]}>
                                    <Text style={styles.avatarInitial}>{targetUser.name.charAt(0)}</Text>
                                </View>
                            )}
                        </View>
                        
                        <View style={styles.statsContainer}>
                            <View style={styles.statItem}>
                                <Text style={[styles.statValue, { color: colors.foreground }]}>{formatNumber(userPosts.length)}</Text>
                                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Posts</Text>
                            </View>
                            <View style={styles.statItem}>
                                <Text style={[styles.statValue, { color: colors.foreground }]}>{formatNumber(targetUser.followers || 0)}</Text>
                                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Followers</Text>
                            </View>
                            <View style={styles.statItem}>
                                <Text style={[styles.statValue, { color: colors.foreground }]}>{formatNumber(targetUser.projectsCompleted || 0)}</Text>
                                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Jobs</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.bioContainer}>
                        <View style={styles.nameRow}>
                            <Text style={[styles.name, { color: colors.foreground }]}>{targetUser.name}</Text>
                            <VerifiedBadge isVerified={targetUser.isVerified} size={18} style={styles.verifiedBadge} />
                        </View>
                        <View style={styles.roleBadge}>
                            <View style={[styles.roleDot, { backgroundColor: roleAccentColor }]} />
                            <Text style={[styles.roleText, { color: roleAccentColor }]}>{roleName}</Text>
                            {targetUser.location && (
                                <Text style={[styles.location, { color: colors.mutedForeground }]}> • {targetUser.location}</Text>
                            )}
                        </View>
                        {targetUser.tagline && (
                            <Text style={[styles.tagline, { color: colors.primary }]}>{targetUser.tagline}</Text>
                        )}
                        {(targetUser.role === 'hiring' || targetUser.role === 'requester') && (
                            <View style={styles.companyInfoRow}>
                                <Feather name="briefcase" size={14} color={colors.mutedForeground} />
                                <Text style={[styles.companyText, { color: colors.foreground }]}>
                                    {targetUser.companyName || "Independent Hirer"} {targetUser.industry ? `• ${targetUser.industry}` : ""}
                                </Text>
                                {targetUser.companyWebsite ? (
                                    <>
                                        <Text style={{ color: colors.mutedForeground }}>•</Text>
                                        <TouchableOpacity onPress={() => {
                                            const url = normalizeHttpUrl(targetUser.companyWebsite);
                                            if (url) Linking.openURL(url).catch(err => console.error("Couldn't open URL", err));
                                        }}>
                                            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>Website</Text>
                                        </TouchableOpacity>
                                    </>
                                ) : null}
                            </View>
                        )}
                        <Text style={[styles.bioText, { color: colors.foreground }]}>
                            {targetUser.bio || "No bio available."}
                        </Text>
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.actionRow}>
                        {!isOwnProfile ? (
                            <>
                                {canFollow && (
                                    <TouchableOpacity 
                                        style={[
                                            styles.primaryBtn, 
                                            { backgroundColor: isFollowing ? colors.muted + "20" : colors.primary }
                                        ]}
                                        onPress={handleFollowToggle}
                                        disabled={followLoading}
                                    >
                                        {followLoading ? (
                                            <ActivityIndicator size="small" color={isFollowing ? colors.foreground : "#fff"} />
                                        ) : (
                                            <Text style={[styles.btnText, { color: isFollowing ? colors.foreground : "#fff" }]}>
                                                {isFollowing ? "Following" : "Follow"}
                                            </Text>
                                        )}
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity 
                                    style={[styles.secondaryBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                                    onPress={handleMessagePress}
                                >
                                    <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>Message</Text>
                                </TouchableOpacity>
                                {/* Everyone can block (App Store requirement), with a confirmation */}
                                <TouchableOpacity
                                    style={[styles.secondaryBtn, { backgroundColor: colors.destructive + "10", borderColor: colors.destructive }]}
                                    onPress={() =>
                                        Alert.alert(`Block ${targetUser.name}?`, "They won't be able to message you or see your posts, and you won't see theirs.", [
                                            { text: "Cancel", style: "cancel" },
                                            {
                                                text: "Block",
                                                style: "destructive",
                                                onPress: async () => {
                                                    await blockUser(userId, "Blocked from profile");
                                                    navigation.goBack();
                                                },
                                            },
                                        ])
                                    }
                                >
                                    <Text style={[styles.secondaryBtnText, { color: colors.destructive }]}>Block</Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <TouchableOpacity 
                                style={[styles.primaryBtn, { backgroundColor: colors.buttonPrimary }]}
                                onPress={() => navigation.navigate("EditProfile")}
                            >
                                <Text style={[styles.btnText, { color: colors.onButtonPrimary }]}>Edit Profile</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* Hiring managers looking at a freelancer: full profile with portfolio, resume and Invite to apply */}
                {!isOwnProfile && targetUser.role === "freelancer" && (currentUser?.role === "hiring" || currentUser?.role === "requester") ? (
                    <TouchableOpacity
                        style={[styles.fullProfileBtn, { borderColor: colors.primary }]}
                        onPress={() => navigation.navigate("FreelancerProfile", { id: userId })}
                    >
                        <Feather name="briefcase" size={15} color={colors.primary} />
                        <Text style={[styles.fullProfileText, { color: colors.primary }]}>View work profile and invite to apply</Text>
                    </TouchableOpacity>
                ) : null}

                <ProfileHighlights
                    userId={String(userId)}
                    isHiring={targetUser.role === "hiring" || targetUser.role === "requester"}
                />

                {/* Content Tabs */}
                <View style={[styles.tabBar, { borderBottomColor: colors.border }]}>
                    <TouchableOpacity 
                        style={[styles.tabItem, currentTab === "posts" && { borderBottomColor: colors.primary }]}
                        onPress={() => setCurrentTab("posts")}
                    >
                        <Feather name="grid" size={20} color={currentTab === "posts" ? colors.primary : colors.mutedForeground} />
                    </TouchableOpacity>
                    {targetUser.role === "freelancer" && (
                        <TouchableOpacity 
                            style={[styles.tabItem, currentTab === "portfolio" && { borderBottomColor: colors.primary }]}
                            onPress={() => setCurrentTab("portfolio")}
                        >
                            <Feather name="layers" size={20} color={currentTab === "portfolio" ? colors.primary : colors.mutedForeground} />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Grid Content */}
                {currentTab === "posts" ? (
                    <View style={styles.grid}>
                        {userPosts.length > 0 ? (
                            userPosts.map((post) => (
                                <TouchableOpacity 
                                    key={post._id} 
                                    style={styles.gridItem}
                                    onPress={() => navigation.navigate("PostComments", { postId: post._id, ...post })}
                                >
                                    <Image source={{ uri: post.imageUrl }} style={styles.gridImage} />
                                </TouchableOpacity>
                            ))
                        ) : (
                            <View style={styles.emptyGrid}>
                                <Feather name="image" size={40} color={colors.mutedForeground} />
                                <Text style={{ color: colors.mutedForeground, marginTop: 10 }}>No posts yet</Text>
                            </View>
                        )}
                    </View>
                ) : (
                    <View style={styles.grid}>
                        {portfolioPosts.length > 0 ? (
                            portfolioPosts.map((post) => (
                                <TouchableOpacity 
                                    key={post._id} 
                                    style={styles.gridItem}
                                    onPress={() => navigation.navigate("PostComments", { postId: post._id, ...post })}
                                >
                                    <View>
                                        <Image source={{ uri: post.imageUrl }} style={styles.gridImage} />
                                        <View style={styles.portfolioOverlay}>
                                            <Text style={styles.portfolioTitle} numberOfLines={1}>{post.caption}</Text>
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            ))
                        ) : (
                            <View style={styles.emptyGrid}>
                                <Feather name="briefcase" size={40} color={colors.mutedForeground} />
                                <Text style={{ color: colors.mutedForeground, marginTop: 10 }}>No portfolio items</Text>
                            </View>
                        )}
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    fullProfileBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 42, marginHorizontal: 16, marginBottom: 8, borderRadius: 21, borderWidth: 1.5 },
    fullProfileText: { fontSize: 14, fontWeight: "700" },
    container: { flex: 1 },
    centered: { flex: 1, justifyContent: "center", alignItems: "center" },
    statusBarFill: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    profileInfo: { padding: 20, borderBottomWidth: 1 },
    topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
    avatarBorder: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, padding: 3, alignItems: "center", justifyContent: "center" },
    avatar: { width: 72, height: 72, borderRadius: 36 },
    avatarPlaceholder: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" },
    avatarInitial: { color: "#fff", fontSize: 28, fontWeight: "800" },
    statsContainer: { flex: 1, flexDirection: "row", justifyContent: "space-around", marginLeft: 10 },
    statItem: { alignItems: "center" },
    statValue: { fontSize: 16, fontWeight: "800" },
    statLabel: { fontSize: 10, fontWeight: "500", marginTop: 2 },
    bioContainer: { marginBottom: 16 },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
    name: { fontSize: 17, fontWeight: "800" },
    verifiedBadge: { marginTop: 1 },
    roleBadge: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
    roleDot: { width: 5, height: 5, borderRadius: 2.5, marginRight: 6 },
    roleText: { fontSize: 10, fontWeight: "800", textTransform: "uppercase" },
    location: { fontSize: 11, fontWeight: "400" },
    tagline: { fontSize: 13, fontWeight: "600", marginBottom: 6 },
    bioText: { fontSize: 13, lineHeight: 18 },
    companyInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, marginBottom: 8, flexWrap: 'wrap' },
    companyText: { fontSize: 12, fontWeight: '600' },
    actionRow: { flexDirection: "row", gap: 8 },
    primaryBtn: { flex: 1.2, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    secondaryBtn: { flex: 1, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1 },
    btnText: { fontSize: 13, fontWeight: "700" },
    secondaryBtnText: { fontSize: 13, fontWeight: "700" },
    tabBar: { flexDirection: "row", borderBottomWidth: 1, marginBottom: 1 },
    tabItem: { flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: "transparent" },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 1 },
    gridItem: { width: width / 3 - 0.7, aspectRatio: 1 },
    gridImage: { width: "100%", height: "100%" },
    emptyGrid: { width: "100%", paddingVertical: 60, alignItems: "center", justifyContent: "center" },
    portfolioOverlay: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 8, backgroundColor: "rgba(0,0,0,0.4)" },
    portfolioTitle: { color: "#fff", fontSize: 10, fontWeight: "600" },
});
