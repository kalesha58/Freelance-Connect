export const BRAND_NAME = 'Kaam Hub Connect';
export const BRAND_NAME_COMPACT = 'KaamHubConnect';
export const BRAND_PLUS = 'Kaam Hub Connect Plus';
export const DEEP_LINK_SCHEME = 'kaamhub';

export function postDeepLink(postId: string): string {
    return `${DEEP_LINK_SCHEME}://post/${postId}`;
}
