import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    FlatList,
    StatusBar,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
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
    jobsListChromeBackground,
    jobsListContentBackground,
} from "@/features/Jobs/jobsListLayout";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

const CATEGORIES_HIRING = ["Mobile Dev", "Web Dev", "Design", "Data Science"];
const SKILL_CHIPS = ["React Native", "UI/UX Design", "Python", "Swift", "Branding"];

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
    const [search, setSearch] = useState("");
    const [activeFilter, setActiveFilter] = useState("All");
    const [showSavedOnly, setShowSavedOnly] = useState(false);
    const [remoteOnly, setRemoteOnly] = useState(false);
    const [hourlyOnly, setHourlyOnly] = useState(false);
    const [freelancers, setFreelancers] = useState<IFreelancerProfile[]>([]);
    const [isLoadingFreelancers, setIsLoadingFreelancers] = useState(false);
    const [isLoadingJobs, setIsLoadingJobs] = useState(false);

    const isHiringRole = user?.role === "hiring" || user?.role === "requester";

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

    useEffect(() => {
        const loadInitialData = async () => {
            setIsLoadingJobs(true);
            await fetchJobs();
            setIsLoadingJobs(false);
            if (isHiringRole) {
                loadFreelancers();
            }
        };
        loadInitialData();
    }, []);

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

            return isSearchMatch && isFilterMatch && isSavedMatch && isRemoteMatch && isHourlyMatch;
        });
    }, [jobs, search, activeFilter, showSavedOnly, remoteOnly, hourlyOnly, savedJobIds]);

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
        return count;
    }, [search, activeFilter, showSavedOnly, remoteOnly, hourlyOnly]);

    const hasActiveFilters = activeFilterCount > 0;

    const resetFilters = () => {
        setSearch("");
        setActiveFilter("All");
        setShowSavedOnly(false);
        setRemoteOnly(false);
        setHourlyOnly(false);
        if (isHiringRole) {
            loadFreelancers();
        } else {
            fetchJobs();
        }
    };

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

    const chromeBg = jobsListChromeBackground(colors);
    const listBg = jobsListContentBackground(colors);

    const renderListHeader = () => (
        <JobsBrowseChrome>
            <JobsBrowseHeader
                title={isHiringRole ? "Find Talent" : "Job Search"}
                isHiringRole={isHiringRole}
                onNotificationsPress={() => navigation.navigate("Notifications")}
                onCreateJobPress={() => navigation.navigate("CreateJob")}
            />
            <JobsSearchRow
                value={search}
                onChangeText={setSearch}
                placeholder={isHiringRole ? "Search top freelancers..." : "Search"}
                showBookmark={!isHiringRole}
                bookmarkActive={showSavedOnly}
                onBookmarkPress={!isHiringRole ? () => setShowSavedOnly((v) => !v) : undefined}
            />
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
        </JobsBrowseChrome>
    );

    const listData = isHiringRole ? filteredFreelancers : filteredJobs;
    const isLoading = isHiringRole ? isLoadingFreelancers : isLoadingJobs;

    return (
        <View style={[styles.mainView, { backgroundColor: listBg }]}>
            <StatusBar barStyle="dark-content" backgroundColor={chromeBg} />
            <FlatList
                style={{ backgroundColor: listBg }}
                data={listData as any[]}
                keyExtractor={(item) => item._id || item.id}
                renderItem={({ item }) => {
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
                }}
                ListHeaderComponent={renderListHeader}
                contentContainerStyle={[styles.mainListContent, { paddingBottom: 80 + insets.bottom }]}
                showsVerticalScrollIndicator={false}
                onEndReached={() => {
                    if (!isHiringRole && jobsHasMore && !search && activeFilter === "All" && !showSavedOnly && !remoteOnly && !hourlyOnly) {
                        loadMoreJobs();
                    }
                }}
                onEndReachedThreshold={0.4}
                ListEmptyComponent={() => {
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
                            <Feather name={isHiringRole ? "users" : "briefcase"} size={48} color={colors.mutedForeground} />
                            <Text style={[styles.emptyResultsTitle, { color: colors.foreground }]}>
                                {isHiringRole ? "No Freelancers Found" : "No Jobs Found"}
                            </Text>
                            <Text style={[styles.emptyResultsCopy, { color: colors.mutedForeground }]}>
                                Try adjusting your search filters.
                            </Text>
                        </View>
                    );
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    mainView: { flex: 1 },
    mainListContent: { flexGrow: 1 },
    emptyResultsBox: { alignItems: "center", paddingTop: 80, gap: 12, paddingHorizontal: 40 },
    emptyResultsTitle: { fontSize: 18, fontWeight: "700" },
    emptyResultsCopy: { fontSize: 14, fontWeight: "400", textAlign: "center" },
});
