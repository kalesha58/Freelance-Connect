import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MainTabParamList } from "@/navigation/types";

const SEARCH_PLACEHOLDERS: Record<keyof MainTabParamList, string> = {
    Feed: "Search posts, users, tags...",
    Jobs: "Search jobs, skills, categories...",
    CreateTab: "Search posts, users, tags...",
    MyJobs: "Search my jobs",
    Notifications: "Search notifications...",
};

interface MainSearchContextType {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    clearSearch: () => void;
    activeTab: keyof MainTabParamList;
    searchPlaceholder: string;
}

const MainSearchContext = createContext<MainSearchContextType | null>(null);

export function MainSearchProvider({
    children,
    activeTab,
}: {
    children: React.ReactNode;
    activeTab: keyof MainTabParamList;
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const prevTabRef = React.useRef(activeTab);

    useEffect(() => {
        if (prevTabRef.current !== activeTab) {
            setSearchQuery("");
            prevTabRef.current = activeTab;
        }
    }, [activeTab]);

    const clearSearch = useCallback(() => setSearchQuery(""), []);

    const value = useMemo(
        () => ({
            searchQuery,
            setSearchQuery,
            clearSearch,
            activeTab,
            searchPlaceholder: SEARCH_PLACEHOLDERS[activeTab],
        }),
        [searchQuery, clearSearch, activeTab]
    );

    return <MainSearchContext.Provider value={value}>{children}</MainSearchContext.Provider>;
}

export function useMainSearch() {
    const ctx = useContext(MainSearchContext);
    if (!ctx) throw new Error("useMainSearch must be used within MainSearchProvider");
    return ctx;
}
