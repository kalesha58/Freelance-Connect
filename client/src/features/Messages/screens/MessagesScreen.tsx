import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useApp } from "@/context/AppContext";
import { useFirebase } from "@/context/FirebaseContext";
import { useColors } from "@/hooks/useColors";
import { Fonts } from "@/theme";
import { ListSkeleton } from "@/components/SkeletonLoader";

/**
 * Formats a ms timestamp into a human-readable relative time string.
 */
function formatTime(ms: number): string {
    if (!ms) return "—";
    const date = new Date(ms);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

interface ConversationItemProps {
    participantId: string;
    participantName: string;
    participantAvatar?: string;
    lastMessage: string;
    lastMessageTime: number;
    unreadCount: number;
    isOnline: boolean;
    jobTitle?: string;
    onPress: () => void;
}

interface MessagesHeaderProps {
    colors: any;
    paddingTop: number;
    searchValue: string;
    placeholder: string;
    unreadTotal: number;
    onSearchChange: (value: string) => void;
    onClearSearch: () => void;
    onBack?: () => void;
    onMessages: () => void;
}

function MessagesTopHeader({
    colors,
    paddingTop,
    searchValue,
    placeholder,
    unreadTotal,
    onSearchChange,
    onClearSearch,
    onBack,
    onMessages,
}: MessagesHeaderProps) {

    return (
        <View style={[styles.topHeaderRoot, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            <StatusBar barStyle={colors.background === "#F5F7FA" ? "dark-content" : "light-content"} backgroundColor={colors.card} />
            <View style={[styles.titleRow, { paddingTop }]}>
                {onBack ? (
                    <TouchableOpacity
                        onPress={onBack}
                        style={styles.headerIconBtn}
                        accessibilityLabel="Go back"
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Feather name="chevron-left" size={26} color={colors.foreground} />
                    </TouchableOpacity>
                ) : null}
                <Text style={[styles.screenTitle, { color: colors.foreground }]}>Messages</Text>
                {unreadTotal > 0 ? (
                    <View style={[styles.titleBadge, { backgroundColor: colors.primary }]}>
                        <Text style={[styles.titleBadgeText, { color: colors.white }]}>
                            {unreadTotal > 99 ? "99+" : unreadTotal}
                        </Text>
                    </View>
                ) : null}
                <View style={styles.flexSpacer} />
                <TouchableOpacity
                    style={[styles.composeBtn, { backgroundColor: colors.primaryLight }]}
                    onPress={onMessages}
                    accessibilityLabel="New message"
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                    <Feather name="edit" size={18} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <View style={[styles.headerSearchPill, { backgroundColor: colors.muted }]}>
                <Feather name="search" size={16} color={colors.mutedForeground} />
                <TextInput
                    style={[styles.headerSearchInput, { color: colors.foreground }]}
                    placeholder={placeholder}
                    placeholderTextColor={colors.mutedForeground}
                    value={searchValue}
                    onChangeText={onSearchChange}
                    returnKeyType="search"
                    autoCorrect={false}
                    clearButtonMode="while-editing"
                />
                {searchValue.length > 0 && Platform.OS === "android" ? (
                    <TouchableOpacity onPress={onClearSearch} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Feather name="x" size={16} color={colors.mutedForeground} />
                    </TouchableOpacity>
                ) : null}
            </View>
        </View>
    );
}

const ConversationItem = React.memo(function ConversationItem({
    participantId,
    participantName,
    participantAvatar,
    lastMessage,
    lastMessageTime,
    unreadCount,
    isOnline,
    jobTitle,
    onPress,
}: ConversationItemProps) {
    const colors = useColors();

    const hasUnread = unreadCount > 0;

    return (
        <TouchableOpacity style={styles.convoRow} onPress={onPress} activeOpacity={0.6}>
            <View style={styles.avatarContainer}>
                <View style={[styles.participantAvatar, { backgroundColor: colors.primaryLight }]}>
                    {participantAvatar ? (
                        <Image source={{ uri: participantAvatar }} style={styles.avatarImg} />
                    ) : (
                        <Text style={[styles.avatarLabel, { color: colors.primary }]}>
                            {participantName.charAt(0).toUpperCase()}
                        </Text>
                    )}
                </View>
                {isOnline && (
                    <View style={[styles.onlineDot, { backgroundColor: colors.success, borderColor: colors.card }]} />
                )}
            </View>

            <View style={styles.convoContent}>
                <View style={styles.convoHeadingRow}>
                    <Text
                        style={[styles.participantNameText, { color: colors.foreground, fontWeight: hasUnread ? "700" : "600" }]}
                        numberOfLines={1}
                    >
                        {participantName}
                    </Text>
                    <Text
                        style={[
                            styles.timestampLabel,
                            { color: hasUnread ? colors.primary : colors.textTertiary, fontWeight: hasUnread ? "700" : "500" },
                        ]}
                    >
                        {formatTime(lastMessageTime)}
                    </Text>
                </View>
                {jobTitle ? (
                    <View style={styles.jobTag}>
                        <Feather name="briefcase" size={11} color={colors.primary} />
                        <Text style={[styles.jobTagText, { color: colors.primary }]} numberOfLines={1}>{jobTitle}</Text>
                    </View>
                ) : null}
                <View style={styles.convoPreviewRow}>
                    {!hasUnread && lastMessage ? (
                        <Ionicons name="checkmark-done" size={15} color={colors.primary} style={styles.readTick} />
                    ) : null}
                    <Text
                        style={[
                            styles.lastMsgCopy,
                            {
                                color: hasUnread ? colors.foreground : colors.mutedForeground,
                                fontWeight: hasUnread ? "600" : "400",
                                fontStyle: lastMessage ? "normal" : "italic",
                            },
                        ]}
                        numberOfLines={1}
                    >
                        {lastMessage || "No messages yet"}
                    </Text>
                    {hasUnread ? (
                        <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
                            <Text style={[styles.unreadCountLabel, { color: colors.white }]}>
                                {unreadCount > 99 ? "99+" : unreadCount}
                            </Text>
                        </View>
                    ) : null}
                </View>
            </View>
        </TouchableOpacity>
    );
});

export default function MessagesScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { user, blockedUserIds, isLoading, fetchAllUsers } = useApp();
    const { conversations, loadMoreConversations, hasMoreConversations } = useFirebase();
    /** Immediate value for the TextInput so typing stays responsive */
    const [searchInput, setSearchInput] = useState("");
    /** Debounced value drives filtering so list work does not run every keystroke */
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [allUsers, setAllUsers] = useState<any[]>([]);

    useEffect(() => {
        if (debouncedSearch.length < 2) {
            setAllUsers([]);
            return;
        }
        fetchAllUsers(debouncedSearch)
            .then(({ items }) => setAllUsers(items))
            .catch(() => setAllUsers([]));
    }, [debouncedSearch, fetchAllUsers]);

    useEffect(() => {
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
            debounceTimerRef.current = null;
        }, 220);
        return () => {
            if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        };
    }, [searchInput]);

    const userMap = useMemo(() => {
        const map: Record<string, any> = {};
        allUsers.forEach(u => {
            map[u._id] = u;
        });
        return map;
    }, [allUsers]);

    const filteredConversations = useMemo(() => {
        const query = debouncedSearch.toLowerCase().trim();
        const base = conversations.filter((item) => {
            const otherParticipantId = item.participants.find(id => id !== user?._id) ?? "";
            return !blockedUserIds.includes(otherParticipantId);
        });
        if (!query) return base;
        return base.filter(item => {
            const otherParticipantId = item.participants.find(id => id !== user?._id) ?? "";
            const nameFromDoc = item.participantNames?.[otherParticipantId];
            const nameFromMap = userMap[otherParticipantId]?.name;
            const name = nameFromDoc || nameFromMap || "User";

            return name.toLowerCase().includes(query) || (item.lastMessage || "").toLowerCase().includes(query);
        });
    }, [conversations, debouncedSearch, user?._id, blockedUserIds, userMap]);

    const clearSearch = useCallback(() => {
        setSearchInput("");
        setDebouncedSearch("");
    }, []);

    const headerTopPadding = (Platform.OS === "ios" ? insets.top : 8) + 6;
    const messageUnreadTotal = useMemo(() => {
        if (!user?._id) return 0;
        const uid = String(user._id);
        return conversations.reduce((sum, conv) => sum + (conv.unreadCounts?.[uid] ?? 0), 0);
    }, [conversations, user?._id]);
    const conversationTotal = conversations.length;

    const renderConversation = useCallback(
        ({ item, index }: { item: (typeof filteredConversations)[number]; index: number }) => {
            const otherParticipantId = item.participants.find(id => id !== user?._id) ?? "";
            const isOnline = false;
            const unread = user?._id ? item.unreadCounts?.[user._id] ?? 0 : 0;

            const nameFromDoc = item.participantNames?.[otherParticipantId];
            const nameFromMap = userMap[otherParticipantId]?.name;
            const participantName = nameFromDoc || nameFromMap || "User";

            const avatarFromDoc = item.participantAvatars?.[otherParticipantId];
            const avatarFromMap = userMap[otherParticipantId]?.avatar || userMap[otherParticipantId]?.profilePic;
            const participantAvatar = avatarFromDoc || avatarFromMap;

            return (
                <View
                    style={[
                        styles.convoWrapper,
                        { backgroundColor: colors.card, borderColor: colors.border },
                        index === 0 && styles.groupFirst,
                        index === filteredConversations.length - 1 && styles.groupLast,
                    ]}
                >
                    {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
                    <ConversationItem
                        participantId={otherParticipantId}
                        participantName={participantName}
                        participantAvatar={participantAvatar}
                        lastMessage={item.lastMessage}
                        lastMessageTime={item.lastMessageTime}
                        unreadCount={unread}
                        isOnline={isOnline}
                        jobTitle={item.jobContext?.title}
                        onPress={() =>
                            navigation.navigate("Chat", {
                                conversationId: item.id,
                                participantId: otherParticipantId,
                                participantName,
                                participantAvatar,
                                ...(item.jobContext ? { jobId: item.jobContext.id, jobTitle: item.jobContext.title } : {}),
                            })
                        }
                    />
                </View>
            );
        },
        [navigation, user?._id, userMap, colors, filteredConversations.length]
    );

    const keyExtractor = useCallback((item: (typeof filteredConversations)[number]) => item.id, []);

    if (isLoading) {
        return (
            <View style={{ flex: 1, backgroundColor: colors.card, paddingTop: insets.top + 60 }}>
                <ListSkeleton />
            </View>
        );
    }

    if (!user) return null;


    return (
        <View style={[styles.messagesRoot, { backgroundColor: colors.background }]}>
            <MessagesTopHeader
                colors={colors}
                paddingTop={headerTopPadding}
                searchValue={searchInput}
                placeholder="Search by name or message"
                unreadTotal={messageUnreadTotal}
                onSearchChange={setSearchInput}
                onClearSearch={clearSearch}
                onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                onMessages={() => navigation.navigate("NewChat")}
            />
            <FlatList
                data={filteredConversations}
                keyExtractor={keyExtractor}
                ListHeaderComponent={
                    <View style={styles.listSubHeadingRow}>
                        <Text style={[styles.listSubHeading, { color: colors.mutedForeground }]}>RECENT CHATS</Text>
                        <View style={[styles.countPill, { backgroundColor: colors.primaryLight }]}>
                            <Text style={[styles.countLabel, { color: colors.primary }]}>{conversationTotal}</Text>
                        </View>
                    </View>
                }
                renderItem={renderConversation}
                onEndReached={() => {
                    if (hasMoreConversations && !debouncedSearch) loadMoreConversations();
                }}
                onEndReachedThreshold={0.5}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                initialNumToRender={12}
                maxToRenderPerBatch={8}
                windowSize={7}
                removeClippedSubviews={Platform.OS === "android"}
                contentContainerStyle={[styles.messagesListPadding, { paddingBottom: 100 }]}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={() => (
                    <View style={styles.emptyBox}>
                        <Ionicons name="chatbubbles-outline" size={52} color={colors.mutedForeground} />
                        <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                            {debouncedSearch ? "No matches" : "No chats yet"}
                        </Text>
                        <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
                            {debouncedSearch
                                ? `Nothing found for "${debouncedSearch}".`
                                : "Message a freelancer or client from their profile, or start one here."}
                        </Text>
                        <TouchableOpacity
                            style={[styles.newChatBtn, { backgroundColor: colors.buttonPrimary }]}
                            onPress={() => navigation.navigate("NewChat")}
                        >
                            <Ionicons name="create-outline" size={18} color={colors.onButtonPrimary} />
                            <Text style={[styles.newChatBtnText, { color: colors.onButtonPrimary }]}>New Message</Text>
                        </TouchableOpacity>
                    </View>
                )}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    messagesRoot: { flex: 1 },
    messagesListPadding: { paddingBottom: 20 },
    convoWrapper: {
        marginHorizontal: 16,
        borderLeftWidth: StyleSheet.hairlineWidth,
        borderRightWidth: StyleSheet.hairlineWidth,
        overflow: "hidden",
    },
    groupFirst: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
    },
    groupLast: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomLeftRadius: 16,
        borderBottomRightRadius: 16,
    },
    divider: { height: StyleSheet.hairlineWidth, marginLeft: 76 },
    topHeaderRoot: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        zIndex: 10,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 10,
        gap: 8,
    },
    screenTitle: { fontSize: 26, fontFamily: Fonts.headingHeavy, letterSpacing: -0.4 },
    titleBadge: {
        minWidth: 22,
        height: 22,
        borderRadius: 11,
        paddingHorizontal: 6,
        alignItems: "center",
        justifyContent: "center",
    },
    titleBadgeText: { fontSize: 11, fontWeight: "800" },
    flexSpacer: { flex: 1 },
    composeBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
    },
    headerIconBtn: {
        width: 32,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
        marginLeft: -6,
    },
    headerSearchPill: {
        flexDirection: "row",
        alignItems: "center",
        height: 38,
        borderRadius: 12,
        marginHorizontal: 16,
        marginBottom: 12,
        paddingHorizontal: 12,
        gap: 8,
    },
    headerSearchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
    listSubHeadingRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 8,
        paddingHorizontal: 20,
        paddingTop: 20,
    },
    listSubHeading: { fontSize: 12, fontWeight: "700", letterSpacing: 0.6 },
    countPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
    countLabel: { fontSize: 11, fontWeight: "700" },
    convoRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 12,
        gap: 12,
    },
    avatarContainer: { position: "relative" },
    participantAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    avatarImg: { width: "100%", height: "100%" },
    avatarLabel: { fontSize: 18, fontWeight: "700" },
    onlineDot: {
        position: "absolute",
        bottom: 1,
        right: 1,
        width: 13,
        height: 13,
        borderRadius: 7,
        borderWidth: 2,
    },
    convoContent: { flex: 1 },
    convoHeadingRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 3,
        gap: 8,
    },
    participantNameText: { flex: 1, fontSize: 15 },
    timestampLabel: { fontSize: 11 },
    convoPreviewRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    jobTag: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 2 },
    jobTagText: { fontSize: 12, fontWeight: "600", flexShrink: 1 },
    readTick: { marginRight: 4 },
    lastMsgCopy: { flex: 1, fontSize: 13, marginRight: 8 },
    unreadBadge: {
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 6,
    },
    unreadCountLabel: { fontSize: 10, fontWeight: "800" },
    emptyBox: { alignItems: "center", paddingTop: 60, paddingHorizontal: 32, gap: 12 },
    emptyTitle: { fontSize: 20, fontFamily: Fonts.heading, marginTop: 8 },
    emptyDesc: { fontSize: 14, fontWeight: "400", textAlign: "center", lineHeight: 20 },
    newChatBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 16,
        marginTop: 8,
    },
    newChatBtnText: { fontSize: 15, fontWeight: "700" },
});
