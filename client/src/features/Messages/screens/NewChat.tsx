import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    FlatList,
    StatusBar,
    Platform,
    ActivityIndicator,
    TextInput,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { useFirebase } from "@/context/FirebaseContext";
import { toast } from "@/components/AppFeedback";
import { apiClient } from "@/utils/apiClient";

interface ContactUser {
    _id: string;
    name: string;
    role: string;
    tagline?: string;
    avatar?: string;
    profilePic?: string;
    skills?: string[];
}

interface NewChatHeaderProps {
    user: any;
    colors: any;
    paddingTop: number;
    searchValue: string;
    unreadTotal: number;
    onSearchChange: (value: string) => void;
    onClearSearch: () => void;
    onProfile: () => void;
    onSettings: () => void;
    onMessages: () => void;
}

function NewChatTopHeader({
    user,
    colors,
    paddingTop,
    searchValue,
    unreadTotal,
    onSearchChange,
    onClearSearch,
    onProfile,
    onSettings,
    onMessages,
}: NewChatHeaderProps) {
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
                        placeholder="Search users..."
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
                    {unreadTotal > 0 ? <View style={[styles.headerMsgDot, { backgroundColor: colors.destructive, borderColor: colors.card }]} /> : null}
                </TouchableOpacity>
            </View>
        </View>
    );
}

