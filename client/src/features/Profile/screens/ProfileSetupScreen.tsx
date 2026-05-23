import React, { useEffect, useRef, useState, useCallback } from "react";
import {
    StyleSheet,
    View,
    Text,
    TouchableOpacity,
    TextInput,
    Platform,
    Dimensions,
    Image,
    ActivityIndicator,
    Alert,
    Keyboard,
    StatusBar,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { useApp, userHasCompletedProfile } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat/KeyboardAwareScrollViewCompat";
import CustomActionSheet from "@/components/CustomActionSheet";
import { OptionPickerSheet } from "@/components/OptionPickerSheet/OptionPickerSheet";
import { showAlert, toast } from "@/components/AppFeedback";
import { apiClient, uploadImage, uploadResume } from "@/utils/apiClient";
import { normalizeHttpUrl } from "@/utils/urlHelpers";
import { pick, types, isErrorWithCode, errorCodes } from "@react-native-documents/picker";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "@/navigation/types";
import { openPdfViewer } from "@/navigation/openPdfViewer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { resetToCommunityFeed } from "@/navigation/navigationRef";
import { Spacing } from "@/theme";
import {
    PROFILE_BIO_MIN_LENGTH,
    LOCATION_OPTIONS,
    INDUSTRY_OPTIONS,
    EDUCATION_DEGREE_OPTIONS,
    EDUCATION_YEAR_OPTIONS,
    EDUCATION_END_YEAR_OPTIONS,
    EXPERIENCE_ROLE_OPTIONS,
    resolveLocationPick,
    resolveIndustryPick,
    resolveDegreePick,
    resolveRolePick,
} from "@/constants/profileSetupOptions";

const PHONE_REGEX = /^[+]?[0-9\s-]{6,20}$/;

const { width } = Dimensions.get("window");
const USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/;
type UsernameCheckState = "idle" | "checking" | "available" | "taken" | "invalid" | "error";
type PhoneCheckState = "idle" | "checking" | "available" | "taken" | "invalid" | "error";

const PHONE_STEP = 0;

const FREELANCER_STEPS = [
    { title: "Personal Info", icon: "user" },
    { title: "Services", icon: "briefcase" },
    { title: "Education", icon: "book" },
    { title: "Experience", icon: "award" },
    { title: "Portfolio", icon: "link" },
];

const HIRING_STEPS = [
    { title: "Company Info", icon: "briefcase" },
    { title: "About", icon: "info" },
    { title: "Industry & Location", icon: "map-pin" },
];

export default function ProfileSetupScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const { user, updateProfile, markProfileComplete, revertProfileCompletion } = useApp();
    const profileSetupFinishedRef = useRef(false);
    const progressHydratedRef = useRef(false);
    const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const verifiedPhoneRef = useRef<string | null>(null);

    const [currentStep, setCurrentStep] = useState(0);
    const [bio, setBio] = useState(user?.bio || "");
    const [tagline, setTagline] = useState(user?.tagline || "");
    const [username, setUsername] = useState(user?.username || "");
    const [usernameState, setUsernameState] = useState<UsernameCheckState>(user?.username ? "available" : "idle");
    const [usernameMessage, setUsernameMessage] = useState("");
    const [services, setServices] = useState<string[]>(user?.services || []);
    const [newService, setNewService] = useState("");

    // Skills (freelancer)
    const [skills, setSkills] = useState<string[]>(user?.skills || []);
    const [newSkill, setNewSkill] = useState("");

    // Avatar / contact / rate
    const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatar || user?.profilePic || "");
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [phone, setPhone] = useState<string>(user?.phone || "");
    const [phoneState, setPhoneState] = useState<PhoneCheckState>(user?.phone ? "available" : "idle");
    const [phoneMessage, setPhoneMessage] = useState("");
    const [hourlyRate, setHourlyRate] = useState<string>(
        typeof user?.hourlyRate === 'number' && user.hourlyRate > 0 ? String(user.hourlyRate) : ""
    );
    const [projectRate, setProjectRate] = useState<string>(
        typeof user?.projectRate === 'number' && user.projectRate > 0 ? String(user.projectRate) : ""
    );

    // Hiring specific state
    const [companyName, setCompanyName] = useState(user?.companyName || "");
    const [companyWebsite, setCompanyWebsite] = useState(user?.companyWebsite || "");
    const [location, setLocation] = useState(user?.location || "");
    const [locationPick, setLocationPick] = useState(() => resolveLocationPick(user?.location || ""));
    const [industry, setIndustry] = useState(user?.industry || "");
    const [industryPick, setIndustryPick] = useState(() => resolveIndustryPick(user?.industry || ""));
    const [locationSheetVisible, setLocationSheetVisible] = useState(false);
    const [industrySheetVisible, setIndustrySheetVisible] = useState(false);

    // Education state
    const [education, setEducation] = useState(user?.education || []);
    const [eduInstitution, setEduInstitution] = useState("");
    const [eduDegree, setEduDegree] = useState("");
    const [eduDegreePick, setEduDegreePick] = useState("");
    const [eduStart, setEduStart] = useState("");
    const [eduEnd, setEduEnd] = useState("");
    const [degreeSheetVisible, setDegreeSheetVisible] = useState(false);
    const [startYearSheetVisible, setStartYearSheetVisible] = useState(false);
    const [endYearSheetVisible, setEndYearSheetVisible] = useState(false);

    // Experience state
    const [experience, setExperience] = useState(user?.experience || []);
    const [expCompany, setExpCompany] = useState("");
    const [expRole, setExpRole] = useState("");
    const [expRolePick, setExpRolePick] = useState("");
    const [expStart, setExpStart] = useState("");
    const [expEnd, setExpEnd] = useState("");
    const [expDesc, setExpDesc] = useState("");
    const [expRoleSheetVisible, setExpRoleSheetVisible] = useState(false);
    const [expStartYearSheetVisible, setExpStartYearSheetVisible] = useState(false);
    const [expEndYearSheetVisible, setExpEndYearSheetVisible] = useState(false);
    const [portfolioUrl, setPortfolioUrl] = useState((user as { portfolioUrl?: string })?.portfolioUrl || "");
    const [resumeUrl, setResumeUrl] = useState(user?.resumeUrl || "");
    const [resumePublicId, setResumePublicId] = useState(user?.resumePublicId || "");
    const [resumeFileName, setResumeFileName] = useState(user?.resumeFileName || "");
    const [isUploadingResume, setIsUploadingResume] = useState(false);
    const [workStatus, setWorkStatus] = useState<"none" | "freelance" | "company">("none");
    const [isSaving, setIsSaving] = useState(false);
    const [isVerifyingStep, setIsVerifyingStep] = useState(false);
    const [isAvatarSheetVisible, setIsAvatarSheetVisible] = useState(false);

    const statusBarInset =
        Platform.OS === "android"
            ? Math.max(insets.top, StatusBar.currentHeight ?? 0)
            : insets.top;

    useFocusEffect(
        useCallback(() => {
            StatusBar.setBarStyle("light-content");
            if (Platform.OS === "android") {
                StatusBar.setTranslucent(true);
                StatusBar.setBackgroundColor("transparent");
            }
        }, []),
    );

    const isHiring = user?.role === "hiring" || user?.role === "requester";
    const STEPS = isHiring ? HIRING_STEPS : FREELANCER_STEPS;
    const currentStepMeta = STEPS[currentStep];
    const currentUsernameLower = (user?.username || "").trim().toLowerCase();
    const currentUserPhone = (user?.phone || "").trim();
    const STORAGE_KEY = `PROFILE_SETUP_PROGRESS_${user?._id || "guest"}`;

    // Restore draft progress once on mount (cancelled if user advances before read completes).
    useEffect(() => {
        if (userHasCompletedProfile(user) || profileSetupFinishedRef.current) {
            return;
        }

        let cancelled = false;
        const loadProgress = async () => {
            if (progressHydratedRef.current) return;
            try {
                const saved = await AsyncStorage.getItem(STORAGE_KEY);
                if (cancelled || profileSetupFinishedRef.current || userHasCompletedProfile(user)) {
                    return;
                }
                progressHydratedRef.current = true;
                if (!saved) return;

                const data = JSON.parse(saved);
                // Never move the user backward — stale AsyncStorage can arrive after they've advanced.
                if (data.currentStep !== undefined) {
                    const savedStep = Number(data.currentStep);
                    if (Number.isFinite(savedStep)) {
                        setCurrentStep((prev) => Math.max(prev, savedStep));
                    }
                }
                if (data.bio) setBio(data.bio);
                if (data.tagline) setTagline(data.tagline);
                if (data.username) setUsername(data.username);
                if (data.services) setServices(data.services);
                if (data.skills) setSkills(data.skills);
                if (data.avatarUrl) setAvatarUrl(data.avatarUrl);
                if (data.phone) setPhone(data.phone);
                if (data.hourlyRate) setHourlyRate(data.hourlyRate);
                if (data.projectRate) setProjectRate(data.projectRate);
                if (data.companyName) setCompanyName(data.companyName);
                if (data.companyWebsite) setCompanyWebsite(data.companyWebsite);
                if (data.location) {
                    setLocation(data.location);
                    setLocationPick(resolveLocationPick(data.location));
                }
                if (data.industry) {
                    setIndustry(data.industry);
                    setIndustryPick(resolveIndustryPick(data.industry));
                }
                if (data.education) setEducation(data.education);
                if (data.experience) setExperience(data.experience);
                if (data.portfolioUrl) setPortfolioUrl(data.portfolioUrl);
                if (data.resumeUrl) setResumeUrl(data.resumeUrl);
                if (data.resumePublicId) setResumePublicId(data.resumePublicId);
                if (data.resumeFileName) setResumeFileName(data.resumeFileName);
                if (data.workStatus) setWorkStatus(data.workStatus);

                if (data.eduInstitution) setEduInstitution(data.eduInstitution);
                if (data.eduDegree) {
                    setEduDegree(data.eduDegree);
                    setEduDegreePick(resolveDegreePick(data.eduDegree));
                }
                if (data.eduStart) setEduStart(data.eduStart);
                if (data.eduEnd) setEduEnd(data.eduEnd);
                if (data.expCompany) setExpCompany(data.expCompany);
                if (data.expRole) {
                    setExpRole(data.expRole);
                    setExpRolePick(resolveRolePick(data.expRole));
                }
                if (data.expStart) setExpStart(data.expStart);
                if (data.expEnd) setExpEnd(data.expEnd);
                if (data.expDesc) setExpDesc(data.expDesc);
            } catch (e) {
                console.error("Failed to load profile setup progress", e);
            }
        };
        void loadProgress();
        return () => {
            cancelled = true;
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [STORAGE_KEY]);
    // NOTE: intentionally omitting user?.isProfileComplete from deps — that flag flipping
    // to true triggers this effect to re-run, which races with AsyncStorage.removeItem
    // and can load stale step data into the freshly-remounted ProfileSetup screen.

    // Save progress on state change
    useEffect(() => {
        if (profileSetupFinishedRef.current || userHasCompletedProfile(user)) {
            return;
        }
        const saveProgress = async () => {
            if (profileSetupFinishedRef.current || userHasCompletedProfile(user)) {
                return;
            }
            try {
                const data = {
                    currentStep,
                    bio,
                    tagline,
                    username,
                    services,
                    skills,
                    avatarUrl,
                    phone,
                    hourlyRate,
                    projectRate,
                    companyName,
                    companyWebsite,
                    location,
                    industry,
                    education,
                    experience,
                    portfolioUrl,
                    resumeUrl,
                    resumePublicId,
                    resumeFileName,
                    workStatus,
                    eduInstitution,
                    eduDegree,
                    eduStart,
                    eduEnd,
                    expCompany,
                    expRole,
                    expStart,
                    expEnd,
                    expDesc
                };
                await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            } catch (e) {
                console.error("Failed to save profile setup progress", e);
            }
        };

        // Debounce save to avoid excessive writes
        if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = setTimeout(() => {
            saveTimerRef.current = null;
            void saveProgress();
        }, 1000);
        return () => {
            if (saveTimerRef.current) {
                clearTimeout(saveTimerRef.current);
                saveTimerRef.current = null;
            }
        };
    }, [
        currentStep, bio, tagline, username, services, skills,
        avatarUrl, phone, hourlyRate, projectRate,
        companyName, companyWebsite, location, industry,
        education, experience, portfolioUrl, resumeUrl, resumePublicId, resumeFileName, workStatus,
        eduInstitution, eduDegree, eduStart, eduEnd,
        expCompany, expRole, expStart, expEnd, expDesc,
        // NOTE: user?.isProfileComplete deliberately excluded — the profileSetupFinishedRef
        // guard already prevents saves after completion, and including it here caused a
        // spurious 1-second-delayed write racing with removeItem on finish.
    ]);

    useEffect(() => {
        const trimmed = username.trim();
        if (!trimmed) {
            setUsernameState("idle");
            setUsernameMessage("Choose a username to continue.");
            return;
        }
        if (!USERNAME_REGEX.test(trimmed)) {
            setUsernameState("invalid");
            setUsernameMessage("Use 3-20 characters: letters, numbers, and underscores.");
            return;
        }
        if (trimmed.toLowerCase() === currentUsernameLower && currentUsernameLower) {
            setUsernameState("available");
            setUsernameMessage("Username looks good.");
            return;
        }

        let cancelled = false;
        setUsernameState("checking");
        setUsernameMessage("Checking availability...");
        const timer = setTimeout(async () => {
            try {
                const result = await apiClient(`/users/username-available?username=${encodeURIComponent(trimmed)}`);
                if (cancelled) return;
                if (result?.available) {
                    setUsernameState("available");
                    setUsernameMessage("Username is available.");
                } else {
                    setUsernameState("taken");
                    setUsernameMessage("Username is already taken.");
                }
            } catch (error: any) {
                if (cancelled) return;
                const message = String(error?.message || "");
                if (message.toLowerCase().includes("letters, numbers, and underscores")) {
                    setUsernameState("invalid");
                    setUsernameMessage(message);
                } else {
                    setUsernameState("error");
                    setUsernameMessage("Could not verify username. Please try again.");
                }
            }
        }, 450);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [username, currentUsernameLower]);

    useEffect(() => {
        if (currentUserPhone) {
            verifiedPhoneRef.current = currentUserPhone;
        }
    }, [currentUserPhone]);

    const addService = () => {
        if (newService.trim()) {
            setServices([...services, newService.trim()]);
            setNewService("");
        }
    };

    const removeService = (index: number) => {
        setServices(services.filter((_, i) => i !== index));
    };

    const addSkill = () => {
        const trimmed = newSkill.trim();
        if (!trimmed) return;
        if (skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
            setNewSkill("");
            return;
        }
        setSkills([...skills, trimmed]);
        setNewSkill("");
    };

    const removeSkill = (index: number) => {
        setSkills(skills.filter((_, i) => i !== index));
    };

    const pickAvatar = async (useCamera: boolean) => {
        const options: any = {
            mediaType: 'photo',
            quality: 0.6,
            maxWidth: 1000,
            maxHeight: 1000,
        };
        try {
            const result = useCamera ? await launchCamera(options) : await launchImageLibrary(options);
            if (result.didCancel || !result.assets || result.assets.length === 0) return;
            const imageUri = result.assets[0].uri;
            if (!imageUri) return;
            setIsUploadingAvatar(true);
            const uploadResult = await uploadImage(imageUri);
            const url = uploadResult.url || uploadResult.imageUrl || uploadResult.secure_url;
            if (!url) throw new Error('Upload returned no URL.');
            setAvatarUrl(url);
        } catch (error: any) {
            console.error('Avatar upload failed:', error);
            toast.error(error?.message || 'Could not upload that image. Please try again.');
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const handleAvatarTap = () => {
        if (isUploadingAvatar) return;
        setIsAvatarSheetVisible(true);
    };

    const avatarSheetActions = [
        { label: "Take Photo", icon: "camera", onPress: () => pickAvatar(true) },
        { label: "Choose from Library", icon: "image", onPress: () => pickAvatar(false) },
        ...(avatarUrl
            ? [{ label: "Remove Photo", icon: "trash-2", destructive: true, onPress: () => setAvatarUrl("") }]
            : []),
    ];

    const addEducation = () => {
        if (eduInstitution && eduDegree) {
            setEducation([...education, {
                institution: eduInstitution,
                degree: eduDegree,
                startYear: eduStart,
                endYear: eduEnd
            }]);
            setEduInstitution("");
            setEduDegree("");
            setEduDegreePick("");
            setEduStart("");
            setEduEnd("");
        }
    };

    const selectDegree = (option: string) => {
        setEduDegreePick(option);
        if (option === "Other") {
            setEduDegree("");
        } else {
            setEduDegree(option);
        }
    };

    const removeEducation = (index: number) => {
        setEducation(education.filter((_, i) => i !== index));
    };

    const addExperience = () => {
        if (expCompany && expRole) {
            setExperience([...experience, {
                company: expCompany,
                role: expRole,
                startYear: expStart,
                endYear: expEnd,
                description: expDesc
            }]);
            setExpCompany("");
            setExpRole("");
            setExpRolePick("");
            setExpStart("");
            setExpEnd("");
            setExpDesc("");
        }
    };

    const selectRole = (option: string) => {
        setExpRolePick(option);
        if (option === "Other") {
            setExpRole("");
        } else {
            setExpRole(option);
        }
    };

    const removeExperience = (index: number) => {
        setExperience(experience.filter((_, i) => i !== index));
    };

    const portfolioPreviewUrl = normalizeHttpUrl(portfolioUrl);

    const handlePreviewPortfolio = () => {
        if (!portfolioPreviewUrl) {
            toast.info("Enter a valid portfolio link first.");
            return;
        }
        navigation.navigate("WebContent", { url: portfolioPreviewUrl, title: "Portfolio preview" });
    };

    const handlePickResume = async () => {
        if (isUploadingResume || isSaving) return;
        try {
            const [file] = await pick({ type: [types.pdf], allowMultiSelection: false });
            if (!file?.uri) return;
            setIsUploadingResume(true);
            const result = await uploadResume(file.uri, file.name ?? undefined);
            setResumeUrl(result.url);
            setResumePublicId(result.public_id);
            setResumeFileName(result.fileName);
            toast.success("Resume uploaded.");
        } catch (err) {
            if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) {
                return;
            }
            showAlert({
                title: "Upload failed",
                message: String((err as Error)?.message || "Could not upload resume."),
            });
        } finally {
            setIsUploadingResume(false);
        }
    };

    const handleRemoveResume = () => {
        setResumeUrl("");
        setResumePublicId("");
        setResumeFileName("");
    };

    const handleViewResume = () => {
        if (!resumeUrl.trim()) {
            toast.info("Upload a resume first.");
            return;
        }
        openPdfViewer(navigation, {
            url: resumeUrl,
            fileName: resumeFileName || "resume.pdf",
            title: "Resume",
        });
    };

    const phoneValid = !phone.trim() || PHONE_REGEX.test(phone.trim());

    const isOptionalRateValid = (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) return true;
        const rateNum = Number(trimmed);
        return Number.isFinite(rateNum) && rateNum > 0;
    };

    const getOptionalRateError = (value: string, label: string) => {
        if (isOptionalRateValid(value)) return null;
        return `Enter a valid ${label} greater than 0, or leave it blank.`;
    };

    const resolvedUsername = () => username.trim() || (user?.username || "").trim();

    const isUsernameReady = () => {
        const trimmed = resolvedUsername();
        if (!trimmed) return false;
        if (!USERNAME_REGEX.test(trimmed)) return false;
        if (trimmed.toLowerCase() === currentUsernameLower && currentUsernameLower) {
            return true;
        }
        return usernameState === "available";
    };

    const handlePhoneChange = (value: string) => {
        setPhone(value);
        if (phoneState !== "idle") {
            setPhoneState("idle");
            setPhoneMessage("");
        }
        const trimmed = value.trim();
        if (verifiedPhoneRef.current && trimmed !== verifiedPhoneRef.current) {
            verifiedPhoneRef.current = null;
        }
    };

    const verifyPhoneBeforeProceed = async (): Promise<string | null> => {
        const trimmed = phone.trim();
        if (!trimmed) {
            verifiedPhoneRef.current = null;
            setPhoneState("idle");
            setPhoneMessage("");
            return null;
        }
        if (!PHONE_REGEX.test(trimmed)) {
            setPhoneState("invalid");
            setPhoneMessage("Use 6–20 digits, optionally starting with +.");
            return "Enter a valid phone number, or leave it blank.";
        }
        if (currentUserPhone && trimmed === currentUserPhone) {
            setPhoneState("available");
            setPhoneMessage("Phone number looks good.");
            verifiedPhoneRef.current = trimmed;
            return null;
        }
        if (verifiedPhoneRef.current === trimmed && phoneState === "available") {
            return null;
        }

        setPhoneState("checking");
        setPhoneMessage("Checking availability...");
        try {
            const result = await apiClient(`/users/phone-available?phone=${encodeURIComponent(trimmed)}`);
            if (result?.available) {
                setPhoneState("available");
                setPhoneMessage("Phone number is available.");
                verifiedPhoneRef.current = trimmed;
                return null;
            }
            setPhoneState("taken");
            setPhoneMessage("This phone number is already linked to another account.");
            return "This phone number is already in use. Try a different number or leave it blank.";
        } catch (error: unknown) {
            const message = String((error as Error)?.message || "");
            if (/6.?20 digits/i.test(message)) {
                setPhoneState("invalid");
                setPhoneMessage(message);
                return message;
            }
            setPhoneState("error");
            setPhoneMessage("Could not verify phone number.");
            return "Could not verify your phone number. Check your connection and try again.";
        }
    };

    const getStepValidationError = (): string | null => {
        if (isHiring) {
            switch (currentStep) {
                case 0:
                    if (companyName.trim().length < 2) return "Enter your company name (at least 2 characters).";
                    if (!isUsernameReady()) {
                        if (!resolvedUsername()) return "Choose a username to continue.";
                        if (usernameState === "checking") return "Please wait while we check your username.";
                        if (usernameState === "taken") return "That username is already taken — try another.";
                        if (usernameState === "invalid" || usernameState === "error") {
                            return usernameMessage || "Enter a valid username (3–20 letters, numbers, underscores).";
                        }
                        return "Choose an available username to continue.";
                    }
                    if (!phoneValid) return "Enter a valid phone number, or leave it blank.";
                    if (phoneState === "checking") return "Please wait while we check your phone number.";
                    if (phoneState === "taken") return phoneMessage || "This phone number is already in use.";
                    return null;
                case 1:
                    if (bio.trim().length < PROFILE_BIO_MIN_LENGTH) {
                        return `Tell us about your company (at least ${PROFILE_BIO_MIN_LENGTH} characters).`;
                    }
                    return null;
                case 2:
                    if (!industry.trim()) return "Select your industry.";
                    if (industryPick === "Other" && industry.trim().length < 2) {
                        return "Enter your industry (at least 2 characters).";
                    }
                    if (!location.trim()) return "Select your location.";
                    if (locationPick === "Other" && location.trim().length < 2) {
                        return "Enter your city or area (at least 2 characters).";
                    }
                    return null;
                default:
                    return null;
            }
        }
        switch (currentStep) {
            case 0:
                if (!isUsernameReady()) {
                    if (!resolvedUsername()) return "Choose a username to continue.";
                    return usernameMessage || "Choose an available username to continue.";
                }
                if (!phoneValid) return "Enter a valid phone number, or leave it blank.";
                if (phoneState === "checking") return "Please wait while we check your phone number.";
                if (phoneState === "taken") return phoneMessage || "This phone number is already in use.";
                if (bio.trim().length < PROFILE_BIO_MIN_LENGTH) {
                    return `Write a short bio (at least ${PROFILE_BIO_MIN_LENGTH} characters).`;
                }
                if (!location.trim()) return "Select your location.";
                if (locationPick === "Other" && location.trim().length < 2) {
                    return "Enter your city or area (at least 2 characters).";
                }
                return null;
            case 1:
                if (services.length === 0) return "Add at least one service you offer.";
                if (!isOptionalRateValid(hourlyRate)) return getOptionalRateError(hourlyRate, "hourly rate");
                if (!isOptionalRateValid(projectRate)) return getOptionalRateError(projectRate, "per project rate");
                return null;
            case 2:
                if (education.length === 0) return "Add at least one education entry, or tap Skip.";
                return null;
            case 3:
                if (experience.length === 0) return "Add at least one experience entry, or tap Skip.";
                return null;
            default:
                return null;
        }
    };

    const getHiringCompleteValidationError = (): string | null => {
        if (companyName.trim().length < 2) return "Enter your company name on step 1.";
        const trimmedUsername = resolvedUsername();
        if (!trimmedUsername && !currentUsernameLower) {
            return "Choose a username on step 1.";
        }
        if (trimmedUsername && !USERNAME_REGEX.test(trimmedUsername)) {
            return "Enter a valid username on step 1 (3–20 letters, numbers, underscores).";
        }
        if (!phoneValid) return "Fix your phone number on step 1, or clear it.";
        if (bio.trim().length < PROFILE_BIO_MIN_LENGTH) {
            return `Complete the About section on step 2 (at least ${PROFILE_BIO_MIN_LENGTH} characters).`;
        }
        if (!industry.trim()) return "Select your industry.";
        if (!location.trim()) return "Select your location.";
        return null;
    };

    const getFreelancerCompleteValidationError = (): string | null => {
        if (!isUsernameReady()) {
            if (!resolvedUsername()) return "Choose a username on step 1.";
            if (usernameState === "checking") return "Please wait while we check your username.";
            if (usernameState === "taken") return "That username is already taken — try another.";
            return usernameMessage || "Choose an available username on step 1.";
        }
        if (!phoneValid) return "Fix your phone number on step 1, or clear it.";
        if (bio.trim().length < PROFILE_BIO_MIN_LENGTH) {
            return `Write a short bio on step 1 (at least ${PROFILE_BIO_MIN_LENGTH} characters).`;
        }
        if (!location.trim()) return "Select your location on step 1.";
        if (services.length === 0) return "Add at least one service on step 2.";
        if (!isOptionalRateValid(hourlyRate)) return getOptionalRateError(hourlyRate, "hourly rate");
        if (!isOptionalRateValid(projectRate)) return getOptionalRateError(projectRate, "per project rate");
        return null;
    };

    const getFinishValidationError = (): string | null =>
        isHiring ? getHiringCompleteValidationError() : getFreelancerCompleteValidationError();

    /** Hiring finish re-checks username on the server (step 3 has no username field). */
    const verifyUsernameBeforeSubmit = async (): Promise<string | null> => {
        const trimmed = resolvedUsername();
        if (!trimmed) {
            return currentUsernameLower ? null : "Choose a username on step 1.";
        }
        if (!USERNAME_REGEX.test(trimmed)) {
            return "Enter a valid username on step 1 (3–20 letters, numbers, underscores).";
        }
        if (currentUsernameLower && trimmed.toLowerCase() === currentUsernameLower) {
            return null;
        }
        if (usernameState === "available") {
            return null;
        }
        try {
            const result = await apiClient(
                `/users/username-available?username=${encodeURIComponent(trimmed)}`
            );
            if (result?.available) {
                setUsernameState("available");
                setUsernameMessage("Username is available.");
                return null;
            }
            setUsernameState("taken");
            setUsernameMessage("Username is already taken.");
            return "That username is already taken — update it on step 1.";
        } catch {
            return "Could not verify username. Check your connection and try again.";
        }
    };

    const isNextDisabled = () => {
        if (isSaving || isVerifyingStep) return true;
        if (currentStep === PHONE_STEP && phoneState === "checking") return true;
        if (currentStep === PHONE_STEP && phoneState === "taken") return true;
        if (currentStep === STEPS.length - 1) {
            return !!getFinishValidationError();
        }
        return !!getStepValidationError();
    };

    const handleNext = async () => {
        if (isSaving || isVerifyingStep) return;
        Keyboard.dismiss();
        const isLastStep = currentStep >= STEPS.length - 1;
        const validationError = isLastStep ? getFinishValidationError() : getStepValidationError();

        if (validationError) {
            if (currentStep === PHONE_STEP) {
                showAlert({ title: "Phone number", message: validationError });
            } else {
                Alert.alert("Almost there", validationError);
            }
            return;
        }

        if (currentStep === PHONE_STEP) {
            setIsVerifyingStep(true);
            const phoneErr = await verifyPhoneBeforeProceed();
            setIsVerifyingStep(false);
            if (phoneErr) {
                showAlert({ title: "Phone number", message: phoneErr });
                return;
            }
        }

        if (!isLastStep) {
            setCurrentStep(currentStep + 1);
        } else {
            void handleComplete();
        }
    };

    /** Skip optional steps (Experience / Portfolio) without validating required fields on that step */
    const handleSkipStep = () => {
        if (currentStep >= STEPS.length - 1) {
            handleComplete();
        } else {
            setCurrentStep((s) => Math.min(s + 1, STEPS.length - 1));
        }
    };

    const showFreelancerSkip = !isHiring && currentStep >= 3;

    const handleComplete = async () => {
        Keyboard.dismiss();
        const completeError = getFinishValidationError();
        if (completeError) {
            if (completeError.toLowerCase().includes("phone")) {
                showAlert({ title: "Phone number", message: completeError });
            } else {
                Alert.alert("Almost there", completeError);
            }
            return;
        }
        if (isSaving) return;

        const trimmedPhone = phone.trim();
        if (
            trimmedPhone &&
            trimmedPhone !== verifiedPhoneRef.current &&
            trimmedPhone !== currentUserPhone
        ) {
            setIsVerifyingStep(true);
            const phoneErr = await verifyPhoneBeforeProceed();
            setIsVerifyingStep(false);
            if (phoneErr) {
                showAlert({ title: "Phone number", message: phoneErr });
                setCurrentStep(PHONE_STEP);
                return;
            }
        }

        if (isHiring) {
            const usernameErr = await verifyUsernameBeforeSubmit();
            if (usernameErr) {
                Alert.alert("Almost there", usernameErr);
                return;
            }
        } else {
            const trimmed = resolvedUsername();
            if (
                trimmed &&
                trimmed.toLowerCase() !== currentUsernameLower &&
                usernameState !== "available"
            ) {
                const usernameErr = await verifyUsernameBeforeSubmit();
                if (usernameErr) {
                    Alert.alert("Almost there", usernameErr);
                    return;
                }
            }
        }

        profileSetupFinishedRef.current = true;
        progressHydratedRef.current = true;
        if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
        }
        try {
            await AsyncStorage.removeItem(STORAGE_KEY);
        } catch {
            // Non-fatal — still attempt save
        }

        const finalUsername = resolvedUsername();
        const profileData: any = {
            bio,
            tagline,
            location,
            isProfileComplete: true,
        };

        if (phone.trim()) {
            profileData.phone = phone.trim();
        }

        if (finalUsername) {
            profileData.username = finalUsername;
        }

        if (avatarUrl) {
            profileData.avatar = avatarUrl;
            profileData.profilePic = avatarUrl;
        }

        if (isHiring) {
            profileData.companyName = companyName.trim();
            if (companyWebsite.trim()) {
                profileData.companyWebsite = companyWebsite.trim();
            }
            profileData.industry = industry.trim();
        } else {
            profileData.services = services;
            profileData.skills = skills;
            profileData.education = education;
            profileData.experience = experience;
            profileData.portfolioUrl = portfolioUrl.trim();
            if (resumeUrl.trim()) {
                profileData.resumeUrl = resumeUrl.trim();
                profileData.resumePublicId = resumePublicId.trim();
                profileData.resumeFileName = resumeFileName.trim() || "resume.pdf";
            } else {
                profileData.resumeUrl = "";
                profileData.resumePublicId = "";
                profileData.resumeFileName = "";
            }
            const hourlyNum = Number(hourlyRate);
            const projectNum = Number(projectRate);
            if (Number.isFinite(hourlyNum) && hourlyNum > 0) {
                profileData.hourlyRate = hourlyNum;
            }
            if (Number.isFinite(projectNum) && projectNum > 0) {
                profileData.projectRate = projectNum;
            }
        }

        const openedFromSettings = navigation.canGoBack();
        markProfileComplete();

        try {
            setIsSaving(true);
            await updateProfile(profileData);
            // First-time setup: RootNavigator key switches to main; reset ensures Feed (Community) is focused.
            if (!openedFromSettings) {
                requestAnimationFrame(() => resetToCommunityFeed());
            } else {
                navigation.goBack();
            }
        } catch (error) {
            revertProfileCompletion();
            profileSetupFinishedRef.current = false;
            progressHydratedRef.current = false;
            console.error("Update Profile Error:", error);
            const errorMessage = String((error as Error)?.message || "");
            if (errorMessage.toLowerCase().includes("username is already taken")) {
                setUsernameState("taken");
                setUsernameMessage("Username is already taken.");
            } else if (errorMessage.toLowerCase().includes("phone number is already in use")) {
                setPhoneState("taken");
                setPhoneMessage("This phone number is already linked to another account.");
                verifiedPhoneRef.current = null;
                setCurrentStep(PHONE_STEP);
                showAlert({
                    title: "Phone in use",
                    message: "That phone number is already linked to another account.",
                });
            } else {
                Alert.alert("Could not save", errorMessage || "Something went wrong while saving your profile.");
            }
        } finally {
            setIsSaving(false);
        }
    };

    const renderAvatarPicker = () => {
        const initials = (user?.name || username || '?').trim().charAt(0).toUpperCase() || '?';
        return (
            <View style={styles.avatarSection}>
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleAvatarTap}
                    style={[styles.avatarRing, { borderColor: colors.primary }]}
                    accessibilityRole="button"
                    accessibilityLabel="Choose profile picture"
                >
                    {avatarUrl ? (
                        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
                    ) : (
                        <View style={[styles.avatarFallback, { backgroundColor: colors.primary + "20" }]}>
                            <Text style={[styles.avatarInitial, { color: colors.primary }]}>{initials}</Text>
                        </View>
                    )}
                    <View style={[styles.avatarBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
                        {isUploadingAvatar ? (
                            <ActivityIndicator size="small" color={colors.onButtonPrimary} />
                        ) : (
                            <Feather name="camera" size={14} color={colors.onButtonPrimary} />
                        )}
                    </View>
                </TouchableOpacity>
                <Text style={[styles.avatarHint, { color: colors.mutedForeground }]}>
                    {avatarUrl ? "Tap to change photo" : "Add a profile photo (optional)"}
                </Text>
            </View>
        );
    };

    const selectLocation = (option: string) => {
        setLocationPick(option);
        if (option === "Other") {
            setLocation("");
        } else {
            setLocation(option);
        }
    };

    const selectIndustry = (option: string) => {
        setIndustryPick(option);
        if (option === "Other") {
            setIndustry("");
        } else {
            setIndustry(option);
        }
    };

    const getSelectDisplay = (pick: string, value: string, placeholder: string) => {
        if (!pick) return { label: placeholder, isPlaceholder: true };
        if (pick === "Other") {
            const custom = value.trim();
            return { label: custom || "Other", isPlaceholder: !custom };
        }
        return { label: pick, isPlaceholder: false };
    };

    const renderSelectField = (
        label: string,
        hint: string,
        placeholder: string,
        selectedPick: string,
        displayValue: string,
        onOpen: () => void,
        customValue: string,
        onCustomChange: (value: string) => void,
        customPlaceholder: string,
    ) => {
        const display = getSelectDisplay(selectedPick, displayValue, placeholder);
        return (
            <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: colors.foreground }]}>{label}</Text>
                {hint ? (
                    <Text style={[styles.stepDesc, { color: colors.mutedForeground, marginBottom: 8 }]}>
                        {hint}
                    </Text>
                ) : null}
                <TouchableOpacity
                    style={[
                        styles.selectTrigger,
                        {
                            backgroundColor: colors.muted + "10",
                            borderColor: colors.border,
                        },
                    ]}
                    onPress={onOpen}
                    activeOpacity={0.8}
                    disabled={isSaving || isVerifyingStep}
                >
                    <Text
                        style={[
                            styles.selectTriggerText,
                            {
                                color: display.isPlaceholder ? colors.mutedForeground : colors.foreground,
                            },
                        ]}
                        numberOfLines={1}
                    >
                        {display.label}
                    </Text>
                    <Feather name="chevron-down" size={20} color={colors.mutedForeground} />
                </TouchableOpacity>
                {selectedPick === "Other" ? (
                    <TextInput
                        style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border, marginTop: 8 }]}
                        placeholder={customPlaceholder}
                        placeholderTextColor={colors.mutedForeground}
                        value={customValue}
                        onChangeText={onCustomChange}
                        editable={!isSaving && !isVerifyingStep}
                    />
                ) : null}
            </View>
        );
    };

    const renderYearSelectField = (
        label: string,
        placeholder: string,
        value: string,
        onOpen: () => void,
    ) => (
        <View style={[styles.fieldBlock, { flex: 1, marginBottom: 0 }]}>
            <Text style={[styles.fieldLabel, { color: colors.foreground, fontSize: 13 }]}>{label}</Text>
            <TouchableOpacity
                style={[
                    styles.selectTrigger,
                    {
                        backgroundColor: colors.muted + "10",
                        borderColor: colors.border,
                        paddingVertical: 12,
                    },
                ]}
                onPress={onOpen}
                activeOpacity={0.8}
                disabled={isSaving || isVerifyingStep}
            >
                <Text
                    style={[
                        styles.selectTriggerText,
                        { color: value ? colors.foreground : colors.mutedForeground, fontSize: 14 },
                    ]}
                    numberOfLines={1}
                >
                    {value || placeholder}
                </Text>
                <Feather name="chevron-down" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
        </View>
    );

    const renderBioInput = (placeholder: string) => {
        const bioLength = bio.trim().length;
        const bioMet = bioLength >= PROFILE_BIO_MIN_LENGTH;
        return (
            <View style={styles.fieldBlock}>
                <TextInput
                    style={[styles.textArea, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                    placeholder={placeholder}
                    placeholderTextColor={colors.mutedForeground}
                    multiline
                    numberOfLines={6}
                    value={bio}
                    onChangeText={setBio}
                    editable={!isSaving && !isVerifyingStep}
                />
                <Text
                    style={[
                        styles.bioHelper,
                        { color: bioMet ? colors.buttonPrimary : colors.mutedForeground },
                    ]}
                >
                    Minimum {PROFILE_BIO_MIN_LENGTH} characters required ({bioLength}/{PROFILE_BIO_MIN_LENGTH})
                </Text>
            </View>
        );
    };

    const renderPhoneInput = () => (
        <>
            <TextInput
                style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border, marginBottom: 4 }]}
                placeholder="Phone number (optional)"
                placeholderTextColor={colors.mutedForeground}
                value={phone}
                onChangeText={handlePhoneChange}
                keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'phone-pad'}
                autoCorrect={false}
                maxLength={20}
                editable={!isSaving && !isVerifyingStep}
            />
            {!!phone.trim() && !phoneValid ? (
                <Text style={[styles.usernameStatus, { color: colors.destructive, marginBottom: 8 }]}>
                    Use 6–20 digits, optionally starting with +.
                </Text>
            ) : phoneMessage ? (
                <Text style={[
                    styles.usernameStatus,
                    {
                        color:
                            phoneState === "available"
                                ? colors.buttonPrimary
                                : phoneState === "taken" || phoneState === "invalid" || phoneState === "error"
                                    ? colors.destructive
                                    : colors.mutedForeground,
                        marginBottom: 8,
                    },
                ]}>
                    {phoneMessage}
                </Text>
            ) : (
                <View style={{ height: 6 }} />
            )}
        </>
    );

    const renderStepContent = () => {
        if (isHiring) {
            switch (currentStep) {
                case 0:
                    return (
                        <View style={styles.stepContainer}>
                            <Text style={[styles.stepTitle, { color: colors.foreground }]}>Company Details</Text>
                            <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                                Tell us about your organization or personal brand.
                            </Text>
                            {renderAvatarPicker()}
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="Username (e.g. AcmeStudio)"
                                placeholderTextColor={colors.mutedForeground}
                                value={username}
                                onChangeText={setUsername}
                                autoCapitalize="none"
                                autoCorrect={false}
                            />
                            <Text style={[
                                styles.usernameStatus,
                                {
                                    color:
                                        usernameState === "available"
                                            ? colors.buttonPrimary
                                            : usernameState === "taken" || usernameState === "invalid" || usernameState === "error"
                                                ? colors.destructive
                                                : colors.mutedForeground
                                }
                            ]}>
                                {usernameMessage}
                            </Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="Company Name"
                                placeholderTextColor={colors.mutedForeground}
                                value={companyName}
                                onChangeText={setCompanyName}
                            />
                            {renderPhoneInput()}
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="Company Website (Optional)"
                                placeholderTextColor={colors.mutedForeground}
                                value={companyWebsite}
                                onChangeText={setCompanyWebsite}
                                keyboardType="url"
                                autoCapitalize="none"
                            />
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="Professional Tagline"
                                placeholderTextColor={colors.mutedForeground}
                                value={tagline}
                                onChangeText={setTagline}
                            />
                        </View>
                    );
                case 1:
                    return (
                        <View style={styles.stepContainer}>
                            <Text style={[styles.stepTitle, { color: colors.foreground }]}>About Your Company</Text>
                            <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                                Describe what your company does and what kind of talent you're looking for.
                            </Text>
                            {renderBioInput("e.g. We are a startup focused on AI solutions...")}
                        </View>
                    );
                case 2:
                    return (
                        <View style={styles.stepContainer}>
                            <Text style={[styles.stepTitle, { color: colors.foreground }]}>Industry & Location</Text>
                            <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                                Help freelancers know where you're based and your field of work.
                            </Text>
                            {renderSelectField(
                                "Industry",
                                "Tap to choose from the list",
                                "Select industry",
                                industryPick,
                                industry,
                                () => setIndustrySheetVisible(true),
                                industry,
                                setIndustry,
                                "Enter your industry",
                            )}
                            {renderSelectField(
                                "Location",
                                "Tap to choose state or union territory",
                                "Select location",
                                locationPick,
                                location,
                                () => setLocationSheetVisible(true),
                                location,
                                setLocation,
                                "Enter your city or area",
                            )}
                        </View>
                    );
                default: return null;
            }
        }

        // Freelancer steps
        switch (currentStep) {
            case 0:
                return (
                    <View style={styles.stepContainer}>
                        <Text style={[styles.stepTitle, { color: colors.foreground }]}>
                            Tell us about yourself, {user?.name?.split(' ')[0] || 'there'}
                        </Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                            Write a brief bio that highlights your passion and expertise.
                        </Text>
                        {renderAvatarPicker()}
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border, marginBottom: 4 }]}
                            placeholder="Username (e.g. dev_Sara)"
                            placeholderTextColor={colors.mutedForeground}
                            value={username}
                            onChangeText={setUsername}
                            autoCapitalize="none"
                            autoCorrect={false}
                        />
                        <Text style={[
                            styles.usernameStatus,
                            {
                                color:
                                    usernameState === "available"
                                        ? colors.buttonPrimary
                                        : usernameState === "taken" || usernameState === "invalid" || usernameState === "error"
                                            ? colors.destructive
                                            : colors.mutedForeground
                            }
                        ]}>
                            {usernameMessage}
                        </Text>
                        {renderPhoneInput()}
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border, marginBottom: 12 }]}
                            placeholder="Professional Tagline (e.g. Senior Mobile Developer)"
                            placeholderTextColor={colors.mutedForeground}
                            value={tagline}
                            onChangeText={setTagline}
                        />
                        {renderSelectField(
                            "Location",
                            "Tap to choose state or union territory",
                            "Select location",
                            locationPick,
                            location,
                            () => setLocationSheetVisible(true),
                            location,
                            setLocation,
                            "Enter your city or area",
                        )}
                        {renderBioInput("Tell us more about your background...")}
                    </View>
                );
            case 1:
                return (
                    <View style={styles.stepContainer}>
                        <Text style={[styles.stepTitle, { color: colors.foreground }]}>What services do you offer?</Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                            Add the categories you want to be hired for.
                        </Text>
                        <View style={styles.inputRow}>
                            <TextInput
                                style={[styles.input, { flex: 1, backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border, marginBottom: 0 }]}
                                placeholder="e.g. Wedding Photography"
                                placeholderTextColor={colors.mutedForeground}
                                value={newService}
                                onChangeText={setNewService}
                                onSubmitEditing={addService}
                                returnKeyType="done"
                            />
                            <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.buttonPrimary }]} onPress={addService}>
                                <Feather name="plus" size={24} color={colors.onButtonPrimary} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.tagCloud}>
                            {services.map((item, index) => (
                                <View key={index} style={[styles.tag, { backgroundColor: colors.primary + "15" }]}>
                                    <Text style={[styles.tagText, { color: colors.primary }]}>{item}</Text>
                                    <TouchableOpacity onPress={() => removeService(index)}>
                                        <Feather name="x" size={14} color={colors.primary} style={{ marginLeft: 4 }} />
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </View>

                        <View style={[styles.divider, { backgroundColor: colors.border, marginTop: 18 }]} />

                        <Text style={[styles.subSectionTitle, { color: colors.foreground }]}>Skills</Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                            Add specific skills clients can search you by (optional).
                        </Text>
                        <View style={styles.inputRow}>
                            <TextInput
                                style={[styles.input, { flex: 1, backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border, marginBottom: 0 }]}
                                placeholder="e.g. React Native, Lightroom"
                                placeholderTextColor={colors.mutedForeground}
                                value={newSkill}
                                onChangeText={setNewSkill}
                                onSubmitEditing={addSkill}
                                returnKeyType="done"
                            />
                            <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.buttonPrimary }]} onPress={addSkill}>
                                <Feather name="plus" size={24} color={colors.onButtonPrimary} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.tagCloud}>
                            {skills.map((item, index) => (
                                <View key={`skill-${index}`} style={[styles.tag, { backgroundColor: colors.primary + "10" }]}>
                                    <Text style={[styles.tagText, { color: colors.primary }]}>{item}</Text>
                                    <TouchableOpacity onPress={() => removeSkill(index)}>
                                        <Feather name="x" size={14} color={colors.primary} style={{ marginLeft: 4 }} />
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </View>

                        <View style={[styles.divider, { backgroundColor: colors.border, marginTop: 18 }]} />

                        <Text style={[styles.subSectionTitle, { color: colors.foreground }]}>Per hour (optional)</Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                            Clients can see this on your profile if you add it.
                        </Text>
                        <View style={styles.rateRow}>
                            <View style={[styles.rateCurrency, { backgroundColor: colors.muted + "10", borderColor: colors.border }]}>
                                <Text style={[styles.rateCurrencyText, { color: colors.mutedForeground }]}>₹</Text>
                            </View>
                            <TextInput
                                style={[styles.input, { flex: 1, marginBottom: 0, backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="0"
                                placeholderTextColor={colors.mutedForeground}
                                value={hourlyRate}
                                onChangeText={(t) => setHourlyRate(t.replace(/[^0-9.]/g, ''))}
                                keyboardType="decimal-pad"
                                maxLength={6}
                            />
                            <View style={[styles.ratePer, { backgroundColor: colors.muted + "10", borderColor: colors.border }]}>
                                <Text style={[styles.rateCurrencyText, { color: colors.mutedForeground }]}>/ hr</Text>
                            </View>
                        </View>

                        <View style={[styles.divider, { backgroundColor: colors.border, marginTop: 18 }]} />

                        <Text style={[styles.subSectionTitle, { color: colors.foreground }]}>Per project (optional)</Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                            Add a typical project rate if you prefer fixed-price work.
                        </Text>
                        <View style={styles.rateRow}>
                            <View style={[styles.rateCurrency, { backgroundColor: colors.muted + "10", borderColor: colors.border }]}>
                                <Text style={[styles.rateCurrencyText, { color: colors.mutedForeground }]}>₹</Text>
                            </View>
                            <TextInput
                                style={[styles.input, { flex: 1, marginBottom: 0, backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="0"
                                placeholderTextColor={colors.mutedForeground}
                                value={projectRate}
                                onChangeText={(t) => setProjectRate(t.replace(/[^0-9.]/g, ''))}
                                keyboardType="decimal-pad"
                                maxLength={8}
                            />
                            <View style={[styles.ratePer, { backgroundColor: colors.muted + "10", borderColor: colors.border }]}>
                                <Text style={[styles.rateCurrencyText, { color: colors.mutedForeground }]}>/ project</Text>
                            </View>
                        </View>
                    </View>
                );
            case 2:
                return (
                    <View style={styles.stepContainer}>
                        <Text style={[styles.stepTitle, { color: colors.foreground }]}>Education</Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                            Add your academic background.
                        </Text>

                        {education.length > 0 ? (
                            <Text style={[styles.addedEntriesLabel, { color: colors.mutedForeground }]}>
                                Added entries — tap remove to delete
                            </Text>
                        ) : null}
                        {education.map((edu, idx) => (
                            <View key={`edu-${idx}-${edu.institution}`} style={[styles.itemCard, { borderColor: colors.border }]}>
                                <View style={styles.itemCardRow}>
                                    <View style={styles.itemCardBody}>
                                        <Text style={[styles.itemTitle, { color: colors.foreground }]}>{edu.institution}</Text>
                                        <Text style={[styles.itemSubtitle, { color: colors.mutedForeground }]}>{edu.degree}</Text>
                                        <Text style={[styles.itemDate, { color: colors.mutedForeground }]}>
                                            {edu.startYear}{edu.endYear ? ` – ${edu.endYear}` : ""}
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        onPress={() => removeEducation(idx)}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Remove ${edu.institution}`}
                                        disabled={isSaving || isVerifyingStep}
                                    >
                                        <Feather name="trash-2" size={18} color={colors.destructive} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}

                        <View style={[styles.form, { marginTop: 10 }]}>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="Institution Name"
                                placeholderTextColor={colors.mutedForeground}
                                value={eduInstitution}
                                onChangeText={setEduInstitution}
                            />
                            {renderSelectField(
                                "Degree / Certificate",
                                "Tap to choose your qualification",
                                "Select degree",
                                eduDegreePick,
                                eduDegree,
                                () => setDegreeSheetVisible(true),
                                eduDegree,
                                setEduDegree,
                                "Enter degree or certificate name",
                            )}
                            <View style={[styles.row, { marginTop: 4, marginBottom: 10 }]}>
                                {renderYearSelectField(
                                    "Start year",
                                    "Year",
                                    eduStart,
                                    () => setStartYearSheetVisible(true),
                                )}
                                {renderYearSelectField(
                                    "End year",
                                    "Year / Present",
                                    eduEnd,
                                    () => setEndYearSheetVisible(true),
                                )}
                            </View>
                            <TouchableOpacity style={[styles.outlineBtn, { borderColor: colors.primary }]} onPress={addEducation}>
                                <Text style={{ color: colors.primary, fontWeight: '600' }}>Add Education</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                );
            case 3:
                return (
                    <View style={styles.stepContainer}>
                        <Text style={[styles.stepTitle, { color: colors.foreground }]}>Work Experience</Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                            Are you currently working or freelancing?
                        </Text>

                        <View style={styles.statusToggleRow}>
                            {[
                                { id: "freelance", label: "Freelancing", icon: "user-check" },
                                { id: "company", label: "At a Company", icon: "briefcase" },
                                { id: "none", label: "Not Working", icon: "x-circle" },
                            ].map((opt) => (
                                <TouchableOpacity
                                    key={opt.id}
                                    activeOpacity={0.85}
                                    style={[
                                        styles.statusToggleBtn,
                                        {
                                            backgroundColor: workStatus === opt.id ? colors.primary : colors.card,
                                            borderColor: workStatus === opt.id ? colors.primary : colors.border,
                                        },
                                    ]}
                                    onPress={() => {
                                        setWorkStatus(opt.id as "none" | "freelance" | "company");
                                        if (opt.id === "freelance") {
                                            setExpCompany("Self-employed / Freelance");
                                            setExpRole("Freelancer");
                                            setExpRolePick("Freelancer");
                                            setExpStart(new Date().getFullYear().toString());
                                            setExpEnd("Present");
                                        } else if (opt.id === "none") {
                                            setExpCompany("");
                                            setExpRole("");
                                            setExpRolePick("");
                                            setExpStart("");
                                            setExpEnd("");
                                        } else {
                                            setExpCompany("");
                                            setExpRole("");
                                            setExpRolePick("");
                                            setExpStart("");
                                            setExpEnd("");
                                        }
                                    }}
                                >
                                    <Feather
                                        name={opt.icon as any}
                                        size={20}
                                        color={workStatus === opt.id ? "#FFFFFF" : colors.mutedForeground}
                                    />
                                    <Text
                                        numberOfLines={2}
                                        style={[
                                            styles.statusToggleLabel,
                                            { color: workStatus === opt.id ? "#FFFFFF" : colors.foreground },
                                        ]}
                                    >
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View style={[styles.divider, { backgroundColor: colors.border }]} />

                        <Text style={[styles.stepDesc, { color: colors.mutedForeground, marginTop: 10 }]}>
                            Add your detailed work history below.
                        </Text>

                        {experience.length > 0 ? (
                            <Text style={[styles.addedEntriesLabel, { color: colors.mutedForeground }]}>
                                Added entries — tap remove to delete
                            </Text>
                        ) : null}
                        {experience.map((exp, idx) => (
                            <View key={`exp-${idx}-${exp.company}`} style={[styles.itemCard, { borderColor: colors.border }]}>
                                <View style={styles.itemCardRow}>
                                    <View style={styles.itemCardBody}>
                                        <Text style={[styles.itemTitle, { color: colors.foreground }]}>{exp.role} at {exp.company}</Text>
                                        <Text style={[styles.itemDate, { color: colors.mutedForeground }]}>
                                            {exp.startYear}{exp.endYear ? ` – ${exp.endYear}` : ""}
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        onPress={() => removeExperience(idx)}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Remove ${exp.company}`}
                                        disabled={isSaving || isVerifyingStep}
                                    >
                                        <Feather name="trash-2" size={18} color={colors.destructive} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}

                        <View style={styles.form}>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="Company Name"
                                placeholderTextColor={colors.mutedForeground}
                                value={expCompany}
                                onChangeText={setExpCompany}
                            />
                            {renderSelectField(
                                "Role",
                                "Tap to choose your job title",
                                "Select role",
                                expRolePick,
                                expRole,
                                () => setExpRoleSheetVisible(true),
                                expRole,
                                setExpRole,
                                "Enter your role",
                            )}
                            <View style={[styles.row, { marginTop: 4, marginBottom: 10 }]}>
                                {renderYearSelectField(
                                    "Start year",
                                    "Year",
                                    expStart,
                                    () => setExpStartYearSheetVisible(true),
                                )}
                                {renderYearSelectField(
                                    "End year",
                                    "Year / Present",
                                    expEnd,
                                    () => setExpEndYearSheetVisible(true),
                                )}
                            </View>
                            <TextInput
                                style={[styles.textArea, { height: 80, backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border }]}
                                placeholder="Description"
                                placeholderTextColor={colors.mutedForeground}
                                multiline
                                value={expDesc}
                                onChangeText={setExpDesc}
                            />
                            <TouchableOpacity style={[styles.outlineBtn, { borderColor: colors.primary }]} onPress={addExperience}>
                                <Text style={{ color: colors.primary, fontWeight: '600' }}>Add Experience</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                );
            case 4:
                return (
                    <View style={styles.stepContainer}>
                        <Text style={[styles.stepTitle, { color: colors.foreground }]}>Portfolio & resume</Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                            Share your portfolio link and an optional PDF resume for hiring managers.
                        </Text>
                        <Text style={[styles.fieldLabel, { color: colors.foreground, marginTop: 4 }]}>Portfolio link</Text>
                        <View style={styles.inputActionRow}>
                            <TextInput
                                style={[
                                    styles.input,
                                    styles.inputActionField,
                                    { backgroundColor: colors.muted + "10", color: colors.foreground, borderColor: colors.border },
                                ]}
                                placeholder="https://behance.net/yourname"
                                placeholderTextColor={colors.mutedForeground}
                                value={portfolioUrl}
                                onChangeText={setPortfolioUrl}
                                keyboardType="url"
                                autoCapitalize="none"
                                autoCorrect={false}
                                editable={!isSaving && !isVerifyingStep}
                            />
                            <TouchableOpacity
                                style={[
                                    styles.iconActionBtn,
                                    {
                                        backgroundColor: colors.muted + "10",
                                        borderColor: colors.border,
                                        opacity: portfolioPreviewUrl ? 1 : 0.45,
                                    },
                                ]}
                                onPress={handlePreviewPortfolio}
                                disabled={!portfolioPreviewUrl || isSaving || isVerifyingStep}
                                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                accessibilityLabel="Preview portfolio"
                            >
                                <Feather
                                    name="eye"
                                    size={20}
                                    color={portfolioPreviewUrl ? colors.primary : colors.mutedForeground}
                                />
                            </TouchableOpacity>
                        </View>

                        <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 18 }]} />

                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Resume (PDF, optional)</Text>
                        <Text style={[styles.stepDesc, { color: colors.mutedForeground, marginBottom: 10 }]}>
                            Max 5MB. Hiring managers can open it from your profile.
                        </Text>
                        {resumeUrl ? (
                            <View style={[styles.resumeCard, { backgroundColor: colors.muted + "12", borderColor: colors.border }]}>
                                <Feather name="file-text" size={22} color={colors.primary} />
                                <Text style={[styles.resumeFileName, { color: colors.foreground }]} numberOfLines={2}>
                                    {resumeFileName || "resume.pdf"}
                                </Text>
                                <View style={styles.resumeIconActions}>
                                    <TouchableOpacity
                                        onPress={handleViewResume}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        disabled={isUploadingResume || isSaving || isVerifyingStep}
                                        accessibilityLabel="View resume"
                                    >
                                        <Feather name="eye" size={18} color={colors.primary} />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={handleRemoveResume}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        disabled={isUploadingResume || isSaving}
                                        accessibilityLabel="Remove resume"
                                    >
                                        <Feather name="trash-2" size={18} color={colors.destructive} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ) : null}
                        <TouchableOpacity
                            style={[styles.outlineBtn, { borderColor: colors.primary, marginTop: resumeUrl ? 10 : 0 }]}
                            onPress={() => void handlePickResume()}
                            disabled={isUploadingResume || isSaving || isVerifyingStep}
                            activeOpacity={0.85}
                        >
                            {isUploadingResume ? (
                                <ActivityIndicator color={colors.primary} />
                            ) : (
                                <>
                                    <Feather name="upload" size={18} color={colors.primary} style={{ marginRight: 8 }} />
                                    <Text style={{ color: colors.primary, fontWeight: "600" }}>
                                        {resumeUrl ? "Replace resume" : "Upload resume (PDF)"}
                                    </Text>
                                </>
                            )}
                        </TouchableOpacity>

                        <Text style={[styles.stepDesc, { color: colors.mutedForeground, fontSize: 12, marginTop: 12 }]}>
                            Both are optional — skip and add later from Edit Profile.
                        </Text>
                    </View>
                );
            default:
                return null;
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar
                barStyle="light-content"
                backgroundColor={Platform.OS === "android" ? "transparent" : colors.headerBackground}
                translucent
            />

            {Platform.OS === "android" && statusBarInset > 0 && (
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
            )}

            <View
                style={[
                    styles.headerSolid,
                    {
                        backgroundColor: colors.headerBackground,
                        paddingTop: statusBarInset,
                    },
                ]}
            >
                <View style={styles.headerTopRow}>
                    <View style={styles.headerTitleBlock}>
                        <Text style={styles.headerTitle}>Complete Your Profile</Text>
                        <Text style={styles.headerSubtitle}>
                            Step {currentStep + 1} of {STEPS.length}
                        </Text>
                    </View>
                    {showFreelancerSkip ? (
                        <TouchableOpacity
                            onPress={handleSkipStep}
                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                            accessibilityRole="button"
                            accessibilityLabel="Skip this step"
                            disabled={isSaving}
                        >
                            <Text style={styles.skipText}>Skip</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            </View>

            <View style={[styles.body, { backgroundColor: colors.background }]}>
            <View style={styles.workflowSection}>
                <Text style={[styles.workflowLabel, { color: colors.mutedForeground }]}>
                    {currentStepMeta?.title ?? "Profile setup"}
                </Text>
                <View style={styles.stepperContainer}>
                {STEPS.map((step, index) => {
                    const isDone = index < currentStep;
                    const isActive = index === currentStep;
                    const stepBg = isDone || isActive ? colors.primary : colors.muted + "35";
                    const stepIconColor = isDone || isActive ? "#FFFFFF" : colors.mutedForeground;
                    const lineDone = index < currentStep;
                    return (
                        <React.Fragment key={index}>
                            <View style={[styles.stepIcon, { backgroundColor: stepBg }]}>
                                <Feather name={step.icon as any} size={16} color={stepIconColor} />
                            </View>
                            {index < STEPS.length - 1 ? (
                                <View
                                    style={[
                                        styles.stepLine,
                                        {
                                            backgroundColor: lineDone ? colors.primary : colors.border,
                                            opacity: lineDone ? 1 : 0.85,
                                        },
                                    ]}
                                />
                            ) : null}
                        </React.Fragment>
                    );
                })}
                </View>
            </View>

            <KeyboardAwareScrollViewCompat style={styles.content} showsVerticalScrollIndicator={false}>
                {renderStepContent()}
                <View style={{ height: 40 }} />
            </KeyboardAwareScrollViewCompat>

            <View style={[
                styles.footer,
                {
                    paddingBottom: Math.max(insets.bottom, 20),
                    justifyContent: currentStep > 0 ? "space-between" : "flex-end",
                },
            ]}>
                {currentStep > 0 && (
                    <TouchableOpacity
                        style={[styles.backBtn, { borderColor: colors.border }]}
                        onPress={() => setCurrentStep(currentStep - 1)}
                        disabled={isSaving || isVerifyingStep}
                    >
                        <Text style={[styles.backBtnText, { color: colors.foreground }]}>Back</Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity
                    style={[
                        styles.nextBtn,
                        {
                            backgroundColor: isNextDisabled() ? colors.muted + "40" : colors.buttonPrimary,
                            paddingHorizontal: 24,
                            minWidth: 148,
                        },
                    ]}
                    onPress={() => void handleNext()}
                    disabled={isSaving || isNextDisabled()}
                    activeOpacity={0.85}
                >
                    {isSaving || isVerifyingStep ? (
                        <ActivityIndicator color={colors.onButtonPrimary} />
                    ) : (
                        <>
                            <Text style={[styles.nextBtnText, {
                                opacity: isNextDisabled() ? 0.7 : 1,
                                color: isNextDisabled() ? colors.mutedForeground : colors.onButtonPrimary,
                            }]}>
                                {currentStep === STEPS.length - 1 ? "Finish" : "Next Step"}
                            </Text>
                            <Feather name="arrow-right" size={18} color={isNextDisabled() ? colors.mutedForeground : colors.onButtonPrimary} style={{ marginLeft: 8, opacity: isNextDisabled() ? 0.5 : 1 }} />
                        </>
                    )}
                </TouchableOpacity>
            </View>
            </View>

            <OptionPickerSheet
                visible={locationSheetVisible}
                title="Select location"
                options={LOCATION_OPTIONS}
                selectedValue={locationPick}
                onSelect={selectLocation}
                onClose={() => setLocationSheetVisible(false)}
                searchable
                searchPlaceholder="Search state or territory…"
            />
            <OptionPickerSheet
                visible={industrySheetVisible}
                title="Select industry"
                options={INDUSTRY_OPTIONS}
                selectedValue={industryPick}
                onSelect={selectIndustry}
                onClose={() => setIndustrySheetVisible(false)}
                searchable
                searchPlaceholder="Search industry…"
            />
            <OptionPickerSheet
                visible={degreeSheetVisible}
                title="Degree / Certificate"
                options={EDUCATION_DEGREE_OPTIONS}
                selectedValue={eduDegreePick}
                onSelect={selectDegree}
                onClose={() => setDegreeSheetVisible(false)}
                searchable
                searchPlaceholder="Search degree…"
            />
            <OptionPickerSheet
                visible={startYearSheetVisible}
                title="Start year"
                options={EDUCATION_YEAR_OPTIONS}
                selectedValue={eduStart}
                onSelect={setEduStart}
                onClose={() => setStartYearSheetVisible(false)}
            />
            <OptionPickerSheet
                visible={endYearSheetVisible}
                title="End year"
                options={EDUCATION_END_YEAR_OPTIONS}
                selectedValue={eduEnd}
                onSelect={setEduEnd}
                onClose={() => setEndYearSheetVisible(false)}
            />
            <OptionPickerSheet
                visible={expRoleSheetVisible}
                title="Role / Job title"
                options={EXPERIENCE_ROLE_OPTIONS}
                selectedValue={expRolePick}
                onSelect={selectRole}
                onClose={() => setExpRoleSheetVisible(false)}
                searchable
                searchPlaceholder="Search role…"
            />
            <OptionPickerSheet
                visible={expStartYearSheetVisible}
                title="Start year"
                options={EDUCATION_YEAR_OPTIONS}
                selectedValue={expStart}
                onSelect={setExpStart}
                onClose={() => setExpStartYearSheetVisible(false)}
            />
            <OptionPickerSheet
                visible={expEndYearSheetVisible}
                title="End year"
                options={EDUCATION_END_YEAR_OPTIONS}
                selectedValue={expEnd}
                onSelect={setExpEnd}
                onClose={() => setExpEndYearSheetVisible(false)}
            />

            <CustomActionSheet
                visible={isAvatarSheetVisible}
                onClose={() => setIsAvatarSheetVisible(false)}
                title="Update Profile Picture"
                description="Choose how you'd like to update your professional avatar"
                actions={avatarSheetActions}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    statusBarFill: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    headerSolid: {
        width: "100%",
        paddingHorizontal: 16,
        paddingBottom: Spacing.lg,
    },
    body: {
        flex: 1,
    },
    workflowSection: {
        paddingTop: Spacing.xl,
        paddingHorizontal: 16,
        marginBottom: Spacing.sm,
    },
    workflowLabel: {
        fontSize: 13,
        fontWeight: "600",
        textTransform: "uppercase",
        letterSpacing: 0.4,
        marginBottom: Spacing.md,
    },
    headerTopRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 12,
        paddingTop: 12,
    },
    headerTitleBlock: { flex: 1, minWidth: 0 },
    skipText: {
        fontSize: 16,
        fontWeight: "700",
        paddingTop: 2,
        color: "#FFFFFF",
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: "800",
        letterSpacing: -0.4,
        color: "#FFFFFF",
    },
    headerSubtitle: {
        fontSize: 14,
        fontWeight: "500",
        marginTop: 4,
        color: "rgba(255,255,255,0.75)",
    },
    stepperContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 4,
        marginBottom: Spacing.lg,
    },
    stepIcon: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepLine: {
        flex: 1,
        height: 3,
        marginHorizontal: 4,
        borderRadius: 2,
    },
    content: { flex: 1, paddingHorizontal: 16 },
    stepContainer: { flex: 1 },
    stepTitle: { fontSize: 18, fontWeight: '700', marginBottom: 6 },
    stepDesc: { fontSize: 13, lineHeight: 18, marginBottom: 6 },
    fieldBlock: { marginBottom: 14 },
    fieldLabel: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
    selectTrigger: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 14,
        paddingVertical: 14,
        gap: 8,
    },
    selectTriggerText: { flex: 1, fontSize: 15, fontWeight: '500' },
    bioHelper: { fontSize: 12, marginTop: 6, fontWeight: '500' },
    helperText: { fontSize: 11, fontStyle: 'italic', marginBottom: 10, opacity: 0.8 },
    usernameStatus: { fontSize: 12, marginBottom: 10, marginTop: -2 },
    textArea: {
        borderRadius: 12,
        padding: 12,
        fontSize: 14,
        textAlignVertical: 'top',
        borderWidth: 1,
    },
    input: {
        borderRadius: 10,
        padding: 10,
        fontSize: 14,
        borderWidth: 1,
        marginBottom: 10,
    },
    inputRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
    addBtn: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    tagCloud: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tag: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 15,
    },
    tagText: { fontSize: 13, fontWeight: '600' },
    form: { gap: 2 },
    row: { flexDirection: 'row', gap: 8 },
    outlineBtn: {
        height: 42,
        borderRadius: 10,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 8,
        flexDirection: 'row',
    },
    inputActionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 10,
    },
    inputActionField: { flex: 1, marginBottom: 0 },
    iconActionBtn: {
        width: 44,
        height: 44,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    resumeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
    },
    resumeFileName: { flex: 1, fontSize: 14, fontWeight: '600' },
    resumeIconActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    itemCard: {
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 10,
    },
    itemCardRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    itemCardBody: { flex: 1, minWidth: 0 },
    addedEntriesLabel: {
        fontSize: 12,
        fontWeight: '500',
        marginBottom: 8,
    },
    itemTitle: { fontSize: 14, fontWeight: '700' },
    itemSubtitle: { fontSize: 13, fontWeight: '500', marginTop: 2 },
    itemDate: { fontSize: 11, fontWeight: '400', marginTop: 2 },
    footer: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        paddingTop: 12,
        gap: 10,
    },
    backBtn: {
        height: 48,
        paddingHorizontal: 20,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    backBtnText: { fontSize: 15, fontWeight: '600' },
    nextBtn: {
        height: 48,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    nextBtnText: { fontSize: 15, fontWeight: '700' },
    statusToggleRow: {
        flexDirection: "row",
        alignItems: "stretch",
        gap: 8,
        marginVertical: 14,
    },
    statusToggleBtn: {
        flex: 1,
        minWidth: 0,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 12,
        paddingHorizontal: 6,
        borderRadius: 12,
        borderWidth: 1.5,
        gap: 6,
    },
    statusToggleLabel: {
        fontSize: 11,
        fontWeight: "600",
        textAlign: "center",
        lineHeight: 14,
        width: "100%",
    },
    divider: { height: 1, width: '100%', marginVertical: 10 },
    avatarSection: {
        alignItems: 'center',
        marginTop: 4,
        marginBottom: 18,
    },
    avatarRing: {
        width: 96,
        height: 96,
        borderRadius: 48,
        borderWidth: 2,
        padding: 3,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    avatarImage: {
        width: '100%',
        height: '100%',
        borderRadius: 44,
    },
    avatarFallback: {
        width: '100%',
        height: '100%',
        borderRadius: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarInitial: {
        fontSize: 36,
        fontWeight: '700',
    },
    avatarBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
    },
    avatarHint: {
        fontSize: 12,
        marginTop: 8,
    },
    subSectionTitle: {
        fontSize: 15,
        fontWeight: '700',
        marginTop: 6,
        marginBottom: 4,
    },
    rateRow: {
        flexDirection: 'row',
        alignItems: 'stretch',
        gap: 8,
        marginTop: 6,
    },
    rateCurrency: {
        width: 44,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ratePer: {
        paddingHorizontal: 12,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rateCurrencyText: { fontSize: 14, fontWeight: '600' },
});
