/** Site-wide settings. Store links come from env so they can be added without a code change. */
export const BRAND_NAME = "Kaam Hub Connect";

export const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || "";
export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || "";

/** Server API used by the app and the website (server/ folder). */
export const API_BASE_URL = (process.env.API_BASE_URL || "https://freelance-connect.vercel.app/api").replace(/\/$/, "");
