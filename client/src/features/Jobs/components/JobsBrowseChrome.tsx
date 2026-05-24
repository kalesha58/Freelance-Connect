import React, { ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { jobsListChromeShadow } from "@/features/Jobs/jobsListLayout";

interface JobsBrowseChromeProps {
    header: ReactNode;
    filters?: ReactNode;
}

/**
 * Branded blue header block + optional filter section below (Community-style).
 */
export function JobsBrowseChrome({ header, filters }: JobsBrowseChromeProps) {
    const colors = useColors();

    return (
        <View style={styles.root}>
            <View
                style={[
                    styles.brandHeader,
                    jobsListChromeShadow(),
                    {
                        backgroundColor: colors.headerBackground,
                        borderBottomLeftRadius: 24,
                        borderBottomRightRadius: 24,
                    },
                ]}
            >
                {header}
            </View>
            {filters ? (
                <View style={[styles.filterSection, { backgroundColor: colors.background }]}>
                    {filters}
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        width: "100%",
    },
    brandHeader: {
        width: "100%",
        ...Platform.select({
            ios: {
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.12,
                shadowRadius: 8,
            },
            android: { elevation: 6 },
        }),
    },
    filterSection: {
        paddingTop: 14,
        paddingBottom: 4,
    },
});
