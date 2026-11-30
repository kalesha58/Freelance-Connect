import React, { useMemo } from "react";
import {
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

import { useApp } from "@/context/AppContext";
import { useFirebase } from "@/context/FirebaseContext";
import { useMainSearch } from "@/context/MainSearchContext";
import { useColors } from "@/hooks/useColors";
import { Fonts } from "@/theme";

interface MainAppHeaderProps {
    onAvatarPress?: () => void;
    /** Shows a screen title in place of the search field (for tabs where search isn't useful). */
    title?: string;
}

export function MainAppHeader({ onAvatarPress, title }: MainAppHeaderProps) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { user } = useApp();
    const { conversations } = useFirebase();
    const { searchQuery, setSearchQuery, searchPlaceholder } = useMainSearch();

    const messageUnreadTotal = useMemo(() => {
        if (!user?._id) return 0;
        const uid = String(user._id);
        return conversations.reduce((sum, conv) => sum + (conv.unreadCounts?.[uid] ?? 0), 0);
    }, [conversations, user?._id]);

    const avatarUri = user?.profilePic || user?.avatar;

    return (
        <View style={[styles.root, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.card} />
            <View style={[styles.row, { paddingTop: (Platform.OS === "ios" ? insets.top : 8) + 6 }]}>
                <TouchableOpacity
                    style={styles.avatarBtn}
                    onPress={onAvatarPress || (() => navigation.navigate("Profile"))}
                    accessibilityLabel="Open menu"
                    activeOpacity={0.8}
                >
                    {avatarUri ? (
                        <Image source={{ uri: avatarUri }} style={styles.avatar} />
                    ) : (
                        <View style={[styles.avatarFallback, { backgroundColor: colors.muted }]}>
                            <Feather name="user" size={18} color={colors.mutedForeground} />
                        </View>
                    )}
                </TouchableOpacity>

                {title ? (
                    <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                        {title}
                    </Text>
                ) : (
                    <View style={[styles.searchPill, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                        <Feather name="search" size={16} color={colors.mutedForeground} />
                        <TextInput
                            style={[styles.searchInput, { color: colors.foreground }]}
                            placeholder={searchPlaceholder}
                            placeholderTextColor={colors.mutedForeground}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            returnKeyType="search"
                            autoCorrect={false}
                            clearButtonMode="while-editing"
                        />
                        {searchQuery.length > 0 && Platform.OS === "android" ? (
                            <TouchableOpacity onPress={() => setSearchQuery("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <Feather name="x" size={16} color={colors.mutedForeground} />
                            </TouchableOpacity>
                        ) : null}
                    </View>
                )}

                <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => navigation.navigate("Settings")}
                    accessibilityLabel="Settings"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="settings" size={22} color={colors.foreground} />
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => navigation.navigate("Messages")}
                    accessibilityLabel="Messages"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="message-circle" size={22} color={colors.foreground} />
                    {messageUnreadTotal > 0 ? <View style={[styles.msgDot, { backgroundColor: colors.destructive, borderColor: colors.card }]} /> : null}
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        zIndex: 10,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingBottom: 10,
        gap: 8,
    },
    title: {
        flex: 1,
        fontSize: 22,
        fontFamily: Fonts.headingHeavy,
        letterSpacing: -0.3,
        marginLeft: 4,
    },
    avatarBtn: {
        flexShrink: 0,
    },
    avatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
    },
    avatarFallback: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
    },
    searchPill: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
        paddingHorizontal: 12,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        fontWeight: "400",
        paddingVertical: 0,
    },
    iconBtn: {
        width: 36,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
    },
    msgDot: {
        position: "absolute",
        top: 4,
        right: 4,
        width: 8,
        height: 8,
        borderRadius: 4,
        borderWidth: 1.5,
    },
});
