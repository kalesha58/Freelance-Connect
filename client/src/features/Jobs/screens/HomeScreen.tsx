import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Platform,
    Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { FreelancerCard, IFreelancerProfile, JobCard, IJob } from "@/components";
import { JobCardSkeleton, FreelancerCardSkeleton } from "@/components/SkeletonLoader.tsx";
import { JobsSearchRow } from "@/features/Jobs/components";
import { formatFreelancerRates } from "@/utils/formatFreelancerRates";
import {
    jobsListContentBackground,
} from "@/features/Jobs/jobsListLayout";
import { useApp } from "@/context/AppContext";
import { useMainSearch } from "@/context/MainSearchContext";
import { useColors } from "@/hooks/useColors";
import { Fonts } from "@/theme";
import { hapticSuccess } from "@/utils/haptics";
import { apiClient } from "@/utils/apiClient";
import { toast } from "@/components/AppFeedback";
import { FlashList } from "@shopify/flash-list";
import { isHiringRole as checkHiringRole } from '@/utils/roles';

/** Most common categories/skills in what's loaded, so chips always match real results. */
const MAX_FILTER_CHIPS = 8;

function skillMatchCount(skills: string[] | undefined, mine: Set<string>): number {
    return (skills ?? []).filter((sk) => mine.has(sk.trim().toLowerCase())).length;
}

function topFilterOptions(groups: (string | undefined)[][]): string[] {
    const counts = new Map<string, { label: string; count: number }>();
    for (const values of groups) {
        // Count each label once per job/person so one long skill list can't dominate
        const seen = new Set<string>();
        for (const raw of values) {
            const label = raw?.trim();
            if (!label) continue;
            const key = label.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            const entry = counts.get(key);
            if (entry) entry.count += 1;
            else counts.set(key, { label, count: 1 });
        }
    }
    return [...counts.values()]
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
        .slice(0, MAX_FILTER_CHIPS)
        .map((e) => e.label);
}
const NICE_BUDGET_BREAKS = [1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000];

type BudgetRange = { min: number; max: number | null; label: string };

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** Up to four budget ranges whose edges fall inside the budgets actually posted. */
function budgetRangesFor(budgets: number[]): BudgetRange[] {
    const values = budgets.filter((b) => b > 0);
    if (values.length < 2) return [];
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    let breaks = NICE_BUDGET_BREAKS.filter((b) => b > lo && b < hi);
    if (breaks.length === 0) return [];
    if (breaks.length > 3) {
        const step = (breaks.length - 1) / 2;
        breaks = [breaks[0], breaks[Math.round(step)], breaks[breaks.length - 1]];
    }
    const ranges: BudgetRange[] = [{ min: 0, max: breaks[0], label: `Up to ${inr(breaks[0])}` }];
    for (let i = 1; i < breaks.length; i++) {
        ranges.push({ min: breaks[i - 1], max: breaks[i], label: `${inr(breaks[i - 1])} – ${inr(breaks[i])}` });
    }
    const last = breaks[breaks.length - 1];
    ranges.push({ min: last, max: null, label: `${inr(last)} and above` });
    return ranges;
}

function parseJobBudget(budget?: string): number {
    const values = String(budget || "")
        .match(/\d+(?:,\d+)*(?:\.\d+)?/g)
        ?.map((value) => Number(value.replace(/,/g, "")))
        .filter(Number.isFinite);
    return values?.length ? Math.max(...values) : 0;
}

function isRemoteJob(job: { isRemote?: boolean; location?: string }): boolean {
    return job.isRemote === true || job.location?.toLowerCase().includes("remote") === true;
}

/**
 * HomeScreen — Jobs tab with flat browse UI (reference match).
 */
