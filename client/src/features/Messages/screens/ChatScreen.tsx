import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Animated,
    FlatList,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useApp } from "@/context/AppContext";
import { useFirebase, FirebaseMessage, buildConversationId } from "@/context/FirebaseContext";
import { toast } from "@/components/AppFeedback";
import { useColors } from "@/hooks/useColors";
import { apiClient } from "@/utils/apiClient";

// ─────────────────────────────────────────────────────────────
// Route type
// ─────────────────────────────────────────────────────────────
type ChatRouteProp = RouteProp<
    {
        Chat: {
            conversationId: string;
            participantId: string;
            participantName?: string;
            participantAvatar?: string;
            jobId?: string;
            jobTitle?: string;
        };
    },
    "Chat"
>;

type ChatEntitlementState = {
    allowed: boolean;
    plan: string;
    limit: number;
    used: number | null;
    remaining: number | null;
    message?: string;
};

// ─────────────────────────────────────────────────────────────
// Message bubble component
// ─────────────────────────────────────────────────────────────
function MessageBubble({
    message,
    isMe,
    participantInitial,
    colors,
}: {
    message: FirebaseMessage;
    isMe: boolean;
    participantInitial: string;
    colors: any;
}) {
    const time = new Date(message.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
    });

    return (
        <View style={[styles.messageRow, isMe && styles.messageRowMe]}>
            {!isMe && (
                <View style={[styles.authorAvatar, { backgroundColor: colors.headerBackground }]}>
                    <Text style={styles.authorAvatarLabel}>{participantInitial}</Text>
                </View>
            )}
            <View
                style={[
                    styles.textBubble,
                    isMe
                        ? { backgroundColor: colors.headerBackground }
                        : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
                ]}
            >
                <Text style={[styles.bubbleCopy, { color: isMe ? "#fff" : colors.foreground }]}>
                    {message.text}
                </Text>
                <View style={styles.bubbleFooter}>
                    <Text style={[styles.bubbleTimeLabel, { color: isMe ? "rgba(255,255,255,0.6)" : colors.mutedForeground }]}>
                        {time}
                    </Text>
                    {isMe && (
                        <Ionicons
                            name="checkmark-done"
                            size={12}
                            color={message.read ? colors.success : "rgba(255,255,255,0.6)"}
                            style={{ marginLeft: 4 }}
                        />
                    )}
                </View>
            </View>
        </View>
    );
}

/** Animated “…” for typing — three dots with staggered bounce. */
function TypingDots({ color, dotSize = 5 }: { color: string; dotSize?: number }) {
    const a = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;

    useEffect(() => {
        const makeLoop = (v: Animated.Value, delayMs: number) =>
            Animated.loop(
                Animated.sequence([
                    Animated.delay(delayMs),
                    Animated.timing(v, {
                        toValue: 1,
                        duration: 280,
                        useNativeDriver: true,
                    }),
                    Animated.timing(v, {
                        toValue: 0,
                        duration: 280,
                        useNativeDriver: true,
                    }),
                ]),
            );
        const l0 = makeLoop(a[0], 0);
        const l1 = makeLoop(a[1], 120);
        const l2 = makeLoop(a[2], 240);
        l0.start();
        l1.start();
        l2.start();
        return () => {
            l0.stop();
            l1.stop();
            l2.stop();
        };
    }, [a]);

    return (
        <View style={styles.typingDotsRow}>
            {a.map((v, i) => (
                <Animated.View
                    key={i}
                    style={{
                        width: dotSize,
                        height: dotSize,
                        borderRadius: dotSize / 2,
                        backgroundColor: color,
                        marginHorizontal: 2,
                        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
                        transform: [
                            {
                                translateY: v.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0, -4],
                                }),
                            },
                        ],
                    }}
                />
            ))}
        </View>
    );
}

