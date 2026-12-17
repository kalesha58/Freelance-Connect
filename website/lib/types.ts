/** Shapes returned by the server's public endpoints (server/routes). */

export interface Job {
  _id: string;
  title: string;
  description?: string;
  budget?: string;
  budgetType?: "fixed" | "hourly";
  location?: string;
  isRemote?: boolean;
  deadline?: string;
  deadlineLabel?: string;
  skills?: string[];
  category?: string;
  clientId?: string;
  clientName?: string;
  clientAvatar?: string;
  postedAt?: string;
  applicants?: number;
  status?: "open" | "pending" | "closed";
}

export interface Post {
  _id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  userRole: "freelancer" | "hiring" | "requester";
  type?: "portfolio" | "social" | "marketing";
  imageUrl?: string;
  postImage?: string;
  caption?: string;
  title?: string;
  tags?: string[];
  likes?: string[];
  comments?: unknown[];
  commentsCount?: number;
  externalLink?: string;
  ctaLinkLabel?: string;
  createdAt?: string;
  editedAt?: string;
}

export interface Review {
  clientName: string;
  jobTitle?: string;
  rating: number;
  comment?: string;
  createdAt?: string;
}

export interface PublicUser {
  _id: string;
  name: string;
  username?: string;
  role: "freelancer" | "hiring" | "requester";
  avatar?: string;
  profilePic?: string;
  coverPhoto?: string;
  tagline?: string;
  bio?: string;
  location?: string;
  skills?: string[];
  services?: string[];
  hourlyRate?: number;
  projectRate?: number;
  rating?: number;
  projectsCompleted?: number;
  isAvailableForHire?: boolean;
  isVerified?: boolean;
  companyName?: string;
  companyWebsite?: string;
  industry?: string;
  education?: { institution?: string; degree?: string; startYear?: string; endYear?: string }[];
  experience?: { company?: string; role?: string; startYear?: string; endYear?: string; description?: string }[];
  portfolioUrl?: string;
  socialLinks?: { platform: string; url: string }[];
  portfolioItems?: { title?: string; imageUrl?: string; images?: string[]; description?: string; link?: string }[];
  followers?: number;
  following?: number;
  reviewsCount?: number;
  reviews?: Review[];
}

/** The signed-in user, from GET /api/auth/me (same object the app keeps in AppContext). */
export interface Me extends PublicUser {
  email: string;
  emailVerified?: boolean;
  isProfileComplete?: boolean;
  phone?: string;
  resumeUrl?: string;
  resumeFileName?: string;
  resumePublicId?: string;
  referralCode?: string;
  notificationPrefs?: { jobAlerts?: boolean; messages?: boolean; activity?: boolean };
  isAvailableForHire?: boolean;
  savedJobs?: string[];
  savedPosts?: string[];
}

export interface TimelineEvent {
  type: string;
  at: string;
}

export interface JobApplication {
  _id: string;
  jobId: string | Job;
  applicantId: string;
  applicantName?: string;
  applicantAvatar?: string;
  status: "pending" | "shortlisted" | "hired" | "rejected" | "withdrawn";
  coverLetter?: string;
  bidAmount?: number;
  deliveryDays?: number;
  workStatus?: "in_progress" | "completed";
  completedAt?: string;
  reviewedByClient?: boolean;
  reviewedByFreelancer?: boolean;
  declineReason?: string;
  createdAt: string;
  timeline?: TimelineEvent[];
}
