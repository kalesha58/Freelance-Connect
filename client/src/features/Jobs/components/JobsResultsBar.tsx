import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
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
    const prefix = isHiringRole ? "Talent results" : "Job results";

    return (
        <View style={styles.wrapper}>
            <Text style={[styles.countText, { color: colors.foreground }]}>
                {prefix}: {filteredCount} out of {totalCount}
            </Text>
            {hasActiveFilters && (
                <TouchableOpacity onPress={onResetPress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={[styles.resetText, { color: colors.primary }]}>Reset filters</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 12,
    },
    countText: {
        fontSize: 14,
        fontWeight: "600",
        flex: 1,
        paddingRight: 8,
    },
    resetText: {
        fontSize: 14,
        fontWeight: "600",
    },
});
