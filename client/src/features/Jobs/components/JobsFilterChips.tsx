import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useColors } from "@/hooks/useColors";

export type JobsChipId = "filters" | "rate" | "remote" | "category";

export interface JobsFilterChip {
    id: JobsChipId | string;
    label: string;
    icon?: "filter" | "chevron";
    active?: boolean;
}

interface JobsFilterChipsProps {
    chips: JobsFilterChip[];
    filterBadgeCount?: number;
    onChipPress: (chip: JobsFilterChip) => void;
    onFiltersPress: () => void;
}

export function JobsFilterChips({
    chips,
    filterBadgeCount = 0,
    onChipPress,
    onFiltersPress,
}: JobsFilterChipsProps) {
    const colors = useColors();

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            style={styles.scroll}
        >
            <TouchableOpacity
                style={[
                    styles.chip,
                    styles.filtersChip,
                    {
                        backgroundColor: filterBadgeCount > 0 ? colors.primary + "12" : colors.card,
                        borderColor: filterBadgeCount > 0 ? colors.primary + "40" : colors.border,
                    },
                ]}
                onPress={onFiltersPress}
                activeOpacity={0.8}
            >
                <Feather name="sliders" size={15} color={filterBadgeCount > 0 ? colors.primary : colors.foreground} />
                <Text
                    style={[
                        styles.chipLabel,
                        { color: filterBadgeCount > 0 ? colors.primary : colors.foreground },
                    ]}
                >
                    Filters
                </Text>
                {filterBadgeCount > 0 && (
                    <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                        <Text style={styles.badgeText}>{filterBadgeCount > 9 ? "9+" : filterBadgeCount}</Text>
                    </View>
                )}
            </TouchableOpacity>

            {chips.map((chip) => {
                const isActive = chip.active;
                return (
                    <TouchableOpacity
                        key={chip.id}
                        style={[
                            styles.chip,
                            {
                                backgroundColor: isActive ? colors.primary : colors.card,
                                borderColor: isActive ? colors.primary : colors.border,
                            },
                        ]}
                        onPress={() => onChipPress(chip)}
                        activeOpacity={0.8}
                    >
                        <Text
                            style={[
                                styles.chipLabel,
                                { color: isActive ? colors.onButtonPrimary : colors.foreground },
                            ]}
                        >
                            {chip.label}
                        </Text>
                        {chip.icon === "chevron" && (
                            <Ionicons
                                name="chevron-down"
                                size={14}
                                color={isActive ? colors.onButtonPrimary : colors.mutedForeground}
                            />
                        )}
                    </TouchableOpacity>
                );
            })}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    scroll: {
        marginBottom: 4,
    },
    filtersChip: {
        paddingRight: 16,
    },
    scrollContent: {
        paddingHorizontal: 16,
        gap: 8,
        alignItems: "center",
    },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        height: 36,
        paddingHorizontal: 14,
        borderRadius: 18,
        borderWidth: 1,
        gap: 4,
    },
    chipLabel: {
        fontSize: 14,
        fontWeight: "600",
    },
    badge: {
        position: "absolute",
        top: -4,
        right: -4,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 4,
    },
    badgeText: {
        color: "#fff",
        fontSize: 10,
        fontWeight: "700",
    },
});
