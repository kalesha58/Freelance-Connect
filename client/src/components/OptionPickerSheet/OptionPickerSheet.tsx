import React, { useMemo, useState } from "react";
import {
    Dimensions,
    FlatList,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
    ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Feather from "react-native-vector-icons/Feather";
import { useColors } from "@/hooks/useColors";

export interface OptionPickerSheetProps {
    visible: boolean;
    title: string;
    options: readonly string[];
    selectedValue: string;
    onSelect: (value: string) => void;
    onClose: () => void;
    searchable?: boolean;
    searchPlaceholder?: string;
    loading?: boolean;
}

export function OptionPickerSheet({
    visible,
    title,
    options,
    selectedValue,
    onSelect,
    onClose,
    searchable = false,
    searchPlaceholder = "Search…",
    loading = false,
}: OptionPickerSheetProps) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const listMaxHeight = Dimensions.get("window").height * 0.48;
    const [query, setQuery] = useState("");

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return [...options];
        return options.filter((opt) => opt.toLowerCase().includes(q));
    }, [options, query]);

    const handleSelect = (value: string) => {
        onSelect(value);
        setQuery("");
        onClose();
    };

    const handleClose = () => {
        setQuery("");
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
            <View style={styles.modalRoot}>
                <TouchableWithoutFeedback onPress={handleClose}>
                    <View style={styles.backdrop} />
                </TouchableWithoutFeedback>
                <View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            paddingBottom: Math.max(insets.bottom, 16),
                        },
                    ]}
                >
                <View style={styles.handle} />
                <View style={styles.header}>
                    <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
                    <TouchableOpacity onPress={handleClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                        <Feather name="x" size={22} color={colors.mutedForeground} />
                    </TouchableOpacity>
                </View>

                {searchable ? (
                    <View style={[styles.searchWrap, { backgroundColor: colors.muted + "12", borderColor: colors.border }]}>
                        <Feather name="search" size={18} color={colors.mutedForeground} />
                        <TextInput
                            style={[styles.searchInput, { color: colors.foreground }]}
                            placeholder={searchPlaceholder}
                            placeholderTextColor={colors.mutedForeground}
                            value={query}
                            onChangeText={setQuery}
                            autoCorrect={false}
                            clearButtonMode="while-editing"
                            editable={!loading}
                        />
                        {query.length > 0 ? (
                            <TouchableOpacity onPress={() => setQuery("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <Feather name="x-circle" size={18} color={colors.mutedForeground} />
                            </TouchableOpacity>
                        ) : null}
                    </View>
                ) : null}

                {loading ? (
                    <View style={[styles.loadingWrap, { maxHeight: listMaxHeight }]}>
                        <ActivityIndicator size="large" color={colors.primary} />
                        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading options…</Text>
                    </View>
                ) : (
                <FlatList
                    data={filtered}
                    keyExtractor={(item) => item}
                    keyboardShouldPersistTaps="handled"
                    style={[styles.list, { maxHeight: listMaxHeight }]}
                    contentContainerStyle={filtered.length === 0 ? styles.listEmpty : undefined}
                    ListEmptyComponent={
                        <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No matches found</Text>
                    }
                    renderItem={({ item }) => {
                        const isSelected = selectedValue === item;
                        return (
                            <TouchableOpacity
                                style={[
                                    styles.row,
                                    {
                                        backgroundColor: isSelected ? colors.primary + "14" : "transparent",
                                        borderBottomColor: colors.border,
                                    },
                                ]}
                                onPress={() => handleSelect(item)}
                                activeOpacity={0.7}
                            >
                                <Text
                                    style={[
                                        styles.rowText,
                                        { color: isSelected ? colors.primary : colors.foreground },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {item}
                                </Text>
                                {isSelected ? (
                                    <Feather name="check" size={20} color={colors.primary} />
                                ) : null}
                            </TouchableOpacity>
                        );
                    }}
                />
                )}
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalRoot: {
        flex: 1,
        justifyContent: "flex-end",
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.45)",
    },
    sheet: {
        maxHeight: "78%",
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 16,
        paddingTop: 8,
    },
    handle: {
        alignSelf: "center",
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: "rgba(128,128,128,0.35)",
        marginBottom: 12,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 12,
    },
    title: {
        fontSize: 18,
        fontWeight: "700",
        flex: 1,
        marginRight: 12,
    },
    searchWrap: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: Platform.OS === "ios" ? 10 : 6,
        marginBottom: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
        paddingVertical: 4,
    },
    list: {
        flexGrow: 0,
    },
    loadingWrap: {
        minHeight: 160,
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        paddingVertical: 32,
    },
    loadingText: {
        fontSize: 14,
        fontWeight: "500",
    },
    listEmpty: {
        paddingVertical: 24,
        alignItems: "center",
    },
    emptyText: {
        fontSize: 14,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 14,
        paddingHorizontal: 4,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 12,
    },
    rowText: {
        flex: 1,
        fontSize: 15,
        fontWeight: "500",
    },
});
