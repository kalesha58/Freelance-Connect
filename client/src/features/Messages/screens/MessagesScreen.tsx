import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Image,
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useApp } from "@/context/AppContext";
import { useFirebase } from "@/context/FirebaseContext";
import { useColors } from "@/hooks/useColors";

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
    onPress: () => void;
}

interface MessagesHeaderProps {
    user: any;
    colors: any;
    paddingTop: number;
    searchValue: string;
    placeholder: string;
    unreadTotal: number;
    onSearchChange: (value: string) => void;
    onClearSearch: () => void;
    onProfile: () => void;
    onSettings: () => void;
    onMessages: () => void;
}

function MessagesTopHeader({
    user,
    colors,
    paddingTop,
    searchValue,
    placeholder,
    unreadTotal,
    onSearchChange,
    onClearSearch,
    onProfile,
    onSettings,
    onMessages,
}: MessagesHeaderProps) {
    const avatarUri = user?.profilePic || user?.avatar;

    return (
        <View style={[styles.topHeaderRoot, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.card} />
            <View style={[styles.topHeaderRow, { paddingTop }]}>
                <TouchableOpacity
                    style={styles.headerAvatarBtn}
                    onPress={onProfile}
                    accessibilityLabel="Open profile"
                    activeOpacity={0.8}
                >
                    {avatarUri ? (
                        <Image source={{ uri: avatarUri }} style={styles.headerAvatar} />
                    ) : (
                        <View style={[styles.headerAvatarFallback, { backgroundColor: colors.muted }]}>
                            <Feather name="user" size={18} color={colors.mutedForeground} />
                        </View>
                    )}
                </TouchableOpacity>

                <View style={[styles.headerSearchPill, { backgroundColor: colors.muted, borderColor: colors.border }]}>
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

                <TouchableOpacity
                    style={styles.headerIconBtn}
                    onPress={onSettings}
                    accessibilityLabel="Settings"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="settings" size={22} color={colors.foreground} />
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.headerIconBtn}
                    onPress={onMessages}
                    accessibilityLabel="Messages"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="message-circle" size={22} color={colors.foreground} />
                    {unreadTotal > 0 ? <View style={styles.headerMsgDot} /> : null}
                </TouchableOpacity>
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
    onPress,
}: ConversationItemProps) {
    const colors = useColors();

    return (
        <TouchableOpacity
            style={[styles.convoSurface, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={onPress}
            activeOpacity={0.85}
        >
            <View style={styles.avatarContainer}>
                <View style={[styles.participantAvatar, { backgroundColor: colors.headerBackground }]}>
                    {participantAvatar ? (
                        <Image source={{ uri: participantAvatar }} style={styles.avatarImg} />
                    ) : (
                        <Text style={styles.avatarLabel}>{participantName.charAt(0).toUpperCase()}</Text>
                    )}
                </View>
                {isOnline && (
                    <View style={[styles.onlineDot, { backgroundColor: colors.success, borderColor: colors.card }]} />
                )}
            </View>

            <View style={styles.convoContent}>
                <View style={styles.convoHeadingRow}>
                    <Text style={[styles.participantNameText, { color: colors.foreground }]}>{participantName}</Text>
                    <Text style={[styles.timestampLabel, { color: colors.mutedForeground }]}>
                        {formatTime(lastMessageTime)}
                    </Text>
                </View>
                <View style={styles.convoPreviewRow}>
                    <Text
                        style={[
                            styles.lastMsgCopy,
                            {
                                color: unreadCount > 0 ? colors.foreground : colors.mutedForeground,
                                fontWeight: unreadCount > 0 ? "600" : "400",
                            },
                        ]}
                        numberOfLines={1}
                    >
                        {lastMessage || "Tap to start chatting"}
                    </Text>
                    {unreadCount > 0 ? (
                        <View style={[styles.unreadBadge, { backgroundColor: colors.headerBackground }]}>
                            <Text style={styles.unreadCountLabel}>{unreadCount}</Text>
                        </View>
                    ) : (
                        <Ionicons name="checkmark-done" size={16} color={colors.primary} />
                    )}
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
    const { conversations } = useFirebase();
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

    if (isLoading) {
        return (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (!user) return null;

    const renderConversation = useCallback(
        ({ item }: { item: (typeof filteredConversations)[number] }) => {
            const otherParticipantId = item.participants.find(id => id !== user._id) ?? "";
            const isOnline = false;
            const unread = item.unreadCounts?.[user._id] ?? 0;

            const nameFromDoc = item.participantNames?.[otherParticipantId];
            const nameFromMap = userMap[otherParticipantId]?.name;
            const participantName = nameFromDoc || nameFromMap || "User";

            const avatarFromDoc = item.participantAvatars?.[otherParticipantId];
            const avatarFromMap = userMap[otherParticipantId]?.avatar || userMap[otherParticipantId]?.profilePic;
            const participantAvatar = avatarFromDoc || avatarFromMap;

            return (
                <View style={styles.convoWrapper}>
                    <ConversationItem
                        participantId={otherParticipantId}
                        participantName={participantName}
                        participantAvatar={participantAvatar}
                        lastMessage={item.lastMessage}
                        lastMessageTime={item.lastMessageTime}
                        unreadCount={unread}
                        isOnline={isOnline}
                        onPress={() =>
                            navigation.navigate("Chat", {
                                conversationId: item.id,
                                participantId: otherParticipantId,
                                participantName,
                                participantAvatar,
                            })
                        }
                    />
                </View>
            );
        },
        [navigation, user._id, userMap]
    );

    const keyExtractor = useCallback((item: (typeof filteredConversations)[number]) => item.id, []);

    return (
        <View style={[styles.messagesRoot, { backgroundColor: colors.background }]}>
            <MessagesTopHeader
                user={user}
                colors={colors}
                paddingTop={headerTopPadding}
                searchValue={searchInput}
                placeholder="Search conversations..."
                unreadTotal={messageUnreadTotal}
                onSearchChange={setSearchInput}
                onClearSearch={clearSearch}
                onProfile={() => navigation.navigate("Profile")}
                onSettings={() => navigation.navigate("Settings")}
                onMessages={() => navigation.navigate("NewChat")}
            />
            <FlatList
                data={filteredConversations}
                keyExtractor={keyExtractor}
                ListHeaderComponent={
                    <View style={styles.listSubHeadingRow}>
                        <Text style={[styles.listSubHeading, { color: colors.foreground }]}>Recent Chats</Text>
                        <Text style={[styles.countLabel, { color: colors.mutedForeground }]}>
                            {conversationTotal} conversation{conversationTotal !== 1 ? "s" : ""}
                        </Text>
                    </View>
                }
                renderItem={renderConversation}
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
                        <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No messages yet</Text>
                        <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
                            Start a conversation by tapping the compose icon
                        </Text>
                        <TouchableOpacity
                            style={[styles.newChatBtn, { backgroundColor: colors.headerBackground }]}
                            onPress={() => navigation.navigate("NewChat")}
                        >
                            <Ionicons name="create-outline" size={18} color="#fff" />
                            <Text style={styles.newChatBtnText}>New Message</Text>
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
    convoWrapper: { paddingHorizontal: 16 },
    topHeaderRoot: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        zIndex: 10,
    },
    topHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingBottom: 10,
        gap: 8,
    },
    headerAvatarBtn: { flexShrink: 0 },
    headerAvatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
    },
    headerAvatarFallback: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
    },
    headerSearchPill: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
        paddingHorizontal: 12,
        gap: 8,
    },
    headerSearchInput: { flex: 1, fontSize: 14, fontWeight: "400", paddingVertical: 0 },
    headerIconBtn: {
        width: 36,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
    },
    headerMsgDot: {
        position: "absolute",
        top: 4,
        right: 4,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#EF4444",
        borderWidth: 1.5,
        borderColor: "#FFFFFF",
    },
    listSubHeadingRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 14,
        paddingHorizontal: 16,
        paddingTop: 18,
    },
    listSubHeading: { fontSize: 18, fontWeight: "700" },
    countLabel: { fontSize: 13, fontWeight: "500" },
    convoSurface: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 20,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1,
        gap: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.02,
        shadowRadius: 4,
        elevation: 1,
    },
    avatarContainer: { position: "relative" },
    participantAvatar: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    avatarImg: { width: "100%", height: "100%" },
    avatarLabel: { color: "#fff", fontSize: 20, fontWeight: "700" },
    onlineDot: {
        position: "absolute",
        bottom: 2,
        right: 2,
        width: 14,
        height: 14,
        borderRadius: 7,
        borderWidth: 2.5,
    },
    convoContent: { flex: 1 },
    convoHeadingRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 4,
    },
    participantNameText: { fontSize: 16, fontWeight: "700" },
    timestampLabel: { fontSize: 11, fontWeight: "500" },
    convoPreviewRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    lastMsgCopy: { flex: 1, fontSize: 13, marginRight: 10 },
    unreadBadge: {
        minWidth: 22,
        height: 22,
        borderRadius: 11,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 6,
    },
    unreadCountLabel: { color: "#fff", fontSize: 10, fontWeight: "800" },
    emptyBox: { alignItems: "center", paddingTop: 60, paddingHorizontal: 32, gap: 12 },
    emptyTitle: { fontSize: 20, fontWeight: "700", marginTop: 8 },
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
    newChatBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
