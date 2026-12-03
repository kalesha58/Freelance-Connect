export type MainTabParamList = {
    Feed: undefined;
    Jobs: undefined;
    CreateTab: undefined;
    MyJobs: undefined;
    Notifications: undefined;
};

export type RootStackParamList = {
    Splash: undefined;
    Onboarding: undefined;
    Login: undefined;
    Signup: { role?: 'freelancer' | 'hiring' | 'requester' };
    OTPVerification: { email: string; flow: 'signup' | 'forgot' | 'verify-email'; name?: string; role?: 'freelancer' | 'hiring' | 'requester'; password?: string };
    ForgotPassword: undefined;
    ResetPassword: { email: string; otp: string };
    Home: undefined;
    Main: undefined;
    ProfileSetup: undefined;
    Chat: {
        id?: string;
        conversationId?: string;
        participantId?: string;
        participantName?: string;
        participantAvatar?: string;
        jobId?: string;
        jobTitle?: string;
    };
    JobDetail: { id: string };
    /** With `job`, the screen opens in edit mode for that posting. */
    CreateJob: { job?: { _id: string; title: string; description?: string; budget: string; budgetType?: 'fixed' | 'hourly'; category: string; location: string; deadline?: string; deadlineLabel?: string; skills?: string[] } } | undefined;
    MyJobs: undefined;
    JobPreview: {
        title: string;
        description: string;
        budget: string;
        budgetType: string;
        deadline: string;
        category: string;
        location: string;
        isRemote: boolean;
        skills?: string[];
        deadlineLabel?: string;
    };
    Applicants: { jobId: string; jobTitle: string; initialFilter?: 'open' | 'shortlisted' | 'decided' | 'all' };
    HireConfirm: {
        applicationId: string;
        freelancerId: string;
        freelancerName?: string;
        freelancerAvatar?: string;
        freelancerTagline?: string;
        freelancerRating?: number;
        bidAmount?: number;
        deliveryDays?: number;
        jobTitle?: string;
    };
    /** applicationId: set when opened from a job applicant list, so views reach the applicant timeline. */
    FreelancerProfile: { id: string; applicationId?: string };
    Search: undefined;
    FilterModal: undefined;
    /** With `post`, edits that post's text */
    CreatePost: { post?: { _id: string; caption?: string; imageUrl?: string } } | undefined;
    SavedPosts: undefined;
    PostComments: { postId: string; postOwnerId: string; caption: string; userName: string; userAvatar?: string; likesCount: number };
    Settings: undefined;
    EditProfile: undefined;
    /** Freelancer network lists */
    FollowList: { mode: "following" | "followers" };
    Referral: undefined;
    Subscription: undefined;
    Ratings: undefined;
    ProfileViewers: undefined;
    PortfolioEditor: undefined;
    PaymentMethods: undefined;
    Security: undefined;
    Notifications: undefined;
    Help: undefined;
    Terms: undefined;
    Report: { targetId?: string; targetType?: 'user' | 'post' | 'job' | 'comment' | 'status'; targetName?: string } | undefined;
    NewChat: undefined;
    MessageSettings: undefined;
    SearchMessages: undefined;
    Messages: undefined;
    UserProfile: { userId: string };
    Profile: { userId?: string } | undefined;
    StatusViewer: { statuses: IStatus[]; initialIndex: number };
    CreateStatus: { imageUri: string };
    WebContent: { url: string; title?: string };
    PdfViewer: { url: string; publicId?: string; title?: string; fileName?: string };
};

export interface IStatusViewer {
    userId: string;
    userName: string;
    userAvatar?: string;
    viewedAt: number; // Unix timestamp in ms
    liked?: boolean;
}

export interface IStatus {
    id: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    imageUri: string;
    caption?: string;
    tags?: string[];
    createdAt: number; // Unix timestamp in ms
    viewed: boolean;
    likedByMe?: boolean;
    likes?: string[];
    /** List of users who have viewed this status, newest first */
    viewers?: IStatusViewer[];
}