export default function NewChat() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { fetchAllUsers, user, blockedUserIds } = useApp();
    const { conversations, sendMessage, isFirebaseReady, ensureFirebaseReady } = useFirebase();

    const headerTopPadding = (Platform.OS === "ios" ? insets.top : 8) + 6;

    const [filtered, setFiltered] = useState<ContactUser[]>([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [startingChat, setStartingChat] = useState<string | null>(null);
    const requestSeqRef = useRef(0);

    const messageUnreadTotal = useMemo(() => {
        if (!user?._id) return 0;
        const uid = String(user._id);
        return conversations.reduce((sum, conv) => sum + (conv.unreadCounts?.[uid] ?? 0), 0);
    }, [conversations, user?._id]);

    const loadUsers = useCallback(async (searchText?: string) => {
        if (!user?._id) {
            setFiltered([]);
            setLoading(false);
            return;
        }
        const requestSeq = requestSeqRef.current + 1;
        requestSeqRef.current = requestSeq;
        try {
            setLoadError("");
            const timeout = new Promise<never>((_, reject) => {
                setTimeout(() => reject(new Error("Loading users took too long. Check your connection and try again.")), 12000);
            });
            const { items } = await Promise.race([fetchAllUsers(searchText), timeout]);
            if (requestSeqRef.current !== requestSeq) return;
            const visible = items.filter((u: ContactUser) => !blockedUserIds.includes(String(u._id)));
            setFiltered(visible);
        } catch (err) {
            console.error("NewChat loadUsers:", err);
            if (requestSeqRef.current === requestSeq) {
                setFiltered([]);
                setLoadError(err instanceof Error ? err.message : "Could not load users. Please try again.");
            }
        } finally {
            if (requestSeqRef.current === requestSeq) {
                setLoading(false);
            }
        }
    }, [blockedUserIds, fetchAllUsers, user?._id]);

    useEffect(() => {
        const t = setTimeout(() => {
            setLoading(true);
            loadUsers(search.trim() || undefined);
        }, search.trim() ? 300 : 0);
        return () => clearTimeout(t);
    }, [loadUsers, search]);

    const handleSearch = (text: string) => {
        setSearch(text);
    };

    const handleStartChat = async (contact: ContactUser) => {
        if (!user?._id || startingChat) return;
        setStartingChat(contact._id);
        try {
            await ensureFirebaseReady();
            await apiClient(`/users/block/check/${contact._id}`);
            await apiClient("/subscriptions/chat-entitlement", {
                method: "POST",
                body: { participantId: contact._id },
            });
            // Build/ensure conversation exists in Firestore with participant metadata
            const convId = await sendMessage(
                user._id,
                contact._id,
                "",                                         // empty text = just create thread
                user.name,                                  // senderName
                user.avatar || user.profilePic,             // senderAvatar
                contact.name,                               // receiverName
                contact.avatar || contact.profilePic,       // receiverAvatar
            );
            navigation.navigate("Chat", {
                conversationId: convId,
                participantId: contact._id,
                participantName: contact.name,
                participantAvatar: contact.avatar || contact.profilePic,
            });
        } catch (err: any) {
            console.error("Start chat error:", err);
            if (
                err?.message?.includes('Basic plan') ||
                err?.message?.includes('chat conversations') ||
                err?.message?.includes('admin approves') ||
                err?.message?.includes('awaiting admin')
            ) {
                toast.error(err.message);
                navigation.navigate("Subscription");
                return;
            }
            const message =
                err?.message?.includes('not ready') ||
                err?.message?.includes('unavailable') ||
                err?.message?.includes('signed in') ||
                err?.message?.includes('connecting') ||
                err?.message?.includes('internet') ||
                err?.message?.includes('connection')
                    ? err.message
                    : 'Chat is still connecting. Please wait a moment and try again.';
            toast.error(message);
        } finally {
            setStartingChat(null);
        }
    };

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <NewChatTopHeader
                user={user}
                colors={colors}
                paddingTop={headerTopPadding}
                searchValue={search}
                unreadTotal={messageUnreadTotal}
                onSearchChange={handleSearch}
                onClearSearch={() => handleSearch("")}
                onProfile={() => navigation.navigate("Profile")}
                onSettings={() => navigation.navigate("Settings")}
                onMessages={() => navigation.navigate("Messages")}
            />

            {!isFirebaseReady && !loading && (
                <View style={[styles.connectingBanner, { backgroundColor: colors.primary + "14" }]}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={[styles.connectingText, { color: colors.primary }]}>
                        Connecting chat…
                    </Text>
                </View>
            )}

            {loading ? (
                <View style={styles.loaderBox}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loaderText, { color: colors.mutedForeground }]}>
                        Loading users...
                    </Text>
                </View>
            ) : loadError ? (
                <View style={styles.emptyBox}>
                    <Feather name="alert-circle" size={40} color={colors.mutedForeground} />
                    <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                        {loadError}
                    </Text>
                    <TouchableOpacity
                        style={[styles.retryButton, { backgroundColor: colors.primary }]}
                        onPress={() => {
                            setLoading(true);
                            loadUsers(search.trim() || undefined);
                        }}
                    >
                        <Text style={styles.retryButtonText}>Retry</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <FlatList
                    data={filtered}
                    keyExtractor={(item) => item._id}
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            style={[styles.contactItem, { borderBottomColor: colors.border + "40" }]}
                            onPress={() => handleStartChat(item)}
                            disabled={startingChat === item._id}
                        >
                            <View style={styles.avatarWrapper}>
                                {item.avatar || item.profilePic ? (
                                    <Image
                                        source={{ uri: item.avatar || item.profilePic }}
                                        style={styles.avatar}
                                    />
                                ) : (
                                    <View style={[styles.avatarPlaceholder, { backgroundColor: colors.headerBackground }]}>
                                        <Text style={styles.avatarInitial}>{item.name.charAt(0).toUpperCase()}</Text>
                                    </View>
                                )}
                            </View>
                            <View style={styles.contactInfo}>
                                <Text style={[styles.contactName, { color: colors.foreground }]}>{item.name}</Text>
                                <Text style={[styles.contactRole, { color: colors.mutedForeground }]}>
                                    {item.tagline || item.role}
                                </Text>
                            </View>
                            {startingChat === item._id ? (
                                <ActivityIndicator size="small" color={colors.primary} />
                            ) : (
                                <Feather name="message-circle" size={20} color={colors.primary} />
                            )}
                        </TouchableOpacity>
                    )}
                    ListHeaderComponent={() => (
                        <View style={styles.sectionHeader}>
                            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
                                {filtered.length} {filtered.length === 1 ? "user" : "users"} found
                            </Text>
                        </View>
                    )}
                    ListEmptyComponent={() => (
                        <View style={styles.emptyBox}>
                            <Feather name="users" size={40} color={colors.mutedForeground} />
                            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                                No users found
                            </Text>
                        </View>
                    )}
                    contentContainerStyle={{ paddingBottom: 40 }}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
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
        borderWidth: 1.5,
    },
    connectingBanner: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 10,
        paddingHorizontal: 16,
    },
    connectingText: { fontSize: 13, fontWeight: "600" },
    contactItem: { flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1 },
    avatarWrapper: { marginRight: 12 },
    avatar: { width: 50, height: 50, borderRadius: 25 },
    avatarPlaceholder: {
        width: 50,
        height: 50,
        borderRadius: 25,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarInitial: { color: "#fff", fontSize: 20, fontWeight: "700" },
    contactInfo: { flex: 1 },
    contactName: { fontSize: 16, fontWeight: "600", marginBottom: 2 },
    contactRole: { fontSize: 13, fontWeight: "400" },
    sectionHeader: { padding: 16, paddingTop: 20 },
    sectionTitle: { fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
    loaderBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
    loaderText: { fontSize: 14, fontWeight: "400" },
    emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 12 },
    emptyText: { fontSize: 14, fontWeight: "400" },
    retryButton: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 12,
        marginTop: 4,
    },
    retryButtonText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});
