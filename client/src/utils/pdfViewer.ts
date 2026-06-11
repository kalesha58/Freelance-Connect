import { Platform } from "react-native";

const GOOGLE_DOCS_VIEWER = "https://docs.google.com/gview";

/** Returns true if the URL looks like a PDF resource. */
export function isLikelyPdfUrl(url: string): boolean {
    const trimmed = url.trim();
    if (!trimmed) return false;
    return /\.pdf(\?|#|$)/i.test(trimmed) || /\/raw\/upload\//i.test(trimmed);
}

export function isLocalPdfUrl(url: string | undefined | null): boolean {
    const trimmed = (url ?? "").trim();
    return /^file:\/\//i.test(trimmed) || /^content:\/\//i.test(trimmed) || /^\//.test(trimmed);
}

/** Normalize and validate a PDF URL before opening the viewer (accepts remote HTTP/S and local file paths). */
export function normalizePdfUrl(raw: string | undefined | null): string | null {
    const trimmed = (raw ?? "").trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (isLocalPdfUrl(trimmed)) return trimmed;
    return null;
}

/** @deprecated Prefer server-built delivery URLs. Only trims and validates HTTPS. */
export function ensureCloudinaryPdfUrl(raw: string): string {
    const normalized = normalizePdfUrl(raw);
    return normalized ?? raw.trim();
}

export type PdfLoadMode = "google" | "direct" | "embed";

export type PdfWebViewSource =
    | { mode: "google" | "direct"; uri: string }
    | { mode: "embed"; html: string };

/** Google gview often shows "No preview available" on iOS; direct/embed work better. */
export function getInitialPdfLoadMode(): PdfLoadMode {
    if (Platform.OS === "web") return "embed";
    return Platform.OS === "ios" ? "direct" : "google";
}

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

/** Platform-aware first attempt: iOS loads PDF URL directly; Android uses Google viewer first. */
export function buildPrimaryPdfWebViewSource(pdfUrl: string): PdfWebViewSource {
    const mode = getInitialPdfLoadMode();
    if (mode === "direct") {
        return buildDirectPdfWebViewSource(pdfUrl);
    }
    return { uri: buildGooglePdfViewerUri(pdfUrl), mode: "google" };
}

export function buildDirectPdfWebViewSource(pdfUrl: string): PdfWebViewSource {
    return { uri: buildDirectPdfUri(pdfUrl), mode: "direct" };
}

/** HTML iframe embed — fallback when Google gview or direct navigation fails. */
export function buildEmbedPdfWebViewSource(pdfUrl: string): PdfWebViewSource {
    const delivery = ensureCloudinaryPdfUrl(pdfUrl);
    const safeUrl = delivery.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=4.0" />
<style>html,body{margin:0;height:100%;background:#1a1a1a;}iframe{border:0;width:100%;height:100%;}</style>
</head>
<body>
<iframe src="${safeUrl}" type="application/pdf" allow="fullscreen"></iframe>
</body>
</html>`;
    return { mode: "embed", html };
}

export function pdfWebViewSourceToProps(source: PdfWebViewSource): { uri: string } | { html: string } {
    if (source.mode === "embed") {
        return { html: source.html };
    }
    return { uri: source.uri };
}

/** @deprecated Use buildGooglePdfViewerUri */
export function buildAndroidPdfFallbackUri(pdfUrl: string): string {
    return buildGooglePdfViewerUri(pdfUrl);
}

export function shouldTryAndroidFallback(): boolean {
    return Platform.OS === "android";
}

/** On web, open PDFs in a new browser tab when in-app preview is insufficient. */
export function shouldOpenPdfExternallyOnWeb(): boolean {
    return Platform.OS === "web";
}

export function getDefaultPdfViewerTitle(fileName?: string): string {
    const name = fileName?.trim();
    if (name) return name.replace(/\.pdf$/i, "") || "Document";
    return "PDF";
}

/** Strip `.pdf` from Cloudinary public_id values stored incorrectly on the client. */
export function normalizeResumePublicId(publicId?: string | null): string | null {
    const trimmed = (publicId ?? "").trim();
    if (!trimmed) return null;
    return trimmed.replace(/\.pdf$/i, "");
}

/**
 * Build viewable PDF URLs locally when the delivery-url API is unavailable (e.g. not deployed yet).
 * Converts Cloudinary raw delivery URLs to image delivery, which Safari/WKWebView can display.
 */
export function buildLocalResumeDeliveryCandidates(
    storedUrl?: string | null,
    _publicId?: string | null,
): string[] {
    const seen = new Set<string>();
    const out: string[] = [];

    const add = (candidate?: string | null) => {
        const trimmed = candidate?.trim();
        if (!trimmed || seen.has(trimmed)) return;
        seen.add(trimmed);
        out.push(trimmed);
    };

    const url = normalizePdfUrl(storedUrl ?? "");
    if (url?.includes("res.cloudinary.com")) {
        if (url.includes("/raw/upload/")) {
            add(url.replace("/raw/upload/", "/image/upload/"));
        }
        add(url);
        if (url.includes("/image/upload/")) {
            add(url.replace("/image/upload/", "/raw/upload/"));
        }
    } else if (url) {
        add(url);
    }

    return out;
}

export function mergePdfUrlCandidates(...groups: string[][]): string[] {
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const group of groups) {
        for (const raw of group) {
            const trimmed = raw?.trim();
            if (!trimmed || seen.has(trimmed)) continue;
            seen.add(trimmed);
            merged.push(trimmed);
        }
    }
    return merged;
}
