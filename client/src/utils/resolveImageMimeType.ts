/** Map file extension / URI hints to a MIME type accepted by the upload API. */
export function resolveImageMimeType(uri: string, filename?: string): string {
    const name = filename || uri.split('/').pop() || '';
    const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() : '';
    switch (ext) {
        case 'jpg':
        case 'jpeg':
            return 'image/jpeg';
        case 'png':
            return 'image/png';
        case 'webp':
            return 'image/webp';
        case 'heic':
        case 'heif':
            return 'image/heic';
        default:
            return 'image/jpeg';
    }
}

export function isRemoteImageUri(uri: string): boolean {
    return /^https?:\/\//i.test(uri.trim());
}
