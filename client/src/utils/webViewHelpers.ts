import type { WebViewProps } from "react-native-webview";
import { Linking, Platform } from "react-native";

/** Mobile Safari UA — improves compatibility for portfolio sites in WebView. */
export const WEBVIEW_MOBILE_USER_AGENT =
    Platform.select({
        ios: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        android:
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
        default:
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
    }) ?? "";

export const WEBVIEW_COMMON_PROPS: Partial<WebViewProps> = {
    originWhitelist: ["*"] as string[],
    javaScriptEnabled: true,
    domStorageEnabled: true,
    setSupportMultipleWindows: false,
    allowsInlineMediaPlayback: true,
    sharedCookiesEnabled: true,
    thirdPartyCookiesEnabled: true,
    ...(Platform.OS === "android"
        ? {
              allowFileAccess: true,
              mixedContentMode: "always" as const,
              setBuiltInZoomControls: true,
              displayZoomControls: false,
          }
        : {
              allowsLinkPreview: true,
              allowsBackForwardNavigationGestures: true,
          }),
};

/**
 * Avoid treating sub-resource 404s as a full page failure (common WebView pitfall).
 */
export function isMainFrameHttpError(
    statusCode: number,
    failingUrl: string | undefined,
    pageUrl: string,
): boolean {
    if (statusCode < 400) return false;
    if (!failingUrl) return true;
    try {
        const failHost = new URL(failingUrl).host;
        const pageHost = new URL(pageUrl).host;
        return failHost === pageHost;
    } catch {
        return failingUrl === pageUrl || failingUrl.startsWith(pageUrl);
    }
}

export async function openUrlExternally(url: string): Promise<boolean> {
    try {
        const can = await Linking.canOpenURL(url);
        if (!can) return false;
        await Linking.openURL(url);
        return true;
    } catch {
        return false;
    }
}
