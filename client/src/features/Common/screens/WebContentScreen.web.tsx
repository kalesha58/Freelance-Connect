import React, { useCallback, useState } from "react";
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StackScreenProps } from "@react-navigation/stack";
import Feather from "react-native-vector-icons/Feather";
import { RootStackParamList } from "@/navigation/types";
import { useColors } from "@/hooks/useColors";
import { toast } from "@/components/AppFeedback";
import { openUrlExternally } from "@/utils/webViewHelpers";

type Props = StackScreenProps<RootStackParamList, "WebContent">;

/**
 * Web-specific WebContent — uses iframe instead of react-native-webview.
 */
export default function WebContentScreen({ navigation, route }: Props) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const { url, title = "Preview" } = route.params;
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    const handleOpenExternal = useCallback(async () => {
        const ok = await openUrlExternally(url);
        if (!ok) toast.error("Could not open this link in your browser.");
    }, [url]);

    const handleRetry = useCallback(() => {
        setFailed(false);
        setLoading(true);
        setReloadKey((k) => k + 1);
    }, []);

    return (
        <View
            style={[
                styles.container,
                { backgroundColor: colors.background, paddingTop: insets.top || 0 },
            ]}
        >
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
                    <Text style={[styles.errorTitle, { color: colors.foreground }]}>
                        Could not load preview
                    </Text>
                    <Text style={[styles.errorText, { color: colors.mutedForeground }]}>
                        This site may block embedded preview. Open it in your browser instead.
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
                            <Text style={{ color: colors.foreground, fontWeight: "600" }}>
                                Open in browser
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : (
                <View style={styles.webviewWrap}>
                    <iframe
                        key={reloadKey}
                        title={title}
                        src={url}
                        style={{
                            border: "none",
                            width: "100%",
                            height: "100%",
                            flex: 1,
                            backgroundColor: colors.background,
                        }}
                        sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                        onLoad={() => setLoading(false)}
                        onError={() => {
                            setLoading(false);
                            setFailed(true);
                        }}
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
