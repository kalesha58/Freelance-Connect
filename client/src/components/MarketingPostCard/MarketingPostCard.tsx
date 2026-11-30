import React from "react";
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import Feather from "react-native-vector-icons/Feather";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useColors } from "@/hooks/useColors";
import { formatRelativeTime } from "@/utils/formatRelativeTime";
import { openExternalLink, openWhatsApp } from "@/utils/openWhatsApp";
import type { Post } from "@/context/AppContext";

interface MarketingPostCardProps {
    post: Post;
}

export function MarketingPostCard({ post }: MarketingPostCardProps) {
    const colors = useColors();
    const imageUri = post.imageUrl;
    const displayName = post.userName || "Kaam Hub Connect";
    const headline = post.title || displayName;

    const handleWhatsApp = () => {
        if (!post.whatsappNumber) {
            return;
        }
        openWhatsApp(post.whatsappNumber, post.whatsappMessage);
    };

    const handleLink = () => {
        if (post.externalLink) {
            openExternalLink(post.externalLink);
        }
    };

    return (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    {post.userAvatar ? (
                        <Image source={{ uri: post.userAvatar }} style={styles.avatar} />
                    ) : (
                        <View style={[styles.avatarFallback, { backgroundColor: colors.primary + "22" }]}>
                            <Feather name="speaker" size={16} color={colors.primary} />
                        </View>
                    )}
                    <View style={styles.headerText}>
                        <Text style={[styles.displayName, { color: colors.foreground }]} numberOfLines={1}>
                            {displayName}
                        </Text>
                        <View style={styles.metaRow}>
                            <View style={[styles.badge, { backgroundColor: colors.primary + "18" }]}>
                                <Text style={[styles.badgeText, { color: colors.primary }]}>Marketing</Text>
                            </View>
                            {post.createdAt ? (
                                <Text style={[styles.time, { color: colors.mutedForeground }]}>
                                    {formatRelativeTime(post.createdAt)}
                                </Text>
                            ) : null}
                        </View>
                    </View>
                </View>
            </View>

            {headline ? (
                <Text style={[styles.title, { color: colors.foreground }]}>{headline}</Text>
            ) : null}

            {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
            ) : null}

            {post.caption ? (
                <Text style={[styles.caption, { color: colors.mutedForeground }]}>{post.caption}</Text>
            ) : null}

            <View style={styles.actions}>
                <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: "#25D366" }]}
                    onPress={handleWhatsApp}
                    activeOpacity={0.85}
                >
                    <MaterialCommunityIcons name="whatsapp" size={18} color="#fff" />
                    <Text style={styles.primaryBtnText}>
                        {post.ctaWhatsAppLabel || "Contact on WhatsApp"}
                    </Text>
                </TouchableOpacity>

                {post.externalLink ? (
                    <TouchableOpacity
                        style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
                        onPress={handleLink}
                        activeOpacity={0.85}
                    >
                        <Feather name="external-link" size={16} color={colors.primary} />
                        <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                            {post.ctaLinkLabel || "Learn more"}
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        marginHorizontal: 0,
        marginBottom: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        paddingBottom: 16,
        paddingTop: 12,
        paddingHorizontal: 16,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 10,
    },
    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    avatarFallback: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    headerText: {
        marginLeft: 10,
        flex: 1,
    },
    displayName: {
        fontSize: 14,
        fontWeight: "700",
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginTop: 2,
    },
    badge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
    },
    badgeText: {
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 0.2,
    },
    time: {
        fontSize: 12,
    },
    title: {
        fontSize: 16,
        fontWeight: "800",
        marginBottom: 10,
        letterSpacing: -0.2,
    },
    image: {
        width: "100%",
        aspectRatio: 1,
        borderRadius: 12,
        marginBottom: 10,
    },
    caption: {
        fontSize: 14,
        lineHeight: 20,
        marginBottom: 12,
    },
    actions: {
        gap: 10,
    },
    primaryBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 12,
        borderRadius: 12,
    },
    primaryBtnText: {
        color: "#fff",
        fontSize: 15,
        fontWeight: "700",
    },
    secondaryBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 11,
        borderRadius: 12,
        borderWidth: 1,
    },
    secondaryBtnText: {
        fontSize: 15,
        fontWeight: "600",
    },
});
