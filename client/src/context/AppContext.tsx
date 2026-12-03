import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { isNetworkError, apiClient, uploadImage } from "@/utils/apiClient";
import { hapticLight } from "@/utils/haptics";
import database from '@react-native-firebase/database';
import { syncFirebaseAuthWithBackend, signOutFirebase } from '@/services/firebaseAuthBridge';
import { toast } from "@/components/AppFeedback";
import { IStatus, IStatusViewer } from "@/navigation/types";




export type UserRole = "freelancer" | "requester" | "hiring" | null;

/** In-memory guard so a stale GET /profile/me cannot trap users in setup after Finish. */
const locallyCompleteUserIds = new Set<string>();

export const profileCompleteStorageKey = (userId: string) => `profile_complete_${userId}`;

/** Normalize API/Mongo values so navigation can leave profile setup reliably. */
export function userHasCompletedProfile(user: User | null | undefined): boolean {
    if (!user) return false;
    if (user._id && locallyCompleteUserIds.has(String(user._id))) {
        return true;
    }
    const v = user.isProfileComplete as unknown;
    return v === true || v === 1 || v === "true";
}

async function readLocalProfileComplete(userId: string): Promise<boolean> {
    try {
        const v = await AsyncStorage.getItem(profileCompleteStorageKey(userId));
        return v === "true";
    } catch {
        return false;
    }
}

async function persistLocalProfileComplete(userId: string): Promise<void> {
    locallyCompleteUserIds.add(String(userId));
    try {
        await AsyncStorage.setItem(profileCompleteStorageKey(userId), "true");
    } catch {
        // Non-fatal — in-memory set still protects this session
    }
}

async function clearLocalProfileComplete(userId: string): Promise<void> {
    locallyCompleteUserIds.delete(String(userId));
    try {
        await AsyncStorage.removeItem(profileCompleteStorageKey(userId));
    } catch {
        // ignore
    }
}

function withProfileCompleteFlag(user: User, forceComplete = false): User {
    return {
        ...user,
        isProfileComplete: forceComplete || userHasCompletedProfile(user),
    };
}

export interface User {
    _id: string; // Backend uses _id
    name: string;
    email: string;
    /** false = new account not verified yet; undefined = account created before verification existed */
    emailVerified?: boolean;
    username?: string;
    phone?: string;
    role: UserRole;
    avatar?: string;
    profilePic?: string;
    bio?: string;
    tagline?: string;
    location?: string;
    referralCode?: string;
    referralCount?: number;
    rewardsEarned?: number;
    perks?: {
        premiumChatUnlocks?: number;
        freeJobBoosts?: number;
    };
    notificationPrefs?: {
        jobAlerts?: boolean;
        messages?: boolean;
        activity?: boolean;
    };
    isVerified?: boolean;
    createdAt?: string;
    companyName?: string;
    companyWebsite?: string;
    industry?: string;
    skills?: string[];
    services?: string[];
    education?: {
        institution: string;
        degree: string;
        startYear: string;
        endYear: string;
    }[];
    experience?: {
        company: string;
        role: string;
        startYear: string;
        endYear: string;
        description: string;
    }[];
    rating?: number;
    projectsCompleted?: number;
    earnings?: number;
    followers?: number;
    following?: number;
    isSubscribed?: boolean;
    chatUnlockCount?: number;
    subscription?: {
        plan?: "basic" | "monthly" | "quarterly" | "annually";
        status?: "none" | "created" | "authenticated" | "active" | "pending" | "halted" | "cancelled" | "completed" | "expired" | "failed";
        razorpayCustomerId?: string;
        razorpaySubscriptionId?: string;
        currentPeriodStart?: string;
        currentPeriodEnd?: string;
        chatConversationLimit?: number;
        lastPaymentAt?: string;
        cancelledAt?: string;
        failureReason?: string;
        adminApprovalStatus?: "none" | "pending" | "approved" | "rejected";
    };
    isProfileComplete?: boolean;
    hourlyRate?: number;
    projectRate?: number;
    portfolioItems?: { title?: string; imageUrl?: string; images?: string[]; description?: string; link?: string }[];
    freelancerReviews?: { clientName: string; rating: number; comment?: string; createdAt?: string }[];
    isAvailableForHire?: boolean;
    /** External portfolio site (Behance, personal site, etc.) */
    portfolioUrl?: string;
    resumeUrl?: string;
    resumePublicId?: string;
    resumeFileName?: string;
    savedJobs?: string[];
    savedPosts?: string[];
    /** Full-width banner / cover photo URL */
    coverPhoto?: string;
    /** Social links displayed on the public profile (max 5) */
    socialLinks?: { platform: string; url: string }[];
}

export interface Job {
    _id: string;
    id?: string;
    title: string;
    budget: string;
    budgetType: "fixed" | "hourly";
    location: string;
    deadline?: string;
    deadlineLabel?: string;
    description: string;
    skills?: string[];
    clientId?: string;
    clientName: string;
    clientAvatar?: string;
    clientRating: number;
    category: string;
    postedAt: string;
    applicants: number;
    isRemote: boolean;
    status?: "open" | "pending" | "closed";
}

export interface Comment {
    _id: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    text: string;
    likes: string[];
    replies: Reply[];
    createdAt: string;
}

export interface Reply {
    _id: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    text: string;
    createdAt: string;
}

export interface Post {
    _id: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    userRole: "freelancer" | "requester" | "hiring";
    type?: "social" | "portfolio" | "marketing";
    title?: string;
    whatsappNumber?: string;
    whatsappMessage?: string;
    externalLink?: string;
    ctaWhatsAppLabel?: string;
    ctaLinkLabel?: string;
    isActive?: boolean;
    imageUrl?: string;
    imageWidth?: number;
    imageHeight?: number;
    editedAt?: string;
    caption: string;
    tags: string[];
    likes: string[];          // Array of userIds
    likedByMe: boolean;       // Computed on load: does current user's id appear in likes[]?
    /** Present when GET /posts is called as a freelancer: whether you follow this post's author. */
    isFollowingAuthor?: boolean;
    savedByMe?: boolean;
    comments: Comment[];
    createdAt: string;
}

