import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Dimensions, Animated, Easing } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { jobsListRowSurface } from '@/features/Jobs/jobsListLayout';

const { width } = Dimensions.get('window');

interface SkeletonProps {
    width?: number | string;
    height?: number | string;
    borderRadius?: number;
    style?: any;
}

export const SkeletonItem: React.FC<SkeletonProps> = ({ 
    width: w = '100%', 
    height: h = 20, 
    borderRadius = 4,
    style 
}) => {
    const colors = useColors();
    // One value per skeleton for its whole life; a new one each render restarted the pulse and leaked loops
    const animatedValue = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(animatedValue, {
                    toValue: 1,
                    duration: 1000,
                    easing: Easing.linear,
                    useNativeDriver: true,
                }),
                Animated.timing(animatedValue, {
                    toValue: 0,
                    duration: 1000,
                    easing: Easing.linear,
                    useNativeDriver: true,
                }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [animatedValue]);

    const opacity = animatedValue.interpolate({
        inputRange: [0, 1],
        outputRange: [0.3, 0.7],
    });

    return (
        <Animated.View
            style={[
                {
                    width: w as any,
                    height: h as any,
                    borderRadius,
                    backgroundColor: colors.muted,
                    opacity,
                },
                style,
            ]}
        />
    );
};

export const PostCardSkeleton = () => {
    const colors = useColors();
    return (
        <View
            style={[
                styles.card,
                {
                    backgroundColor: colors.background,
                    borderBottomColor: colors.border,
                },
            ]}
        >
            <View style={styles.header}>
                <SkeletonItem width={40} height={40} borderRadius={20} />
                <View style={styles.headerText}>
                    <SkeletonItem width={120} height={14} style={{ marginBottom: 6 }} />
                    <SkeletonItem width={80} height={10} />
                </View>
            </View>
            <SkeletonItem width="100%" height={width} borderRadius={0} />
            <View style={styles.footer}>
                <View style={styles.actions}>
                    <SkeletonItem width={24} height={24} borderRadius={12} />
                    <SkeletonItem width={24} height={24} borderRadius={12} />
                    <SkeletonItem width={24} height={24} borderRadius={12} />
                </View>
                <SkeletonItem width={60} height={14} style={{ marginTop: 10 }} />
                <SkeletonItem width="90%" height={12} style={{ marginTop: 8 }} />
                <SkeletonItem width="60%" height={12} style={{ marginTop: 6 }} />
            </View>
        </View>
    );
};

const FlatBrowseRowSkeleton = () => {
    const colors = useColors();
    return (
        <View style={jobsListRowSurface(colors)}>
                <View style={styles.flatTopRow}>
                    <SkeletonItem width={160} height={14} borderRadius={4} />
                    <SkeletonItem width={22} height={22} borderRadius={4} />
                </View>
                <SkeletonItem width={80} height={12} style={{ marginTop: 8, marginBottom: 10 }} />
                <SkeletonItem width="92%" height={18} style={{ marginBottom: 12 }} />
                <View style={styles.flatChips}>
                    <SkeletonItem width={72} height={26} borderRadius={16} />
                    <SkeletonItem width={88} height={26} borderRadius={16} />
                    <SkeletonItem width={56} height={26} borderRadius={16} />
                </View>
                <View style={[styles.flatChips, { marginTop: 8 }]}>
                    <SkeletonItem width={100} height={26} borderRadius={16} />
                    <SkeletonItem width={80} height={26} borderRadius={16} />
                </View>
                <View style={styles.flatFooter}>
                    <View style={styles.flatFooterCol}>
                        <SkeletonItem width={130} height={12} />
                        <SkeletonItem width={110} height={12} style={{ marginTop: 8 }} />
                    </View>
                    <View style={[styles.flatFooterCol, styles.flatFooterColRight]}>
                        <SkeletonItem width={100} height={12} />
                        <SkeletonItem width={90} height={12} style={{ marginTop: 8 }} />
                    </View>
                </View>
        </View>
    );
};

export const JobCardSkeleton = () => <FlatBrowseRowSkeleton />;

export const FreelancerCardSkeleton = () => <FlatBrowseRowSkeleton />;

