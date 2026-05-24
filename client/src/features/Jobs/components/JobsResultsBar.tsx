import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Feather from "react-native-vector-icons/Feather";
import { useColors } from "@/hooks/useColors";

interface JobsResultsBarProps {
    filteredCount: number;
    totalCount: number;
    isHiringRole?: boolean;
    onResetPress: () => void;
    hasActiveFilters?: boolean;
}

export function JobsResultsBar({
    filteredCount,
    totalCount,
    isHiringRole,
    onResetPress,
    hasActiveFilters = false,
}: JobsResultsBarProps) {
    const colors = useColors();
    const label = isHiringRole ? "Freelancers" : "Open jobs";

    return (
        <View style={styles.wrapper}>
            <View style={styles.countBlock}>
                <Text style={[styles.countNumber, { color: colors.foreground }]}>{filteredCount}</Text>
                <Text style={[styles.countLabel, { color: colors.mutedForeground }]}>
                    {label}{filteredCount === 1 ? "" : ""} · {totalCount} total
                </Text>
            </View>
            {hasActiveFilters ? (
                <TouchableOpacity
                    style={[styles.resetBtn, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }]}
                    onPress={onResetPress}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="rotate-ccw" size={14} color={colors.primary} />
                    <Text style={[styles.resetText, { color: colors.primary }]}>Reset</Text>
                </TouchableOpacity>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 4,
        paddingBottom: 12,
    },
    countBlock: {
        flex: 1,
    },
    countNumber: {
        fontSize: 22,
        fontWeight: "800",
        letterSpacing: -0.5,
    },
    countLabel: {
        fontSize: 13,
        fontWeight: "500",
        marginTop: 2,
    },
    resetBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
    },
    resetText: {
        fontSize: 13,
        fontWeight: "700",
    },
});
