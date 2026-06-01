import { Platform } from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';

/**
 * Downloads a remote PDF to the app cache and returns a local URI for WebView.
 */
export async function downloadPdfToCache(
    remoteUrl: string,
    fileName = 'resume.pdf',
): Promise<string | null> {
    const trimmed = remoteUrl.trim();
    if (!trimmed) return null;

    const safeName = fileName.replace(/[^\w.\-]/g, '_') || 'resume.pdf';
    const pdfName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
    const path = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/resume_${Date.now()}_${pdfName}`;

    try {
        const res = await ReactNativeBlobUtil.config({
            path,
            fileCache: true,
        }).fetch('GET', trimmed);

        const status = res.info().status;
        if (status < 200 || status >= 300) {
            return null;
        }

        const localPath = res.path();
        if (!localPath) return null;

        return Platform.OS === 'android' ? `file://${localPath}` : localPath;
    } catch {
        return null;
    }
}
