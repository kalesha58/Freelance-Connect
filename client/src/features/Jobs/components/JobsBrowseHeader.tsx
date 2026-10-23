import React, { ReactNode } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useColors } from "@/hooks/useColors";
import { Fonts } from "@/theme";

interface JobsBrowseHeaderProps {
    paddingTop: number;
    title: string;
    subtitle?: string;
    leftAction?: ReactNode;
    rightActions?: ReactNode;
    paddingBottom?: number;
    isHiringRole?: boolean;
    onNotificationsPress?: () => void;
    onCreateJobPress?: () => void;
    notificationUnreadCount?: number;
}

export function BrowseHeaderIconButton({
    children,
    onPress,
    accessibilityLabel,
    disabled,
}: {
    children: ReactNode;
    onPress?: () => void;
    accessibilityLabel?: string;
    disabled?: boolean;
}) {
    return (
        <TouchableOpacity
            style={styles.iconPill}
            onPress={onPress}
            disabled={disabled}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={accessibilityLabel}
        >
            {children}
        </TouchableOpacity>
    );
}

export function JobsBrowseHeader({
    paddingTop,
    title,
    subtitle,
    leftAction,
    rightActions,
    paddingBottom = 4,
    isHiringRole,
    onNotificationsPress,
    onCreateJobPress,
    notificationUnreadCount = 0,
}: JobsBrowseHeaderProps) {
    const colors = useColors();
    const defaultActions = (
        <>
            {onNotificationsPress ? (
                <BrowseHeaderIconButton onPress={onNotificationsPress} accessibilityLabel="Notifications">
                    <Ionicons name="notifications-outline" size={20} color="#fff" />
                    {notificationUnreadCount > 0 ? <View style={[styles.notifDot, { backgroundColor: colors.destructive, borderColor: colors.card }]} /> : null}
                </BrowseHeaderIconButton>
            ) : null}
            {isHiringRole && onCreateJobPress ? (
                <BrowseHeaderIconButton onPress={onCreateJobPress} accessibilityLabel="Post a job">
                    <Feather name="plus-square" size={20} color="#fff" />
                </BrowseHeaderIconButton>
            ) : null}
        </>
    );

    return (
        <View style={[styles.wrapper, { paddingTop: paddingTop + 8, paddingBottom }]}>
            <View style={styles.row}>
                {leftAction ? <View style={styles.leftAction}>{leftAction}</View> : null}
                <View style={[styles.titleBlock, leftAction ? styles.titleBlockWithLeft : null]}>
                    <Text style={styles.title} numberOfLines={1}>
                        {title}
                    </Text>
                    {subtitle ? (
                        <Text style={styles.subtitle} numberOfLines={1}>
                            {subtitle}
                        </Text>
                    ) : null}
                </View>
                <View style={styles.actions}>{rightActions ?? defaultActions}</View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        paddingHorizontal: 16,
        paddingBottom: 4,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    leftAction: {
        marginRight: 8,
    },
    titleBlock: {
        flex: 1,
        paddingRight: 12,
    },
    titleBlockWithLeft: {
        paddingRight: 8,
    },
    title: {
        fontSize: 26,
        fontFamily: Fonts.headingHeavy,
        letterSpacing: -0.6,
        color: "#fff",
    },
    subtitle: {
        fontSize: 13,
        fontWeight: "500",
        color: "rgba(255,255,255,0.75)",
        marginTop: 2,
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    iconPill: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    notifDot: {
        position: "absolute",
        top: 8,
        right: 8,
        width: 8,
        height: 8,
        borderRadius: 4,
        borderWidth: 1.5,
    },
});
