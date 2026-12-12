"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/client-api";
import { EDUCATION_DEGREE_OPTIONS, EXPERIENCE_ROLE_OPTIONS, INDUSTRY_OPTIONS, LOCATION_OPTIONS } from "../../lib/profileOptions";

export type ProfileOptionKey = "location" | "industry" | "education_degree" | "experience_role";

const FALLBACK: Record<ProfileOptionKey, readonly string[]> = {
  location: LOCATION_OPTIONS,
  industry: INDUSTRY_OPTIONS,
  education_degree: EDUCATION_DEGREE_OPTIONS,
  experience_role: EXPERIENCE_ROLE_OPTIONS,
};

const cache: Partial<Record<ProfileOptionKey, string[]>> = {};

/** Same as the app's useProfileOptions: lists managed by admins on the server, with built-in fallbacks. */
export function useProfileOptions(key: ProfileOptionKey): readonly string[] {
  const [options, setOptions] = useState<readonly string[]>(cache[key] ?? FALLBACK[key]);
  useEffect(() => {
    if (cache[key]) return;
    let live = true;
    api<{ options?: string[] }>(`profile-options/${key}`)
      .then((d) => {
        const list = Array.isArray(d.options) && d.options.length ? d.options : [...FALLBACK[key]];
        cache[key] = list;
        if (live) setOptions(list);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key]);
  return options;
}
