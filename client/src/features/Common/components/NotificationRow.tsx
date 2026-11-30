import React from "react";
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import Feather from "react-native-vector-icons/Feather";
import { useColors } from "@/hooks/useColors";
import { AppNotification } from "@/context/AppContext";

const JOB_TYPES = new Set([
    "job_application",
    "job_hired",
    "job_rejected",
    "job_posted",
    "job",
    "hire",
]);

function formatRelativeTime(iso: string): string {
    const ts = new Date(iso).getTime();
    if (Number.isNaN(ts)) return "";
    const diff = Date.now() - ts;
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;
    if (diff < minute) return "now";
    if (diff < hour) return `${Math.floor(diff / minute)}m`;
    if (diff < day) return `${Math.floor(diff / hour)}h`;
    if (diff < 7 * day) return `${Math.floor(diff / day)}d`;
    return new Date(iso).toLocaleDateString();
}

interface NotificationRowProps {
    item: AppNotification;
    onPress: (item: AppNotification) => void;
}

function NotificationRowInner({ item, onPress }: NotificationRowProps) {
    const colors = useColors();
    const data = item.data || {};
    const actorName = data.actorName as string | undefined;
    const actorAvatar = data.actorAvatar as string | undefined;
    const showJobCta = JOB_TYPES.has(item.type) && !!data.jobId;

    const renderBody = () => {
        if (actorName && item.body) {
            const body = item.body;
            if (body.startsWith(actorName)) {
                const rest = body.slice(actorName.length);
                return (
                    <Text style={[styles.body, { color: colors.foreground }]} numberOfLines={3}>
                        <Text style={styles.bold}>{actorName}</Text>
                        {rest}
                    </Text>
                );
            }
        }
        return (
            <Text style={[styles.body, { color: colors.foreground }]} numberOfLines={3}>
                {item.title}
                {item.body ? (
                    <Text style={{ color: colors.mutedForeground }}>{` ${item.body}`}</Text>
                ) : null}
            </Text>
        );
    };

    return (
        <TouchableOpacity
            style={[
                styles.row,
                {
                    backgroundColor: !item.read ? colors.blueLight + "55" : colors.background,
                    borderBottomColor: colors.border,
                },
            ]}
            activeOpacity={0.75}
            onPress={() => onPress(item)}
        >
            <View style={styles.unreadCol}>
                {!item.read ? (
                    <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
                ) : (
                    <View style={styles.unreadPlaceholder} />
                )}
            </View>

            <View style={styles.avatarWrap}>
                {actorAvatar ? (
                    <Image source={{ uri: actorAvatar }} style={styles.avatar} />
                ) : (
                    <View style={[styles.avatarFallback, { backgroundColor: colors.muted }]}>
                        <Feather name="user" size={18} color={colors.mutedForeground} />
                    </View>
                )}
            </View>

            <View style={styles.content}>
                {renderBody()}
                {showJobCta ? (
                    <TouchableOpacity
                        style={[styles.cta, { borderColor: colors.primary }]}
                        onPress={() => onPress(item)}
                        activeOpacity={0.8}
                    >
                        <Text style={[styles.ctaText, { color: colors.primary }]}>View job</Text>
                    </TouchableOpacity>
                ) : null}
            </View>

            <View style={styles.metaCol}>
                <Text style={[styles.time, { color: colors.mutedForeground }]}>
                    {formatRelativeTime(item.createdAt)}
                </Text>
                <Feather name="more-horizontal" size={16} color={colors.mutedForeground} />
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: "row",
        alignItems: "flex-start",
        paddingVertical: 14,
        paddingRight: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 10,
    },
    unreadCol: {
        width: 14,
        alignItems: "center",
        paddingTop: 14,
        paddingLeft: 8,
    },
    unreadDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    unreadPlaceholder: {
        width: 8,
        height: 8,
    },
    avatarWrap: {
        paddingTop: 2,
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
    },
    avatarFallback: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        flex: 1,
        gap: 8,
        paddingTop: 2,
    },
    body: {
        fontSize: 14,
        lineHeight: 20,
        fontWeight: "400",
    },
    bold: {
        fontWeight: "700",
    },
    cta: {
        alignSelf: "flex-start",
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1.5,
    },
    ctaText: {
        fontSize: 13,
        fontWeight: "600",
    },
    metaCol: {
        alignItems: "flex-end",
        gap: 8,
        paddingTop: 2,
        minWidth: 36,
    },
    time: {
        fontSize: 12,
        fontWeight: "500",
    },
});

/** Re-renders only when this notification changes (e.g. marked read). */
export const NotificationRow = React.memo(NotificationRowInner, (a, b) => a.item === b.item);
