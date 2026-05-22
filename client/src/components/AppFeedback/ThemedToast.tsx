import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import { useColors } from '@/hooks/useColors';
import type { ShowToastOptions, ToastVariant } from './types';

interface ThemedToastProps {
    toast: ShowToastOptions | null;
    onHide: () => void;
}

const ICONS: Record<ToastVariant, string> = {
    success: 'check-circle',
    error: 'alert-circle',
    info: 'info',
};

export function ThemedToast({ toast: toastOpts, onHide }: ThemedToastProps) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const [display, setDisplay] = useState<ShowToastOptions | null>(null);
    const opacity = useRef(new Animated.Value(0)).current;
    const translateY = useRef(new Animated.Value(-16)).current;
    const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (hideTimer.current) {
            clearTimeout(hideTimer.current);
            hideTimer.current = null;
        }

        if (!toastOpts) {
            return;
        }

        setDisplay(toastOpts);
        const duration = toastOpts.durationMs ?? 3000;

        Animated.parallel([
            Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
            Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }),
        ]).start();

        hideTimer.current = setTimeout(() => {
            Animated.parallel([
                Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
                Animated.timing(translateY, { toValue: -16, duration: 180, useNativeDriver: true }),
            ]).start(({ finished }) => {
                if (finished) {
                    setDisplay(null);
                    onHide();
                }
            });
        }, duration);

        return () => {
            if (hideTimer.current) clearTimeout(hideTimer.current);
        };
    }, [toastOpts, onHide, opacity, translateY]);

    if (!display) return null;

    const variant = display.variant ?? 'info';
    const accent =
        variant === 'success'
            ? colors.success
            : variant === 'error'
              ? colors.destructive
              : colors.primary;

    return (
        <Animated.View
            pointerEvents="none"
            style={[
                styles.host,
                { top: insets.top + 8, opacity, transform: [{ translateY }] },
            ]}
        >
            <View
                style={[
                    styles.toast,
                    {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        shadowColor: colors.foreground,
                    },
                ]}
            >
                <Feather name={ICONS[variant] as any} size={20} color={accent} />
                <Text style={[styles.message, { color: colors.foreground }]} numberOfLines={3}>
                    {display.message}
                </Text>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    host: {
        position: 'absolute',
        left: 16,
        right: 16,
        zIndex: 9999,
        elevation: 9999,
    },
    toast: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 12,
    },
    message: {
        flex: 1,
        fontSize: 14,
        fontWeight: '500',
        lineHeight: 20,
    },
});
