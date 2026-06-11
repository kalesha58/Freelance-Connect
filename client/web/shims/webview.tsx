import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';

type WebViewProps = {
    source: { uri: string };
    style?: StyleProp<ViewStyle>;
    onLoadStart?: () => void;
    onLoadEnd?: () => void;
    onError?: (event: { nativeEvent: { description?: string } }) => void;
    userAgent?: string;
};

/**
 * Web shim — embeds content in an iframe (used when screen is not overridden).
 */
export function WebView({ source, style, onLoadStart, onLoadEnd }: WebViewProps) {
    React.useEffect(() => {
        onLoadStart?.();
        onLoadEnd?.();
    }, [source.uri, onLoadStart, onLoadEnd]);

    return (
        <View style={[{ flex: 1, width: '100%' }, style]}>
            <iframe
                title="webview"
                src={source.uri}
                style={{ border: 'none', width: '100%', height: '100%', flex: 1 }}
                sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            />
        </View>
    );
}

export default WebView;
