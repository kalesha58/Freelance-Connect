import React from "react";
import { StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useColors } from "@/hooks/useColors";

interface JobsSearchRowProps {
    value: string;
    onChangeText: (text: string) => void;
    placeholder: string;
    showBookmark?: boolean;
    bookmarkActive?: boolean;
    onBookmarkPress?: () => void;
    /** When true, renders a translucent bar suited for the branded header. */
    embedded?: boolean;
}

export function JobsSearchRow({
    value,
    onChangeText,
    placeholder,
    showBookmark = true,
    bookmarkActive = false,
    onBookmarkPress,
    embedded = false,
}: JobsSearchRowProps) {
    const colors = useColors();

    if (embedded) {
        return (
            <View style={styles.embeddedWrapper}>
                <View style={styles.embeddedSearchBox}>
                    <Feather name="search" size={18} color="#fff" />
                    <TextInput
                        style={styles.embeddedInput}
                        placeholder={placeholder}
                        placeholderTextColor="rgba(255,255,255,0.6)"
                        value={value}
                        onChangeText={onChangeText}
                        returnKeyType="search"
                        autoCorrect={false}
                    />
                    {value.length > 0 ? (
                        <TouchableOpacity onPress={() => onChangeText("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                            <Ionicons name="close-circle" size={20} color="#fff" />
                        </TouchableOpacity>
                    ) : null}
                </View>
                {showBookmark && onBookmarkPress ? (
                    <TouchableOpacity
                        style={[styles.embeddedBookmarkBtn, bookmarkActive && styles.embeddedBookmarkActive]}
                        onPress={onBookmarkPress}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel="Saved jobs"
                    >
                        <Ionicons
                            name={bookmarkActive ? "bookmark" : "bookmark-outline"}
                            size={22}
                            color="#fff"
                        />
                    </TouchableOpacity>
                ) : null}
            </View>
        );
    }

    return (
        <View style={styles.wrapper}>
            <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Feather name="search" size={18} color={colors.mutedForeground} />
                <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    placeholder={placeholder}
                    placeholderTextColor={colors.mutedForeground}
                    value={value}
                    onChangeText={onChangeText}
                    returnKeyType="search"
                />
                {value.length > 0 ? (
                    <TouchableOpacity onPress={() => onChangeText("")}>
                        <Ionicons name="close-circle" size={20} color={colors.mutedForeground} />
                    </TouchableOpacity>
                ) : null}
            </View>
            {showBookmark && onBookmarkPress ? (
                <TouchableOpacity
                    style={[styles.bookmarkBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
                    onPress={onBookmarkPress}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Ionicons
                        name={bookmarkActive ? "bookmark" : "bookmark-outline"}
                        size={22}
                        color={bookmarkActive ? colors.primary : colors.foreground}
                    />
                </TouchableOpacity>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    embeddedWrapper: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 16,
        gap: 10,
    },
    embeddedSearchBox: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        height: 44,
        borderRadius: 22,
        paddingHorizontal: 14,
        gap: 10,
        backgroundColor: "rgba(255,255,255,0.15)",
    },
    embeddedInput: {
        flex: 1,
        fontSize: 15,
        fontWeight: "500",
        color: "#fff",
        paddingVertical: 0,
    },
    embeddedBookmarkBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.15)",
    },
    embeddedBookmarkActive: {
        backgroundColor: "rgba(255,255,255,0.28)",
    },
    wrapper: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        gap: 10,
        marginBottom: 12,
    },
    searchBox: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 14,
        gap: 10,
    },
    input: {
        flex: 1,
        fontSize: 16,
        fontWeight: "400",
        paddingVertical: 0,
    },
    bookmarkBtn: {
        width: 48,
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
});