// Conversation type kept for any legacy code that may reference it
export interface Conversation {
    _id: string;
    participants: any[];
    lastMessage: string;
    lastMessageTime: string;
    isLocked: boolean;
    updatedAt: string;
    unreadCount?: number;
}

export interface BlockedUser {
    _id: string;
    name: string;
    avatar?: string;
    profilePic?: string;
    role?: UserRole;
    tagline?: string;
}

export interface ReferralHistoryItem {
    _id: string;
    user: { _id: string; name: string; avatar?: string; role?: string; joinedAt?: string } | null;
    status: 'signed_up' | 'milestone_completed' | 'rewarded' | 'rejected';
    milestones: {
        profileCompleted?: { done: boolean; at?: string };
        firstJobPosted?: { done: boolean; at?: string };
        firstJobApplied?: { done: boolean; at?: string };
        firstHire?: { done: boolean; at?: string };
    };
    rewardGiven: boolean;
    rewardAmount: number;
    rewardPerk?: string;
    createdAt: string;
}

export interface ReferralSummary {
    referralCode: string;
    referralCount: number;
    rewardsEarned: number;
    perks: { premiumChatUnlocks: number; freeJobBoosts: number };
    referredBy?: string | null;
    history: ReferralHistoryItem[];
}

export interface AppNotification {
    _id: string;
    type: string;
    title: string;
    body: string;
    data?: Record<string, any>;
    read: boolean;
    createdAt: string;
}

interface AppContextType {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    isFirstLaunch: boolean;
    jobs: Job[];
    posts: Post[];
    /** True while the feed has no data yet and the first fetch (or refresh) is in progress */
    postsInitialLoading: boolean;
    /** Set when the latest feed fetch failed (cleared on success). */
    postsLoadError: string | null;
    signIn: (emailOrPhone: string, password: string) => Promise<void>;
    /** Creates the account; returns the email that must be verified before the user is logged in. */
    signUp: (name: string, email: string, password: string, role: UserRole, referredByCode?: string) => Promise<{ email: string; emailSent?: boolean }>;
    /** Confirms the email with the 6-digit code and logs the user in. */
    verifyEmail: (email: string, otp: string) => Promise<void>;
    resendVerification: (email: string) => Promise<void>;
    /** Logged-in users whose email isn't verified yet ask for a code. */
    sendVerification: () => Promise<{ email: string }>;
    signOut: () => Promise<void>;
    fetchPosts: (userId?: string, options?: { refresh?: boolean }) => Promise<void>;
    loadMorePosts: () => Promise<void>;
    postsHasMore: boolean;
    toggleLike: (postId: string) => Promise<void>;
    addPost: (post: Partial<Post>) => Promise<void>;
    editPost: (postId: string, changes: { caption: string; tags: string[] }) => Promise<void>;
    updateProfile: (profileData: Partial<User>) => Promise<User>;
    markProfileComplete: () => void;
    revertProfileCompletion: () => void;
    /** Re-fetch the logged-in user from the API (same shape as app launch). Use after refresh or when opening Profile. */
    refreshCurrentUser: () => Promise<void>;
    fetchJobs: (options?: { refresh?: boolean }) => Promise<void>;
    loadMoreJobs: () => Promise<void>;
    jobsHasMore: boolean;
    addJob: (jobData: any) => Promise<void>;
    fetchJobById: (jobId: string) => Promise<Job | null>;
    closeJob: (jobId: string) => Promise<void>;
    fetchJobsByIds: (jobIds: string[]) => Promise<Job[]>;
    forgotPassword: (emailOrPhone: string) => Promise<void>;
    verifyOTP: (email: string, otp: string) => Promise<void>;
    resetPassword: (emailOrPhone: string, otp: string, password: string) => Promise<void>;
    applyToJob: (jobId: string, coverLetter: string, proposal?: { bidAmount?: number; deliveryDays?: number }) => Promise<void>;
    fetchApplicants: (jobId: string) => Promise<any[]>;
    updateApplicationStatus: (applicationId: string, status: string, reason?: string) => Promise<void>;
    searchFreelancers: (query?: string, category?: string) => Promise<any[]>;
    searchJobs: (query?: string, category?: string) => Promise<Job[]>;
    fetchMyPostings: (before?: string) => Promise<Job[]>;
    fetchMyAppliedJobs: (before?: string) => Promise<Job[]>;
    fetchMyHires: () => Promise<any[]>;
    savedJobIds: string[];
    savedPostIds: string[];
    appliedJobIds: string[];
    toggleSaveJob: (jobId: string) => Promise<void>;
    toggleSavePost: (postId: string) => Promise<void>;
    fetchSavedPosts: () => Promise<Post[]>;
    fetchComments: (postId: string, page?: { limit: number; before?: string }) => Promise<{ comments: Comment[]; postOwnerId: string; hasMore?: boolean; nextCursor?: string | null }>;
    addComment: (postId: string, text: string) => Promise<Comment>;
    addReply: (postId: string, commentId: string, text: string) => Promise<Reply>;
    deletePost: (postId: string) => Promise<void>;
    fetchAllUsers: (search?: string, cursor?: string) => Promise<{ items: any[]; nextCursor: string | null; hasMore: boolean }>;
    statuses: IStatus[];
    blockedUserIds: string[];
    fetchBlockedUsers: () => Promise<BlockedUser[]>;
    blockUser: (userId: string, reason?: string) => Promise<void>;
    unblockUser: (userId: string) => Promise<void>;
    fetchReferralSummary: () => Promise<ReferralSummary>;
    applyReferralCode: (code: string) => Promise<void>;
    fetchNotifications: (before?: string | null) => Promise<{ items: AppNotification[]; unreadCount: number; hasMore?: boolean; nextCursor?: string | null }>;
    markNotificationRead: (id: string) => Promise<void>;
    markAllNotificationsRead: () => Promise<void>;
    notificationUnreadCount: number;
    refreshNotificationCount: () => Promise<number>;
    addStatus: (imageUri: string, caption?: string, tags?: string[]) => Promise<void>;
    loadStatuses: () => Promise<void>;
    /**
     * Mark a status as viewed.
     * If `viewer` is supplied (and is NOT the status owner), the viewer is recorded
     * in the status's `viewers` list so the owner can see who watched.
     */
    markStatusViewed: (
        statusId: string,
        viewer?: { userId: string; userName: string; userAvatar?: string }
    ) => void;
    toggleStatusLike: (statusId: string) => Promise<void>;

}



