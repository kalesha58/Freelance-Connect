import React, { useEffect, useRef, useMemo, useState } from "react";
import {
    Animated,
    Dimensions,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { formatNumber } from "@/utils/formatters";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.82, 340);

interface SideMenuDrawerProps {
    visible: boolean;
    onClose: () => void;
}

export function SideMenuDrawer({ visible, onClose }: SideMenuDrawerProps) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { user, savedPostIds, signOut } = useApp();

    const [shouldRender, setShouldRender] = useState(visible);
    const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            setShouldRender(true);
            Animated.parallel([
                Animated.spring(slideAnim, {
                    toValue: 0,
                    useNativeDriver: true,
                    damping: 22,
                    stiffness: 220,
                }),
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 200,
                    useNativeDriver: true,
                }),
            ]).start();
        } else {
            Animated.parallel([
                Animated.spring(slideAnim, {
                    toValue: -DRAWER_WIDTH,
                    useNativeDriver: true,
                    damping: 22,
                    stiffness: 220,
                }),
                Animated.timing(fadeAnim, {
                    toValue: 0,
                    duration: 150,
                    useNativeDriver: true,
                }),
            ]).start(({ finished }) => {
                if (finished) {
                    setShouldRender(false);
                }
            });
        }
    }, [visible, slideAnim, fadeAnim]);

    const navigateTo = (screen: string, params?: any) => {
        onClose();
        setTimeout(() => navigation.navigate(screen, params), 120);
    };
    const avatarUri = user?.avatar || user?.profilePic;
    const roleAccentColor = user?.role === "freelancer" ? colors.primary : colors.purpleAccent;
    const bannerHeight = 100 + insets.top;

    // Compute profile viewers / impressions placeholder
    const userPostCount = useMemo(() => {
        return 0; // placeholder — actual count comes from posts context
    }, []);

    if (!shouldRender) {
        return null;
    }

    return (
        <View style={[styles.root]}>
            {/* Backdrop */}
            <TouchableWithoutFeedback onPress={onClose}>
                <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]} />
            </TouchableWithoutFeedback>

            {/* Drawer Panel */}
            <Animated.View
                style={[
                    styles.drawer,
                    {
                        width: DRAWER_WIDTH,
                        backgroundColor: colors.card,
                        paddingTop: 0, // Let the cover banner bleed to the top under status bar
                        paddingBottom: insets.bottom + 16,
                        transform: [{ translateX: slideAnim }],
                        ...Platform.select({
                            ios: {
                                shadowColor: "#000",
                                shadowOffset: { width: 4, height: 0 },
                                shadowOpacity: 0.15,
                                shadowRadius: 20,
                            },
                            android: {
                                elevation: 16,
                            },
                        }),
                    },
                ]}
            >
                <ScrollView
                    style={styles.drawerScrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    bounces={false}
                >
                    {/* Profile Section */}
                    <TouchableOpacity
                        style={styles.profileSection}
                        onPress={() => navigateTo("Profile")}
                        activeOpacity={0.9}
                    >
                        {/* Cover Photo Banner */}
                        <View style={[styles.coverSection, { height: bannerHeight }]}>
                            {user?.coverPhoto ? (
                                <Image
                                    source={{ uri: user.coverPhoto }}
                                    style={[styles.coverImage, { height: bannerHeight }]}
                                    resizeMode="cover"
                                />
                            ) : (
                                <View style={[styles.coverPlaceholder, { height: bannerHeight, backgroundColor: roleAccentColor + "20" }]}>
                                    <View style={[styles.coverPlaceholderGradient, { backgroundColor: roleAccentColor + "10" }]} />
                                </View>
                            )}

                            {/* Avatar Overlap */}
                            <View style={[styles.avatarOverlapWrapper, { top: bannerHeight - 32 }]}>
                                <View style={[styles.avatarBorder, { borderColor: colors.card, backgroundColor: colors.card }]}>
                                    {avatarUri ? (
                                        <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                                    ) : (
                                        <View style={[styles.avatarFallback, { backgroundColor: roleAccentColor }]}>
                                            <Text style={styles.avatarInitial}>{user?.name?.charAt(0) || "?"}</Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        </View>

                        {/* Profile Details Container */}
                        <View style={styles.profileDetailsContainer}>
                            {/* Name + Verified */}
                            <View style={styles.nameRow}>
                                <Text style={[styles.userName, { color: colors.foreground }]} numberOfLines={1}>
                                    {user?.name || "User"}
                                </Text>
                                <VerifiedBadge isVerified={user?.isVerified} size={16} />
                            </View>

                            {/* Tagline / Bio */}
                            {user?.tagline ? (
                                <Text style={[styles.tagline, { color: colors.foreground }]} numberOfLines={2}>
                                    {user.tagline}
                                </Text>
                            ) : null}

                            {/* Location */}
                            {user?.location ? (
                                <View style={styles.locationRow}>
                                    <Ionicons name="location-outline" size={14} color={colors.mutedForeground} />
                                    <Text style={[styles.locationText, { color: colors.mutedForeground }]} numberOfLines={1}>
                                        {user.location}
                                    </Text>
                                </View>
                            ) : null}

                            {/* Company */}
                            {(user?.role === "hiring" || user?.role === "requester") && user?.companyName ? (
                                <View style={styles.companyRow}>
                                    <Text style={styles.companyEmoji}>🏢</Text>
                                    <Text style={[styles.companyText, { color: colors.foreground }]} numberOfLines={1}>
                                        {user.companyName}
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    </TouchableOpacity>
                    {/* Stats Row */}
                    <View style={[styles.statsSection, { borderTopColor: colors.border, borderBottomColor: colors.border }]}>
                        <TouchableOpacity style={styles.statItem} onPress={() => navigateTo("FollowList", { mode: "followers" })}>
                            <Text style={[styles.statValue, { color: colors.primary }]}>{formatNumber(user?.followers || 0)}</Text>
                            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Followers</Text>
                        </TouchableOpacity>
                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                        <TouchableOpacity style={styles.statItem} onPress={() => navigateTo("FollowList", { mode: "following" })}>
                            <Text style={[styles.statValue, { color: colors.primary }]}>{formatNumber(user?.following || 0)}</Text>
                            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Following</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Divider */}
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />

                    {/* Menu Items */}
                    <View style={styles.menuSection}>
                        <MenuItem
                            icon="bookmark"
                            label="Saved posts"
                            badge={savedPostIds.length > 0 ? `${savedPostIds.length}` : undefined}
                            onPress={() => navigateTo("SavedPosts")}
                            colors={colors}
                        />
                        <MenuItem
                            icon="user-plus"
                            label="Refer a Friend"
                            onPress={() => navigateTo("Referral")}
                            colors={colors}
                        />
                        <MenuItem
                            icon="credit-card"
                            label="Payment Methods"
                            onPress={() => navigateTo("PaymentMethods")}
                            colors={colors}
                        />
                        <MenuItem
                            icon="star"
                            label="My Reviews"
                            onPress={() => navigateTo("Ratings")}
                            colors={colors}
                        />
                        <MenuItem
                            icon="shield"
                            label="Security"
                            onPress={() => navigateTo("Security")}
                            colors={colors}
                        />
                    </View>

                    <View style={[styles.divider, { backgroundColor: colors.border }]} />

                    {/* Bottom Section */}
                    <View style={styles.menuSection}>
                        <MenuItem
                            icon="settings"
                            label="Settings"
                            onPress={() => navigateTo("Settings")}
                            colors={colors}
                        />
                        <MenuItem
                            icon="life-buoy"
                            label="Help & Support"
                            onPress={() => navigateTo("Help")}
                            colors={colors}
                        />
                    </View>
                </ScrollView>

                {/* Sign Out Button at Bottom */}
                <View style={[styles.bottomSection, { borderTopColor: colors.border }]}>
                    <TouchableOpacity
                        style={[styles.signOutBtn, { backgroundColor: colors.destructive + '10', borderColor: colors.destructive + '25' }]}
                        onPress={() => {
                            onClose();
                            setTimeout(async () => {
                                await signOut();
                            }, 200);
                        }}
                        activeOpacity={0.7}
                    >
                        <Feather name="log-out" size={16} color={colors.destructive} />
                        <Text style={[styles.signOutText, { color: colors.destructive }]}>Sign Out</Text>
                    </TouchableOpacity>
                </View>
            </Animated.View>
        </View>
    );
}

// --- Menu Item Component ---
function MenuItem({
    icon,
    label,
    badge,
    onPress,
    colors,
}: {
    icon: string;
    label: string;
    badge?: string;
    onPress: () => void;
    colors: any;
}) {
    return (
        <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.6}>
            <Feather name={icon as any} size={20} color={colors.foreground} />
            <Text style={[styles.menuLabel, { color: colors.foreground }]}>{label}</Text>
            {badge ? (
                <View style={[styles.menuBadge, { backgroundColor: colors.primary + '15' }]}>
                    <Text style={[styles.menuBadgeText, { color: colors.primary }]}>{badge}</Text>
                </View>
            ) : null}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    root: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 999,
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.45)",
    },
    drawer: {
        position: "absolute",
        top: 0,
        left: 0,
        bottom: 0,
    },
    scrollContent: {
        flexGrow: 1,
    },
    drawerScrollView: {
        flex: 1,
    },

    // Profile Section
    profileSection: {
        paddingBottom: 16,
    },
    coverSection: {
        width: "100%",
        position: "relative",
    },
    coverImage: {
        width: "100%",
        resizeMode: "cover",
    },
    coverPlaceholder: {
        width: "100%",
    },
    coverPlaceholderGradient: {
        ...StyleSheet.absoluteFillObject,
    },
    avatarOverlapWrapper: {
        position: "absolute",
        left: 20,
        zIndex: 10,
    },
    avatarBorder: {
        width: 64,
        height: 64,
        borderRadius: 32,
        borderWidth: 3,
        padding: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarImg: {
        width: 56,
        height: 56,
        borderRadius: 28,
    },
    avatarFallback: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarInitial: {
        color: "#fff",
        fontSize: 24,
        fontWeight: "700",
    },
    profileDetailsContainer: {
        paddingHorizontal: 20,
        paddingTop: 40,
    },
    nameRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        marginBottom: 4,
    },
    userName: {
        fontSize: 18,
        fontWeight: "800",
        flexShrink: 1,
    },
    tagline: {
        fontSize: 13,
        fontWeight: "400",
        lineHeight: 18,
        marginBottom: 6,
    },
    locationRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        marginBottom: 4,
    },
    locationText: {
        fontSize: 12,
        fontWeight: "500",
    },
    companyRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        marginBottom: 4,
    },
    companyEmoji: {
        fontSize: 12,
    },
    companyText: {
        fontSize: 13,
        fontWeight: "600",
    },

    // Stats Section
    statsSection: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 14,
        marginHorizontal: 20,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    statItem: {
        flex: 1,
        alignItems: "center",
    },
    statValue: {
        fontSize: 16,
        fontWeight: "800",
    },
    statLabel: {
        fontSize: 11,
        fontWeight: "500",
        marginTop: 2,
    },
    statDivider: {
        width: 1,
        height: 28,
    },

    // Divider
    divider: {
        height: StyleSheet.hairlineWidth,
        marginHorizontal: 20,
        marginVertical: 8,
    },

    // Menu
    menuSection: {
        paddingVertical: 4,
    },
    menuItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 20,
        paddingVertical: 14,
        gap: 16,
    },
    menuLabel: {
        fontSize: 15,
        fontWeight: "600",
        flex: 1,
    },
    menuBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    menuBadgeText: {
        fontSize: 11,
        fontWeight: "700",
    },

    // Bottom
    bottomSection: {
        paddingHorizontal: 20,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    signOutBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1,
    },
    signOutText: {
        fontSize: 14,
        fontWeight: "700",
    },
});

export default SideMenuDrawer;
