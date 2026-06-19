import { apiClient } from '@/utils/apiClient';

export type BusinessConfig = {
    features: {
        aiImageGeneration: boolean;
    };
};

/** Client-side defaults when config API is unavailable. Keep in sync with server defaults. */
export const BUSINESS_CONFIG_DEFAULTS: BusinessConfig = {
    features: {
        aiImageGeneration: false,
    },
};

let cachedBusinessConfig: BusinessConfig | null = null;

export async function fetchBusinessConfig(forceRefresh = false): Promise<BusinessConfig> {
    if (cachedBusinessConfig && !forceRefresh) {
        return cachedBusinessConfig;
    }

    try {
        const data = await apiClient('/config/business') as BusinessConfig;
        cachedBusinessConfig = {
            features: {
                aiImageGeneration: !!data?.features?.aiImageGeneration,
            },
        };
        return cachedBusinessConfig;
    } catch {
        return BUSINESS_CONFIG_DEFAULTS;
    }
}

export function isAiImageGenerationEnabled(config: BusinessConfig = BUSINESS_CONFIG_DEFAULTS) {
    return !!config.features.aiImageGeneration;
}
