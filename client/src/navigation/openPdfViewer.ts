import { toast } from "@/components/AppFeedback";
import { ensureCloudinaryPdfUrl, getDefaultPdfViewerTitle, normalizePdfUrl } from "@/utils/pdfViewer";
import type { RootStackParamList } from "./types";

export type PdfViewerRouteParams = RootStackParamList["PdfViewer"];

type NavigationLike = {
    navigate: (screen: "PdfViewer", params: PdfViewerRouteParams) => void;
};

export interface OpenPdfViewerOptions {
    url: string;
    title?: string;
    fileName?: string;
}

/**
 * Navigate to the global in-app PDF viewer screen.
 * Use anywhere you have a navigation ref (screens, hooks).
 */
export function openPdfViewer(navigation: NavigationLike, options: OpenPdfViewerOptions): boolean {
    const normalized = normalizePdfUrl(options.url);
    if (!normalized) {
        toast.error("This PDF link is not valid.");
        return false;
    }

    navigation.navigate("PdfViewer", {
        url: ensureCloudinaryPdfUrl(normalized),
        title: options.title ?? getDefaultPdfViewerTitle(options.fileName),
        fileName: options.fileName,
    });
    return true;
}
