import { useCallback, useState } from "react";
import { apiClient } from "@/utils/apiClient";
import {
    EDUCATION_DEGREE_OPTIONS,
    EXPERIENCE_ROLE_OPTIONS,
    INDUSTRY_OPTIONS,
    LOCATION_OPTIONS,
} from "@/constants/profileSetupOptions";

export type ProfileOptionKey = "location" | "industry" | "education_degree" | "experience_role";

const FALLBACK_BY_KEY: Record<ProfileOptionKey, readonly string[]> = {
    location: LOCATION_OPTIONS,
    industry: INDUSTRY_OPTIONS,
    education_degree: EDUCATION_DEGREE_OPTIONS,
    experience_role: EXPERIENCE_ROLE_OPTIONS,
};

const INITIAL_OPTIONS: Record<ProfileOptionKey, string[]> = {
    location: [...LOCATION_OPTIONS],
    industry: [...INDUSTRY_OPTIONS],
    education_degree: [...EDUCATION_DEGREE_OPTIONS],
    experience_role: [...EXPERIENCE_ROLE_OPTIONS],
};

const sessionCache: Partial<Record<ProfileOptionKey, string[]>> = {};

export function useProfileOptions() {
    const [optionsByKey, setOptionsByKey] = useState<Record<ProfileOptionKey, string[]>>(INITIAL_OPTIONS);
    const [loadingByKey, setLoadingByKey] = useState<Record<ProfileOptionKey, boolean>>({
        location: false,
        industry: false,
        education_degree: false,
        experience_role: false,
    });

    const fetchOptions = useCallback(async (key: ProfileOptionKey) => {
        if (sessionCache[key]) {
            setOptionsByKey((prev) => ({ ...prev, [key]: sessionCache[key]! }));
            return;
        }

        setLoadingByKey((prev) => ({ ...prev, [key]: true }));
        try {
            const data = await apiClient(`/profile-options/${key}`);
            const options =
                Array.isArray(data?.options) && data.options.length > 0
                    ? data.options
                    : [...FALLBACK_BY_KEY[key]];
            sessionCache[key] = options;
            setOptionsByKey((prev) => ({ ...prev, [key]: options }));
        } catch {
            const fallback = [...FALLBACK_BY_KEY[key]];
            sessionCache[key] = fallback;
            setOptionsByKey((prev) => ({ ...prev, [key]: fallback }));
        } finally {
            setLoadingByKey((prev) => ({ ...prev, [key]: false }));
        }
    }, []);

    const getOptions = useCallback((key: ProfileOptionKey) => optionsByKey[key], [optionsByKey]);

    const isLoading = useCallback((key: ProfileOptionKey) => loadingByKey[key], [loadingByKey]);

    return { fetchOptions, getOptions, isLoading };
}
