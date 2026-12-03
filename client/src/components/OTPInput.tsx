import React, { useRef, useState } from 'react';
import {
    StyleSheet,
    TextInput,
    View,
    TextInputKeyPressEventData,
    NativeSyntheticEvent,
} from 'react-native';
import { Typography, Spacing, BorderRadius } from '../theme';
import { useColors } from '../hooks/useColors';

interface Props {
    length: number;
    value: string[];
    onChange: (value: string[]) => void;
    error?: boolean;
}

const OTPInput: React.FC<Props> = ({
    length,
    value,
    onChange,
    error,
}) => {
    const colors = useColors();
    const inputs = useRef<TextInput[]>([]);
    
    React.useEffect(() => {
        // Auto focus first input on mount
        setTimeout(() => {
            inputs.current[0]?.focus();
        }, 500);
    }, []);

    const handleChangeText = (text: string, index: number) => {
        const digits = text.replace(/\D/g, '');
        // Pasted or autofilled code (iOS "From Mail", Android SMS): spread it across the boxes
        if (digits.length > 1) {
            const filled = [...value];
            digits.slice(0, length - index).split('').forEach((d, k) => { filled[index + k] = d; });
            onChange(filled);
            const next = Math.min(index + digits.length, length - 1);
            inputs.current[next]?.focus();
            if (index + digits.length >= length) inputs.current[length - 1]?.blur();
            return;
        }
        const newValue = [...value];
        newValue[index] = digits.slice(-1);
        onChange(newValue);

        if (digits && index < length - 1) {
            inputs.current[index + 1]?.focus();
        }
    };

    const handleKeyPress = (e: NativeSyntheticEvent<TextInputKeyPressEventData>, index: number) => {
        if (e.nativeEvent.key === 'Backspace' && !value[index] && index > 0) {
            inputs.current[index - 1]?.focus();
        }
    };

    return (
        <View style={styles.container}>
            {Array.from({ length }).map((_, i) => (
                <TextInput
                    key={i}
                    ref={(ref) => { if (ref) inputs.current[i] = ref; }}
                    style={[
                        styles.input,
                        {
                            borderColor: error ? colors.destructive : colors.border,
                            backgroundColor: colors.muted,
                            color: colors.foreground
                        },
                        value[i] !== '' && { borderColor: colors.primary, backgroundColor: colors.card },
                    ]}
                    maxLength={i === 0 ? length : 1}
                    keyboardType="number-pad"
                    textContentType={i === 0 ? 'oneTimeCode' : 'none'}
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    accessibilityLabel={`Digit ${i + 1} of ${length}`}
                    onChangeText={(text) => handleChangeText(text, i)}
                    onKeyPress={(e) => handleKeyPress(e, i)}
                    value={value[i]}
                    textAlign="center"
                    selectionColor={colors.primary}
                    placeholderTextColor={colors.mutedForeground}
                />
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        paddingHorizontal: Spacing.xs,
    },
    input: {
        width: 48,
        height: 56,
        borderRadius: BorderRadius.md,
        borderWidth: 1.5,
        fontSize: Typography.xl,
        fontWeight: Typography.bold,
    },
});

export default OTPInput;
