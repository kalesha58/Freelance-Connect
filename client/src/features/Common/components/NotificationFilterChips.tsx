import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";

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

export function NotificationFilterChips({ active, onChange }: NotificationFilterChipsProps) {
    const colors = useColors();

    return (
        <View style={styles.wrapper}>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.row}
            >
                {FILTERS.map((filter) => {
                    const isActive = active === filter.key;
                    return (
                        <TouchableOpacity
                            key={filter.key}
                            style={[
                                styles.chip,
                                isActive
                                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                                    : { backgroundColor: colors.card, borderColor: colors.border },
                            ]}
                            onPress={() => onChange(filter.key)}
                            activeOpacity={0.8}
                        >
                            <Text
                                style={[
                                    styles.chipLabel,
                                    { color: isActive ? "#fff" : colors.mutedForeground },
                                ]}
                            >
                                {filter.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        paddingVertical: 10,
    },
    row: {
        paddingHorizontal: 16,
        gap: 8,
    },
    chip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
    },
    chipLabel: {
        fontSize: 13,
        fontWeight: "600",
    },
});
