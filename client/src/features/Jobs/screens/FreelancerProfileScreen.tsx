import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Alert,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { VerifiedBadge } from "@/components/VerifiedBadge";
import { FreelancerProfileSkeleton } from "@/components/SkeletonLoader.tsx";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { apiClient } from "@/utils/apiClient";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { normalizeHttpUrl } from "@/utils/urlHelpers";
import { openPdfViewer } from "@/navigation/openPdfViewer";
import { logApplicationEvent } from "@/utils/applicationEvents";
import { toast } from "@/components/AppFeedback";
import { PortfolioViewer, PortfolioProject, projectImages } from "@/components/PortfolioViewer";
import { formatFreelancerRates } from "@/utils/formatFreelancerRates";
import type { IPublicFreelancerProfile } from "./FreelancerProfileScreen.interfaces";
import { useFirebase, buildConversationId } from "@/context/FirebaseContext";
import { Fonts } from "@/theme";
import { isHiringRole } from '@/utils/roles';


type FreelancerProfileRouteProp = RouteProp<{ FreelancerProfile: { id: string; applicationId?: string } }, "FreelancerProfile">;

/**
 * Loads a freelancer profile from the API by id (same data admins edit in User Management).
 */
export default function FreelancerProfileScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<FreelancerProfileRouteProp>();
    const { id, applicationId } = route.params || ({} as { id?: string; applicationId?: string });
    const [openProject, setOpenProject] = useState<PortfolioProject | null>(null);

    useEffect(() => {
        logApplicationEvent(applicationId, "profile_viewed");
    }, [applicationId]);
    const { user: currentUser, refreshCurrentUser } = useApp();

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [profile, setProfile] = useState<IPublicFreelancerProfile | null>(null);
    const [isFollowing, setIsFollowing] = useState(false);
    const [followLoading, setFollowLoading] = useState(false);
    const [messageLoading, setMessageLoading] = useState(false);

    const { sendMessage } = useFirebase();


    const showFollow =
        currentUser?.role === "freelancer" &&
        !!currentUser?._id &&
        !!id &&
        String(currentUser._id) !== String(id);

    const loadProfile = useCallback(async () => {
        if (!id) {
            setError("Missing profile id.");
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const data = await apiClient(`/profile/${id}`);
            setProfile(data as IPublicFreelancerProfile);
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : "Could not load profile.";
            setError(msg);
            setProfile(null);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    useEffect(() => {
        if (!showFollow || !id) {
            setIsFollowing(false);
            return;
        }
        let cancelled = false;
        (async () => {
            try {
                const s = await apiClient(`/follow/status/${id}`);
                if (!cancelled) setIsFollowing(!!s.isFollowing);
            } catch {
                if (!cancelled) setIsFollowing(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [showFollow, id]);

    const toggleFollow = useCallback(async () => {
        if (!id || followLoading) return;
        setFollowLoading(true);
        try {
            if (isFollowing) {
                await apiClient(`/follow/${id}`, { method: "DELETE" });
                setIsFollowing(false);
                setProfile((p) =>
                    p ? { ...p, followers: Math.max(0, (p.followers ?? 0) - 1) } : p
                );
            } else {
                await apiClient(`/follow/${id}`, { method: "POST" });
                setIsFollowing(true);
                setProfile((p) => (p ? { ...p, followers: (p.followers ?? 0) + 1 } : p));
            }
            await refreshCurrentUser();
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : "Try again.";
            Alert.alert("Follow", msg);
        } finally {
            setFollowLoading(false);
        }
    }, [id, followLoading, isFollowing, refreshCurrentUser]);

    const openPortfolioInApp = useCallback(
        (rawUrl: string, pageTitle = "Portfolio") => {
            const u = normalizeHttpUrl(rawUrl);
            if (u) {
                navigation.navigate("WebContent", { url: u, title: pageTitle });
            } else {
                Alert.alert("Invalid link", "This portfolio URL does not look valid.");
            }
        },
        [navigation],
    );

    const openResume = useCallback(
        (url: string, name?: string, resumePublicId?: string) => {
            logApplicationEvent(applicationId, "resume_viewed");
            openPdfViewer(navigation, {
                url,
                publicId: resumePublicId,
                fileName: name,
                title: "Resume",
            });
        },
        [navigation, applicationId],
    );

    const isHiringViewer = isHiringRole(currentUser?.role);
    const [inviting, setInviting] = useState(false);

    const sendInvite = async (job: { _id: string; title: string }) => {
        setInviting(true);
        try {
            await apiClient(`/jobs/${job._id}/invite`, { method: "POST", body: { freelancerId: id } });
            toast.success(`Invited ${profile?.name?.split(" ")[0] || "them"} to "${job.title}".`);
        } catch (e: unknown) {
            Alert.alert("Couldn't send invite", e instanceof Error ? e.message : "Please try again.");
        } finally {
            setInviting(false);
        }
    };

    const handleInvite = async () => {
        if (!id || inviting) return;
        setInviting(true);
        let open: { _id: string; title: string }[] = [];
        try {
            const mine = await apiClient("/jobs/my/postings?limit=50");
            open = (mine || []).filter((j: any) => j.status !== "closed");
        } catch {
            Alert.alert("Couldn't load your jobs", "Check your connection and try again.");
            setInviting(false);
            return;
        }
        setInviting(false);
        if (open.length === 0) {
            Alert.alert("No open jobs", "Post a job first, then invite freelancers to apply.", [
                { text: "Not now", style: "cancel" },
                { text: "Post a job", onPress: () => navigation.navigate("CreateJob") },
            ]);
            return;
        }
        if (open.length === 1) {
            sendInvite(open[0]);
            return;
        }
        Alert.alert("Invite to which job?", undefined, [
            ...open.slice(0, 6).map((j) => ({ text: j.title, onPress: () => sendInvite(j) })),
            { text: "Cancel", style: "cancel" as const },
        ]);
    };

    const handleMessagePress = useCallback(async () => {
        if (!id || !profile || !currentUser?._id || messageLoading) return;
        setMessageLoading(true);
        try {
            // Build/ensure conversation exists with metadata
            const convId = await sendMessage(
                currentUser._id,
                id,
                "",                                 // empty text = just ensure thread
                currentUser.name,                   // senderName
                currentUser.avatar || currentUser.profilePic,
                profile.name,                       // receiverName
                profile.avatar || profile.profilePic
            );

            navigation.navigate("Chat", {
                conversationId: convId,
                participantId: id,
                participantName: profile.name,
                participantAvatar: profile.avatar || profile.profilePic,
            });
        } catch (e) {
            console.error("[FreelancerProfile] handleMessagePress error:", e);
            Alert.alert("Error", "Could not start a conversation. Please try again.");
        } finally {
            setMessageLoading(false);
        }
    }, [id, profile, currentUser, messageLoading, sendMessage, navigation]);

    const topPaddingOffset = Platform.OS === "ios" ? insets.top : 20;


    const avatarUri = profile?.avatar || profile?.profilePic;
    const title = profile?.tagline?.trim() || "Freelancer";
    const reviewsList = profile?.freelancerReviews ?? [];
    const reviewsCount = reviewsList.length;
    const portfolioList = (profile?.portfolioItems ?? []).filter((p) => p?.imageUrl || p?.images?.length || p?.title);
    const ratingVal = profile?.rating ?? 0;
    const successPct =
        ratingVal > 0 ? Math.min(100, Math.round((ratingVal / 5) * 100)) : 0;

    if (loading && !profile) {
        return (
            <View style={[styles.profileRoot, { backgroundColor: colors.background }]}>
                <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
                <View style={[styles.headerActions, { backgroundColor: colors.headerBackground, paddingTop: topPaddingOffset + 6 }]}>
                    <TouchableOpacity
                        style={[styles.circularActionBtn, { backgroundColor: 'transparent' }]}
                        onPress={() => navigation.goBack()}
                    >
                        <Feather name="arrow-left" size={20} color="#fff" />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitleLabel, { color: '#fff' }]}>Freelancer Profile</Text>
                    <View style={[styles.circularActionBtn, { backgroundColor: 'transparent' }]} />
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                    <FreelancerProfileSkeleton />
                </ScrollView>
            </View>
        );
    }

    if (error || !profile) {
        return (
            <View style={[styles.centered, { backgroundColor: colors.background, paddingTop: topPaddingOffset, paddingHorizontal: 24 }]}>
                <Text style={{ color: colors.foreground, textAlign: "center", marginBottom: 16 }}>{error || "Profile not found."}</Text>
                <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.retryBtn, { borderColor: colors.primary }]}>
                    <Text style={{ color: colors.primary, fontWeight: "600" }}>Go back</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={loadProfile} style={{ marginTop: 12 }}>
                    <Text style={{ color: colors.primary }}>Retry</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={[styles.profileRoot, { backgroundColor: colors.background }]}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            <View style={[styles.headerActions, { backgroundColor: colors.headerBackground, paddingTop: topPaddingOffset + 6 }]}>
                <TouchableOpacity
                    style={[styles.circularActionBtn, { backgroundColor: 'transparent' }]}
                    onPress={() => navigation.goBack()}
                >
                    <Feather name="arrow-left" size={20} color="#fff" />
                </TouchableOpacity>
                <Text style={[styles.headerTitleLabel, { color: '#fff' }]}>Freelancer Profile</Text>
                <TouchableOpacity style={[styles.circularActionBtn, { backgroundColor: 'transparent' }]}>
                    <Feather name="share-2" size={18} color="#fff" />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={[styles.scrollContentLayout, { paddingBottom: 120 }]} showsVerticalScrollIndicator={false}>
                <View style={[styles.mainHeroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    {avatarUri ? (
                        <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
                    ) : (
                        <View style={[styles.avatarCircleSurface, { backgroundColor: colors.headerBackground }]}>
                            <Text style={styles.avatarInitialLabel}>{profile.name.charAt(0)}</Text>
                        </View>
                    )}
                    {profile.isAvailableForHire !== false && (
                        <View style={[styles.availabilityIndicatorBadge, { backgroundColor: colors.success + "18" }]}>
                            <View style={[styles.pulseStatusDot, { backgroundColor: colors.success }]} />
                            <Text style={[styles.availabilityBadgeLabel, { color: colors.success }]}>Available for hire</Text>
                        </View>
                    )}
                    <View style={styles.profileNameRow}>
                        <Text style={[styles.profileNameHeading, { color: colors.foreground }]}>{profile.name}</Text>
                        <VerifiedBadge isVerified={profile.isVerified} size={18} style={styles.verifiedBadge} />
                    </View>
                    <Text style={[styles.professionalTitleLabel, { color: colors.mutedForeground }]}>{title}</Text>
                    <View style={styles.metadataBriefRow}>
                        <Feather name="map-pin" size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metadataBriefLabel, { color: colors.mutedForeground }]}>
                            {profile.location?.trim() || "Location not set"}
                        </Text>
                        <Text style={[styles.metadataBriefLabel, { color: colors.mutedForeground }]}>•</Text>
                        <Ionicons name="star" size={13} color={colors.warning} />
                        <Text style={[styles.ratingNumericVal, { color: colors.foreground }]}>{ratingVal.toFixed(1)}</Text>
                        <Text style={[styles.metadataBriefLabel, { color: colors.mutedForeground }]}>({reviewsCount} reviews)</Text>
                    </View>
                    {(profile.hourlyRate ?? 0) > 0 || (profile.projectRate ?? 0) > 0 ? (
                        <Text style={[styles.ratesSummaryLabel, { color: colors.success }]}>
                            {formatFreelancerRates(profile.hourlyRate, profile.projectRate)}
                        </Text>
                    ) : null}
                    <Text style={[styles.biographyTextBody, { color: colors.mutedForeground }]}>
                        {profile.bio?.trim() || "No bio yet."}
                    </Text>
                    <View style={styles.skillsTagCloud}>
                        {(profile.skills ?? []).map((skill) => (
                            <View key={skill} style={[styles.skillTagChip, { backgroundColor: colors.blueLight }]}>
                                <Text style={[styles.skillTagLabel, { color: colors.primary }]}>{skill}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                <View style={styles.keyPowerStatsGrid}>
                    {[
                        { label: "Projects", value: String(profile.projectsCompleted ?? 0), color: colors.primary, icon: "briefcase" as const },
                        { label: "Reviews", value: String(reviewsCount), color: colors.warning, icon: "star" as const },
                        { label: "Success", value: `${successPct}%`, color: colors.purpleAccent, icon: "trending-up" as const },
                    ].map((stat) => (
                        <View key={stat.label} style={[styles.individualStatCell, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Feather name={stat.icon} size={18} color={stat.color} />
                            <Text style={[styles.statValueLabel, { color: colors.foreground }]}>{stat.value}</Text>
                            <Text style={[styles.statContextLabel, { color: colors.mutedForeground }]}>{stat.label}</Text>
                        </View>
                    ))}
                </View>

                {(profile.experience?.length ?? 0) === 0 && (profile.education?.length ?? 0) === 0 ? (
                    <Text style={{ color: colors.mutedForeground, marginBottom: 16, lineHeight: 20 }}>
                        No work experience or education listed yet.
                    </Text>
                ) : null}

                {(profile.experience?.length ?? 0) > 0 && (
                    <>
                        <Text style={[styles.sectionHeadingText, { color: colors.foreground }]}>Experience</Text>
                        {profile.experience!.map((exp, idx) => (
                            <View
                                key={`exp-${idx}`}
                                style={[styles.historyCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                            >
                                <View style={[styles.historyIconBox, { backgroundColor: colors.purpleAccent + "18" }]}>
                                    <Feather name="award" size={18} color={colors.purpleAccent} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.historyRoleText, { color: colors.foreground }]}>{exp.role}</Text>
                                    <Text style={[styles.historyCompanyText, { color: colors.mutedForeground }]}>{exp.company}</Text>
                                    <Text style={[styles.historyYearsText, { color: colors.mutedForeground }]}>
                                        {(exp.startYear || "—") + " – " + (exp.endYear || "Present")}
                                    </Text>
                                    {exp.description ? (
                                        <Text style={[styles.historyDescText, { color: colors.mutedForeground }]}>{exp.description}</Text>
                                    ) : null}
                                </View>
                            </View>
                        ))}
                    </>
                )}

                {(profile.education?.length ?? 0) > 0 && (
                    <>
                        <Text style={[styles.sectionHeadingText, { color: colors.foreground, marginTop: 8 }]}>Education</Text>
                        {profile.education!.map((edu, idx) => (
                            <View
                                key={`edu-${idx}`}
                                style={[styles.historyCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                            >
                                <View style={[styles.historyIconBox, { backgroundColor: colors.blueLight }]}>
                                    <Feather name="book" size={18} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.historyRoleText, { color: colors.foreground }]}>{edu.degree}</Text>
                                    <Text style={[styles.historyCompanyText, { color: colors.mutedForeground }]}>{edu.institution}</Text>
                                    <Text style={[styles.historyYearsText, { color: colors.mutedForeground }]}>
                                        {(edu.startYear || "—") + " – " + (edu.endYear || "Present")}
                                    </Text>
                                </View>
                            </View>
                        ))}
                    </>
                )}

                {profile.resumeUrl?.trim() ? (
                    <>
                        <Text style={[styles.sectionHeadingText, { color: colors.foreground }]}>Resume</Text>
                        <TouchableOpacity
                            style={[styles.portfolioLinkBanner, { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 16 }]}
                            onPress={() =>
                                openResume(
                                    profile.resumeUrl!.trim(),
                                    profile.resumeFileName,
                                    profile.resumePublicId,
                                )
                            }
                            activeOpacity={0.85}
                        >
                            <View style={[styles.portfolioLinkIconWrap, { backgroundColor: colors.primary + "18" }]}>
                                <Feather name="file-text" size={20} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.portfolioLinkTitle, { color: colors.foreground }]}>View resume (PDF)</Text>
                                <Text style={[styles.portfolioLinkUrl, { color: colors.mutedForeground }]} numberOfLines={1}>
                                    {profile.resumeFileName?.trim() || "Resume.pdf"}
                                </Text>
                            </View>
                            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
                        </TouchableOpacity>
                    </>
                ) : null}

                <Text style={[styles.sectionHeadingText, { color: colors.foreground }]}>Portfolio</Text>
                {profile.portfolioUrl?.trim() ? (
                    <TouchableOpacity
                        style={[styles.portfolioLinkBanner, { backgroundColor: colors.card, borderColor: colors.primary }]}
                        onPress={() => openPortfolioInApp(profile.portfolioUrl!, "Portfolio")}
                        activeOpacity={0.85}
                    >
                        <View style={[styles.portfolioLinkIconWrap, { backgroundColor: colors.primary + "18" }]}>
                            <Feather name="eye" size={20} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.portfolioLinkTitle, { color: colors.foreground }]}>View portfolio</Text>
                            <Text style={[styles.portfolioLinkUrl, { color: colors.mutedForeground }]} numberOfLines={2}>
                                {profile.portfolioUrl.trim()}
                            </Text>
                        </View>
                        <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
                    </TouchableOpacity>
                ) : null}

                {portfolioList.length === 0 && !profile.portfolioUrl?.trim() && !profile.resumeUrl?.trim() ? (
                    <Text style={{ color: colors.mutedForeground, marginBottom: 20 }}>No portfolio link or gallery items yet.</Text>
                ) : null}

                {portfolioList.length === 0 ? null : (
                    <View style={styles.portfolioDisplayGrid}>
                        {portfolioList.map((item, index) => (
                            <TouchableOpacity
                                key={`${item.title}-${index}`}
                                style={[styles.portfolioGalleryItem, { backgroundColor: colors.muted + "30" }]}
                                activeOpacity={0.85}
                                onPress={() => setOpenProject(item)}
                            >
                                {projectImages(item)[0] ? (
                                    <Image source={{ uri: projectImages(item)[0] }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
                                ) : (
                                    <MaterialCommunityIcons name="image-outline" size={28} color="rgba(255,255,255,0.8)" />
                                )}
                                {projectImages(item).length > 1 ? (
                                    <View style={styles.portfolioCountBadge}>
                                        <Feather name="layers" size={11} color="#FFFFFF" />
                                        <Text style={styles.portfolioCountText}>{projectImages(item).length}</Text>
                                    </View>
                                ) : null}
                                {!!item.title && (
                                    <View style={styles.portfolioTitleOverlay}>
                                        <Text style={styles.portfolioTitleText} numberOfLines={2}>
                                            {item.title}
                                        </Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                <Text style={[styles.sectionHeadingText, { color: colors.foreground }]}>Reviews</Text>
                {reviewsList.length === 0 ? (
                    <Text style={{ color: colors.mutedForeground, marginBottom: 12 }}>No reviews yet.</Text>
                ) : (
                    reviewsList.map((review, idx) => (
                        <View key={`${review.clientName}-${idx}`} style={[styles.peerReviewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <View style={styles.reviewHeaderContext}>
                                <View style={[styles.reviewAuthorAvatarDisk, { backgroundColor: colors.navyMid }]}>
                                    <Text style={styles.reviewAuthorInitial}>{review.clientName.charAt(0)}</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.reviewAuthorNameLabel, { color: colors.foreground }]}>{review.clientName}</Text>
                                    <View style={styles.starsDisplayRow}>
                                        {Array.from({ length: Math.min(5, Math.round(review.rating)) }).map((_, starIndex) => (
                                            <Ionicons key={starIndex} name="star" size={12} color={colors.warning} />
                                        ))}
                                        <Text style={[styles.reviewAgeLabel, { color: colors.mutedForeground }]}>
                                            {" "}
                                            • {review.createdAt ? formatRelativeTime(review.createdAt) : "Recently"}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                            <Text style={[styles.reviewBodyCopy, { color: colors.mutedForeground }]}>{review.comment}</Text>
                        </View>
                    ))
                )}
            </ScrollView>

            <View
                style={[
                    styles.bottomConversionBar,
                    {
                        backgroundColor: colors.card,
                        borderTopColor: colors.border,
                        paddingBottom: Platform.OS === "ios" ? insets.bottom + 10 : 24,
                    },
                ]}
            >
                <View style={styles.bottomActionsRow}>
                    {showFollow ? (
                        <TouchableOpacity
                            style={[
                                styles.followActionBtn,
                                {
                                    borderColor: isFollowing ? colors.border : colors.primary,
                                    backgroundColor: isFollowing ? colors.muted + "12" : "transparent",
                                },
                            ]}
                            onPress={toggleFollow}
                            disabled={followLoading}
                            activeOpacity={0.85}
                        >
                            {followLoading ? (
                                <ActivityIndicator size="small" color={colors.primary} />
                            ) : (
                                <>
                                    <Feather
                                        name={isFollowing ? "check" : "user-plus"}
                                        size={16}
                                        color={isFollowing ? colors.mutedForeground : colors.primary}
                                    />
                                    <Text
                                        style={[
                                            styles.followActionLabel,
                                            { color: isFollowing ? colors.mutedForeground : colors.primary },
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {isFollowing ? "Following" : "Follow"}
                                    </Text>
                                </>
                            )}
                        </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                        style={[styles.secondaryContactActionBtn, { borderColor: colors.primary, flex: 1 }]}
                        onPress={handleMessagePress}
                        disabled={messageLoading}
                        activeOpacity={0.85}
                    >
                        {messageLoading ? (
                            <ActivityIndicator size="small" color={colors.primary} />
                        ) : (
                            <>
                                <Feather name="message-circle" size={18} color={colors.primary} />
                                <Text style={[styles.secondaryContactLabel, { color: colors.primary }]}>Messages</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    {/* Hiring partners invite to one of their open jobs; hiring itself happens from that job's applicants */}
                    {isHiringViewer ? (
                        <TouchableOpacity
                            style={[styles.primaryHireActionBtn, { backgroundColor: colors.buttonPrimary, flex: 1.35 }]}
                            onPress={handleInvite}
                            disabled={inviting}
                            activeOpacity={0.85}
                        >
                            {inviting ? (
                                <ActivityIndicator size="small" color={colors.onButtonPrimary} />
                            ) : (
                                <Text style={[styles.primaryHireActionLabel, { color: colors.onButtonPrimary }]}>Invite to apply</Text>
                            )}
                        </TouchableOpacity>
                    ) : null}
                </View>
            </View>
            <PortfolioViewer
                project={openProject}
                onClose={() => setOpenProject(null)}
                onOpenLink={(url) => {
                    setOpenProject(null);
                    openPortfolioInApp(url, openProject?.title || "Portfolio");
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    portfolioCountBadge: { position: "absolute", top: 6, right: 6, flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
    portfolioCountText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
    profileRoot: { flex: 1 },
    centered: { flex: 1, justifyContent: "center", alignItems: "center" },
    retryBtn: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    headerActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
    circularActionBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    headerTitleLabel: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", marginHorizontal: 10 },
    scrollContentLayout: { paddingHorizontal: 16, paddingTop: 8 },
    mainHeroCard: { borderRadius: 20, padding: 20, borderWidth: 1, alignItems: "center", marginBottom: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 4 },
    avatarImage: { width: 88, height: 88, borderRadius: 44, marginBottom: 10 },
    avatarCircleSurface: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", marginBottom: 10 },
    avatarInitialLabel: { color: "#fff", fontSize: 32, fontWeight: "700" },
    availabilityIndicatorBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 8 },
    pulseStatusDot: { width: 6, height: 6, borderRadius: 3 },
    availabilityBadgeLabel: { fontSize: 11, fontWeight: "600" },
    profileNameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 2 },
    profileNameHeading: { fontSize: 20, fontFamily: Fonts.heading},
    verifiedBadge: { marginTop: 1 },
    professionalTitleLabel: { fontSize: 13, fontWeight: "400", marginBottom: 8 },
    metadataBriefRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 12, flexWrap: "wrap", justifyContent: "center" },
    metadataBriefLabel: { fontSize: 12, fontWeight: "400" },
    ratesSummaryLabel: { fontSize: 13, fontWeight: "600", marginTop: 6, marginBottom: 4 },
    ratingNumericVal: { fontSize: 12, fontWeight: "700" },
    biographyTextBody: { fontSize: 13, fontWeight: "400", textAlign: "center", lineHeight: 19, marginBottom: 14, paddingHorizontal: 8 },
    skillsTagCloud: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
    skillTagChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    skillTagLabel: { fontSize: 12, fontWeight: "500" },
    keyPowerStatsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
    individualStatCell: { width: "47%", borderRadius: 14, padding: 14, borderWidth: 1, alignItems: "center", gap: 4 },
    statValueLabel: { fontSize: 18, fontWeight: "700" },
    statContextLabel: { fontSize: 11, fontWeight: "500" },
    sectionHeadingText: { fontSize: 18, fontWeight: "700", marginBottom: 12 },
    historyCard: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 12,
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        marginBottom: 10,
    },
    historyIconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    historyRoleText: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
    historyCompanyText: { fontSize: 13, fontWeight: "500", marginBottom: 4 },
    historyYearsText: { fontSize: 12, fontWeight: "400" },
    historyDescText: { fontSize: 13, fontWeight: "400", lineHeight: 19, marginTop: 8 },
    portfolioLinkBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderRadius: 16,
        padding: 14,
        borderWidth: 1.5,
        marginBottom: 16,
    },
    portfolioLinkIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    portfolioLinkTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4 },
    portfolioLinkUrl: { fontSize: 12, fontWeight: "400" },
    portfolioDisplayGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
    portfolioGalleryItem: { width: "47%", aspectRatio: 1, borderRadius: 16, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    portfolioTitleOverlay: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: "rgba(0,0,0,0.55)",
        padding: 8,
    },
    portfolioTitleText: { color: "#fff", fontSize: 11, fontWeight: "600" },
    peerReviewCard: { borderRadius: 14, padding: 14, borderWidth: 1, marginBottom: 10 },
    reviewHeaderContext: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
    reviewAuthorAvatarDisk: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    reviewAuthorInitial: { color: "#fff", fontSize: 14, fontWeight: "700" },
    reviewAuthorNameLabel: { fontSize: 13, fontWeight: "600", marginBottom: 2 },
    starsDisplayRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
    reviewAgeLabel: { fontSize: 11, fontWeight: "400" },
    reviewBodyCopy: { fontSize: 13, fontWeight: "400", lineHeight: 19 },
    bottomConversionBar: { padding: 16, borderTopWidth: 1, position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 10 },
    bottomActionsRow: { flexDirection: "row", alignItems: "center", gap: 8, width: "100%" },
    followActionBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 14,
        paddingHorizontal: 12,
        borderRadius: 14,
        borderWidth: 1.5,
        minWidth: 100,
    },
    followActionLabel: { fontSize: 14, fontWeight: "700" },
    secondaryContactActionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1.5, borderRadius: 14, paddingVertical: 14 },
    secondaryContactLabel: { fontSize: 15, fontWeight: "600" },
    primaryHireActionBtn: { borderRadius: 14, paddingVertical: 14, alignItems: "center", justifyContent: "center" },
    primaryHireActionLabel: { fontSize: 15, fontWeight: "700" },
});
