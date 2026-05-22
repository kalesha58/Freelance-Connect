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
}

export function JobsSearchRow({
    value,
    onChangeText,
    placeholder,
    showBookmark = true,
    bookmarkActive = false,
    onBookmarkPress,
}: JobsSearchRowProps) {
    const colors = useColors();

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
                />
            </View>
            {showBookmark && onBookmarkPress && (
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
            )}
        </View>
    );
}

const styles = StyleSheet.create({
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