// ─────────────────────────────────────────────────────────────
// ChatScreen
// ─────────────────────────────────────────────────────────────
export default function ChatScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<ChatRouteProp>();
    const { conversationId, participantId, participantName, participantAvatar, jobId, jobTitle } = route.params || ({} as any);

    const { user } = useApp();
    const {
        getMessages,
        loadOlderMessages,
        hasMoreOlderMessages,
        sendMessage,
        setTyping,
        getTypingStatus,
        registerTypingOnDisconnect,
        markConversationRead,
        onlineUsers,
        isFirebaseReady,
        ensureFirebaseReady,
        watchUserPresence,
        conversations,
    } = useFirebase();

    const [messages, setMessages] = useState<FirebaseMessage[]>([]);
    const [text, setText] = useState("");
    const [isOtherTyping, setIsOtherTyping] = useState(false);
    const [loadingOlder, setLoadingOlder] = useState(false);
    const [canLoadOlder, setCanLoadOlder] = useState(false);
    const [chatEntitlement, setChatEntitlement] = useState<ChatEntitlementState | null>(null);
    const [paywallMessage, setPaywallMessage] = useState<string | null>(null);
    const flatRef = useRef<FlatList>(null);
    const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const resolvedConversationId = useMemo(() => {
        if (user?._id && participantId) {
            return buildConversationId(user._id, participantId);
        }
        return conversationId ?? "";
    }, [user?._id, participantId, conversationId]);

    useEffect(() => {
        if (
            __DEV__ &&
            conversationId &&
            resolvedConversationId &&
            conversationId !== resolvedConversationId
        ) {
            console.warn(
                "[ChatScreen] conversationId param does not match buildConversationId; using resolved id:",
                resolvedConversationId
            );
        }
    }, [conversationId, resolvedConversationId]);

    const topPaddingOffset = Platform.OS === "ios" ? insets.top : 20;
    const bottomPaddingOffset = Platform.OS === "ios" ? insets.bottom : 20;

    const displayName = participantName || "Chat";
    const participantInitial = displayName.charAt(0).toUpperCase();
    const isOnline = !!onlineUsers[participantId];
    const jobBanner = React.useMemo(() => {
        if (jobId && jobTitle) return { id: jobId as string, title: jobTitle as string };
        return conversations.find((c) => c.id === resolvedConversationId)?.jobContext ?? null;
    }, [jobId, jobTitle, conversations, resolvedConversationId]);

    // ── Ensure partner presence is watched (not only via conversations list) ──
    useEffect(() => {
        if (!participantId || !isFirebaseReady) return;
        watchUserPresence(participantId);
    }, [participantId, isFirebaseReady, watchUserPresence]);

    // ── RTDB: clear our typing flag if the app disconnects ────
    useEffect(() => {
        if (!resolvedConversationId || !user?._id || !isFirebaseReady) return;
        registerTypingOnDisconnect(resolvedConversationId, user._id);
    }, [resolvedConversationId, user?._id, isFirebaseReady, registerTypingOnDisconnect]);

    // ── Subscribe to messages ─────────────────────────────────
    useEffect(() => {
        if (!resolvedConversationId) return;

        const unsubscribe = getMessages(resolvedConversationId, (msgs) => {
            setMessages(msgs);
            setCanLoadOlder(hasMoreOlderMessages(resolvedConversationId));
            setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
        });

        // Mark as read when opening
        if (user?._id) {
            markConversationRead(resolvedConversationId, user._id);
        }

        return unsubscribe;
    }, [resolvedConversationId, user?._id, isFirebaseReady, getMessages, hasMoreOlderMessages, markConversationRead]);

    const handleLoadOlder = useCallback(async () => {
        if (!resolvedConversationId || loadingOlder) return;
        setLoadingOlder(true);
        try {
            const hasMore = await loadOlderMessages(resolvedConversationId);
            setCanLoadOlder(hasMore);
        } finally {
            setLoadingOlder(false);
        }
    }, [resolvedConversationId, loadingOlder, loadOlderMessages]);

    // ── Subscribe to partner's typing status ──────────────────
    useEffect(() => {
        if (!resolvedConversationId || !participantId) return;
        const unsubscribe = getTypingStatus(resolvedConversationId, participantId, setIsOtherTyping);
        return unsubscribe;
    }, [resolvedConversationId, participantId, isFirebaseReady, getTypingStatus]);

    // Scroll when partner typing row appears
    useEffect(() => {
        if (!isOtherTyping) return;
        const t = setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 80);
        return () => clearTimeout(t);
    }, [isOtherTyping]);

    // ── Handle text input & typing events ────────────────────
    const handleTextChange = useCallback((value: string) => {
        setText(value);
        if (!resolvedConversationId || !user?._id) return;

        if (value.trim() === "") {
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            setTyping(resolvedConversationId, user._id, false);
            return;
        }

        setTyping(resolvedConversationId, user._id, true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
            setTyping(resolvedConversationId, user._id, false);
        }, 1800);
    }, [resolvedConversationId, user?._id, setTyping]);

    // Clear typing on unmount
    useEffect(() => {
        return () => {
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            if (resolvedConversationId && user?._id) setTyping(resolvedConversationId, user._id, false);
        };
    }, [resolvedConversationId, user?._id, setTyping]);

    // ── Send message ──────────────────────────────────────────
    const handleSend = useCallback(async () => {
        if (!text.trim() || !user?._id || !participantId || !resolvedConversationId) return;

        const msgText = text.trim();
        setText("");

        // Clear typing indicator
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        setTyping(resolvedConversationId, user._id, false);

        try {
            await ensureFirebaseReady();
            await apiClient(`/users/block/check/${participantId}`);
            const entitlement = await apiClient("/subscriptions/chat-entitlement", {
                method: "POST",
                body: { participantId },
            }) as ChatEntitlementState;
            setChatEntitlement(entitlement);
            setPaywallMessage(null);
            await sendMessage(
                user._id,
                participantId,
                msgText,
                user.name,
                user.avatar || user.profilePic,
                participantName,
                participantAvatar,
                jobId && jobTitle ? { id: jobId, title: jobTitle } : undefined,
            );
        } catch (err: unknown) {
            console.error("[ChatScreen] sendMessage error:", err);
            const errMessage = err instanceof Error ? err.message : '';
            if (errMessage.includes('Basic plan') || errMessage.includes('chat conversations') || errMessage.includes('admin approves') || errMessage.includes('awaiting admin')) {
                setPaywallMessage(errMessage);
                toast.error(errMessage);
                setText(msgText);
                return;
            }
            toast.error(
                errMessage.includes('not ready') ||
                errMessage.includes('unavailable') ||
                errMessage.includes('signed in')
                    ? errMessage
                    : 'Chat is still connecting. Please wait a moment and try again.'
            );
            setText(msgText);
        }
    }, [text, user?._id, participantId, resolvedConversationId, sendMessage, setTyping, ensureFirebaseReady, user?.name, user?.avatar, user?.profilePic, participantName, participantAvatar]);

    const handleHeaderMorePress = useCallback(() => {
        if (!participantId) return;
        navigation.navigate("Report", {
            targetId: participantId,
            targetType: "user",
            targetName: displayName,
        });
    }, [participantId, displayName, navigation]);

    return (
        <View style={[styles.chatViewRoot, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.chatHeaderRow, { paddingTop: topPaddingOffset + 6, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Feather name="arrow-left" size={22} color={colors.foreground} />
                </TouchableOpacity>

                <View style={[styles.headerAvatarCircle, { backgroundColor: colors.headerBackground }]}>
                    {participantAvatar ? (
                        <Image source={{ uri: participantAvatar }} style={styles.headerAvatarImg} />
                    ) : (
                        <Text style={styles.headerAvatarLabel}>{participantInitial}</Text>
                    )}
                </View>

                <View style={{ flex: 1 }}>
                    <Text style={[styles.headerParticipantName, { color: colors.foreground }]}>
                        {displayName}
                    </Text>
                    {isOtherTyping ? (
                        <View style={styles.headerTypingLine}>
                            <Text style={[styles.headerPresenceStatus, { color: colors.primary }]}>
                                Typing
                            </Text>
                            <TypingDots color={colors.primary} dotSize={4} />
                        </View>
                    ) : !isFirebaseReady ? (
                        <Text style={[styles.headerPresenceStatus, { color: colors.primary }]}>
                            Connecting…
                        </Text>
                    ) : (
                        <Text style={[styles.headerPresenceStatus, { color: isOnline ? colors.success : colors.mutedForeground }]}>
                            {isOnline ? "Online" : "Offline"}
                        </Text>
                    )}
                </View>

                <TouchableOpacity onPress={handleHeaderMorePress}>
                    <Feather name="more-vertical" size={22} color={colors.foreground} />
                </TouchableOpacity>
            </View>

            {(paywallMessage || (chatEntitlement?.plan === 'basic' && chatEntitlement.remaining === 0)) && (
                <TouchableOpacity
                    style={[styles.subscriptionBanner, { backgroundColor: colors.card, borderColor: colors.primary }]}
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate("Subscription")}
                >
                    <View style={[styles.subscriptionBannerIcon, { backgroundColor: colors.primary + "18" }]}>
                        <Feather name="zap" size={18} color={colors.primary} />
                    </View>
                    <View style={styles.subscriptionBannerCopy}>
                        <Text style={[styles.subscriptionBannerTitle, { color: colors.foreground }]}>
                            Upgrade to keep chatting
                        </Text>
                        <Text style={[styles.subscriptionBannerText, { color: colors.mutedForeground }]}>
                            {paywallMessage || "You have used all 3 Basic chat conversations. Monthly, Quarterly, or Annually plans unlock unlimited chats."}
                        </Text>
                    </View>
                    <Feather name="chevron-right" size={18} color={colors.primary} />
                </TouchableOpacity>
            )}

            {/* Which job this chat is about */}
            {jobBanner ? (
                <TouchableOpacity
                    style={[styles.jobBanner, { backgroundColor: colors.primaryLight, borderBottomColor: colors.border }]}
                    onPress={() => navigation.navigate("JobDetail", { id: jobBanner.id })}
                    activeOpacity={0.7}
                >
                    <Feather name="briefcase" size={14} color={colors.primary} />
                    <Text style={[styles.jobBannerText, { color: colors.foreground }]} numberOfLines={1}>
                        About: <Text style={{ fontWeight: "700" }}>{jobBanner.title}</Text>
                    </Text>
                    <Feather name="chevron-right" size={16} color={colors.primary} />
                </TouchableOpacity>
            ) : null}

            {/* Messages */}
            <FlatList
                ref={flatRef}
                data={messages}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                    <MessageBubble
                        message={item}
                        isMe={item.senderId === user?._id}
                        participantInitial={participantInitial}
                        colors={colors}
                    />
                )}
                contentContainerStyle={[styles.messagesListContent, { paddingBottom: 16 }]}
                showsVerticalScrollIndicator={false}
                onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
                ListFooterComponent={
                    isOtherTyping ? (
                        <View style={styles.typingFooterRow}>
                            <View style={[styles.typingAvatar, { backgroundColor: colors.headerBackground }]}>
                                <Text style={styles.typingAvatarLabel}>{participantInitial}</Text>
                            </View>
                            <View
                                style={[
                                    styles.typingBubble,
                                    { backgroundColor: colors.card, borderColor: colors.border },
                                ]}
                            >
                                <TypingDots color={colors.mutedForeground} dotSize={6} />
                            </View>
                        </View>
                    ) : null
                }
                ListHeaderComponent={
                    canLoadOlder ? (
                        <TouchableOpacity
                            style={styles.loadOlderBtn}
                            onPress={handleLoadOlder}
                            disabled={loadingOlder}
                        >
                            <Text style={[styles.loadOlderText, { color: colors.primary }]}>
                                {loadingOlder ? 'Loading…' : 'Load earlier messages'}
                            </Text>
                        </TouchableOpacity>
                    ) : null
                }
                ListEmptyComponent={() => (
                    <View style={styles.emptyConversationBox}>
                        <Ionicons name="chatbubbles-outline" size={48} color={colors.mutedForeground} />
                        <Text style={[styles.emptyConversationMsg, { color: colors.mutedForeground }]}>
                            Start the conversation!
                        </Text>
                        <Text style={[styles.emptyConversationSub, { color: colors.mutedForeground }]}>
                            Messages are delivered in real time
                        </Text>
                    </View>
                )}
            />

            {/* Input Bar */}
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                keyboardVerticalOffset={0}
            >
                <View
                    style={[
                        styles.chatInputBar,
                        {
                            backgroundColor: colors.card,
                            borderTopColor: colors.border,
                            paddingBottom: bottomPaddingOffset + 8,
                        },
                    ]}
                >
                    <TouchableOpacity style={styles.attachmentActionBtn}>
                        <Feather name="paperclip" size={20} color={colors.mutedForeground} />
                    </TouchableOpacity>

                    <View style={[styles.chatInputFieldBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <TextInput
                            style={[styles.chatInputText, { color: colors.foreground }]}
                            placeholder="Type a message..."
                            placeholderTextColor={colors.mutedForeground}
                            value={text}
                            onChangeText={handleTextChange}
                            multiline
                            maxLength={500}
                        />
                    </View>

                    <TouchableOpacity
                        style={[
                            styles.messageSendBtn,
                            { backgroundColor: text.trim() ? colors.buttonPrimary : colors.muted },
                        ]}
                        onPress={handleSend}
                        disabled={!text.trim()}
                    >
                        <Feather
                            name="send"
                            size={18}
                            color={text.trim() ? colors.onButtonPrimary : colors.mutedForeground}
                        />
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    jobBanner: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
    jobBannerText: { flex: 1, fontSize: 13 },
    chatViewRoot: { flex: 1 },
    chatHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        gap: 12,
    },
    headerAvatarCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    headerAvatarImg: { width: "100%", height: "100%" },
    headerAvatarLabel: { color: "#fff", fontSize: 16, fontWeight: "700" },
    headerParticipantName: { fontSize: 15, fontWeight: "700" },
    headerPresenceStatus: { fontSize: 11, fontWeight: "400" },
    headerTypingLine: { flexDirection: "row", alignItems: "center", gap: 6 },
    typingDotsRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center" },
    typingFooterRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        gap: 8,
        marginBottom: 8,
        paddingHorizontal: 0,
    },
    typingAvatar: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    typingAvatarLabel: { color: "#fff", fontSize: 12, fontWeight: "700" },
    typingBubble: {
        borderRadius: 18,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 12,
        minWidth: 56,
        alignItems: "center",
        justifyContent: "center",
    },
    messagesListContent: { padding: 16, gap: 12 },
    messageRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginBottom: 12 },
    messageRowMe: { flexDirection: "row-reverse" },
    authorAvatar: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    authorAvatarLabel: { color: "#fff", fontSize: 12, fontWeight: "700" },
    textBubble: { maxWidth: "75%", borderRadius: 18, padding: 12 },
    bubbleCopy: { fontSize: 14, fontWeight: "400", lineHeight: 20 },
    bubbleFooter: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", marginTop: 4 },
    bubbleTimeLabel: { fontSize: 10, fontWeight: "400" },
    emptyConversationBox: { alignItems: "center", paddingTop: 60, gap: 10 },
    emptyConversationMsg: { fontSize: 16, fontWeight: "600", marginTop: 8 },
    emptyConversationSub: { fontSize: 12, fontWeight: "400" },
    loadOlderBtn: { alignItems: 'center', paddingVertical: 12 },
    loadOlderText: { fontSize: 13, fontWeight: '600' },
    subscriptionBanner: {
        marginHorizontal: 12,
        marginTop: 10,
        borderWidth: 1,
        borderRadius: 16,
        padding: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    subscriptionBannerIcon: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    subscriptionBannerCopy: { flex: 1 },
    subscriptionBannerTitle: { fontSize: 13, fontWeight: "700" },
    subscriptionBannerText: { fontSize: 11, fontWeight: "400", marginTop: 2, lineHeight: 16 },
    chatInputBar: {
        flexDirection: "row",
        alignItems: "flex-end",
        padding: 12,
        borderTopWidth: 1,
        gap: 8,
    },
    attachmentActionBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    chatInputFieldBox: {
        flex: 1,
        borderRadius: 20,
        borderWidth: 1,
        paddingHorizontal: 14,
        paddingVertical: 10,
        maxHeight: 100,
    },
    chatInputText: { fontSize: 15, fontWeight: "400" },
    messageSendBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },
});
