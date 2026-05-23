import { Platform } from "react-native";

const GOOGLE_DOCS_VIEWER = "https://docs.google.com/gview";

/** Returns true if the URL looks like a PDF resource. */
export function isLikelyPdfUrl(url: string): boolean {
    const trimmed = url.trim();
    if (!trimmed) return false;
    return /\.pdf(\?|#|$)/i.test(trimmed) || /\/raw\/upload\//i.test(trimmed);
}

/** Normalize and validate a remote PDF URL before opening the viewer. */
export function normalizePdfUrl(raw: string | undefined | null): string | null {
    const trimmed = (raw ?? "").trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return null;
}

/**
 * Cloudinary raw delivery URLs often omit the .pdf suffix; WebView needs a clear PDF resource.
 */
export function ensureCloudinaryPdfUrl(raw: string): string {
    const normalized = normalizePdfUrl(raw);
    if (!normalized) return raw.trim();

    if (
        normalized.includes("res.cloudinary.com") &&
        /\/raw\/upload\//i.test(normalized) &&
        !/\.pdf(\?|#|$)/i.test(normalized)
    ) {
        return `${normalized.replace(/\/$/, "")}.pdf`;
    }
    return normalized;
}

export type PdfWebViewSource = {
    uri: string;
    mode: "google" | "direct";
};

/**
 * Google Docs embedded viewer — most reliable way to show remote PDFs inside WebView.
 */
export function buildGooglePdfViewerUri(pdfUrl: string): string {
    const delivery = ensureCloudinaryPdfUrl(pdfUrl);
    return `${GOOGLE_DOCS_VIEWER}?embedded=true&url=${encodeURIComponent(delivery)}`;
}

export function buildDirectPdfUri(pdfUrl: string): string {
    return ensureCloudinaryPdfUrl(pdfUrl);
}

/** Prefer Google viewer first on all platforms (direct PDF in WebView is often blank on Android). */
export function buildPrimaryPdfWebViewSource(pdfUrl: string): PdfWebViewSource {
    return { uri: buildGooglePdfViewerUri(pdfUrl), mode: "google" };
}

export function buildDirectPdfWebViewSource(pdfUrl: string): PdfWebViewSource {
    return { uri: buildDirectPdfUri(pdfUrl), mode: "direct" };
}

/** @deprecated Use buildGooglePdfViewerUri */
export function buildAndroidPdfFallbackUri(pdfUrl: string): string {
    return buildGooglePdfViewerUri(pdfUrl);
}

export function shouldTryAndroidFallback(): boolean {
    return Platform.OS === "android";
}

export function getDefaultPdfViewerTitle(fileName?: string): string {
    const name = fileName?.trim();
    if (name) return name.replace(/\.pdf$/i, "") || "Document";
    return "PDF";
}
