import React from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useColors } from "@/hooks/useColors";

interface JobsBrowseHeaderProps {
    title: string;
    isHiringRole?: boolean;
    onNotificationsPress: () => void;
    onCreateJobPress?: () => void;
}

export function JobsBrowseHeader({
    title,
    isHiringRole,
    onNotificationsPress,
    onCreateJobPress,
}: JobsBrowseHeaderProps) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const topPadding = Platform.OS === "ios" ? insets.top : 20;

    return (
        <View style={[styles.wrapper, { paddingTop: topPadding + 8 }]}>
            <View style={styles.row}>
                <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                    {title}
                </Text>
                <View style={styles.actions}>
                    <TouchableOpacity
                        style={[styles.iconBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
                        onPress={onNotificationsPress}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Ionicons name="notifications-outline" size={22} color={colors.foreground} />
                        <View style={[styles.notifDot, { backgroundColor: colors.destructive }]} />
                    </TouchableOpacity>
                    {isHiringRole && onCreateJobPress && (
                        <TouchableOpacity
                            style={[styles.iconBtn, { backgroundColor: colors.primary }]}
                            onPress={onCreateJobPress}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            <Feather name="plus" size={22} color={colors.onButtonPrimary} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        paddingHorizontal: 16,
        paddingBottom: 12,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    title: {
        fontSize: 26,
        fontWeight: "800",
        letterSpacing: -0.5,
        flex: 1,
        paddingRight: 12,
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    iconBtn: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
    },
    notifDot: {
        position: "absolute",
        top: 10,
        right: 10,
        width: 8,
        height: 8,
        borderRadius: 4,
    },
});
