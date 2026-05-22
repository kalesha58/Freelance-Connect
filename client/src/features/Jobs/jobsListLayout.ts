import { Platform, StyleSheet, ViewStyle } from "react-native";

/** Horizontal inset for search/filter chrome (list rows are full-width flat). */
export const JOBS_LIST_GUTTER = 16;

type JobsListColors = {
    muted: string;
    card: string;
    border: string;
    background: string;
};

/** Top chrome: search, filters, results count (light gray). */
export function jobsListChromeBackground(colors: JobsListColors): string {
    return colors.muted;
}

/** Job list body: flat rows on solid white. */
export function jobsListContentBackground(colors: JobsListColors): string {
    return colors.card;
}

/** Subtle elevation under the gray chrome block (reference mockup). */
export function jobsListChromeShadow(): ViewStyle {
    return Platform.select({
        ios: {
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.08,
            shadowRadius: 6,
        },
        android: {
            elevation: 4,
        },
        default: {},
    });
}

export const jobsListChromeSection: ViewStyle = {
    paddingBottom: 12,
    zIndex: 2,
};

/** Flat row on white list — hairline divider only. */
export function jobsListRowSurface(colors: JobsListColors): ViewStyle {
    return {
        backgroundColor: jobsListContentBackground(colors),
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
        paddingHorizontal: 16,
        paddingTop: 14,
        paddingBottom: 16,
    };
}

/** @deprecated Use jobsListChromeBackground */
export function jobsListScreenBackground(colors: JobsListColors): string {
    return jobsListChromeBackground(colors);
}
