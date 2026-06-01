import {
    pick,
    types,
    isErrorWithCode,
    errorCodes,
    keepLocalCopy,
} from '@react-native-documents/picker';

export type PickedResumeFile = {
    uri: string;
    name: string;
};

/**
 * Opens the system document picker for a single PDF and returns a local file URI
 * suitable for multipart upload.
 */
export async function pickResumePdf(): Promise<PickedResumeFile | null> {
    const [file] = await pick({ type: [types.pdf], allowMultiSelection: false });
    if (!file?.uri) {
        return null;
    }

    const fileName =
        (typeof file.name === 'string' && file.name.trim()) || 'resume.pdf';

    try {
        const [copy] = await keepLocalCopy({
            files: [{ uri: file.uri, fileName }],
            destination: 'cachesDirectory',
        });
        if (copy.status === 'success' && copy.localUri) {
            return { uri: copy.localUri, name: fileName };
        }
    } catch {
        // Fall back to the picker URI (often works on iOS without a copy).
    }

    return { uri: file.uri, name: fileName };
}

export function isResumePickCanceled(err: unknown): boolean {
    return isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED;
}
