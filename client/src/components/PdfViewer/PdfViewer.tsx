import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Linking,
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { WebView } from "react-native-webview";
import type { WebViewNavigation } from "react-native-webview";
import Feather from "react-native-vector-icons/Feather";
import { useColors } from "@/hooks/useColors";
import { useResolvedPdfUrls } from "@/hooks/useResolvedPdfUrls";
import {
    buildDirectPdfWebViewSource,
    buildEmbedPdfWebViewSource,
    buildGooglePdfViewerUri,
    getInitialPdfLoadMode,
    isLocalPdfUrl,
    normalizePdfUrl,
    pdfWebViewSourceToProps,
    type PdfLoadMode,
    type PdfWebViewSource,
} from "@/utils/pdfViewer";
import { downloadPdfToCache } from "@/utils/downloadPdfToCache";
import { isMainFrameHttpError, WEBVIEW_COMMON_PROPS, WEBVIEW_MOBILE_USER_AGENT } from "@/utils/webViewHelpers";
import { toast } from "@/components/AppFeedback";

export interface PdfViewerProps {
    url: string;
    publicId?: string;
    title?: string;
    fileName?: string;
    onBack?: () => void;
    showHeader?: boolean;
}

const LOAD_TIMEOUT_MS = 45000;

const GOOGLE_PREVIEW_DETECT_JS = `
(function() {
  function check() {
    var text = (document.body && document.body.innerText) || '';
    if (/no preview available/i.test(text)) {
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage('rn_pdf_preview_unavailable');
    }
  }
  setTimeout(check, 1200);
  setTimeout(check, 3500);
})();
true;
`;

