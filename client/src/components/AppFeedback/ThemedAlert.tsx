import React from 'react';
import {
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useColors } from '@/hooks/useColors';
import type { AlertButton, ShowAlertOptions } from './types';

interface ThemedAlertProps {
    visible: boolean;
    options: ShowAlertOptions | null;
    onDismiss: () => void;
}

export function ThemedAlert({ visible, options, onDismiss }: ThemedAlertProps) {
    const colors = useColors();

    if (!options) return null;

    const buttons =
        options.buttons && options.buttons.length > 0
            ? options.buttons
            : [{ text: 'OK', style: 'default' as const }];

    const handlePress = (btn: AlertButton) => {
        onDismiss();
        btn.onPress?.();
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
            <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onDismiss}>
                <TouchableOpacity activeOpacity={1} onPress={() => {}} style={styles.centerWrap}>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Text style={[styles.title, { color: colors.foreground }]}>{options.title}</Text>
                        {options.message ? (
                            <Text style={[styles.message, { color: colors.mutedForeground }]}>
                                {options.message}
                            </Text>
                        ) : null}
                        <View style={styles.buttons}>
                            {buttons.map((btn, index) => {
                                const isCancel = btn.style === 'cancel';
                                const isDestructive = btn.style === 'destructive';
                                const textColor = isDestructive
                                    ? colors.destructive
                                    : isCancel
                                      ? colors.mutedForeground
                                      : colors.primary;
                                return (
                                    <TouchableOpacity
                                        key={`${btn.text}-${index}`}
                                        style={[
                                            styles.button,
                                            index > 0 && {
                                                borderTopWidth: StyleSheet.hairlineWidth,
                                                borderTopColor: colors.border,
                                            },
                                        ]}
                                        onPress={() => handlePress(btn)}
                                    >
                                        <Text style={[styles.buttonText, { color: textColor, fontWeight: isCancel ? '500' : '600' }]}>
                                            {btn.text}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                </TouchableOpacity>
            </TouchableOpacity>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 28,
    },
    centerWrap: {
        width: '100%',
        maxWidth: 340,
    },
    card: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        overflow: 'hidden',
        paddingTop: 20,
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        textAlign: 'center',
        paddingHorizontal: 20,
        marginBottom: 8,
    },
    message: {
        fontSize: 14,
        lineHeight: 20,
        textAlign: 'center',
        paddingHorizontal: 20,
        marginBottom: 16,
    },
    buttons: {
        marginTop: 4,
    },
    button: {
        paddingVertical: 14,
        alignItems: 'center',
    },
    buttonText: {
        fontSize: 16,
    },
});
