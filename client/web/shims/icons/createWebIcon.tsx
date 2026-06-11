import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';

type GlyphMap = Record<string, number>;

type IconProps = {
    name: string;
    size?: number;
    color?: string;
    style?: StyleProp<TextStyle>;
};

/**
 * Web icon component using TTF fonts copied to /fonts by Webpack.
 */
export function createWebIcon(fontFamily: string, glyphMap: GlyphMap) {
    return function Icon({ name, size = 24, color = '#000', style }: IconProps) {
        const code = glyphMap[name];
        if (code == null) {
            return null;
        }
        return (
            <Text
                style={[
                    {
                        fontFamily,
                        fontSize: size,
                        color,
                        lineHeight: size,
                    },
                    style,
                ]}
            >
                {String.fromCharCode(code)}
            </Text>
        );
    };
}