export function PdfViewer({
    url,
    publicId,
    title,
    fileName,
    onBack,
    showHeader = true,
}: PdfViewerProps) {
    const colors = useColors();
    const webViewRef = useRef<WebView>(null);
    const { urls: resolvedUrls, resolving } = useResolvedPdfUrls(url, publicId);
    const [candidateIndex, setCandidateIndex] = useState(0);
    const [loadMode, setLoadMode] = useState<PdfLoadMode>(() => getInitialPdfLoadMode());
    const [localFileUri, setLocalFileUri] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const loadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const displayTitle = title?.trim() || fileName?.trim() || "PDF";
    const activeRemoteUrl = resolvedUrls[candidateIndex] ?? normalizePdfUrl(url);

    const webSource: PdfWebViewSource | null = useMemo(() => {
        if (localFileUri) {
            return { uri: localFileUri, mode: "direct" };
        }
        if (!activeRemoteUrl) return null;
        try {
            if (loadMode === "embed") {
                return buildEmbedPdfWebViewSource(activeRemoteUrl);
            }
            if (loadMode === "direct") {
                return buildDirectPdfWebViewSource(activeRemoteUrl);
            }
            return { uri: buildGooglePdfViewerUri(activeRemoteUrl), mode: "google" as const };
        } catch {
            return null;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeRemoteUrl, loadMode, reloadKey, localFileUri]);

    const clearLoadTimeout = useCallback(() => {
        if (loadTimeoutRef.current) {
            clearTimeout(loadTimeoutRef.current);
            loadTimeoutRef.current = null;
        }
    }, []);

    const startLoadTimeout = useCallback(() => {
        clearLoadTimeout();
        loadTimeoutRef.current = setTimeout(() => {
            setLoading(false);
        }, LOAD_TIMEOUT_MS);
    }, [clearLoadTimeout]);

    useEffect(() => () => clearLoadTimeout(), [clearLoadTimeout]);

    useEffect(() => {
        if (resolving || !activeRemoteUrl) return;

        if (isLocalPdfUrl(activeRemoteUrl)) {
            setLocalFileUri(activeRemoteUrl);
            setLoadMode("direct");
            setLoading(false);
            setFailed(false);
            return;
        }

        if (Platform.OS !== "ios") {
            setLoading(true);
            return;
        }

        let cancelled = false;
        setLocalFileUri(null);
        setLoading(true);

        void downloadPdfToCache(activeRemoteUrl, fileName || "resume.pdf").then((local) => {
            if (cancelled) return;
            if (local) {
                setLocalFileUri(local);
                setLoadMode("direct");
                setFailed(false);
            }
            setLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [activeRemoteUrl, resolving, fileName, reloadKey, candidateIndex]);

    const handleOpenExternal = useCallback(async () => {
        const target = activeRemoteUrl ?? normalizePdfUrl(url);
        if (!target) return;
        try {
            const can = await Linking.canOpenURL(target);
            if (!can) {
                toast.error("Cannot open this PDF on your device.");
                return;
            }
            await Linking.openURL(target);
        } catch {
            toast.error("Could not open PDF externally.");
        }
    }, [activeRemoteUrl, url]);

    const advanceLoadMode = useCallback(() => {
        if (localFileUri) {
            setLocalFileUri(null);
        }
        if (loadMode === "google") {
            setLoadMode("direct");
            setLoading(true);
            setFailed(false);
            return;
        }
        if (loadMode === "direct") {
            setLoadMode("embed");
            setLoading(true);
            setFailed(false);
            return;
        }
        if (candidateIndex + 1 < resolvedUrls.length) {
            setCandidateIndex((i) => i + 1);
            setLoadMode(getInitialPdfLoadMode());
            setReloadKey((k) => k + 1);
            setLoading(true);
            setFailed(false);
            return;
        }
        setLoading(false);
        setFailed(true);
    }, [loadMode, candidateIndex, resolvedUrls.length, localFileUri]);

    const handleRetry = useCallback(() => {
        clearLoadTimeout();
        setFailed(false);
        setLoading(true);
        setCandidateIndex(0);
        setLocalFileUri(null);
        setLoadMode(getInitialPdfLoadMode());
        setReloadKey((k) => k + 1);
    }, [clearLoadTimeout]);

    const handleWebError = useCallback(() => {
        clearLoadTimeout();
        advanceLoadMode();
    }, [advanceLoadMode, clearLoadTimeout]);

    const handleWebViewMessage = useCallback(
        (event: { nativeEvent: { data: string } }) => {
            if (event.nativeEvent.data !== "rn_pdf_preview_unavailable") return;
            if (loadMode !== "google") return;
            clearLoadTimeout();
            advanceLoadMode();
        },
        [loadMode, advanceLoadMode, clearLoadTimeout],
    );

    const handleHttpError = useCallback(
        (statusCode: number, failingUrl?: string) => {
            if (webSource?.mode === "embed") return;
            const pageUri = webSource?.mode !== "embed" ? webSource?.uri : undefined;
            if (!pageUri) return;
            if (!isMainFrameHttpError(statusCode, failingUrl, pageUri)) return;
            handleWebError();
        },
        [webSource, handleWebError],
    );

    const handleLoadStart = useCallback(() => {
        setLoading(true);
        startLoadTimeout();
    }, [startLoadTimeout]);

    const handleLoadEnd = useCallback(() => {
        clearLoadTimeout();
        setLoading(false);
    }, [clearLoadTimeout]);

    const handleNavigationStateChange = useCallback(
        (nav: WebViewNavigation) => {
            if (nav.loading === false) {
                clearLoadTimeout();
                setLoading(false);
            }
        },
        [clearLoadTimeout],
    );

    if (resolving) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                {showHeader && onBack ? (
                    <ViewerHeader
                        title={displayTitle}
                        colors={colors}
                        onBack={onBack}
                        onOpenExternal={handleOpenExternal}
                        canOpenExternal={false}
                    />
                ) : null}
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingLabel, { color: colors.mutedForeground }]}>
                        Preparing PDF…
                    </Text>
                </View>
            </View>
        );
    }

    if (!activeRemoteUrl || !webSource) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                {showHeader && onBack ? (
                    <ViewerHeader
                        title={displayTitle}
                        colors={colors}
                        onBack={onBack}
                        onOpenExternal={handleOpenExternal}
                        canOpenExternal={false}
                    />
                ) : null}
                <View style={styles.centered}>
                    <Feather name="alert-circle" size={40} color={colors.mutedForeground} />
                    <Text style={[styles.errorText, { color: colors.mutedForeground }]}>
                        This PDF link is not valid. Re-upload your resume or check your connection.
                    </Text>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {showHeader && onBack ? (
                <ViewerHeader
                    title={displayTitle}
                    colors={colors}
                    onBack={onBack}
                    onOpenExternal={handleOpenExternal}
                    canOpenExternal
                />
            ) : null}

            {failed ? (
                <View style={styles.centered}>
                    <Feather name="file-text" size={44} color={colors.mutedForeground} />
                    <Text style={[styles.errorTitle, { color: colors.foreground }]}>Could not load PDF</Text>
                    <Text style={[styles.errorText, { color: colors.mutedForeground }]}>
                        Re-upload your resume PDF, then retry or open it in Safari.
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
                            <Text style={{ color: colors.foreground, fontWeight: "600" }}>Open in Safari</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : (
                <View style={styles.webviewWrap}>
                    <WebView
                        key={`${candidateIndex}-${loadMode}-${reloadKey}-${localFileUri ?? "remote"}`}
                        ref={webViewRef}
                        source={pdfWebViewSourceToProps(webSource)}
                        style={[styles.webview, { backgroundColor: colors.background }]}
                        userAgent={WEBVIEW_MOBILE_USER_AGENT}
                        onLoadStart={handleLoadStart}
                        onLoadEnd={handleLoadEnd}
                        onError={handleWebError}
                        onHttpError={(e) =>
                            handleHttpError(e.nativeEvent.statusCode, e.nativeEvent.url)
                        }
                        onNavigationStateChange={handleNavigationStateChange}
                        onMessage={handleWebViewMessage}
                        injectedJavaScript={
                            loadMode === "google" ? GOOGLE_PREVIEW_DETECT_JS : undefined
                        }
                        startInLoadingState={false}
                        allowingReadAccessToURL={
                            localFileUri
                                ? localFileUri.substring(0, localFileUri.lastIndexOf("/"))
                                : undefined
                        }
                        {...WEBVIEW_COMMON_PROPS}
                    />
                    {loading ? (
                        <View
                            style={[styles.loadingOverlay, { backgroundColor: colors.background }]}
                            pointerEvents="none"
                        >
                            <ActivityIndicator size="large" color={colors.primary} />
                            <Text style={[styles.loadingLabel, { color: colors.mutedForeground }]}>
                                {localFileUri
                                    ? "Opening downloaded PDF…"
                                    : loadMode === "google"
                                      ? "Loading PDF preview…"
                                      : loadMode === "embed"
                                        ? "Loading embedded viewer…"
                                        : "Loading document…"}
                            </Text>
                        </View>
                    ) : null}
                </View>
            )}
        </View>
    );
}

function ViewerHeader({
    title,
    colors,
    onBack,
    onOpenExternal,
    canOpenExternal,
}: {
    title: string;
    colors: ReturnType<typeof useColors>;
    onBack: () => void;
    onOpenExternal: () => void;
    canOpenExternal: boolean;
}) {
    return (
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={onBack} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={styles.headerIconBtn}>
                <Feather name="arrow-left" size={22} color={colors.foreground} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
                {title}
            </Text>
            {canOpenExternal ? (
                <TouchableOpacity
                    onPress={onOpenExternal}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={styles.headerIconBtn}
                    accessibilityLabel="Open PDF in Safari"
                >
                    <Feather name="external-link" size={20} color={colors.primary} />
                </TouchableOpacity>
            ) : (
                <View style={styles.headerIconBtn} />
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
    errorTitle: { fontSize: 18, fontWeight: "700", marginTop: 16, marginBottom: 8 },
    errorText: { fontSize: 15, textAlign: "center", lineHeight: 22 },
    errorActions: { flexDirection: "row", gap: 12, marginTop: 20 },
    actionBtn: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1.5,
    },
});
