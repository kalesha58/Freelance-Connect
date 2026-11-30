import React, { useCallback, useMemo } from "react";
import {
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import LinearGradient from "react-native-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import { launchImageLibrary } from "react-native-image-picker";

import { toast } from "@/components/AppFeedback";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { ColorsType } from "@/theme/colors";
import { IStatus } from "@/navigation/types";

const RING_SIZE = 68;
const RING_PADDING = 3;
const AVATAR_SIZE = RING_SIZE - RING_PADDING * 2;

interface StatusGroup {
    userId: string;
    userName: string;
    userAvatar?: string;
    statuses: IStatus[];
    hasUnviewed: boolean;
}

function groupStatusesByUser(statuses: IStatus[]): Record<string, StatusGroup> {
    const groups: Record<string, StatusGroup> = {};
    for (const status of statuses) {
        if (!groups[status.userId]) {
            groups[status.userId] = {
                userId: status.userId,
                userName: status.userName,
                userAvatar: status.userAvatar,
                statuses: [],
                hasUnviewed: false,
            };
        }
        groups[status.userId].statuses.push(status);
        if (!status.viewed) groups[status.userId].hasUnviewed = true;
    }
    for (const g of Object.values(groups)) {
        g.statuses.sort((a, b) => a.createdAt - b.createdAt);
    }
    return groups;
}

function StoryRing({
    children,
    colors,
    gradient,
    dashed,
}: {
    children: React.ReactNode;
    colors: ColorsType;
    gradient?: boolean;
    dashed?: boolean;
}) {
    const inner = (
        <View style={[styles.ringInner, { backgroundColor: colors.card }]}>{children}</View>
    );

    if (dashed) {
        return (
            <View style={[styles.dashedRing, { borderColor: colors.border }]}>
                {inner}
            </View>
        );
    }

    if (gradient) {
        return (
            <LinearGradient
                colors={[colors.primary, colors.purpleAccent]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.gradientRing}
            >
                {inner}
            </LinearGradient>
        );
    }

    return (
        <View style={[styles.mutedRing, { borderColor: colors.border }]}>{inner}</View>
    );
}

export function StatusRow() {
    const colors = useColors();
    const navigation = useNavigation<any>();
    const { user, statuses } = useApp();

    const groups = useMemo(() => groupStatusesByUser(statuses), [statuses]);
    const myGroup = user ? groups[user._id] : undefined;
    const otherGroups = useMemo(
        () =>
            Object.values(groups)
                .filter((g) => g.userId !== user?._id)
                .sort((a, b) => {
                    if (a.hasUnviewed !== b.hasUnviewed) return a.hasUnviewed ? -1 : 1;
                    const latestA = Math.max(...a.statuses.map((s) => s.createdAt));
                    const latestB = Math.max(...b.statuses.map((s) => s.createdAt));
                    return latestB - latestA;
                }),
        [groups, user?._id]
    );

    const handleAddStatus = useCallback(async () => {
        try {
            const result = await launchImageLibrary({
                mediaType: "photo",
                quality: 0.5,
                maxWidth: 1000,
                maxHeight: 1000,
                selectionLimit: 1,
            });
            if (result.didCancel) return;
            const asset = result.assets?.[0];
            if (!asset?.uri) return;
            navigation.navigate("CreateStatus", { imageUri: asset.uri });
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : "Could not add status. Please try again.";
            toast.error(msg);
        }
    }, [navigation]);

    const openViewer = useCallback(
        (group: StatusGroup) => {
            if (!group.statuses.length) return;
            navigation.navigate("StatusViewer", {
                statuses: group.statuses,
                initialIndex: 0,
            });
        },
        [navigation]
    );

    const AvatarContent = useCallback(
        ({ avatar, name, bg }: { avatar?: string; name: string; bg: string }) =>
            avatar ? (
                <Image source={{ uri: avatar }} style={styles.avatarImg} />
            ) : (
                <View style={[styles.avatarFallback, { backgroundColor: bg }]}>
                    <Text style={styles.avatarInitial}>{name.charAt(0).toUpperCase()}</Text>
                </View>
            ),
        []
    );

    const renderMyStory = useCallback(() => {
        const hasStory = !!myGroup;
        const showGradient = hasStory && (myGroup?.hasUnviewed ?? false);

        return (
            <TouchableOpacity
                style={styles.storyItem}
                onPress={hasStory ? () => openViewer(myGroup!) : handleAddStatus}
                activeOpacity={0.8}
            >
                <View style={styles.ringWrapper}>
                    <StoryRing
                        colors={colors}
                        gradient={showGradient}
                        dashed={!hasStory}
                    >
                        <AvatarContent
                            avatar={user?.avatar || user?.profilePic}
                            name={user?.name ?? "?"}
                            bg={colors.primary}
                        />
                    </StoryRing>
                    <TouchableOpacity
                        style={[styles.plusBadge, { backgroundColor: colors.primary, borderColor: colors.card }]}
                        onPress={handleAddStatus}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                        <Feather name="plus" size={11} color="#fff" />
                    </TouchableOpacity>
                    {myGroup && myGroup.statuses.length > 1 && (
                        <View style={[styles.countBadge, { backgroundColor: colors.primary, borderColor: colors.card }]}>
                            <Text style={styles.countBadgeText}>{myGroup.statuses.length}</Text>
                        </View>
                    )}
                </View>
                <Text style={[styles.storyLabel, { color: colors.foreground }]} numberOfLines={1}>
                    {hasStory ? "Your Story" : "Add Status"}
                </Text>
            </TouchableOpacity>
        );
    }, [myGroup, colors, openViewer, handleAddStatus, AvatarContent]);

    const renderOtherGroup = ({ item }: { item: StatusGroup }) => (
        <TouchableOpacity
            style={styles.storyItem}
            onPress={() => openViewer(item)}
            activeOpacity={0.8}
        >
            <View style={styles.ringWrapper}>
                <StoryRing colors={colors} gradient={item.hasUnviewed}>
                    <AvatarContent avatar={item.userAvatar} name={item.userName} bg={colors.purpleAccent} />
                </StoryRing>
                {item.statuses.length > 1 && (
                    <View style={[styles.countBadge, { backgroundColor: colors.primary, borderColor: colors.card }]}>
                        <Text style={styles.countBadgeText}>{item.statuses.length}</Text>
                    </View>
                )}
            </View>
            <Text style={[styles.storyLabel, { color: colors.foreground }]} numberOfLines={1}>
                {item.userName.split(" ")[0]}
            </Text>
        </TouchableOpacity>
    );

    return (
        <View style={[styles.container, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
            <FlatList
                data={otherGroups}
                keyExtractor={(g) => g.userId}
                renderItem={renderOtherGroup}
                ListHeaderComponent={renderMyStory}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        paddingVertical: 12,
    },
    listContent: {
        paddingHorizontal: 12,
        paddingBottom: 2,
    },
    storyItem: {
        alignItems: "center",
        width: 76,
        marginRight: 10,
    },
    ringWrapper: {
        position: "relative",
        marginBottom: 6,
    },
    gradientRing: {
        width: RING_SIZE,
        height: RING_SIZE,
        borderRadius: RING_SIZE / 2,
        padding: RING_PADDING,
        alignItems: "center",
        justifyContent: "center",
    },
    mutedRing: {
        width: RING_SIZE,
        height: RING_SIZE,
        borderRadius: RING_SIZE / 2,
        borderWidth: 2,
        padding: RING_PADDING - 1,
        alignItems: "center",
        justifyContent: "center",
    },
    dashedRing: {
        width: RING_SIZE,
        height: RING_SIZE,
        borderRadius: RING_SIZE / 2,
        borderWidth: 2,
        borderStyle: "dashed",
        padding: RING_PADDING - 1,
        alignItems: "center",
        justifyContent: "center",
    },
    ringInner: {
        width: AVATAR_SIZE,
        height: AVATAR_SIZE,
        borderRadius: AVATAR_SIZE / 2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarImg: {
        width: AVATAR_SIZE,
        height: AVATAR_SIZE,
        borderRadius: AVATAR_SIZE / 2,
    },
    avatarFallback: {
        width: AVATAR_SIZE,
        height: AVATAR_SIZE,
        borderRadius: AVATAR_SIZE / 2,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarInitial: { color: "#fff", fontSize: 24, fontWeight: "700" },
    plusBadge: {
        position: "absolute",
        bottom: 0,
        right: 0,
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        alignItems: "center",
        justifyContent: "center",
    },
    countBadge: {
        position: "absolute",
        top: -2,
        right: -2,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 2,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 3,
    },
    countBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
    storyLabel: {
        fontSize: 12,
        fontWeight: "600",
        textAlign: "center",
    },
});
