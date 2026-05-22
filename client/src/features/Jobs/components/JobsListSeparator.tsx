import React from "react";
import { StyleSheet, View } from "react-native";
import { useColors } from "@/hooks/useColors";

/** Full-width divider (optional; rows use borderBottom by default). */
export function JobsListSeparator() {
    const colors = useColors();
    return (
        <View style={[styles.separator, { backgroundColor: colors.border }]} />
    );
}

const styles = StyleSheet.create({
    separator: {
        height: StyleSheet.hairlineWidth,
    },
});
