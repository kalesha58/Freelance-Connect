import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { hapticSelection } from "@/utils/haptics";

export type NotificationFilter = "all" | "jobs" | "myPosts" | "community";

const FILTERS: { key: NotificationFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "jobs", label: "Jobs" },
    { key: "myPosts", label: "My posts" },
    { key: "community", label: "Community" },
];

interface NotificationFilterChipsProps {
    active: NotificationFilter;
    onChange: (filter: NotificationFilter) => void;
}

/**
 * Segmented control for notification filters. Segments share the width equally,
 * so labels never get clipped or pushed off-screen.
 */
export function NotificationFilterChips({ active, onChange }: NotificationFilterChipsProps) {
    const colors = useColors();

    return (
        <View style={[styles.track, { backgroundColor: colors.muted }]}>
            {FILTERS.map((filter) => {
                const isActive = active === filter.key;
                return (
                    <TouchableOpacity
                        key={filter.key}
                        style={[styles.segment, isActive && [styles.segmentActive, { backgroundColor: colors.card }]]}
                        onPress={() => {
                            if (!isActive) hapticSelection();
                            onChange(filter.key);
                        }}
                        activeOpacity={0.8}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: isActive }}
                    >
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.segmentLabel,
                                {
                                    color: isActive ? colors.primary : colors.mutedForeground,
                                    fontWeight: isActive ? "700" : "500",
                                },
                            ]}
                        >
                            {filter.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    track: {
        flexDirection: "row",
        borderRadius: 12,
        padding: 3,
    },
    segment: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 8,
        borderRadius: 9,
    },
    segmentActive: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 3,
        elevation: 2,
    },
    segmentLabel: {
        fontSize: 13,
    },
});
