import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';

type BlurViewProps = {
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
    blurType?: string;
    blurAmount?: number;
};

/**
 * Web fallback for @react-native-community/blur — semi-transparent overlay.
 */
export function BlurView({ style, children }: BlurViewProps) {
    return (
        <View
            style={[
                style,
                {
                    backgroundColor: 'rgba(0, 0, 0, 0.45)',
                    backdropFilter: 'blur(8px)',
                } as ViewStyle,
            ]}
        >
            {children}
        </View>
    );
}