const AppContext = createContext<AppContextType | null>(null);

// Module-level constants — kept only for the auth storage key (status storage moved to DB).
const AUTH_TOKEN_KEY = "skill_link_token";
/** Minimum splash visibility so auth restore does not flash Login before Main. */
const SPLASH_MIN_MS = 1500;

export function AppProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [splashMinElapsed, setSplashMinElapsed] = useState(false);
    const [isFirstLaunch, setIsFirstLaunch] = useState(false);
    const [jobs, setJobs] = useState<Job[]>([]);
    const [posts, setPosts] = useState<Post[]>([]);
    const [statuses, setStatuses] = useState<IStatus[]>([]);
    const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
    const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
    const [savedPostIds, setSavedPostIds] = useState<string[]>([]);
    const [appliedJobIds, setAppliedJobIds] = useState<string[]>([]);
    const [postsLoadError, setPostsLoadError] = useState<string | null>(null);
    const [postsHasMore, setPostsHasMore] = useState(false);
    const [postsLoading, setPostsLoading] = useState(false);
    const [postsLoadedOnce, setPostsLoadedOnce] = useState(false);
    const [jobsHasMore, setJobsHasMore] = useState(false);
    const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);
    const postsCursorRef = useRef<string | null>(null);
    const jobsCursorRef = useRef<string | null>(null);

    // presenceRef holds the RTDB connected listener so we can detach on sign-out
    const presenceRef = useRef<any>(null);

    useEffect(() => {
        const splashTimer = setTimeout(() => setSplashMinElapsed(true), SPLASH_MIN_MS);
        loadUser();
        loadSavedJobs();
        return () => clearTimeout(splashTimer);
    }, []);

    // Load statuses independently so the story bar appears quickly
    // even if /profile/me is slow. No cleanup interval needed —
    // MongoDB's TTL index handles expiry server-side.
    useEffect(() => {
        loadStatuses();
    }, []);


    const loadSavedJobs = async () => {
        try {
            const saved = await AsyncStorage.getItem("saved_job_ids");
            if (saved) {
                setSavedJobIds(JSON.parse(saved));
            }
        } catch (e) {
            console.error("Load Saved Jobs Error:", e);
        }
    };

    const toggleSaveJob = async (jobId: string) => {
        const isCurrentlySaved = savedJobIds.includes(jobId);
        const newList = isCurrentlySaved 
            ? savedJobIds.filter(id => id !== jobId) 
            : [...savedJobIds, jobId];
        
        // Optimistic update
        setSavedJobIds(newList);
        const prevJobList = savedJobIds;
        
        try {
            await updateProfile({ savedJobs: newList });
            hapticLight();
        } catch (error) {
            // Revert on failure
            setSavedJobIds(prevJobList);
            toast.error("Couldn't update saved jobs. Try again.");
        }
    };

    const toggleSavePost = async (postId: string) => {
        if (!postId) return;
        const isCurrentlySaved = savedPostIds.includes(postId);
        const newList = isCurrentlySaved
            ? savedPostIds.filter((id) => id !== postId)
            : [...savedPostIds, postId];
        const prevList = savedPostIds;

        setSavedPostIds(newList);
        setPosts((prev) =>
            prev.map((p) =>
                p._id === postId ? { ...p, savedByMe: !isCurrentlySaved } : p
            )
        );

        try {
            await updateProfile({ savedPosts: newList });
            setUser((u) => (u ? { ...u, savedPosts: newList } : u));
            hapticLight();
        } catch {
            setSavedPostIds(prevList);
            setPosts((prev) =>
                prev.map((p) =>
                    p._id === postId ? { ...p, savedByMe: isCurrentlySaved } : p
                )
            );
            toast.error("Couldn't update saved posts. Try again.");
        }
    };

    const refreshCurrentUser = useCallback(async () => {
        try {
            const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);

            if (!token) return;
            const userData = await apiClient("/profile/me");
            const localComplete = userData._id
                ? await readLocalProfileComplete(String(userData._id))
                : false;
            if (localComplete && userData._id) {
                locallyCompleteUserIds.add(String(userData._id));
            }
            setUser((prev) => {
                const next = withProfileCompleteFlag(userData as User, localComplete);
                if (prev?.isProfileComplete || localComplete) next.isProfileComplete = true;
                return next;
            });
            if (userData.savedJobs) {
                setSavedJobIds(userData.savedJobs.map((id: any) => String(id)));
            }
            if (userData.savedPosts) {
                setSavedPostIds(userData.savedPosts.map((id: any) => String(id)));
            }
        } catch (e) {
            console.warn("refreshCurrentUser:", e);
        }
    }, []);

    const loadUser = async () => {
        try {
            const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
            if (token) {
                const userData = await apiClient("/profile/me");
                const localComplete = userData._id
                    ? await readLocalProfileComplete(String(userData._id))
                    : false;
                if (localComplete && userData._id) {
                    locallyCompleteUserIds.add(String(userData._id));
                }
                setUser((prev) => {
                    const next = withProfileCompleteFlag(userData as User, localComplete);
                    if (prev?.isProfileComplete || localComplete) next.isProfileComplete = true;
                    return next;
                });
                if (userData.savedJobs) {
                    setSavedJobIds(userData.savedJobs.map((id: any) => String(id)));
                }
                if (userData.savedPosts) {
                    setSavedPostIds(userData.savedPosts.map((id: any) => String(id)));
                }
                setPostsLoadedOnce(false);
                setPostsLoading(true);
                // Warm app data after splash — do not block navigation on feed/jobs fetches
                void syncFirebaseAuthWithBackend();
                void fetchBlockedUsers().then(() =>
                    Promise.all([
                        fetchPosts(userData._id),
                        fetchJobs(),
                        fetchMyAppliedJobs(),
                        refreshNotificationCount(),
                    ])
                );
            } else {
                // If no token, check if this is the first launch ever
                const seenOnboarding = await AsyncStorage.getItem('seen_onboarding');
                setIsFirstLaunch(!seenOnboarding);
            }
        } catch (e) {
            console.log("Failed to load user:", e);
            await signOut();
        } finally {
            setIsLoading(false);
        }
    };

    // Enrich posts with likedByMe flag based on current userId
    const enrichPosts = (
        rawPosts: any[],
        currentUserId?: string,
        savedIds?: string[]
    ): Post[] => {
        const savedSet = new Set((savedIds || []).map(String));
        return rawPosts.map((p) => {
            const id = String(p._id ?? p.id ?? "");
            const savedByMe =
                savedSet.has(id) || Boolean(p.savedByMe);
            return {
                ...p,
                likes: Array.isArray(p.likes) ? p.likes : [],
                likedByMe: currentUserId
                    ? Array.isArray(p.likes)
                        ? p.likes.some((lid: string) => lid.toString() === currentUserId)
                        : false
                    : false,
                savedByMe,
            };
        });
    };

    const fetchPosts = async (userId?: string, options?: { refresh?: boolean }) => {
        const refresh = options?.refresh !== false;
        let showFeedLoading = false;
        setPosts((prev) => {
            showFeedLoading = refresh || prev.length === 0;
            return prev;
        });
        if (showFeedLoading) {
            setPostsLoading(true);
        }
        try {
            if (refresh) {
                postsCursorRef.current = null;
            }
            const params = new URLSearchParams({ limit: '20' });
            if (postsCursorRef.current) {
                params.set('cursor', postsCursorRef.current);
            }
            const data = await apiClient(`/posts?${params.toString()}`);
            const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
            const uid = userId || user?._id;
            const filtered = blockedUserIds.length
                ? items.filter((p: any) => !blockedUserIds.includes(String(p.userId)))
                : items;
            const enriched = enrichPosts(filtered, uid, savedPostIds);

            postsCursorRef.current = data?.nextCursor ?? null;
            setPostsHasMore(!!data?.hasMore && !!data?.nextCursor);
            setPostsLoadError(null);

            setPosts(prev => {
                const unique = new Map<string, Post>();
                if (!refresh) {
                    prev.forEach(p => unique.set(p._id, p));
                }
                enriched.forEach(p => unique.set(p._id, p));
                return Array.from(unique.values());
            });
        } catch (error) {
            console.error("Fetch Posts Error:", error);
            setPostsLoadError("Could not load the community feed. Pull down to try again.");
        } finally {
            if (showFeedLoading) {
                setPostsLoading(false);
                setPostsLoadedOnce(true);
            }
        }
    };

    const loadMorePosts = async () => {
        if (!postsHasMore || !postsCursorRef.current) return;
        await fetchPosts(user?._id, { refresh: false });
    };

    const fetchSavedPosts = async (): Promise<Post[]> => {
        try {
            const data = await apiClient("/posts/saved");
            const items = Array.isArray(data?.items) ? data.items : [];
            const uid = user?._id;
            return enrichPosts(items, uid, savedPostIds);
        } catch (error) {
            console.error("Fetch Saved Posts Error:", error);
            throw error;
        }
    };

    const fetchBlockedUsers = async (): Promise<BlockedUser[]> => {
        const users = await apiClient('/users/blocked');
        const ids = Array.isArray(users) ? users.map((u: any) => String(u._id)) : [];
        setBlockedUserIds(ids);
        return users;
    };

    const removeBlockedContent = (blockedUserId: string) => {
        setPosts(prev => prev.filter((p) => String(p.userId) !== String(blockedUserId)));
        setJobs(prev => prev.filter((j) => String(j.clientId || '') !== String(blockedUserId)));
    };

    const blockUser = async (userId: string, reason?: string) => {
        await apiClient(`/users/block/${userId}`, {
            method: 'POST',
            body: { reason },
        });
        setBlockedUserIds(prev => (prev.includes(userId) ? prev : [...prev, userId]));
        removeBlockedContent(userId);
    };

    const unblockUser = async (userId: string) => {
        await apiClient(`/users/block/${userId}`, { method: 'DELETE' });
        setBlockedUserIds(prev => prev.filter((id) => id !== userId));
    };


    const fetchJobs = async (options?: { refresh?: boolean }) => {
        try {
            const refresh = options?.refresh !== false;
            if (refresh) {
                jobsCursorRef.current = null;
            }
            const params = new URLSearchParams({ limit: '20' });
            if (jobsCursorRef.current) {
                params.set('cursor', jobsCursorRef.current);
            }
            const data = await apiClient(`/jobs?${params.toString()}`);
            const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
            const filtered = blockedUserIds.length
                ? items.filter((j: any) => !blockedUserIds.includes(String(j.clientId || '')))
                : items;

            jobsCursorRef.current = data?.nextCursor ?? null;
            setJobsHasMore(!!data?.hasMore && !!data?.nextCursor);

            setJobs(prev => {
                const unique = new Map<string, Job>();
                if (!refresh) {
                    prev.forEach(j => unique.set(j._id || j.id || '', j));
                }
                filtered.forEach((j: any) => unique.set(j._id || j.id, j));
                return Array.from(unique.values());
            });
        } catch (error) {
            console.error("Fetch Jobs Error:", error);
        }
    };

    const loadMoreJobs = async () => {
        if (!jobsHasMore || !jobsCursorRef.current) return;
        await fetchJobs({ refresh: false });
    };



    /** Same canonical user shape as cold start — login/signup responses may omit nested profile fields. */
    const hydrateUserAfterAuth = async (
        fallback: User | (User & { token?: string; firebaseToken?: string })
    ) => {
        const id = fallback._id;
        const firebaseToken = (fallback as { firebaseToken?: string }).firebaseToken;
        try {
            const userData = await apiClient("/profile/me");
            const localComplete = userData._id
                ? await readLocalProfileComplete(String(userData._id))
                : false;
            if (localComplete && userData._id) {
                locallyCompleteUserIds.add(String(userData._id));
            }
            // Use functional updater so a concurrent markProfileComplete() or updateProfile()
            // that already set isProfileComplete:true is never overwritten by this GET response.
            setUser((prev) => {
                const next = withProfileCompleteFlag(userData as User, localComplete);
                if (prev?.isProfileComplete || localComplete) next.isProfileComplete = true;
                return next;
            });
            if (userData.savedJobs) {
                setSavedJobIds(userData.savedJobs.map((id: any) => String(id)));
            }
            if (userData.savedPosts) {
                setSavedPostIds(userData.savedPosts.map((id: any) => String(id)));
            }
            await fetchBlockedUsers();
            fetchPosts(userData._id);
        } catch {
            const { token: _t, firebaseToken: _ft, ...rest } = fallback as User & {
                token?: string;
                firebaseToken?: string;
            };
            setUser((prev) => {
                const next = withProfileCompleteFlag(rest as User);
                if (prev?.isProfileComplete) next.isProfileComplete = true;
                return next;
            });
            fetchPosts(id);
        }
        await syncFirebaseAuthWithBackend(firebaseToken);
        fetchJobs();
        loadStatuses();
    };


    const signIn = async (emailOrPhone: string, password: string) => {
        try {
            const data = await apiClient("/auth/login", {
                method: "POST",
                body: { emailOrPhone, password },
            });

            await AsyncStorage.setItem(AUTH_TOKEN_KEY, data.token);
            await hydrateUserAfterAuth(data);

        } catch (error) {
            throw error;
        }
    };

    const signUp = async (name: string, email: string, password: string, role: UserRole, referredByCode?: string) => {
        try {
            const data = await apiClient("/auth/signup", {
                method: "POST",
                body: { name, email, password, role, referredByCode },
            });
            // New accounts verify their email before getting a login token
            if (data?.token) {
                await AsyncStorage.setItem(AUTH_TOKEN_KEY, data.token);
                await hydrateUserAfterAuth(data);
            }
            return { email: data?.email || email.trim().toLowerCase(), emailSent: data?.emailSent };

        } catch (error) {
            throw error;
        }
    };

    const markProfileComplete = useCallback(() => {
        setUser((prev) => {
            if (prev?._id) {
                void persistLocalProfileComplete(String(prev._id));
            }
            return prev ? { ...prev, isProfileComplete: true } : prev;
        });
    }, []);

    const revertProfileCompletion = useCallback(() => {
        setUser((prev) => {
            if (prev?._id) {
                void clearLocalProfileComplete(String(prev._id));
            }
            return prev ? { ...prev, isProfileComplete: false } : prev;
        });
    }, []);

    const updateProfile = async (profileData: Partial<User>) => {
        try {
            const markingComplete = profileData.isProfileComplete === true;
            const updatedUser = await apiClient("/profile", {
                method: "PUT",
                body: profileData,
            });
            if (markingComplete && updatedUser._id) {
                await persistLocalProfileComplete(String(updatedUser._id));
            }
            // Merge into previous state with a functional updater so that a concurrent
            // GET /profile/me (fired in the background at login) cannot race in and
            // overwrite isProfileComplete:true with the old server value.
            let merged: User;
            setUser((prev) => {
                merged = withProfileCompleteFlag(updatedUser as User, markingComplete);
                if (prev?.isProfileComplete || markingComplete) merged.isProfileComplete = true;
                return merged;
            });
            return merged!;
        } catch (error) {
            throw error;
        }
    };

    const signOut = async () => {
        // Clean up RTDB presence listener if set
        if (presenceRef.current) {
            database().ref('.info/connected').off('value', presenceRef.current);
            presenceRef.current = null;
        }
        await signOutFirebase();
        const userId = user?._id;
        if (userId) {
            await clearLocalProfileComplete(String(userId));
        }
        locallyCompleteUserIds.clear();
        await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
        setUser(null);
        setPosts([]);
        setPostsLoadedOnce(false);
        setPostsLoading(false);
        setPostsLoadError(null);
        setSavedPostIds([]);
        setBlockedUserIds([]);
        setStatuses([]);
        setNotificationUnreadCount(0);
    };


    const toggleLike = async (postId: string) => {
        // Optimistic update first
        setPosts(prev =>
            prev.map(p =>
                p._id === postId
                    ? {
                        ...p,
                        likedByMe: !p.likedByMe,
                        likes: p.likedByMe
                            ? p.likes.filter(id => id !== user?._id)
                            : [...p.likes, user?._id ?? ''],
                    }
                    : p
            )
        );

        try {
            await apiClient(`/posts/${postId}/like`, { method: "POST" });
        } catch (error) {
            // Revert on failure
            console.error("Toggle Like Error:", error);
            setPosts(prev =>
                prev.map(p =>
                    p._id === postId
                        ? {
                            ...p,
                            likedByMe: !p.likedByMe,
                            likes: p.likedByMe
                                ? p.likes.filter(id => id !== user?._id)
                                : [...p.likes, user?._id ?? ''],
                        }
                        : p
                )
            );
        }
    };

    const addPost = async (postData: Partial<Post>) => {
        try {
            const newPost = await apiClient("/posts", {
                method: "POST",
                body: postData,
            });
            const enriched = enrichPosts([newPost], user?._id);
            setPosts(prev => {
                // Check if post already exists locally (e.g. from a background refresh)
                if (prev.some(p => p._id === enriched[0]._id)) return prev;
                return [enriched[0], ...prev];
            });

        } catch (error) {
            throw error;
        }
    };

    const editPost = async (postId: string, changes: { caption: string; tags: string[] }) => {
        const updated = await apiClient(`/posts/${postId}`, { method: "PUT", body: changes });
        setPosts((prev) =>
            prev.map((p) => (p._id === postId ? { ...p, caption: updated.caption, tags: updated.tags, editedAt: updated.editedAt } : p))
        );
    };

    const addJob = async (jobData: any) => {
        try {
            const newJob = await apiClient("/jobs", {
                method: "POST",
                body: jobData,
            });
            setJobs(prev => {
                const jobId = newJob._id || newJob.id;
                if (prev.some(j => (j._id || j.id) === jobId)) return prev;
                return [newJob, ...prev];
            });
        } catch (error) {
            throw error;
        }
    };

    const fetchJobById = async (jobId: string): Promise<Job | null> => {
        try {
            const job = await apiClient(`/jobs/${jobId}`);
            if (job) {
                setJobs(prev => {
                    const id = job._id || job.id;
                    const idx = prev.findIndex(j => (j._id || j.id) === id);
                    if (idx >= 0) {
                        const next = [...prev];
                        next[idx] = job;
                        return next;
                    }
                    return [job, ...prev];
                });
            }
            return job;
        } catch (err: any) {
            // Connection problems bubble up so screens can offer Retry; a 404 just means "no such job"
            if (isNetworkError(err)) throw err;
            return null;
        }
    };

    const fetchJobsByIds = async (jobIds: string[]): Promise<Job[]> => {
        if (jobIds.length === 0) return [];
        const results = await Promise.all(
            jobIds.map(async (id) => {
                try {
                    return await apiClient(`/jobs/${id}`);
                } catch {
                    return null;
                }
            })
        );
        return results.filter(Boolean) as Job[];
    };

    const closeJob = async (jobId: string) => {
        const updated = await apiClient(`/jobs/${jobId}`, {
            method: "PUT",
            body: { status: "closed" },
        });
        setJobs(prev =>
            prev.map(j => ((j._id || j.id) === jobId ? { ...j, ...updated } : j))
        );
    };

    const forgotPassword = async (emailOrPhone: string) => {
        await apiClient("/auth/forgot-password", {
            method: "POST",
            body: { emailOrPhone },
        });
    };

    const verifyEmail = async (email: string, otp: string) => {
        const data = await apiClient("/auth/verify-email", { method: "POST", body: { email, otp } });
        if (user?._id) {
            // Already logged in (older account verifying): just update the profile
            setUser((prev) => (prev ? { ...prev, emailVerified: true } : prev));
            return;
        }
        await AsyncStorage.setItem(AUTH_TOKEN_KEY, data.token);
        await hydrateUserAfterAuth(data);
    };

    const resendVerification = async (email: string) => {
        await apiClient("/auth/resend-verification", { method: "POST", body: { email } });
    };

    const sendVerification = async () => {
        const data = await apiClient("/auth/send-verification", { method: "POST" });
        if (data?.alreadyVerified) setUser((prev) => (prev ? { ...prev, emailVerified: true } : prev));
        return { email: data?.email || user?.email || "" };
    };

    const verifyOTP = async (email: string, otp: string) => {
        await apiClient("/auth/verify-otp", {
            method: "POST",
            body: { email, otp },
        });
    };

    const resetPassword = async (emailOrPhone: string, otp: string, password: string) => {
        await apiClient("/auth/reset-password", {
            method: "POST",
            body: { emailOrPhone, otp, password },
        });
    };

    // Fetch all users except self — for NewChat screen
    const fetchAllUsers = async (search?: string, cursor?: string) => {
        const params = new URLSearchParams({ limit: '30' });
        if (search?.trim()) params.set('search', search.trim());
        if (cursor) params.set('cursor', cursor);
        const data = await apiClient(`/users/all?${params.toString()}`);
        return {
            items: Array.isArray(data?.items) ? data.items : [],
            nextCursor: data?.nextCursor ?? null,
            hasMore: !!data?.hasMore,
        };
    };

    const applyToJob = async (jobId: string, coverLetter: string, proposal?: { bidAmount?: number; deliveryDays?: number }) => {
        try {
            await apiClient(`/jobs/${jobId}/apply`, {
                method: "POST",
                body: { coverLetter, ...proposal },
            });
            setAppliedJobIds(prev => [...prev, jobId]);
            toast.success("Job applied successfully!");
            fetchJobs();
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : "Could not apply to this job";
            toast.error(msg);
            throw error;
        }
    };

    const fetchApplicants = async (jobId: string) => {
        return await apiClient(`/jobs/${jobId}/applicants`);
    };

    const updateApplicationStatus = async (applicationId: string, status: string, reason?: string) => {
        await apiClient(`/jobs/applications/${applicationId}`, {
            method: "PUT",
            body: reason ? { status, reason } : { status },
        });
    };

    const searchFreelancers = async (search?: string, category?: string) => {
        const queryParams = new URLSearchParams();
        if (search) queryParams.append("search", search);
        if (category) queryParams.append("category", category);

        return await apiClient(`/users/freelancers?${queryParams.toString()}`);
    };

    const searchJobs = async (search?: string, category?: string) => {
        const queryParams = new URLSearchParams();
        if (search) queryParams.append("search", search);
        if (category) queryParams.append("category", category);

        const data = await apiClient(`/jobs?${queryParams.toString()}&limit=20`);
        const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
        jobsCursorRef.current = data?.nextCursor ?? null;
        setJobsHasMore(!!data?.hasMore && !!data?.nextCursor);
        setJobs(items);
        return items;
    };

    const MY_JOBS_PAGE = 20;
    const fetchMyPostings = async (before?: string) => {
        const qs = `limit=${MY_JOBS_PAGE}${before ? `&before=${encodeURIComponent(before)}` : ""}`;
        return await apiClient(`/jobs/my/postings?${qs}`);
    };

    const fetchMyAppliedJobs = async (before?: string) => {
        const qs = `limit=${MY_JOBS_PAGE}${before ? `&before=${encodeURIComponent(before)}` : ""}`;
        const results = await apiClient(`/jobs/my/applied?${qs}`);
        if (Array.isArray(results)) {
            const ids = results.map((j: any) => j._id || j.id);
            // Pages only add ids (older applications live on later pages)
            setAppliedJobIds((prev) => Array.from(new Set([...prev, ...ids])));
        }
        return results;
    };

    const fetchMyHires = async () => {
        return await apiClient('/jobs/my/hires');
    };

    // unlockChat is deprecated — kept as no-op for any remnant references
    const unlockChat = (_conversationId: string) => {};

    // ── Comment API Helpers ──────────────────────────────────────────────────

    const fetchComments = async (postId: string, page?: { limit: number; before?: string }) => {
        const qs = page ? `?limit=${page.limit}${page.before ? `&before=${page.before}` : ""}` : "";
        return await apiClient(`/posts/${postId}/comments${qs}`);
    };

    const addComment = async (postId: string, text: string): Promise<Comment> => {
        const newComment = await apiClient(`/posts/${postId}/comments`, {
            method: "POST",
            body: { text },
        });
        // Update comment count locally
        setPosts(prev =>
            prev.map(p =>
                p._id === postId
                    ? { ...p, comments: [...p.comments, newComment] }
                    : p
            )
        );
        return newComment;
    };

    const addReply = async (postId: string, commentId: string, text: string): Promise<Reply> => {
        const newReply = await apiClient(`/posts/${postId}/comments/${commentId}/reply`, {
            method: "POST",
            body: { text },
        });
        return newReply;
    };

    const deletePost = async (postId: string) => {
        try {
            await apiClient(`/posts/${postId}`, { method: "DELETE" });
            setPosts(prev => prev.filter(p => p._id !== postId));
        } catch (error) {
            console.error("Delete Post Error:", error);
            throw error;
        }
    };

    const fetchReferralSummary = async (): Promise<ReferralSummary> => {
        const data = await apiClient('/referrals/me');
        setUser((prev) =>
            prev
                ? {
                      ...prev,
                      referralCode: data.referralCode || prev.referralCode,
                      referralCount: data.referralCount,
                      rewardsEarned: data.rewardsEarned,
                      perks: data.perks,
                  }
                : prev
        );
        return data as ReferralSummary;
    };

    const applyReferralCode = async (code: string): Promise<void> => {
        const trimmed = (code || '').trim();
        if (!trimmed) throw new Error('Referral code is required.');
        await apiClient('/referrals/apply', {
            method: 'POST',
            body: { code: trimmed },
        });
        await refreshCurrentUser();
    };

    const fetchNotifications = async (before?: string | null) => {
        const data = await apiClient(before ? `/notifications?before=${encodeURIComponent(before)}` : '/notifications');
        const result = data as { items: AppNotification[]; unreadCount: number; hasMore?: boolean; nextCursor?: string | null };
        setNotificationUnreadCount(result.unreadCount ?? 0);
        return result;
    };

    const refreshNotificationCount = async () => {
        try {
            const data = await apiClient('/notifications?limit=1');
            const count = (data as { unreadCount: number }).unreadCount ?? 0;
            setNotificationUnreadCount(count);
            return count;
        } catch {
            return notificationUnreadCount;
        }
    };

    const markNotificationRead = async (id: string) => {
        await apiClient(`/notifications/${id}/read`, { method: 'POST' });
        setNotificationUnreadCount((prev) => Math.max(0, prev - 1));
    };

    const markAllNotificationsRead = async () => {
        await apiClient('/notifications/read-all', { method: 'POST' });
        setNotificationUnreadCount(0);
    };

    // ─────────────────────────────────────────────────────────────────────────
    // Status management — all backed by /api/statuses
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Fetch all active (non-expired) statuses from the backend.
     * Maps the API shape { _id, imageUrl, viewers, viewedByMe } to the
     * IStatus interface used throughout the app.
     */
    const loadStatuses = async () => {
        try {
            const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
            if (!token) return; // not logged in yet
            const data: any[] = await apiClient('/statuses');
            const mapped: IStatus[] = data.map(s => ({
                id:          s._id,
                userId:      String(s.userId),
                userName:    s.userName,
                userAvatar:  s.userAvatar,
                imageUri:    s.imageUrl,
                createdAt:   new Date(s.createdAt).getTime(),
                viewed:      s.viewedByMe ?? false,
                likedByMe:   s.likedByMe ?? false,
                likes:       s.likes ?? [],
                viewers:     (s.viewers ?? []).map((v: any) => ({
                    userId:     String(v.userId),
                    userName:   v.userName,
                    userAvatar: v.userAvatar,
                    viewedAt:   new Date(v.viewedAt).getTime(),
                    liked:      (s.likes || []).some((lid: any) => String(lid) === String(v.userId)),
                })),
                caption:     s.caption,
                tags:        s.tags,
            }));


            setStatuses(prev => {
                const unique = new Map();
                mapped.forEach(s => unique.set(s.id, s));
                return Array.from(unique.values());
            });

        } catch (e) {
            console.warn('[loadStatuses] error:', e);
            setStatuses([]);
        }
    };

    /**
     * Upload the image to Cloudinary via /api/upload, then create a status
     * document on the backend via POST /api/statuses.
     * Multiple statuses per day are allowed — the server does not restrict this.
     */
    const addStatus = async (imageUri: string, caption?: string, tags?: string[]) => {
        if (!user) throw new Error('You must be logged in to add a status.');
        try {
            let imageUrl: string;
            try {
                const uploadResult = await uploadImage(imageUri);
                imageUrl = uploadResult.url || uploadResult.imageUrl || uploadResult.secure_url;
            } catch (uploadErr: any) {
                const uploadMsg = String(uploadErr?.message || 'Image upload failed');
                throw new Error(uploadMsg);
            }
            if (!imageUrl) throw new Error('Image upload returned no URL.');

            const saved: any = await apiClient('/statuses', {
                method: 'POST',
                body: { imageUrl, caption, tags },
            });

            // Step 3: Prepend to local state immediately so the UI updates
            const newStatus: IStatus = {
                id:         saved._id,
                userId:     String(saved.userId),
                userName:   saved.userName,
                userAvatar: saved.userAvatar,
                imageUri:   saved.imageUrl,
                createdAt:  new Date(saved.createdAt).getTime(),
                viewed:     false,
                likedByMe:  false,
                likes:      [],
                viewers:    [],
                caption:    saved.caption || caption,
                tags:       saved.tags || tags,
            };


            setStatuses(prev => {
                if (prev.some(s => s.id === newStatus.id)) return prev;
                return [newStatus, ...prev];
            });

        } catch (e: any) {
            console.warn('[addStatus] error:', e);
            const msg = String(e?.message || '');
            if (msg.includes('upload') || msg.includes('Upload') || msg.includes('Cloudinary')) {
                throw new Error(msg);
            }
            if (msg === 'Network request failed') {
                throw new Error(
                    'Could not save your status. Check your internet connection and try again.'
                );
            }
            throw new Error(msg || 'Failed to add status. Please try again.');
        }
    };

    /**
     * Record the current user as a viewer of a status (fire-and-forget from UI).
     * Locally marks the status as viewed so the ring updates immediately.
     * If a viewer object is supplied, updates the local viewers list optimistically.
     */
    const markStatusViewed = (
        statusId: string,
        viewer?: { userId: string; userName: string; userAvatar?: string }
    ) => {
        // Optimistic local update so the ring colour changes instantly
        setStatuses(prev =>
            prev.map(s => {
                if (s.id !== statusId) return s;


                let updatedViewers = s.viewers ?? [];
                if (viewer && viewer.userId !== s.userId) {
                    const alreadyRecorded = updatedViewers.some(v => v.userId === viewer.userId);
                    if (!alreadyRecorded) {
                        const newViewer: IStatusViewer = {
                            ...viewer,
                            viewedAt: Date.now(),
                        };
                        updatedViewers = [newViewer, ...updatedViewers];
                    }
                }
                return { ...s, viewed: true, viewers: updatedViewers };
            })
        );

        // Persist to backend asynchronously — don't block the UI
        apiClient(`/statuses/${statusId}/view`, { method: 'POST' }).catch(
            e => console.warn('[markStatusViewed] API error:', e)
        );
    };

    /**
     * Toggles the heart (like) status for a story.
     * Uses optimistic UI to flip the heart instantly.
     */
    const toggleStatusLike = async (statusId: string) => {
        if (!user) return;

        // Optimistic update
        setStatuses(prev =>
            prev.map(s => {
                if (s.id !== statusId) return s;
                const isLiked = !s.likedByMe;
                const updatedLikes = isLiked
                    ? [...(s.likes || []), user._id]
                    : (s.likes || []).filter(id => id !== user._id);
                
                // If liking, also ensure seen is true
                return { ...s, likedByMe: isLiked, likes: updatedLikes, viewed: true };
            })
        );

        try {
            await apiClient(`/statuses/${statusId}/like`, { method: 'POST' });
        } catch (error) {
            console.error('[toggleStatusLike] API error:', error);
            // Revert state (simple toggle back)
            setStatuses(prev =>
                prev.map(s => (s.id === statusId ? { ...s, likedByMe: !s.likedByMe } : s))
            );
        }
    };








    // Functions are recreated every render; expose stable wrappers that call the latest version.
    // Screens then only re-render when the data they read changes, not on every provider render.
    const latestFns = useRef<any>({});
    latestFns.current = {
        verifyEmail,
        resendVerification,
        sendVerification,
        editPost,
        signIn,
        signUp,
        signOut,
        fetchPosts,
        loadMorePosts,
        fetchJobs,
        loadMoreJobs,
        addJob,
        fetchJobById,
        closeJob,
        fetchJobsByIds,
        forgotPassword,
        verifyOTP,
        resetPassword,
        applyToJob,
        fetchApplicants,
        updateApplicationStatus,
        searchFreelancers,
        searchJobs,
        fetchMyPostings,
        fetchMyAppliedJobs,
        fetchMyHires,
        toggleSaveJob,
        toggleSavePost,
        fetchSavedPosts,
        toggleLike,
        addPost,
        updateProfile,
        markProfileComplete,
        revertProfileCompletion,
        refreshCurrentUser,
        fetchComments,
        addComment,
        addReply,
        deletePost,
        fetchAllUsers,
        fetchBlockedUsers,
        blockUser,
        unblockUser,
        fetchReferralSummary,
        applyReferralCode,
        fetchNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        refreshNotificationCount,
        addStatus,
        loadStatuses,
        markStatusViewed,
        toggleStatusLike,
    };
    const stableFns = useMemo(() => {
        const out: Record<string, (...args: any[]) => any> = {};
        for (const key of Object.keys(latestFns.current)) {
            out[key] = (...args: any[]) => latestFns.current[key](...args);
        }
        return out as typeof latestFns.current;
    }, []);

    const contextValue = useMemo(
        () => ({
            ...stableFns,
        user,
        isAuthenticated: !!user,
        isLoading: isLoading || !splashMinElapsed,
        jobs,
        posts,
        postsInitialLoading: posts.length === 0 && (!postsLoadedOnce || postsLoading),
        postsLoadError,
        postsHasMore,
        jobsHasMore,
        savedJobIds,
        savedPostIds,
        appliedJobIds,
        statuses,
        blockedUserIds,
        notificationUnreadCount,
        isFirstLaunch,
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [stableFns, user, isLoading, splashMinElapsed, jobs, posts, postsLoadedOnce, postsLoading, postsLoadError, postsHasMore, jobsHasMore, savedJobIds, savedPostIds, appliedJobIds, statuses, blockedUserIds, notificationUnreadCount, isFirstLaunch]
    );

    return (
        <AppContext.Provider
            value={contextValue as AppContextType}



        >
            {children}
        </AppContext.Provider>
    );
}

export function useApp() {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error("useApp must be used within AppProvider");
    return ctx;
}
