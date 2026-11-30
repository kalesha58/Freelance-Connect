import React from 'react';
import {
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import Feather from 'react-native-vector-icons/Feather';
import { useApp } from '@/context/AppContext';
import { useColors } from '@/hooks/useColors';
import { Spacing } from '@/theme';

interface FeedComposerStripProps {
    onPress: () => void;
    onCameraPress?: () => void;
}

export function FeedComposerStrip({ onPress, onCameraPress }: FeedComposerStripProps) {
    const colors = useColors();
    const { user } = useApp();
    const avatarUri = user?.avatar || user?.profilePic;
    const initial = (user?.name || '?').trim().charAt(0).toUpperCase();

    return (
        <View
            style={[
                styles.wrap,
                {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                },
            ]}
        >
            <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={styles.mainTap}>
                {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={[styles.avatar, { borderColor: colors.border }]} />
                ) : (
                    <View style={[styles.avatarFallback, { backgroundColor: colors.primary }]}>
                        <Text style={styles.avatarInitial}>{initial}</Text>
                    </View>
                )}
                <View style={[styles.inputFake, { backgroundColor: colors.muted + '50', borderColor: colors.border }]}>
                    <Text style={[styles.placeholder, { color: colors.mutedForeground }]} numberOfLines={1}>
                        Share something with the community…
                    </Text>
                </View>
            </TouchableOpacity>
            {onCameraPress ? (
                <TouchableOpacity
                    style={[styles.cameraBtn, { backgroundColor: colors.muted + '40' }]}
                    onPress={onCameraPress}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="camera" size={20} color={colors.primary} />
                </TouchableOpacity>
            ) : (
                <Feather name="edit-3" size={20} color={colors.mutedForeground} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: Spacing.sm,
        marginBottom: Spacing.xs,
        padding: Spacing.md,
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        gap: Spacing.sm,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.06,
                shadowRadius: 4,
            },
            android: { elevation: 2 },
        }),
    },
    mainTap: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
    },
    avatarFallback: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarInitial: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    inputFake: {
        flex: 1,
        height: 40,
        borderRadius: 20,
        borderWidth: StyleSheet.hairlineWidth,
        justifyContent: 'center',
        paddingHorizontal: 14,
    },
    placeholder: {
        fontSize: 14,
        fontWeight: '500',
    },
    cameraBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
