const DEFAULT_BRAND_NAME = 'Kaam Hub Connect';
const DEFAULT_THEME_COLOR = '#2563eb';
const DEFAULT_PUBLIC_BASE_URL = 'https://freelance-connect.vercel.app';

function getPublicBaseUrl() {
    const fromEnv = (process.env.PUBLIC_BASE_URL || process.env.API_PUBLIC_URL || '').trim();
    if (fromEnv) return fromEnv.replace(/\/$/, '');
    return DEFAULT_PUBLIC_BASE_URL;
}

function getCheckoutBrand() {
    const name = (process.env.CHECKOUT_BRAND_NAME || DEFAULT_BRAND_NAME).trim();
    const image =
        (process.env.CHECKOUT_BRAND_LOGO_URL || '').trim() ||
        `${getPublicBaseUrl()}/brand-logo.png`;
    const themeColor = (process.env.CHECKOUT_BRAND_THEME_COLOR || DEFAULT_THEME_COLOR).trim();

    return { name, image, themeColor };
}

module.exports = {
    getCheckoutBrand,
    getPublicBaseUrl,
};
