import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    FlatList,
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { FreelancerCard, IFreelancerProfile, JobCard, IJob } from "@/components";
import { JobCardSkeleton, FreelancerCardSkeleton } from "@/components/SkeletonLoader.tsx";
import {
    JobsBrowseHeader,
    JobsBrowseChrome,
    JobsSearchRow,
    JobsFilterChips,
    JobsResultsBar,
    type JobsFilterChip,
} from "@/features/Jobs/components";
import { formatFreelancerRates } from "@/utils/formatFreelancerRates";
import {
    jobsListContentBackground,
} from "@/features/Jobs/jobsListLayout";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

const CATEGORIES_HIRING = ["Mobile Dev", "Web Dev", "Design", "Data Science"];
const SKILL_CHIPS = ["React Native", "UI/UX Design", "Python", "Swift", "Branding"];

function parseJobBudget(budget?: string): number {
    const n = Number(String(budget || "").replace(/[,₹\s]/g, ""));
    return Number.isFinite(n) ? n : 0;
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
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const [search, setSearch] = useState("");
    const [activeFilter, setActiveFilter] = useState("All");
    const [showSavedOnly, setShowSavedOnly] = useState(false);
    const [remoteOnly, setRemoteOnly] = useState(false);
    const [hourlyOnly, setHourlyOnly] = useState(false);
    const [budgetMinFilter, setBudgetMinFilter] = useState(0);
    const [budgetMaxFilter, setBudgetMaxFilter] = useState<number | null>(null);
    const [freelancers, setFreelancers] = useState<IFreelancerProfile[]>([]);
    const [isLoadingFreelancers, setIsLoadingFreelancers] = useState(false);
    const [isLoadingJobs, setIsLoadingJobs] = useState(false);

    const isHiringRole = user?.role === "hiring" || user?.role === "requester";

    const statusBarInset =
        Platform.OS === "android"
            ? Math.max(insets.top, StatusBar.currentHeight ?? 0)
            : insets.top;

    const loadFreelancers = useCallback(async () => {
        setIsLoadingFreelancers(true);
        try {
            const category = activeFilter === "All" ? undefined : activeFilter;
            const data = await searchFreelancers(search, category);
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
    }, [search, activeFilter, searchFreelancers]);

    const loadFreelancersRef = useRef(loadFreelancers);
    loadFreelancersRef.current = loadFreelancers;

    useEffect(() => {
        const p = route.params;
        if (p?.filterRemote != null) setRemoteOnly(!!p.filterRemote);
        if (p?.budgetMin != null) setBudgetMinFilter(p.budgetMin);
        if (p?.budgetMax !== undefined) setBudgetMaxFilter(p.budgetMax);
    }, [route.params]);

    useFocusEffect(
        useCallback(() => {
            if (Platform.OS === "android") {
                StatusBar.setBarStyle("light-content");
                StatusBar.setTranslucent(true);
                StatusBar.setBackgroundColor("transparent");
            }
            fetchJobs({ refresh: true });
            if (isHiringRole) {
                loadFreelancersRef.current();
            }
        }, [fetchJobs, isHiringRole])
    );

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (isHiringRole) {
                loadFreelancers();
            } else if (search || activeFilter !== "All") {
                searchJobs(search, activeFilter === "All" ? undefined : activeFilter);
            } else {
                fetchJobs();
            }
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [search, activeFilter, isHiringRole]);

    const filteredJobs = useMemo(() => {
        return jobs.filter((j) => {
            const jobId = String(j._id || j.id);
            const query = search.toLowerCase();
            const isSearchMatch =
                search === "" ||
                j.title?.toLowerCase().includes(query) ||
                j.description?.toLowerCase().includes(query) ||
                (Array.isArray(j.skills) && j.skills.some((s) => s.toLowerCase().includes(query)));

            const isFilterMatch =
                activeFilter === "All" ||
                j.category?.toLowerCase().includes(activeFilter.toLowerCase()) ||
                (Array.isArray(j.skills) && j.skills.some((s) => s.toLowerCase() === activeFilter.toLowerCase()));

            const isSavedMatch = !showSavedOnly || savedJobIds.includes(jobId);
            const isRemoteMatch = !remoteOnly || j.isRemote;
            const isHourlyMatch = !hourlyOnly || j.budgetType === "hourly";
            const jobBudget = parseJobBudget(j.budget);
            const isBudgetMatch =
                budgetMaxFilter == null ||
                (jobBudget >= budgetMinFilter && jobBudget <= budgetMaxFilter);
            const isOpenMatch = j.status !== "closed";

            return isSearchMatch && isFilterMatch && isSavedMatch && isRemoteMatch && isHourlyMatch && isBudgetMatch && isOpenMatch;
        });
    }, [jobs, search, activeFilter, showSavedOnly, remoteOnly, hourlyOnly, savedJobIds, budgetMinFilter, budgetMaxFilter]);

    const filteredFreelancers = useMemo(() => {
        if (!remoteOnly) return freelancers;
        return freelancers.filter((f) => f.location?.toLowerCase().includes("remote"));
    }, [freelancers, remoteOnly]);

    const activeFilterCount = useMemo(() => {
        let count = 0;
        if (search.trim()) count += 1;
        if (activeFilter !== "All") count += 1;
        if (showSavedOnly) count += 1;
        if (remoteOnly) count += 1;
        if (hourlyOnly) count += 1;
        if (budgetMinFilter > 0 || budgetMaxFilter != null) count += 1;
        return count;
    }, [search, activeFilter, showSavedOnly, remoteOnly, hourlyOnly, budgetMinFilter, budgetMaxFilter]);

    const hasActiveFilters = activeFilterCount > 0;

    const resetFilters = useCallback(() => {
        setSearch("");
        setActiveFilter("All");
        setShowSavedOnly(false);
        setRemoteOnly(false);
        setHourlyOnly(false);
        setBudgetMinFilter(0);
        setBudgetMaxFilter(null);
        if (isHiringRole) {
            loadFreelancersRef.current();
        } else {
            fetchJobs();
        }
    }, [isHiringRole, fetchJobs]);

    const filterChips: JobsFilterChip[] = useMemo(() => {
        if (isHiringRole) {
            return CATEGORIES_HIRING.map((cat) => ({
                id: cat,
                label: cat,
                icon: "chevron" as const,
                active: activeFilter === cat,
            }));
        }
        return [
            { id: "rate", label: "Rate", icon: "chevron", active: hourlyOnly },
            { id: "remote", label: "Remote", icon: "chevron", active: remoteOnly },
            ...SKILL_CHIPS.slice(0, 2).map((skill) => ({
                id: skill,
                label: skill,
                icon: "chevron" as const,
                active: activeFilter === skill,
            })),
        ];
    }, [isHiringRole, activeFilter, hourlyOnly, remoteOnly]);

    const handleChipPress = (chip: JobsFilterChip) => {
        if (chip.id === "rate") {
            setHourlyOnly((v) => !v);
            return;
        }
        if (chip.id === "remote") {
            setRemoteOnly((v) => !v);
            return;
        }
        if (isHiringRole) {
            setActiveFilter(activeFilter === chip.label ? "All" : chip.label);
        } else {
            setActiveFilter(activeFilter === chip.label ? "All" : chip.label);
        }
    };

    const listBg = jobsListContentBackground(colors);

    const listData = isHiringRole ? filteredFreelancers : filteredJobs;
    const isLoading = isHiringRole ? isLoadingFreelancers : isLoadingJobs;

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
        if (isLoading) {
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
    }, [isLoading, isHiringRole, colors, hasActiveFilters, resetFilters]);

    return (
        <View style={[styles.mainView, { backgroundColor: colors.background }]}>
            <StatusBar
                barStyle="light-content"
                backgroundColor={Platform.OS === "android" ? "transparent" : colors.headerBackground}
                translucent
            />
            {Platform.OS === "android" && statusBarInset > 0 ? (
                <View
                    pointerEvents="none"
                    style={[
                        styles.statusBarFill,
                        {
                            height: statusBarInset,
                            backgroundColor: colors.headerBackground,
                        },
                    ]}
                />
            ) : null}
            <JobsBrowseChrome
                header={
                    <>
                        <JobsBrowseHeader
                            paddingTop={statusBarInset}
                            title={isHiringRole ? "Find Talent" : "Job Search"}
                            subtitle={
                                isHiringRole
                                    ? "Discover skilled freelancers"
                                    : "Find your next opportunity"
                            }
                            isHiringRole={isHiringRole}
                            onNotificationsPress={() => navigation.navigate("Notifications")}
                            onCreateJobPress={() => navigation.navigate("CreateJob")}
                        />
                        <JobsSearchRow
                            embedded
                            value={search}
                            onChangeText={setSearch}
                            placeholder={
                                isHiringRole
                                    ? "Search freelancers, skills..."
                                    : "Search jobs, skills, categories..."
                            }
                            showBookmark={!isHiringRole}
                            bookmarkActive={showSavedOnly}
                            onBookmarkPress={!isHiringRole ? () => setShowSavedOnly((v) => !v) : undefined}
                        />
                    </>
                }
                filters={
                    <>
                        <JobsFilterChips
                            chips={filterChips}
                            filterBadgeCount={activeFilterCount}
                            onFiltersPress={() => navigation.navigate("FilterModal")}
                            onChipPress={handleChipPress}
                        />
                        <JobsResultsBar
                            filteredCount={isHiringRole ? filteredFreelancers.length : filteredJobs.length}
                            totalCount={isHiringRole ? freelancers.length : jobs.length}
                            isHiringRole={isHiringRole}
                            onResetPress={resetFilters}
                            hasActiveFilters={hasActiveFilters}
                        />
                    </>
                }
            />
            <FlatList
                style={[styles.list, { backgroundColor: listBg }]}
                data={listData as any[]}
                keyExtractor={(item) => item._id || item.id}
                renderItem={renderItem}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={[styles.mainListContent, { paddingBottom: 80 + insets.bottom }]}
                showsVerticalScrollIndicator={false}
                onEndReached={() => {
                    if (!isHiringRole && jobsHasMore && !search && activeFilter === "All" && !showSavedOnly && !remoteOnly && !hourlyOnly) {
                        loadMoreJobs();
                    }
                }}
                onEndReachedThreshold={0.4}
                ListEmptyComponent={listEmptyComponent}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    mainView: { flex: 1 },
    statusBarFill: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    list: { flex: 1 },
    mainListContent: { flexGrow: 1 },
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
