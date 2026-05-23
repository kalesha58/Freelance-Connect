import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import { useColors } from '@/hooks/useColors';
import { Spacing } from '@/theme';

interface FeedEmptyStateProps {
    isSearch: boolean;
    isSavedFilter?: boolean;
    onCreatePost: () => void;
}

export function FeedEmptyState({ isSearch, isSavedFilter, onCreatePost }: FeedEmptyStateProps) {
    const colors = useColors();

    return (
        <View style={styles.wrap}>
            <View style={[styles.iconCircle, { backgroundColor: colors.muted }]}>
                <Feather
                    name={isSearch ? 'search' : isSavedFilter ? 'bookmark' : 'image'}
                    size={40}
                    color={colors.mutedForeground}
                />
            </View>
            <Text style={[styles.title, { color: colors.foreground }]}>
                {isSearch
                    ? 'No results found'
                    : isSavedFilter
                      ? 'No saved posts'
                      : 'No posts yet'}
            </Text>
            <Text style={[styles.copy, { color: colors.mutedForeground }]}>
                {isSearch
                    ? 'Try different keywords or browse the full feed.'
                    : isSavedFilter
                      ? 'Tap the bookmark on a post to save it here, or turn off the saved filter to browse the full feed.'
                      : 'Be the first to share an update, project, or tip with the community.'}
            </Text>
            {!isSearch && !isSavedFilter && (
                <TouchableOpacity
                    style={[styles.cta, { backgroundColor: colors.buttonPrimary }]}
                    onPress={onCreatePost}
                    activeOpacity={0.85}
                >
                    <Feather name="plus" size={18} color={colors.onButtonPrimary} />
                    <Text style={[styles.ctaText, { color: colors.onButtonPrimary }]}>Create post</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        alignItems: 'center',
        paddingTop: 48,
        paddingHorizontal: Spacing.xl,
        gap: Spacing.sm,
    },
    iconCircle: {
        width: 88,
        height: 88,
        borderRadius: 44,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.sm,
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        textAlign: 'center',
    },
    copy: {
        fontSize: 14,
        lineHeight: 20,
        textAlign: 'center',
        marginBottom: Spacing.md,
    },
    cta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 24,
        marginTop: Spacing.sm,
    },
    ctaText: {
        fontSize: 15,
        fontWeight: '700',
    },
});
