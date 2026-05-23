import React, { useCallback, useRef, useState } from "react";
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { WebView } from "react-native-webview";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import Feather from "react-native-vector-icons/Feather";
import { RootStackParamList } from "@/navigation/types";
import { useColors } from "@/hooks/useColors";
import { toast } from "@/components/AppFeedback";
import {
    isMainFrameHttpError,
    openUrlExternally,
    WEBVIEW_COMMON_PROPS,
    WEBVIEW_MOBILE_USER_AGENT,
} from "@/utils/webViewHelpers";

type Props = NativeStackScreenProps<RootStackParamList, "WebContent">;

const LOAD_TIMEOUT_MS = 45000;

export default function WebContentScreen({ navigation, route }: Props) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const { url, title = "Preview" } = route.params;
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const loadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearLoadTimeout = useCallback(() => {
        if (loadTimeoutRef.current) {
            clearTimeout(loadTimeoutRef.current);
            loadTimeoutRef.current = null;
        }
    }, []);

    const handleOpenExternal = useCallback(async () => {
        const ok = await openUrlExternally(url);
        if (!ok) toast.error("Could not open this link in your browser.");
    }, [url]);

    const handleRetry = useCallback(() => {
        clearLoadTimeout();
        setFailed(false);
        setLoading(true);
        setReloadKey((k) => k + 1);
    }, [clearLoadTimeout]);

    const handleLoadStart = useCallback(() => {
        setLoading(true);
        clearLoadTimeout();
        loadTimeoutRef.current = setTimeout(() => setLoading(false), LOAD_TIMEOUT_MS);
    }, [clearLoadTimeout]);

    const handleLoadEnd = useCallback(() => {
        clearLoadTimeout();
        setLoading(false);
    }, [clearLoadTimeout]);

    const handleError = useCallback(() => {
        clearLoadTimeout();
        setLoading(false);
        setFailed(true);
    }, [clearLoadTimeout]);

    const handleHttpError = useCallback(
        (statusCode: number, failingUrl?: string) => {
            if (!isMainFrameHttpError(statusCode, failingUrl, url)) return;
            handleError();
        },
        [url, handleError],
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={styles.headerIconBtn}
                >
                    <Feather name="arrow-left" size={22} color={colors.foreground} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
                    {title}
                </Text>
                <TouchableOpacity
                    onPress={() => void handleOpenExternal()}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={styles.headerIconBtn}
                    accessibilityLabel="Open in browser"
                >
                    <Feather name="external-link" size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            {failed ? (
                <View style={styles.centered}>
                    <Feather name="globe" size={40} color={colors.mutedForeground} />
                    <Text style={[styles.errorTitle, { color: colors.foreground }]}>Could not load preview</Text>
                    <Text style={[styles.errorText, { color: colors.mutedForeground }]}>
                        This site may block in-app preview. Open it in your browser instead.
                    </Text>
                    <View style={styles.errorActions}>
                        <TouchableOpacity
                            style={[styles.actionBtn, { borderColor: colors.primary }]}
                            onPress={handleRetry}
                        >
                            <Text style={{ color: colors.primary, fontWeight: "600" }}>Retry</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.actionBtn, { borderColor: colors.border }]}
                            onPress={() => void handleOpenExternal()}
                        >
                            <Text style={{ color: colors.foreground, fontWeight: "600" }}>Open in browser</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : (
                <View style={styles.webviewWrap}>
                    <WebView
                        key={reloadKey}
                        source={{ uri: url }}
                        style={[styles.webview, { backgroundColor: colors.background }]}
                        userAgent={WEBVIEW_MOBILE_USER_AGENT}
                        onLoadStart={handleLoadStart}
                        onLoadEnd={handleLoadEnd}
                        onError={handleError}
                        onHttpError={(e) =>
                            handleHttpError(e.nativeEvent.statusCode, e.nativeEvent.url)
                        }
                        startInLoadingState={false}
                        {...WEBVIEW_COMMON_PROPS}
                    />
                    {loading ? (
                        <View style={[styles.loadingOverlay, { backgroundColor: colors.background }]}>
                            <ActivityIndicator size="large" color={colors.primary} />
                            <Text style={[styles.loadingLabel, { color: colors.mutedForeground }]}>
                                Loading preview…
                            </Text>
                        </View>
                    ) : null}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 8,
        paddingBottom: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    headerIconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    headerTitle: { flex: 1, fontSize: 17, fontWeight: "700", textAlign: "center", paddingHorizontal: 4 },
    webviewWrap: { flex: 1, position: "relative" },
    webview: { flex: 1 },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
        opacity: 0.96,
    },
    loadingLabel: { marginTop: 12, fontSize: 14, fontWeight: "500" },
    centered: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 28,
    },
    errorTitle: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
    errorText: { fontSize: 15, textAlign: "center", lineHeight: 22 },
    errorActions: { flexDirection: "row", gap: 12, marginTop: 20, flexWrap: "wrap", justifyContent: "center" },
    actionBtn: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1.5,
    },
});