export default function HomeScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const {
        user,
        jobs,
        searchFreelancers,
        searchJobs,
        fetchJobs,
        loadMoreJobs,
        jobsHasMore,
        appliedJobIds,
        toggleSaveJob,
        savedJobIds,
    } = useApp();
    const { searchQuery, clearSearch } = useMainSearch();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const [activeFilter, setActiveFilter] = useState("All");
    const [showSavedOnly, setShowSavedOnly] = useState(false);
    const [remoteOnly, setRemoteOnly] = useState(false);
    const [hourlyOnly, setHourlyOnly] = useState(false);
    const [budgetMinFilter, setBudgetMinFilter] = useState(0);
    const [budgetMaxFilter, setBudgetMaxFilter] = useState<number | null>(null);
    const [freelancers, setFreelancers] = useState<IFreelancerProfile[]>([]);
    const [isLoadingFreelancers, setIsLoadingFreelancers] = useState(false);
    const [filtersVisible, setFiltersVisible] = useState(false);
    // Show skeleton on first visit until the first fetch/search completes.
    const [isLoadingJobs, setIsLoadingJobs] = useState(jobs.length === 0);
    const [draftActiveFilter, setDraftActiveFilter] = useState("All");
    const [draftRemoteOnly, setDraftRemoteOnly] = useState(false);
    const [draftHourlyOnly, setDraftHourlyOnly] = useState(false);
    const [draftBudgetMinFilter, setDraftBudgetMinFilter] = useState(0);
    const [draftBudgetMaxFilter, setDraftBudgetMaxFilter] = useState<number | null>(null);
    const jobsLoadRequestIdRef = useRef(0);

    const isHiringRole = checkHiringRole(user?.role);

    const loadFreelancers = useCallback(async () => {
        setIsLoadingFreelancers(true);
        try {
            const category = activeFilter === "All" ? undefined : activeFilter;
            const data = await searchFreelancers(searchQuery, category);
            const formatted: IFreelancerProfile[] = data.map((f: any) => ({
                id: f._id,
                name: f.name,
                title: f.tagline || "",
                avatar: f.avatar || f.profilePic,
                bio: f.bio || "No bio provided.",
                skills: f.skills || [],
                rating: f.rating || 0,
                hourlyRate: formatFreelancerRates(f.hourlyRate, f.projectRate),
                location: f.location || "Unknown",
                completedProjects: f.projectsCompleted || 0,
                reviewsCount: Array.isArray(f.freelancerReviews) ? f.freelancerReviews.length : 0,
                isTopRated: (f.rating || 0) >= 4.8,
            }));
            setFreelancers(formatted);
        } catch (error) {
            console.error("Load Freelancers Error:", error);
        } finally {
            setIsLoadingFreelancers(false);
        }
    }, [searchQuery, activeFilter, searchFreelancers]);

    const loadFreelancersRef = useRef(loadFreelancers);
    loadFreelancersRef.current = loadFreelancers;

    const fetchJobsWithLoading = useCallback(
        async (options?: { refresh?: boolean }) => {
            const requestId = ++jobsLoadRequestIdRef.current;
            setIsLoadingJobs(true);
            try {
                await fetchJobs(options);
            } finally {
                if (jobsLoadRequestIdRef.current === requestId) {
                    setIsLoadingJobs(false);
                }
            }
        },
        [fetchJobs]
    );

    const searchJobsWithLoading = useCallback(
        async (query?: string, category?: string) => {
            const requestId = ++jobsLoadRequestIdRef.current;
            setIsLoadingJobs(true);
            try {
                await searchJobs(query, category);
            } finally {
                if (jobsLoadRequestIdRef.current === requestId) {
                    setIsLoadingJobs(false);
                }
            }
        },
        [searchJobs]
    );
    const fetchJobsWithLoadingRef = useRef(fetchJobsWithLoading);
    fetchJobsWithLoadingRef.current = fetchJobsWithLoading;
    const searchJobsWithLoadingRef = useRef(searchJobsWithLoading);
    searchJobsWithLoadingRef.current = searchJobsWithLoading;

    useEffect(() => {
        const p = route.params;
        if (p?.filterRemote != null) setRemoteOnly(!!p.filterRemote);
        if (p?.budgetMin != null) setBudgetMinFilter(p.budgetMin);
        if (p?.budgetMax !== undefined) setBudgetMaxFilter(p.budgetMax);
    }, [route.params]);

    useFocusEffect(
        useCallback(() => {
            if (isHiringRole) {
                loadFreelancersRef.current();
                return;
            }
            void fetchJobsWithLoadingRef.current({ refresh: true });
        }, [isHiringRole])
    );

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (isHiringRole) {
                loadFreelancersRef.current();
            } else if (searchQuery.trim()) {
                void searchJobsWithLoadingRef.current(searchQuery, activeFilter === "All" ? undefined : activeFilter);
            }
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [searchQuery, activeFilter, isHiringRole]);

    const mySkills = useMemo(
        () => new Set(user?.role === "freelancer" ? (user?.skills ?? []).map((sk: string) => sk.trim().toLowerCase()) : []),
        [user?.role, user?.skills]
    );
    const filteredJobs = useMemo(() => {
        const matches = jobs.filter((j) => {
            const jobId = String(j._id || j.id);
            const query = searchQuery.toLowerCase();
            const isSearchMatch =
                searchQuery === "" ||
                j.title?.toLowerCase().includes(query) ||
                j.description?.toLowerCase().includes(query) ||
                (Array.isArray(j.skills) && j.skills.some((s) => s.toLowerCase().includes(query)));

            const isFilterMatch =
                activeFilter === "All" ||
                j.category?.toLowerCase().includes(activeFilter.toLowerCase()) ||
                (Array.isArray(j.skills) && j.skills.some((s) => s.toLowerCase() === activeFilter.toLowerCase()));

            const isSavedMatch = !showSavedOnly || savedJobIds.includes(jobId);
            const isRemoteMatch = !remoteOnly || isRemoteJob(j);
            const isHourlyMatch = !hourlyOnly || j.budgetType === "hourly";
            const jobBudget = parseJobBudget(j.budget);
            const isBudgetMatch =
                budgetMaxFilter == null
                    ? jobBudget >= budgetMinFilter
                    : jobBudget >= budgetMinFilter && jobBudget <= budgetMaxFilter;
            const isOpenMatch = j.status !== "closed";

            return isSearchMatch && isFilterMatch && isSavedMatch && isRemoteMatch && isHourlyMatch && isBudgetMatch && isOpenMatch;
        });
        if (mySkills.size === 0) return matches;
        // Recommended: most matching skills first; the server's newest-first order breaks ties
        return matches
            .map((j, idx) => ({ j, idx, score: skillMatchCount(j.skills, mySkills) }))
            .sort((x, y) => y.score - x.score || x.idx - y.idx)
            .map((x) => x.j);
    }, [jobs, searchQuery, activeFilter, showSavedOnly, remoteOnly, hourlyOnly, savedJobIds, budgetMinFilter, budgetMaxFilter, mySkills]);

    const countJobsForFilters = useCallback(
        (opts: {
            searchText: string;
            selectedFilter: string;
            savedOnly: boolean;
            remote: boolean;
            hourly: boolean;
            minBudget: number;
            maxBudget: number | null;
        }) => {
            return jobs.filter((j) => {
                const jobId = String(j._id || j.id);
                const query = opts.searchText.toLowerCase();
                const isSearchMatch =
                    opts.searchText === "" ||
                    j.title?.toLowerCase().includes(query) ||
                    j.description?.toLowerCase().includes(query) ||
                    (Array.isArray(j.skills) && j.skills.some((s) => s.toLowerCase().includes(query)));

                const isFilterMatch =
                    opts.selectedFilter === "All" ||
                    j.category?.toLowerCase().includes(opts.selectedFilter.toLowerCase()) ||
                    (Array.isArray(j.skills) && j.skills.some((s) => s.toLowerCase() === opts.selectedFilter.toLowerCase()));

                const isSavedMatch = !opts.savedOnly || savedJobIds.includes(jobId);
                const isRemoteMatch = !opts.remote || isRemoteJob(j);
                const isHourlyMatch = !opts.hourly || j.budgetType === "hourly";
                const jobBudget = parseJobBudget(j.budget);
                const isBudgetMatch =
                    opts.maxBudget == null
                        ? jobBudget >= opts.minBudget
                        : jobBudget >= opts.minBudget && jobBudget <= opts.maxBudget;
                const isOpenMatch = j.status !== "closed";

                return isSearchMatch && isFilterMatch && isSavedMatch && isRemoteMatch && isHourlyMatch && isBudgetMatch && isOpenMatch;
            }).length;
        },
        [jobs, savedJobIds]
    );

    const filteredFreelancers = useMemo(() => {
        if (!remoteOnly) return freelancers;
        return freelancers.filter((f) => f.location?.toLowerCase().includes("remote"));
    }, [freelancers, remoteOnly]);

    const draftMatchCount = useMemo(() => {
        if (isHiringRole) {
            const source = draftRemoteOnly
                ? freelancers.filter((f) => f.location?.toLowerCase().includes("remote"))
                : freelancers;
            return source.length;
        }
        return countJobsForFilters({
            searchText: searchQuery,
            selectedFilter: draftActiveFilter,
            savedOnly: showSavedOnly,
            remote: draftRemoteOnly,
            hourly: draftHourlyOnly,
            minBudget: draftBudgetMinFilter,
            maxBudget: draftBudgetMaxFilter,
        });
    }, [
        isHiringRole,
        draftRemoteOnly,
        freelancers,
        countJobsForFilters,
        searchQuery,
        draftActiveFilter,
        showSavedOnly,
        draftHourlyOnly,
        draftBudgetMinFilter,
        draftBudgetMaxFilter,
    ]);

    const activeFilterCount = useMemo(() => {
        let count = 0;
        if (searchQuery.trim()) count += 1;
        if (activeFilter !== "All") count += 1;
        if (showSavedOnly) count += 1;
        if (remoteOnly) count += 1;
        if (hourlyOnly) count += 1;
        if (budgetMinFilter > 0 || budgetMaxFilter != null) count += 1;
        return count;
    }, [searchQuery, activeFilter, showSavedOnly, remoteOnly, hourlyOnly, budgetMinFilter, budgetMaxFilter]);

    const hasActiveFilters = activeFilterCount > 0;

    const resetFilters = useCallback(() => {
        clearSearch();
        setActiveFilter("All");
        setShowSavedOnly(false);
        setRemoteOnly(false);
        setHourlyOnly(false);
        setBudgetMinFilter(0);
        setBudgetMaxFilter(null);
        if (isHiringRole) {
            loadFreelancersRef.current();
        } else {
            void fetchJobsWithLoadingRef.current({ refresh: true });
        }
    }, [isHiringRole, clearSearch]);

    // Chips come from the unfiltered results; freeze them while a chip is active so the row doesn't shrink to one.
    const [filterOptions, setFilterOptions] = useState<string[]>([]);
    useEffect(() => {
        if (activeFilter !== "All" || searchQuery.trim()) return;
        const next = isHiringRole
            ? topFilterOptions(freelancers.map((f) => f.skills ?? []))
            : topFilterOptions(jobs.map((j) => [j.category, ...(j.skills ?? [])]));
        setFilterOptions(next);
    }, [jobs, freelancers, isHiringRole, activeFilter, searchQuery]);
    const visibleFilterOptions =
        activeFilter !== "All" && !filterOptions.some((o) => o.toLowerCase() === activeFilter.toLowerCase())
            ? [activeFilter, ...filterOptions]
            : filterOptions;
    const showFilterChips = visibleFilterOptions.length >= 2 || activeFilter !== "All";
    const budgetRanges = useMemo(() => budgetRangesFor(jobs.map((j) => parseJobBudget(j.budget))), [jobs]);

    const openFilters = useCallback(() => {
        setDraftActiveFilter(activeFilter);
        setDraftRemoteOnly(remoteOnly);
        setDraftHourlyOnly(hourlyOnly);
        setDraftBudgetMinFilter(budgetMinFilter);
        setDraftBudgetMaxFilter(budgetMaxFilter);
        setFiltersVisible(true);
    }, [activeFilter, remoteOnly, hourlyOnly, budgetMinFilter, budgetMaxFilter]);

    const closeFilters = useCallback(() => setFiltersVisible(false), []);

    const resetDraftFilters = useCallback(() => {
        setDraftActiveFilter("All");
        setDraftRemoteOnly(false);
        setDraftHourlyOnly(false);
        setDraftBudgetMinFilter(0);
        setDraftBudgetMaxFilter(null);
    }, []);

    // ── Saved searches (freelancers): save the current filters and get alerts for new matches
    type SavedSearch = { _id: string; label: string; query?: string; category?: string; remoteOnly?: boolean; hourlyOnly?: boolean; minBudget?: number; maxBudget?: number };
    const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
    useEffect(() => {
        if (isHiringRole || !user?._id) return;
        apiClient("/jobs/saved-searches").then(setSavedSearches).catch(() => undefined);
    }, [isHiringRole, user?._id]);

    const saveCurrentSearch = async () => {
        try {
            const created: SavedSearch = await apiClient("/jobs/saved-searches", {
                method: "POST",
                body: {
                    query: searchQuery.trim(),
                    category: draftActiveFilter !== "All" ? draftActiveFilter : "",
                    remoteOnly: draftRemoteOnly,
                    hourlyOnly: draftHourlyOnly,
                    minBudget: draftBudgetMinFilter || 0,
                    ...(draftBudgetMaxFilter != null ? { maxBudget: draftBudgetMaxFilter } : {}),
                },
            });
            setSavedSearches((prev) => [created, ...prev]);
            hapticSuccess();
            toast.success("Search saved. We'll let you know about new matching jobs.");
        } catch (e: unknown) {
            toast.error(e instanceof Error ? e.message : "Couldn't save this search.");
        }
    };

    const applySavedSearch = (ss: SavedSearch) => {
        setDraftActiveFilter(ss.category || "All");
        setDraftRemoteOnly(!!ss.remoteOnly);
        setDraftHourlyOnly(!!ss.hourlyOnly);
        setDraftBudgetMinFilter(ss.minBudget || 0);
        setDraftBudgetMaxFilter(ss.maxBudget ?? null);
    };

    const deleteSavedSearch = (ss: SavedSearch) => {
        Alert.alert("Delete saved search?", ss.label, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await apiClient(`/jobs/saved-searches/${ss._id}`, { method: "DELETE" });
                        setSavedSearches((prev) => prev.filter((x) => x._id !== ss._id));
                    } catch {
                        toast.error("Couldn't delete. Try again.");
                    }
                },
            },
        ]);
    };

    const applyDraftFilters = useCallback(() => {
        if (draftMatchCount === 0) {
            toast.error(isHiringRole ? "No freelancers for your filters." : "No jobs for your filters.");
            return;
        }
        setActiveFilter(draftActiveFilter);
        setRemoteOnly(draftRemoteOnly);
        setHourlyOnly(draftHourlyOnly);
        setBudgetMinFilter(draftBudgetMinFilter);
        setBudgetMaxFilter(draftBudgetMaxFilter);
        setFiltersVisible(false);
    }, [
        draftMatchCount,
        isHiringRole,
        draftActiveFilter,
        draftRemoteOnly,
        draftHourlyOnly,
        draftBudgetMinFilter,
        draftBudgetMaxFilter,
    ]);

    const listBg = jobsListContentBackground(colors);

    const listData = isHiringRole ? filteredFreelancers : filteredJobs;
    const isLoading = isHiringRole ? isLoadingFreelancers : isLoadingJobs;
    const hasBaseDataLoaded = isHiringRole ? freelancers.length > 0 : jobs.length > 0;
    const quickStatsText = isHiringRole
        ? `${filteredFreelancers.length} freelancers`
        : `${filteredJobs.length} open ${filteredJobs.length === 1 ? "job" : "jobs"}${mySkills.size > 0 ? " · best skill match first" : ""}`;

    const renderItem = useCallback(
        ({ item }: { item: any }) => {
            if (isHiringRole) {
                const f = item as IFreelancerProfile;
                return (
                    <FreelancerCard
                        freelancer={f}
                        onPress={() => navigation.navigate("FreelancerProfile", { id: f.id })}
                    />
                );
            }
            const jobId = String(item._id || item.id);
            return (
                <JobCard
                    job={item as unknown as IJob}
                    isSaved={savedJobIds.includes(jobId)}
                    onSave={toggleSaveJob}
                    hasApplied={
                        appliedJobIds.includes(jobId) ||
                        appliedJobIds.includes(String(item._id)) ||
                        appliedJobIds.includes(String(item.id))
                    }
                />
            );
        },
        [isHiringRole, navigation, savedJobIds, toggleSaveJob, appliedJobIds]
    );

    const listEmptyComponent = useMemo(() => {
        // Show skeleton only while the base dataset is still loading for the
        // first time. If filtering/search returns no matches, show empty state.
        if (isLoading && !hasBaseDataLoaded) {
            return (
                <View>
                    {isHiringRole ? (
                        <>
                            <FreelancerCardSkeleton />
                            <FreelancerCardSkeleton />
                        </>
                    ) : (
                        <>
                            <JobCardSkeleton />
                            <JobCardSkeleton />
                        </>
                    )}
                </View>
            );
        }
        return (
            <View style={styles.emptyResultsBox}>
                <View style={[styles.emptyIconCircle, { backgroundColor: colors.muted }]}>
                    <Feather
                        name={isHiringRole ? "users" : "briefcase"}
                        size={32}
                        color={colors.mutedForeground}
                    />
                </View>
                <Text style={[styles.emptyResultsTitle, { color: colors.foreground }]}>
                    {isHiringRole ? "No freelancers found" : "No jobs found"}
                </Text>
                <Text style={[styles.emptyResultsCopy, { color: colors.mutedForeground }]}>
                    {hasActiveFilters
                        ? "Try adjusting your search or filters to see more results."
                        : isHiringRole
                          ? "Check back soon — new talent joins every day."
                          : "New opportunities are posted regularly. Check back soon."}
                </Text>
                {hasActiveFilters ? (
                    <TouchableOpacity
                        style={[styles.emptyResetBtn, { backgroundColor: colors.primary }]}
                        onPress={resetFilters}
                        activeOpacity={0.85}
                    >
                        <Feather name="rotate-ccw" size={16} color={colors.onButtonPrimary} />
                        <Text style={[styles.emptyResetText, { color: colors.onButtonPrimary }]}>
                            Clear filters
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </View>
        );
    }, [isLoading, hasBaseDataLoaded, isHiringRole, colors, hasActiveFilters, resetFilters]);

    return (
        <View style={[styles.mainView, { backgroundColor: colors.background }]}>
            <View style={[styles.toolbar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <View style={styles.toolbarTitleRow}>
                    <View style={styles.titleContainer}>
                        <Text style={[styles.toolbarTitle, { color: colors.foreground }]}>
                            {isHiringRole ? "Find talent" : "Jobs for you"}
                        </Text>
                        <Text style={[styles.toolbarSubtitle, { color: colors.mutedForeground }]}>
                            {quickStatsText}
                        </Text>
                    </View>
                    <View style={styles.toolbarActions}>
                        <TouchableOpacity
                            style={[
                                styles.actionBtn,
                                { borderColor: colors.border, backgroundColor: hasActiveFilters ? colors.primary + '10' : colors.card }
                            ]}
                            onPress={openFilters}
                            accessibilityLabel="Open filters"
                            activeOpacity={0.8}
                        >
                            <Feather
                                name="sliders"
                                size={18}
                                color={hasActiveFilters ? colors.primary : colors.foreground}
                            />
                            {activeFilterCount > 0 ? (
                                <View style={[styles.actionBadge, { backgroundColor: colors.destructive }]}>
                                    <Text style={styles.actionBadgeText}>{activeFilterCount}</Text>
                                </View>
                            ) : null}
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Filter chips built from the loaded jobs */}
                {showFilterChips ? (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipsScrollContent}
                    style={styles.chipsScrollView}
                >
                    {hasActiveFilters && (
                        <TouchableOpacity
                            style={[styles.chip, styles.chipReset, { borderColor: colors.border, backgroundColor: colors.card }]}
                            onPress={resetFilters}
                            activeOpacity={0.7}
                        >
                            <Feather name="rotate-ccw" size={13} color={colors.mutedForeground} />
                            <Text style={[styles.chipText, { color: colors.mutedForeground }]}>Reset</Text>
                        </TouchableOpacity>
                    )}

                    {/* "All" Chip */}
                    <TouchableOpacity
                        style={[
                            styles.chip,
                            {
                                backgroundColor: activeFilter === "All" ? colors.primary : colors.card,
                                borderColor: activeFilter === "All" ? colors.primary : colors.border,
                            }
                        ]}
                        onPress={() => setActiveFilter("All")}
                        activeOpacity={0.7}
                    >
                        <Text
                            style={[
                                styles.chipText,
                                {
                                    color: activeFilter === "All" ? colors.onButtonPrimary : colors.foreground,
                                    fontWeight: activeFilter === "All" ? "700" : "500",
                                }
                            ]}
                        >
                            All
                        </Text>
                    </TouchableOpacity>

                    {/* Skill / Category Chips */}
                    {visibleFilterOptions.map((option) => {
                        const isSelected = activeFilter === option;
                        return (
                            <TouchableOpacity
                                key={option}
                                style={[
                                    styles.chip,
                                    {
                                        backgroundColor: isSelected ? colors.primary : colors.card,
                                        borderColor: isSelected ? colors.primary : colors.border,
                                    }
                                ]}
                                onPress={() => setActiveFilter(isSelected ? "All" : option)}
                                activeOpacity={0.7}
                            >
                                <Text
                                    style={[
                                        styles.chipText,
                                        {
                                            color: isSelected ? colors.onButtonPrimary : colors.foreground,
                                            fontWeight: isSelected ? "700" : "500",
                                        }
                                    ]}
                                >
                                    {option}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}

                    {/* Remote Toggle Chip */}
                    <TouchableOpacity
                        style={[
                            styles.chip,
                            {
                                backgroundColor: remoteOnly ? colors.primary + "15" : colors.card,
                                borderColor: remoteOnly ? colors.primary : colors.border,
                            }
                        ]}
                        onPress={() => setRemoteOnly(!remoteOnly)}
                        activeOpacity={0.7}
                    >
                        <Feather name="wifi" size={13} color={remoteOnly ? colors.primary : colors.mutedForeground} />
                        <Text
                            style={[
                                styles.chipText,
                                {
                                    color: remoteOnly ? colors.primary : colors.foreground,
                                    fontWeight: remoteOnly ? "700" : "500",
                                }
                            ]}
                        >
                            Remote
                        </Text>
                    </TouchableOpacity>

                    {/* Hourly Toggle Chip */}
                    {!isHiringRole && (
                        <TouchableOpacity
                            style={[
                                styles.chip,
                                {
                                    backgroundColor: hourlyOnly ? colors.primary + "15" : colors.card,
                                    borderColor: hourlyOnly ? colors.primary : colors.border,
                                }
                            ]}
                            onPress={() => setHourlyOnly(!hourlyOnly)}
                            activeOpacity={0.7}
                        >
                            <Feather name="clock" size={13} color={hourlyOnly ? colors.primary : colors.mutedForeground} />
                            <Text
                                style={[
                                    styles.chipText,
                                    {
                                        color: hourlyOnly ? colors.primary : colors.foreground,
                                        fontWeight: hourlyOnly ? "700" : "500",
                                    }
                                ]}
                            >
                                Hourly
                            </Text>
                        </TouchableOpacity>
                    )}

                    {/* Saved Toggle Chip */}
                    {!isHiringRole && (
                        <TouchableOpacity
                            style={[
                                styles.chip,
                                {
                                    backgroundColor: showSavedOnly ? colors.primary + "15" : colors.card,
                                    borderColor: showSavedOnly ? colors.primary : colors.border,
                                }
                            ]}
                            onPress={() => setShowSavedOnly(!showSavedOnly)}
                            activeOpacity={0.7}
                        >
                            <Feather name="bookmark" size={13} color={showSavedOnly ? colors.primary : colors.mutedForeground} />
                            <Text
                                style={[
                                    styles.chipText,
                                    {
                                        color: showSavedOnly ? colors.primary : colors.foreground,
                                        fontWeight: showSavedOnly ? "700" : "500",
                                    }
                                ]}
                            >
                                Saved
                            </Text>
                        </TouchableOpacity>
                    )}
                </ScrollView>
                ) : null}
            </View>
            <FlashList
                style={[styles.list, { backgroundColor: listBg }]}
                data={listData as any[]}
                keyExtractor={(item) => item._id || item.id}
                renderItem={renderItem}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={[styles.mainListContent, { paddingBottom: 80 + insets.bottom }]}
                showsVerticalScrollIndicator={false}
                onEndReached={() => {
                    if (!isHiringRole && jobsHasMore && !searchQuery && activeFilter === "All" && !showSavedOnly && !remoteOnly && !hourlyOnly) {
                        loadMoreJobs();
                    }
                }}
                onEndReachedThreshold={0.4}
                ListEmptyComponent={listEmptyComponent}
            />

            <Modal visible={filtersVisible} transparent animationType="fade" onRequestClose={closeFilters}>
                <Pressable style={styles.sheetBackdrop} onPress={closeFilters} />
                <View style={[styles.sheetContainer, { backgroundColor: colors.card }]}>
                    <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
                    <View style={styles.sheetHeader}>
                        <Text style={[styles.sheetTitle, { color: colors.foreground }]}>Filters</Text>
                        <TouchableOpacity onPress={resetDraftFilters} hitSlop={{ top: 8, left: 8, right: 8, bottom: 8 }}>
                            <Text style={[styles.sheetReset, { color: colors.primary }]}>Reset</Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody}>
                        {!isHiringRole && savedSearches.length > 0 ? (
                            <>
                                <Text style={[styles.sheetSectionLabel, { color: colors.foreground }]}>Saved searches</Text>
                                <View style={styles.sheetChipWrap}>
                                    {savedSearches.map((ss) => (
                                        <TouchableOpacity
                                            key={ss._id}
                                            style={[styles.sheetChip, { backgroundColor: colors.primaryLight, borderColor: colors.primaryLight }]}
                                            onPress={() => applySavedSearch(ss)}
                                            onLongPress={() => deleteSavedSearch(ss)}
                                            accessibilityHint="Long-press to delete"
                                        >
                                            <Text style={[styles.sheetChipText, { color: colors.primary }]} numberOfLines={1}>
                                                🔔 {ss.label}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </>
                        ) : null}
                        {showFilterChips ? (
                        <>
                        <Text style={[styles.sheetSectionLabel, { color: colors.foreground }]}>Category / Skill</Text>
                        <View style={styles.sheetChipWrap}>
                            <TouchableOpacity
                                style={[
                                    styles.sheetChip,
                                    {
                                        backgroundColor: draftActiveFilter === "All" ? colors.primary : colors.background,
                                        borderColor: draftActiveFilter === "All" ? colors.primary : colors.border,
                                    },
                                ]}
                                onPress={() => setDraftActiveFilter("All")}
                            >
                                <Text
                                    style={[
                                        styles.sheetChipText,
                                        { color: draftActiveFilter === "All" ? colors.onButtonPrimary : colors.foreground },
                                    ]}
                                >
                                    All
                                </Text>
                            </TouchableOpacity>
                            {visibleFilterOptions.map((option) => (
                                <TouchableOpacity
                                    key={option}
                                    style={[
                                        styles.sheetChip,
                                        {
                                            backgroundColor: draftActiveFilter === option ? colors.primary : colors.background,
                                            borderColor: draftActiveFilter === option ? colors.primary : colors.border,
                                        },
                                    ]}
                                    onPress={() =>
                                        setDraftActiveFilter((prev) => (prev === option ? "All" : option))
                                    }
                                >
                                    <Text
                                        style={[
                                            styles.sheetChipText,
                                            { color: draftActiveFilter === option ? colors.onButtonPrimary : colors.foreground },
                                        ]}
                                    >
                                        {option}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        </>
                        ) : null}

                        <Text style={[styles.sheetSectionLabel, { color: colors.foreground }]}>Type</Text>
                        <View style={styles.sheetToggleRow}>
                            <TouchableOpacity
                                style={[
                                    styles.sheetToggle,
                                    {
                                        backgroundColor: draftRemoteOnly ? colors.primary + "22" : colors.background,
                                        borderColor: draftRemoteOnly ? colors.primary : colors.border,
                                    },
                                ]}
                                onPress={() => setDraftRemoteOnly((v) => !v)}
                            >
                                <Feather name="wifi" size={15} color={draftRemoteOnly ? colors.primary : colors.mutedForeground} />
                                <Text style={[styles.sheetToggleText, { color: colors.foreground }]}>Remote only</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[
                                    styles.sheetToggle,
                                    {
                                        backgroundColor: draftHourlyOnly ? colors.primary + "22" : colors.background,
                                        borderColor: draftHourlyOnly ? colors.primary : colors.border,
                                    },
                                ]}
                                onPress={() => setDraftHourlyOnly((v) => !v)}
                            >
                                <Feather name="clock" size={15} color={draftHourlyOnly ? colors.primary : colors.mutedForeground} />
                                <Text style={[styles.sheetToggleText, { color: colors.foreground }]}>Hourly only</Text>
                            </TouchableOpacity>
                        </View>

                        {budgetRanges.length > 0 ? (
                            <>
                                <Text style={[styles.sheetSectionLabel, { color: colors.foreground }]}>Budget</Text>
                                <View style={styles.sheetChipWrap}>
                                    {[{ min: 0, max: null, label: "Any budget" } as BudgetRange, ...budgetRanges].map((range) => {
                                        const selected = draftBudgetMinFilter === range.min && draftBudgetMaxFilter === range.max;
                                        return (
                                            <TouchableOpacity
                                                key={range.label}
                                                style={[
                                                    styles.sheetChip,
                                                    {
                                                        backgroundColor: selected ? colors.primary : colors.background,
                                                        borderColor: selected ? colors.primary : colors.border,
                                                    },
                                                ]}
                                                onPress={() => {
                                                    setDraftBudgetMinFilter(range.min);
                                                    setDraftBudgetMaxFilter(range.max);
                                                }}
                                            >
                                                <Text style={[styles.sheetChipText, { color: selected ? colors.onButtonPrimary : colors.foreground }]}>
                                                    {range.label}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </>
                        ) : null}
                    </ScrollView>
                    <View style={[styles.sheetFooter, { borderTopColor: colors.border }]}>
                        {!isHiringRole ? (
                            <TouchableOpacity style={styles.saveSearchBtn} onPress={saveCurrentSearch}>
                                <Feather name="bell" size={15} color={colors.primary} />
                                <Text style={[styles.saveSearchText, { color: colors.primary }]}>Save this search and get alerts</Text>
                            </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                            style={[styles.sheetApplyBtn, { backgroundColor: colors.primary }]}
                            activeOpacity={0.9}
                            onPress={applyDraftFilters}
                        >
                            <Text style={[styles.sheetApplyText, { color: colors.onButtonPrimary }]}>
                                Show {draftMatchCount} {isHiringRole ? "freelancers" : "jobs"}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    mainView: { flex: 1 },
    toolbar: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        paddingBottom: 8,
    },
    toolbarTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 8,
    },
    toolbarTitle: {
        fontSize: 22,
        fontFamily: Fonts.heading,
    },
    toolbarActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    actionBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
    },
    actionBadge: {
        position: "absolute",
        top: -4,
        right: -4,
        borderRadius: 8,
        minWidth: 16,
        height: 16,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 4,
    },
    actionBadgeText: {
        color: "#fff",
        fontSize: 9,
        fontWeight: "800",
    },
    list: { flex: 1 },
    mainListContent: { flexGrow: 1 },
    titleContainer: {
        flexDirection: "column",
        gap: 2,
    },
    toolbarSubtitle: {
        fontSize: 12,
        fontWeight: "500",
    },
    chipsScrollView: {
        marginTop: 10,
        marginBottom: 2,
    },
    chipsScrollContent: {
        paddingHorizontal: 16,
        gap: 8,
        alignItems: "center",
        paddingBottom: 4,
    },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        height: 34,
        paddingHorizontal: 14,
        borderRadius: 17,
        borderWidth: 1,
        gap: 6,
    },
    chipReset: {
        borderStyle: "dashed",
    },
    chipText: {
        fontSize: 14,
        fontWeight: "600",
    },
    saveSearchBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10 },
    saveSearchText: { fontSize: 14, fontWeight: "700" },
    sheetBackdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.45)",
    },
    sheetContainer: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: "78%",
        overflow: "hidden",
    },
    sheetHandle: {
        width: 42,
        height: 4,
        borderRadius: 2,
        alignSelf: "center",
        marginTop: 10,
    },
    sheetHeader: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    sheetTitle: { fontSize: 18, fontWeight: "800" },
    sheetReset: { fontSize: 14, fontWeight: "700" },
    sheetBody: { paddingHorizontal: 16, paddingBottom: 20 },
    sheetSectionLabel: {
        fontSize: 14,
        fontWeight: "700",
        marginTop: 12,
        marginBottom: 10,
    },
    sheetChipWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    sheetChip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
    },
    sheetChipText: { fontSize: 13, fontWeight: "600" },
    sheetToggleRow: {
        flexDirection: "row",
        gap: 10,
    },
    sheetToggle: {
        flex: 1,
        borderWidth: 1,
        borderRadius: 12,
        minHeight: 44,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    sheetToggleText: { fontSize: 13, fontWeight: "600" },
    budgetSummary: {
        fontSize: 12,
        fontWeight: "500",
        marginBottom: 10,
    },
    sheetFooter: {
        borderTopWidth: 1,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 16,
    },
    sheetApplyBtn: {
        minHeight: 48,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    sheetApplyText: { fontSize: 15, fontWeight: "800" },
    emptyResultsBox: { alignItems: "center", paddingTop: 64, gap: 10, paddingHorizontal: 40 },
    emptyIconCircle: {
        width: 72,
        height: 72,
        borderRadius: 36,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 8,
    },
    emptyResultsTitle: { fontSize: 18, fontWeight: "700", textAlign: "center" },
    emptyResultsCopy: { fontSize: 14, fontWeight: "400", textAlign: "center", lineHeight: 20 },
    emptyResetBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginTop: 12,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 24,
    },
    emptyResetText: { fontSize: 15, fontWeight: "700" },
});
