import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Small helpers for keeping unfinished forms on the device, so leaving a screen
 * (or the app closing) doesn't lose what someone typed.
 */
export async function loadDraft<T>(key: string): Promise<T | null> {
    try {
        const raw = await AsyncStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
    } catch {
        return null;
    }
}

export async function saveDraft<T>(key: string, value: T): Promise<void> {
    try {
        await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Drafts are best-effort
    }
}

export async function clearDraft(key: string): Promise<void> {
    try {
        await AsyncStorage.removeItem(key);
    } catch {
        // ignore
    }
}

export const createJobDraftKey = (userId?: string) => `draft:create-job:${userId ?? "anon"}`;
export const lastJobPrefsKey = (userId?: string) => `prefs:last-job:${userId ?? "anon"}`;
