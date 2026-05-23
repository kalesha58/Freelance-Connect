/** User-facing message for auth API / network failures */
export function getAuthErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof Error && error.message) {
        const msg = error.message;
        if (msg === 'Network request failed' || /network/i.test(msg)) {
            return 'Please check your internet connection and try again.';
        }
        return msg;
    }
    return fallback;
}