const HistoryCardSkeleton = () => {
    const colors = useColors();
    return (
        <View style={[profileStyles.historyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <SkeletonItem width={40} height={40} borderRadius={12} />
            <View style={profileStyles.historyTextCol}>
                <SkeletonItem width="70%" height={15} style={{ marginBottom: 6 }} />
                <SkeletonItem width="55%" height={13} style={{ marginBottom: 6 }} />
                <SkeletonItem width="40%" height={12} />
            </View>
        </View>
    );
};

const SubscriptionPlanCardSkeleton = () => {
    const colors = useColors();
    return (
        <View style={[subscriptionStyles.planCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={subscriptionStyles.planHeader}>
                <View style={subscriptionStyles.planHeaderCopy}>
                    <SkeletonItem width={100} height={18} />
                    <SkeletonItem width={140} height={16} style={{ marginTop: 8 }} />
                </View>
                <SkeletonItem width={56} height={24} borderRadius={999} />
            </View>
            <SkeletonItem width="100%" height={12} style={{ marginTop: 12 }} />
            <SkeletonItem width="85%" height={12} style={{ marginTop: 6 }} />
            <SkeletonItem width={160} height={12} style={{ marginTop: 10 }} />
            <View style={subscriptionStyles.featureList}>
                <SkeletonItem width="78%" height={13} />
                <SkeletonItem width="72%" height={13} />
                <SkeletonItem width="68%" height={13} />
            </View>
            <SkeletonItem width="100%" height={46} borderRadius={14} style={{ marginTop: 16 }} />
        </View>
    );
};

export const SubscriptionScreenSkeleton = () => {
    const colors = useColors();
    return (
        <View style={subscriptionStyles.root}>
            <View style={[subscriptionStyles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <SkeletonItem width={42} height={42} borderRadius={14} />
                <View style={subscriptionStyles.summaryCopy}>
                    <SkeletonItem width="72%" height={15} />
                    <SkeletonItem width="100%" height={12} style={{ marginTop: 8 }} />
                    <SkeletonItem width="92%" height={12} style={{ marginTop: 6 }} />
                    <SkeletonItem width="64%" height={12} style={{ marginTop: 6 }} />
                </View>
            </View>
            <SubscriptionPlanCardSkeleton />
            <SubscriptionPlanCardSkeleton />
            <SubscriptionPlanCardSkeleton />
        </View>
    );
};

export const FreelancerProfileSkeleton = () => {
    const colors = useColors();
    return (
        <View style={profileStyles.root}>
            <View style={[profileStyles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <SkeletonItem width={88} height={88} borderRadius={44} style={{ marginBottom: 10 }} />
                <SkeletonItem width={180} height={20} style={{ marginBottom: 8 }} />
                <SkeletonItem width={140} height={13} style={{ marginBottom: 10 }} />
                <View style={profileStyles.metaRow}>
                    <SkeletonItem width={120} height={12} />
                    <SkeletonItem width={60} height={12} />
                </View>
                <SkeletonItem width="90%" height={13} style={{ marginTop: 12, marginBottom: 6 }} />
                <SkeletonItem width="75%" height={13} style={{ marginBottom: 6 }} />
                <SkeletonItem width="50%" height={13} style={{ marginBottom: 14 }} />
                <View style={profileStyles.skillRow}>
                    <SkeletonItem width={72} height={26} borderRadius={8} />
                    <SkeletonItem width={88} height={26} borderRadius={8} />
                    <SkeletonItem width={64} height={26} borderRadius={8} />
                </View>
            </View>

            <View style={profileStyles.statsGrid}>
                <View style={[profileStyles.statCell, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <SkeletonItem width={24} height={24} borderRadius={12} />
                    <SkeletonItem width={40} height={18} style={{ marginTop: 6 }} />
                    <SkeletonItem width={56} height={11} style={{ marginTop: 4 }} />
                </View>
                <View style={[profileStyles.statCell, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <SkeletonItem width={24} height={24} borderRadius={12} />
                    <SkeletonItem width={40} height={18} style={{ marginTop: 6 }} />
                    <SkeletonItem width={56} height={11} style={{ marginTop: 4 }} />
                </View>
                <View style={[profileStyles.statCell, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <SkeletonItem width={24} height={24} borderRadius={12} />
                    <SkeletonItem width={40} height={18} style={{ marginTop: 6 }} />
                    <SkeletonItem width={56} height={11} style={{ marginTop: 4 }} />
                </View>
            </View>

            <SkeletonItem width={120} height={18} style={{ marginBottom: 12 }} />
            <HistoryCardSkeleton />
            <HistoryCardSkeleton />

            <SkeletonItem width={100} height={18} style={{ marginTop: 8, marginBottom: 12 }} />
            <HistoryCardSkeleton />
        </View>
    );
};

const profileStyles = StyleSheet.create({
    root: {
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 120,
    },
    heroCard: {
        borderRadius: 20,
        padding: 20,
        borderWidth: 1,
        alignItems: 'center',
        marginBottom: 16,
    },
    metaRow: {
        flexDirection: 'row',
        gap: 8,
        flexWrap: 'wrap',
        justifyContent: 'center',
    },
    skillRow: {
        flexDirection: 'row',
        gap: 6,
        flexWrap: 'wrap',
        justifyContent: 'center',
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 20,
    },
    statCell: {
        width: '47%',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        alignItems: 'center',
    },
    historyCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        marginBottom: 10,
    },
    historyTextCol: {
        flex: 1,
    },
});

const styles = StyleSheet.create({
    card: {
        paddingBottom: 16,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 10,
    },
    headerText: {
        flex: 1,
    },
    footer: {
        paddingHorizontal: 12,
    },
    actions: {
        flexDirection: 'row',
        gap: 16,
        marginTop: 4,
    },
    flatTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    flatChips: {
        flexDirection: 'row',
        gap: 8,
        flexWrap: 'wrap',
    },
    flatFooter: {
        flexDirection: 'row',
        marginTop: 14,
    },
    flatFooterCol: {
        flex: 1,
    },
    flatFooterColRight: {
        alignItems: 'flex-end',
    },
});

const subscriptionStyles = StyleSheet.create({
    root: {
        padding: 16,
        paddingBottom: 48,
        gap: 14,
    },
    summaryCard: {
        flexDirection: 'row',
        gap: 12,
        padding: 16,
        borderRadius: 18,
        borderWidth: 1,
    },
    summaryCopy: {
        flex: 1,
    },
    planCard: {
        borderRadius: 20,
        borderWidth: 1.5,
        padding: 16,
    },
    planHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
    },
    planHeaderCopy: {
        flex: 1,
    },
    featureList: {
        marginTop: 14,
        gap: 8,
    },
});

/** Avatar + two lines: notifications, chats, followers. */
export const ListRowSkeleton = () => (
    <View style={skel.row}>
        <SkeletonItem width={44} height={44} borderRadius={22} />
        <View style={skel.rowBody}>
            <SkeletonItem width="55%" height={14} borderRadius={6} />
            <SkeletonItem width="85%" height={12} borderRadius={6} />
        </View>
    </View>
);

export const ListSkeleton = ({ rows = 7 }: { rows?: number }) => (
    <View>
        {Array.from({ length: rows }).map((_, i) => (
            <ListRowSkeleton key={i} />
        ))}
    </View>
);

/** Title, meta chips and paragraph: job details and similar pages. */
export const DetailSkeleton = () => (
    <View style={skel.detail}>
        <View style={skel.row}>
            <SkeletonItem width={44} height={44} borderRadius={10} />
            <SkeletonItem width="40%" height={14} borderRadius={6} />
        </View>
        <SkeletonItem width="80%" height={24} borderRadius={8} />
        <SkeletonItem width="60%" height={14} borderRadius={6} />
        <View style={skel.chips}>
            <SkeletonItem width={110} height={32} borderRadius={8} />
            <SkeletonItem width={90} height={32} borderRadius={8} />
            <SkeletonItem width={120} height={32} borderRadius={8} />
        </View>
        {[100, 95, 98, 70].map((w, i) => (
            <SkeletonItem key={i} width={`${w}%`} height={12} borderRadius={6} />
        ))}
    </View>
);

/** Cover, avatar and name lines: profile pages. */
export const ProfileSkeleton = () => (
    <View>
        <SkeletonItem width="100%" height={130} borderRadius={0} />
        <View style={skel.profileBody}>
            <SkeletonItem width={104} height={104} borderRadius={52} style={skel.profileAvatar} />
            <SkeletonItem width="50%" height={22} borderRadius={8} />
            <SkeletonItem width="70%" height={14} borderRadius={6} />
            <SkeletonItem width="40%" height={14} borderRadius={6} />
        </View>
    </View>
);

const skel = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
    rowBody: { flex: 1, gap: 8 },
    detail: { padding: 16, gap: 12 },
    chips: { flexDirection: 'row', gap: 8 },
    profileBody: { paddingHorizontal: 16, gap: 10 },
    profileAvatar: { marginTop: -52 },
});
