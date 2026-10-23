import React from 'react';
import { Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useColors } from '@/hooks/useColors';
import { Fonts } from "@/theme";

interface CommunityHeaderProps {
    paddingTop: number;
    isSearchActive: boolean;
    searchQuery: string;
    onSearchQueryChange: (q: string) => void;
    onToggleSearch: () => void;
    onCreatePost: () => void;
    onMessages: () => void;
}

export function CommunityHeader({
    paddingTop,
    isSearchActive,
    searchQuery,
    onSearchQueryChange,
    onToggleSearch,
    onCreatePost,
    onMessages,
}: CommunityHeaderProps) {
    const colors = useColors();

    return (
        <View style={[styles.header, { backgroundColor: colors.headerBackground, paddingTop }]}>
            {!isSearchActive ? (
                <View style={styles.row}>
                    <View style={styles.titleBlock}>
                        <Text style={styles.title}>Community</Text>
                        <Text style={styles.subtitle}>Discover & connect</Text>
                    </View>
                    <View style={styles.actions}>
                        <TouchableOpacity
                            style={styles.iconPill}
                            onPress={onToggleSearch}
                            accessibilityLabel="Search posts"
                        >
                            <Feather name="search" size={20} color="#fff" />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.iconPill}
                            onPress={onCreatePost}
                            accessibilityLabel="Create post"
                        >
                            <Feather name="plus-square" size={20} color="#fff" />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.iconPill}
                            onPress={onMessages}
                            accessibilityLabel="Messages"
                        >
                            <Feather name="message-circle" size={20} color="#fff" />
                            <View style={[styles.unreadDot, { backgroundColor: colors.destructive, borderColor: colors.card }]} />
                        </TouchableOpacity>
                    </View>
                </View>
            ) : (
                <View style={styles.searchRow}>
                    <View style={styles.searchBar}>
                        <Feather name="search" size={18} color="#fff" />
                        <TextInput
                            placeholder="Search posts, users, tags..."
                            placeholderTextColor="rgba(255,255,255,0.6)"
                            style={styles.searchInput}
                            value={searchQuery}
                            onChangeText={onSearchQueryChange}
                            autoFocus
                            autoCorrect={false}
                            returnKeyType="search"
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => onSearchQueryChange('')}>
                                <Ionicons name="close-circle" size={20} color="#fff" />
                            </TouchableOpacity>
                        )}
                    </View>
                    <TouchableOpacity onPress={onToggleSearch} style={styles.cancelBtn}>
                        <Text style={styles.cancelText}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        width: '100%',
        paddingBottom: 14,
        zIndex: 10,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.12,
                shadowRadius: 6,
            },
            android: { elevation: 4 },
        }),
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: 8,
    },
    titleBlock: {
        flex: 1,
    },
    title: {
        fontSize: 26,
        fontFamily: Fonts.headingHeavy,
        letterSpacing: -0.6,
        color: '#fff',
    },
    subtitle: {
        fontSize: 13,
        fontWeight: '500',
        color: 'rgba(255,255,255,0.75)',
        marginTop: 2,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    iconPill: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    unreadDot: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 8,
        height: 8,
        borderRadius: 4,
        borderWidth: 1.5,
    },
    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 8,
        gap: 12,
    },
    searchBar: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        height: 44,
        borderRadius: 22,
        paddingHorizontal: 14,
        gap: 10,
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
    searchInput: {
        flex: 1,
        color: '#fff',
        fontSize: 15,
        paddingVertical: 0,
    },
    cancelBtn: {
        paddingVertical: 8,
    },
    cancelText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
});
