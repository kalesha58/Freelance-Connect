import React, { useState } from "react";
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

type Props = NativeStackScreenProps<RootStackParamList, "WebContent">;

export default function WebContentScreen({ navigation, route }: Props) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const { url, title = "Preview" } = route.params;
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    return (
        <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={styles.backBtn}
                >
                    <Feather name="arrow-left" size={22} color={colors.foreground} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
                    {title}
                </Text>
                <View style={styles.backBtn} />
            </View>

            {failed ? (
                <View style={styles.centered}>
                    <Text style={[styles.errorText, { color: colors.mutedForeground }]}>
                        Could not load this page. Check the URL and try again.
                    </Text>
                    <TouchableOpacity
                        style={[styles.retryBtn, { borderColor: colors.primary }]}
                        onPress={() => {
                            setFailed(false);
                            setLoading(true);
                        }}
                    >
                        <Text style={{ color: colors.primary, fontWeight: "600" }}>Retry</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <>
                    <WebView
                        source={{ uri: url }}
                        style={styles.webview}
                        onLoadStart={() => setLoading(true)}
                        onLoadEnd={() => setLoading(false)}
                        onError={() => {
                            setLoading(false);
                            setFailed(true);
                        }}
                        onHttpError={() => {
                            setLoading(false);
                            setFailed(true);
                        }}
                        startInLoadingState
                        javaScriptEnabled
                        domStorageEnabled
                        setSupportMultipleWindows={false}
                    />
                    {loading ? (
                        <View style={styles.loadingOverlay}>
                            <ActivityIndicator size="large" color={colors.primary} />
                        </View>
                    ) : null}
                </>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingBottom: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    headerTitle: { flex: 1, fontSize: 17, fontWeight: "700", textAlign: "center" },
    webview: { flex: 1 },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        top: 56,
        alignItems: "center",
        justifyContent: "center",
    },
    centered: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
    },
    errorText: { fontSize: 15, textAlign: "center", lineHeight: 22 },
    retryBtn: {
        marginTop: 16,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1.5,
    },
});
