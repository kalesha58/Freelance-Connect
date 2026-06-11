import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';

type LinearGradientProps = {
    colors: string[];
    start?: { x: number; y: number };
    end?: { x: number; y: number };
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
};

/**
 * Web shim for react-native-linear-gradient using CSS linear-gradient.
 */
export default function LinearGradient({
    colors,
    start = { x: 0, y: 0 },
    end = { x: 1, y: 1 },
    style,
    children,
}: LinearGradientProps) {
    const angle =
        (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI + 90;
    const gradient = `linear-gradient(${angle}deg, ${colors.join(', ')})`;

    return (
        <View style={[style, { backgroundImage: gradient } as ViewStyle]}>
            {children}
        </View>
    );
}
