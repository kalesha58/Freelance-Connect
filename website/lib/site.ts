/** Site-wide settings. Store links come from env so they can be added without a code change. */
export const BRAND_NAME = "Kaam Hub Connect";

export const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || "";
export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || "";

/** Server API used by the app and the website (server/ folder). */
export const API_BASE_URL = (process.env.API_BASE_URL || "https://freelance-connect.vercel.app/api").replace(/\/$/, "");

/** Legal pages, hosted on the existing marketing site (skillwebsite/ folder) until they move here. */
export const LEGAL_SITE_URL = (process.env.NEXT_PUBLIC_LEGAL_SITE_URL || "https://skill-link-portfolio.vercel.app").replace(/\/$/, "");
export const TERMS_URL = `${LEGAL_SITE_URL}/terms`;
export const PRIVACY_URL = `${LEGAL_SITE_URL}/privacy`;
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@kaam-hub.com";
