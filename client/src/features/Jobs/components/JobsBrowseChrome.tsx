import React, { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import {
    jobsListChromeBackground,
    jobsListChromeSection,
    jobsListChromeShadow,
} from "@/features/Jobs/jobsListLayout";

interface JobsBrowseChromeProps {
    children: ReactNode;
}

/** Gray header/filter block with bottom shadow above the white job list. */
export function JobsBrowseChrome({ children }: JobsBrowseChromeProps) {
    const colors = useColors();
    return (
        <View
            style={[
                styles.chrome,
                jobsListChromeSection,
                jobsListChromeShadow(),
                { backgroundColor: jobsListChromeBackground(colors) },
            ]}
        >
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    chrome: {
        width: "100%",
    },
});
