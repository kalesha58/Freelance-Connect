import React, { ReactNode } from "react";
import { Platform, StatusBar, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { JobsBrowseChrome, JobsBrowseHeader } from "@/features/Jobs/components";
import { useColors } from "@/hooks/useColors";

interface BrowseScreenHeaderProps {
    title: string;
    subtitle?: string;
    leftAction?: ReactNode;
    rightActions?: ReactNode;
    paddingBottom?: number;
}

export function BrowseScreenHeader({
    title,
    subtitle,
    leftAction,
    rightActions,
    paddingBottom = 14,
}: BrowseScreenHeaderProps) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const statusBarInset =
        Platform.OS === "android"
            ? Math.max(insets.top, StatusBar.currentHeight ?? 0)
            : insets.top;

    return (
        <>
            <StatusBar
                barStyle="light-content"
                backgroundColor={Platform.OS === "android" ? "transparent" : colors.headerBackground}
                translucent
            />
            {Platform.OS === "android" && statusBarInset > 0 ? (
                <View
                    pointerEvents="none"
                    style={[
                        styles.statusBarFill,
                        {
                            height: statusBarInset,
                            backgroundColor: colors.headerBackground,
                        },
                    ]}
                />
            ) : null}
            <JobsBrowseChrome
                header={
                    <JobsBrowseHeader
                        paddingTop={statusBarInset}
                        paddingBottom={paddingBottom}
                        title={title}
                        subtitle={subtitle}
                        leftAction={leftAction}
                        rightActions={rightActions}
                    />
                }
            />
        </>
    );
}

const styles = StyleSheet.create({
    statusBarFill: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
});
