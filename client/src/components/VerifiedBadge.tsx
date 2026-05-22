import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import { useColors } from '../hooks/useColors';

type VerifiedBadgeProps = {
    isVerified?: boolean;
    size?: number;
    style?: StyleProp<ViewStyle>;
};

export function VerifiedBadge({ isVerified, size = 16, style }: VerifiedBadgeProps) {
    const colors = useColors();

    if (!isVerified) {
        return null;
    }

    return (
        <Feather
            name="check-circle"
            size={size}
            color={colors.primary}
            style={style}
        />
    );
}
