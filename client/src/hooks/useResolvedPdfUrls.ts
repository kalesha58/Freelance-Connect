import { useEffect, useState } from 'react';
import { fetchResumeDeliveryUrls } from '@/utils/apiClient';
import {
    buildLocalResumeDeliveryCandidates,
    mergePdfUrlCandidates,
    normalizePdfUrl,
    normalizeResumePublicId,
} from '@/utils/pdfViewer';

export function useResolvedPdfUrls(url: string, publicId?: string) {
    const [urls, setUrls] = useState<string[]>([]);
    const [resolving, setResolving] = useState(true);
    const [resolveError, setResolveError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;

        const run = async () => {
            setResolving(true);
            setResolveError(null);

            const normalizedPublicId = normalizeResumePublicId(publicId);
            const localCandidates = buildLocalResumeDeliveryCandidates(url, normalizedPublicId);
            const fallbackUrl = normalizePdfUrl(url);
            const fallbacks = mergePdfUrlCandidates(
                localCandidates,
                fallbackUrl ? [fallbackUrl] : [],
            );

            try {
                const data = await fetchResumeDeliveryUrls({
                    publicId: normalizedPublicId || undefined,
                    url: url?.trim() || undefined,
                });
                if (cancelled) return;

                const fromApi = Array.isArray(data.urls)
                    ? data.urls.filter((u) => typeof u === 'string' && u.trim())
                    : data.url
                      ? [data.url]
                      : [];

                const merged = mergePdfUrlCandidates(fromApi, localCandidates);
                setUrls(merged.length > 0 ? merged : fallbacks);
            } catch {
                if (cancelled) return;
                setResolveError(null);
                setUrls(fallbacks);
            } finally {
                if (!cancelled) {
                    setResolving(false);
                }
            }
        };

        void run();
        return () => {
            cancelled = true;
        };
    }, [url, publicId]);

    return { urls, resolving, resolveError };
}
