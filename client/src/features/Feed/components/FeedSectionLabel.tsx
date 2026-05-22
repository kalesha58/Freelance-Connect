import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Spacing } from '@/theme';

interface FeedSectionLabelProps {
    title: string;
}

export function FeedSectionLabel({ title }: FeedSectionLabelProps) {
    const colors = useColors();
    return (
        <View style={styles.wrap}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>{title}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        paddingHorizontal: Spacing.xs,
        paddingTop: Spacing.md,
        paddingBottom: Spacing.sm,
    },
    label: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
});
