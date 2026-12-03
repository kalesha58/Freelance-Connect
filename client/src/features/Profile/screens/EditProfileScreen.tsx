import React, { useState } from "react";
import {
    StyleSheet,
    View,
    Text,
    TouchableOpacity,
    TextInput,
    Platform,
    Modal,
    Alert,
    ActivityIndicator,
    ImageBackground,
    Dimensions,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat/KeyboardAwareScrollViewCompat";
import { uploadResume, uploadImage } from "@/utils/apiClient";
import { normalizeHttpUrl } from "@/utils/urlHelpers";
import { isResumePickCanceled, pickResumePdf } from "@/utils/pickResumePdf";
import { showAlert, toast } from "@/components/AppFeedback";
import { openPdfViewer } from "@/navigation/openPdfViewer";
import { BrowseScreenHeader } from "@/components/BrowseScreenHeader";
import { BrowseHeaderIconButton } from "@/features/Jobs/components";
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import CustomActionSheet from "@/components/CustomActionSheet";
import { Fonts } from "@/theme";

const COVER_HEIGHT = 160;

const SOCIAL_PLATFORMS = [
    { id: 'github', label: 'GitHub', icon: 'logo-github' },
    { id: 'linkedin', label: 'LinkedIn', icon: 'logo-linkedin' },
    { id: 'twitter', label: 'Twitter', icon: 'logo-twitter' },
    { id: 'instagram', label: 'Instagram', icon: 'logo-instagram' },
    { id: 'website', label: 'Website', icon: 'globe-outline' },
    { id: 'youtube', label: 'YouTube', icon: 'logo-youtube' },
    { id: 'dribbble', label: 'Dribbble', icon: 'color-palette-outline' },
    { id: 'behance', label: 'Behance', icon: 'brush-outline' },
];

function formatFollowCount(n?: number) {
    if (typeof n === "number" && !Number.isNaN(n)) return String(n);
    return "0";
}

export default function EditProfileScreen() {
    const colors = useColors();
    const navigation = useNavigation<any>();
    const { user, updateProfile } = useApp();

    const [isSaving, setIsSaving] = useState(false);
    
    // Core Profile State
    const [bio, setBio] = useState(user?.bio || "");
    const [tagline, setTagline] = useState(user?.tagline || "");
    const [location, setLocation] = useState(user?.location || "");
    const [education, setEducation] = useState(user?.education || []);
    const [experience, setExperience] = useState(user?.experience || []);
    const [portfolioUrl, setPortfolioUrl] = useState(user?.portfolioUrl || "");
    const [resumeUrl, setResumeUrl] = useState(user?.resumeUrl || "");
    const [resumePublicId, setResumePublicId] = useState(user?.resumePublicId || "");
    const [resumeFileName, setResumeFileName] = useState(user?.resumeFileName || "");
    const [isUploadingResume, setIsUploadingResume] = useState(false);
    const [services, setServices] = useState<string[]>(user?.services || []);
    const isFreelancer = user?.role === "freelancer";
    const [newService, setNewService] = useState("");
    const [skillList, setSkillList] = useState<string[]>((user as any)?.skills || []);
    const [newSkill, setNewSkill] = useState("");
    const addSkill = () => {
        const v = newSkill.trim();
        if (v && !skillList.some((x) => x.toLowerCase() === v.toLowerCase())) setSkillList([...skillList, v].slice(0, 30));
        setNewSkill("");
    };
    const [companyName, setCompanyName] = useState(user?.companyName || "");
    const [companyWebsite, setCompanyWebsite] = useState(user?.companyWebsite || "");
    const [industry, setIndustry] = useState(user?.industry || "");

    // Cover Photo State
    const [coverPhoto, setCoverPhoto] = useState(user?.coverPhoto || "");
    const [isCoverUploading, setIsCoverUploading] = useState(false);
    const [isCoverSheetVisible, setIsCoverSheetVisible] = useState(false);

    // Social Links State
    const [socialLinks, setSocialLinks] = useState<{ platform: string; url: string }[]>(user?.socialLinks || []);
    const [isSocialModalVisible, setIsSocialModalVisible] = useState(false);
    const [socialPlatform, setSocialPlatform] = useState('website');
    const [socialUrl, setSocialUrl] = useState('');


    // Item Edit Modal State
    const [isEduModalVisible, setIsEduModalVisible] = useState(false);
    const [isExpModalVisible, setIsExpModalVisible] = useState(false);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);

    // Temp Form State (Education)
    const [eduForm, setEduForm] = useState({ institution: "", degree: "", startYear: "", endYear: "", currentlyStudying: false });
    // Temp Form State (Experience)
    const [expForm, setExpForm] = useState({ company: "", role: "", startYear: "", endYear: "", description: "", currentlyWorking: false });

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
            const file = await pickResumePdf();
            if (!file) {
                showAlert({
                    title: "No file selected",
                    message: "Please choose a PDF resume to upload.",
                });
                return;
            }
            setIsUploadingResume(true);
            const result = await uploadResume(file.uri, file.name);
            setResumeUrl(result.url);
            setResumePublicId(result.public_id);
            setResumeFileName(result.fileName);
            toast.success("Resume uploaded.");
        } catch (err) {
            if (isResumePickCanceled(err)) return;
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
            publicId: resumePublicId,
            fileName: resumeFileName || "resume.pdf",
            title: "Resume",
        });
    };

    // --- Cover Photo Actions ---
    const pickCoverImage = async (useCamera: boolean) => {
        const options: any = {
            mediaType: 'photo',
            quality: 0.7,
            maxWidth: 1600,
            maxHeight: 600,
        };
        try {
            const result = useCamera ? await launchCamera(options) : await launchImageLibrary(options);
            if (result.didCancel) return;
            if (result.errorCode) {
                Alert.alert(
                    useCamera ? 'Camera unavailable' : 'Photos unavailable',
                    result.errorMessage || 'Please allow camera and photo access in Settings.',
                );
                return;
            }
            if (!result.assets || result.assets.length === 0) return;
            const imageUri = result.assets[0].uri;
            if (!imageUri) return;

            setIsCoverUploading(true);
            const uploadResult = await uploadImage(imageUri);
            setCoverPhoto(uploadResult.url);
            toast.success("Cover photo updated.");
        } catch (error: any) {
            Alert.alert("Error", error.message || "Failed to update cover photo");
        } finally {
            setIsCoverUploading(false);
        }
    };

    // --- Social Links Actions ---
    const addSocialLink = () => {
        if (!socialUrl.trim()) {
            toast.info("Please enter a URL.");
            return;
        }
        if (socialLinks.length >= 5) {
            toast.info("Maximum 5 social links allowed.");
            return;
        }
        setSocialLinks([...socialLinks, { platform: socialPlatform, url: socialUrl.trim() }]);
        setSocialUrl('');
        setSocialPlatform('website');
        setIsSocialModalVisible(false);
    };

    const removeSocialLink = (idx: number) => {
        setSocialLinks(socialLinks.filter((_, i) => i !== idx));
    };

    // Ask before throwing away edits
    // Same defaults the form starts from, so untouched empty fields don't count as changes
    const initialValues = React.useRef(
        JSON.stringify([
            user?.bio || "", user?.tagline || "", user?.location || "", user?.companyName || "",
            user?.companyWebsite || "", user?.industry || "", user?.coverPhoto || "",
            (user as any)?.skills || [], user?.services || [],
        ])
    ).current;
    const isDirty =
        JSON.stringify([bio, tagline, location, companyName, companyWebsite, industry, coverPhoto, skillList, services]) !== initialValues;
    const handleBack = () => {
        if (!isDirty || isSaving) {
            navigation.goBack();
            return;
        }
        Alert.alert("Discard changes?", "Your edits to your profile haven't been saved.", [
            { text: "Keep editing", style: "cancel" },
            { text: "Discard", style: "destructive", onPress: () => navigation.goBack() },
        ]);
    };

    const handleSaveProfile = async () => {
        setIsSaving(true);
        try {
            const payload: Record<string, unknown> = {
                bio,
                tagline,
                location,
                coverPhoto: coverPhoto.trim(),
                socialLinks,
            };
            if (isFreelancer) {
                payload.education = education;
                payload.experience = experience;
                payload.services = services;
                payload.skills = skillList;
                payload.portfolioUrl = portfolioUrl.trim();
                if (resumeUrl.trim()) {
                    payload.resumeUrl = resumeUrl.trim();
                    payload.resumePublicId = resumePublicId.trim();
                    payload.resumeFileName = resumeFileName.trim() || "resume.pdf";
                } else {
                    payload.resumeUrl = "";
                    payload.resumePublicId = "";
                    payload.resumeFileName = "";
                }
            } else {
                payload.companyName = companyName.trim();
                payload.companyWebsite = companyWebsite.trim();
                payload.industry = industry.trim();
            }
            await updateProfile(payload);
            Alert.alert("Success", "Profile updated successfully!");
            navigation.goBack();
        } catch (error: any) {
            Alert.alert("Error", error.message || "Failed to update profile");
        } finally {
            setIsSaving(false);
        }
    };

    // --- Education Actions ---
    const openEduModal = (index: number | null = null) => {
        if (index !== null) {
            setEduForm({
                ...education[index],
                currentlyStudying: education[index].endYear === "Present" || education[index].endYear === new Date().getFullYear().toString()
            });
            setEditingIndex(index);
        } else {
            setEduForm({ institution: "", degree: "", startYear: "", endYear: "", currentlyStudying: false });
            setEditingIndex(null);
        }
        setIsEduModalVisible(true);
    };

    const saveEducation = () => {
        if (!eduForm.institution || !eduForm.degree) {
            Alert.alert("Missing Info", "Please provide at least institution and degree.");
            return;
        }
        if (editingIndex !== null) {
            const newEdu = [...education];
            newEdu[editingIndex] = eduForm;
            setEducation(newEdu);
        } else {
            setEducation([...education, eduForm]);
        }
        setIsEduModalVisible(false);
    };

    const deleteEducation = (index: number) => {
        Alert.alert("Delete", "Are you sure you want to remove this education entry?", [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => {
                setEducation(education.filter((_, i) => i !== index));
            }}
        ]);
    };

    // --- Experience Actions ---
    const openExpModal = (index: number | null = null) => {
        if (index !== null) {
            setExpForm({
                ...experience[index],
                currentlyWorking: experience[index].endYear === "Present" || experience[index].endYear === new Date().getFullYear().toString()
            });
            setEditingIndex(index);
        } else {
            setExpForm({ company: "", role: "", startYear: "", endYear: "", description: "", currentlyWorking: false });
            setEditingIndex(null);
        }
        setIsExpModalVisible(true);
    };

    const saveExperience = () => {
        if (!expForm.company || !expForm.role) {
            Alert.alert("Missing Info", "Please provide at least company and role.");
            return;
        }
        if (editingIndex !== null) {
            const newExp = [...experience];
            newExp[editingIndex] = expForm;
            setExperience(newExp);
        } else {
            setExperience([...experience, expForm]);
        }
        setIsExpModalVisible(false);
    };

    const deleteExperience = (index: number) => {
        Alert.alert("Delete", "Are you sure you want to remove this experience entry?", [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => {
                setExperience(experience.filter((_, i) => i !== index));
            }}
        ]);
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <BrowseScreenHeader
                title="Edit Profile"
                subtitle="Photo, bio, skills & portfolio"
                leftAction={
                    <BrowseHeaderIconButton onPress={handleBack} accessibilityLabel="Go back">
                        <Feather name="arrow-left" size={20} color="#fff" />
                    </BrowseHeaderIconButton>
                }
                rightActions={
                    <TouchableOpacity onPress={handleSaveProfile} disabled={isSaving} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        {isSaving ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <Text style={styles.saveBtnText}>Save</Text>
                        )}
                    </TouchableOpacity>
                }
            />

            <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* Cover Photo Section */}
                <View style={styles.coverSection}>
                    {coverPhoto ? (
                        <ImageBackground source={{ uri: coverPhoto }} style={styles.coverImage} resizeMode="cover">
                            <View style={styles.coverOverlay} />
                            <TouchableOpacity
                                style={styles.coverCameraBtn}
                                onPress={() => setIsCoverSheetVisible(true)}
                                disabled={isCoverUploading}
                            >
                                {isCoverUploading ? (
                                    <ActivityIndicator size="small" color="#fff" />
                                ) : (
                                    <Feather name="camera" size={16} color="#fff" />
                                )}
                            </TouchableOpacity>
                        </ImageBackground>
                    ) : (
                        <View style={[styles.coverPlaceholder, { backgroundColor: colors.primary + '20' }]}>
                            <TouchableOpacity
                                style={[styles.coverCameraBtn, { backgroundColor: 'rgba(0,0,0,0.3)' }]}
                                onPress={() => setIsCoverSheetVisible(true)}
                                disabled={isCoverUploading}
                            >
                                {isCoverUploading ? (
                                    <ActivityIndicator size="small" color="#fff" />
                                ) : (
                                    <Feather name="camera" size={16} color="#fff" />
                                )}
                            </TouchableOpacity>
                            <Feather name="image" size={28} color={colors.primary + '40'} />
                            <Text style={[styles.coverPlaceholderText, { color: colors.mutedForeground }]}>Add cover photo</Text>
                        </View>
                    )}
                    {/* Avatar preview overlapping cover */}
                    <View style={styles.coverAvatarOverlap}>
                        <View style={[styles.coverAvatarBorder, { borderColor: colors.card, backgroundColor: colors.card }]}>
                            {user?.avatar || user?.profilePic ? (
                                <Image source={{ uri: user.avatar || user.profilePic }} style={styles.coverAvatarImg} />
                            ) : (
                                <View style={[styles.coverAvatarFallback, { backgroundColor: colors.primary }]}>
                                    <Text style={styles.coverAvatarInitial}>{user?.name?.charAt(0) || '?'}</Text>
                                </View>
                            )}
                        </View>
                    </View>
                </View>

                {/* Basic Info Section */}
                <SectionHeader title="Basic Info" icon="user" colors={colors} />
                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Tagline</Text>
                    <TextInput
                        style={[styles.input, { color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: colors.border }]}
                        value={tagline}
                        onChangeText={setTagline}
                        placeholder="Your role or headline"
                        placeholderTextColor={colors.mutedForeground}
                    />
                    
                    <Text style={[styles.inputLabel, { color: colors.mutedForeground, marginTop: 12 }]}>Location</Text>
                    <TextInput
                        style={[styles.input, { color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: colors.border }]}
                        value={location}
                        onChangeText={setLocation}
                        placeholder="City, State"
                        placeholderTextColor={colors.mutedForeground}
                    />

                    <Text style={[styles.inputLabel, { color: colors.mutedForeground, marginTop: 12 }]}>Bio</Text>
                    <TextInput
                        style={[styles.textArea, { color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: colors.border }]}
                        value={bio}
                        onChangeText={setBio}
                        multiline
                        numberOfLines={4}
                        placeholder="Tell us about yourself..."
                        placeholderTextColor={colors.mutedForeground}
                    />
                </View>

                {!isFreelancer && (
                    <>
                        <SectionHeader title="Company Details" icon="briefcase" colors={colors} />
                        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Company Name</Text>
                            <TextInput
                                style={[styles.input, { color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: colors.border }]}
                                value={companyName}
                                onChangeText={setCompanyName}
                                placeholder="Company name"
                                placeholderTextColor={colors.mutedForeground}
                            />
                            
                            <Text style={[styles.inputLabel, { color: colors.mutedForeground, marginTop: 12 }]}>Website Link</Text>
                            <View style={styles.portfolioInputRow}>
                                <Feather name="globe" size={18} color={colors.mutedForeground} style={styles.inputIconLeft} />
                                <TextInput
                                    style={[styles.input, { flex: 1, color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: "transparent", paddingLeft: 40, marginBottom: 0 }]}
                                    value={companyWebsite}
                                    onChangeText={setCompanyWebsite}
                                    placeholder="Company website"
                                    placeholderTextColor={colors.mutedForeground}
                                    keyboardType="url"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                />
                            </View>

                            <Text style={[styles.inputLabel, { color: colors.mutedForeground, marginTop: 12 }]}>Industry</Text>
                            <TextInput
                                style={[styles.input, { color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: colors.border }]}
                                value={industry}
                                onChangeText={setIndustry}
                                placeholder="e.g. Technology, Healthcare, Finance"
                                placeholderTextColor={colors.mutedForeground}
                            />
                        </View>
                    </>
                )}

                {isFreelancer && (
                    <>
                        <SectionHeader title="Portfolio link" icon="link" colors={colors} />
                        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>
                                Website (Behance, Dribbble, personal site)
                            </Text>
                            <View style={styles.portfolioInputRow}>
                                <Feather name="globe" size={18} color={colors.mutedForeground} style={styles.inputIconLeft} />
                                <TextInput
                                    style={[styles.input, { flex: 1, color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: "transparent", paddingLeft: 40, marginBottom: 0 }]}
                                    value={portfolioUrl}
                                    onChangeText={setPortfolioUrl}
                                    placeholder="https://yourportfolio.com"
                                    placeholderTextColor={colors.mutedForeground}
                                    keyboardType="url"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                />
                                <TouchableOpacity
                                    style={[
                                        styles.portfolioEyeBtn,
                                        { opacity: portfolioPreviewUrl ? 1 : 0.45 },
                                    ]}
                                    onPress={handlePreviewPortfolio}
                                    disabled={!portfolioPreviewUrl}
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
                        </View>
                    </>
                )}

                {isFreelancer ? (
                    <>
                        <SectionHeader title="Resume (PDF)" icon="file-text" colors={colors} />
                        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>
                                Optional — max 5MB. Hiring managers open it from your profile.
                            </Text>
                            {resumeUrl ? (
                                <View style={[styles.resumeRow, { borderColor: colors.border, backgroundColor: colors.muted + "10" }]}>
                                    <Feather name="file-text" size={20} color={colors.primary} />
                                    <Text style={[styles.resumeName, { color: colors.foreground }]} numberOfLines={2}>
                                        {resumeFileName || "resume.pdf"}
                                    </Text>
                                    <View style={styles.resumeIconActions}>
                                        <TouchableOpacity
                                            onPress={handleViewResume}
                                            disabled={isUploadingResume || isSaving}
                                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                            accessibilityLabel="View resume"
                                        >
                                            <Feather name="eye" size={18} color={colors.primary} />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            onPress={handleRemoveResume}
                                            disabled={isUploadingResume}
                                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                            accessibilityLabel="Remove resume"
                                        >
                                            <Feather name="trash-2" size={18} color={colors.destructive} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ) : null}
                            <TouchableOpacity
                                style={[styles.uploadResumeBtn, { borderColor: colors.primary }]}
                                onPress={() => void handlePickResume()}
                                disabled={isUploadingResume || isSaving}
                            >
                                {isUploadingResume ? (
                                    <ActivityIndicator color={colors.primary} />
                                ) : (
                                    <Text style={{ color: colors.primary, fontWeight: "600" }}>
                                        {resumeUrl ? "Replace resume" : "Upload resume (PDF)"}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </>
                ) : null}

                {isFreelancer && (
                    <>
                        <SectionHeader title="Your Services" icon="settings" colors={colors} />
                        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Add a service (e.g. Graphic Design)</Text>
                            <View style={styles.addServiceRow}>
                                <TextInput
                                    style={[styles.input, { flex: 1, color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: colors.border }]}
                                    value={newService}
                                    onChangeText={setNewService}
                                    placeholder="Type a service..."
                                    placeholderTextColor={colors.mutedForeground}
                                />
                                <TouchableOpacity 
                                    style={[styles.addBtnSmall, { backgroundColor: colors.primary }]}
                                    onPress={() => {
                                        if (newService.trim()) {
                                            if (!services.includes(newService.trim())) {
                                                setServices([...services, newService.trim()]);
                                            }
                                            setNewService("");
                                        }
                                    }}
                                >
                                    <Feather name="plus" size={20} color="#fff" />
                                </TouchableOpacity>
                            </View>
                            
                            {services.length > 0 && (
                                <View style={styles.servicesChipContainer}>
                                    {services.map((s, idx) => (
                                        <View key={idx} style={[styles.serviceChip, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "30" }]}>
                                            <Text style={[styles.serviceChipText, { color: colors.primary }]}>{s}</Text>
                                            <TouchableOpacity onPress={() => setServices(services.filter((_, i) => i !== idx))}>
                                                <Feather name="x" size={14} color={colors.primary} />
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </View>
                            )}
                        </View>
                    </>
                )}

                {isFreelancer && (
                    <>
                        <SectionHeader title="Skills" icon="award" colors={colors} />
                        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>
                                Skills help you show up in "Recommended for you" and job alerts
                            </Text>
                            <View style={styles.addServiceRow}>
                                <TextInput
                                    style={[styles.input, { flex: 1, color: colors.foreground, backgroundColor: colors.muted + "10", borderColor: colors.border }]}
                                    value={newSkill}
                                    onChangeText={setNewSkill}
                                    onSubmitEditing={addSkill}
                                    returnKeyType="done"
                                    placeholder="Add a skill"
                                    placeholderTextColor={colors.mutedForeground}
                                />
                                <TouchableOpacity style={[styles.addBtnSmall, { backgroundColor: colors.primary }]} onPress={addSkill} accessibilityLabel="Add skill">
                                    <Feather name="plus" size={20} color={colors.onButtonPrimary} />
                                </TouchableOpacity>
                            </View>
                            {skillList.length > 0 && (
                                <View style={styles.servicesChipContainer}>
                                    {skillList.map((sk, idx) => (
                                        <View key={`${sk}-${idx}`} style={[styles.serviceChip, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "30" }]}>
                                            <Text style={[styles.serviceChipText, { color: colors.primary }]}>{sk}</Text>
                                            <TouchableOpacity onPress={() => setSkillList(skillList.filter((_, i) => i !== idx))} accessibilityLabel={`Remove ${sk}`}>
                                                <Feather name="x" size={14} color={colors.primary} />
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </View>
                            )}
                        </View>

                        <TouchableOpacity
                            style={[styles.card, styles.portfolioLinkRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                            onPress={() => navigation.navigate("PortfolioEditor")}
                        >
                            <Feather name="grid" size={18} color={colors.primary} />
                            <Text style={[styles.serviceChipText, { color: colors.foreground, flex: 1 }]}>Portfolio projects</Text>
                            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
                        </TouchableOpacity>
                    </>
                )}

                {/* Social Links Section */}
                {isFreelancer && (
                    <>
                        <SectionHeader title="Social Links" icon="link" colors={colors} />
                        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Add up to 5 social links to your profile</Text>
                            {socialLinks.map((link, idx) => (
                                <View key={`sl-${idx}`} style={[styles.socialLinkRow, { borderBottomColor: colors.border }]}>
                                    <View style={[styles.socialLinkIconBox, { backgroundColor: colors.primary + '10' }]}>
                                        <Ionicons
                                            name={(SOCIAL_PLATFORMS.find(p => p.id === link.platform)?.icon || 'globe-outline') as any}
                                            size={18}
                                            color={colors.primary}
                                        />
                                    </View>
                                    <View style={styles.socialLinkInfo}>
                                        <Text style={[styles.socialLinkPlatform, { color: colors.foreground }]}>
                                            {SOCIAL_PLATFORMS.find(p => p.id === link.platform)?.label || link.platform}
                                        </Text>
                                        <Text style={[styles.socialLinkUrl, { color: colors.mutedForeground }]} numberOfLines={1}>
                                            {link.url}
                                        </Text>
                                    </View>
                                    <TouchableOpacity onPress={() => removeSocialLink(idx)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                        <Feather name="trash-2" size={16} color={colors.destructive} />
                                    </TouchableOpacity>
                                </View>
                            ))}
                            {socialLinks.length < 5 && (
                                <TouchableOpacity
                                    style={[styles.addSocialBtn, { borderColor: colors.primary }]}
                                    onPress={() => setIsSocialModalVisible(true)}
                                >
                                    <Feather name="plus" size={16} color={colors.primary} />
                                    <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 14 }}>Add</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </>
                )}


                {user?.role === "freelancer" && (
                    <>
                        <SectionHeader title="Network" icon="users" colors={colors} />
                        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 0 }]}>
                            <TouchableOpacity
                                style={[styles.networkRow, { borderBottomColor: colors.border }]}
                                onPress={() => navigation.navigate("FollowList", { mode: "following" })}
                            >
                                <View style={styles.networkRowLeft}>
                                    <Feather name="user-plus" size={18} color={colors.primary} />
                                    <Text style={[styles.networkRowLabel, { color: colors.foreground }]}>Following</Text>
                                </View>
                                <Text style={[styles.networkRowMeta, { color: colors.mutedForeground }]}>
                                    {formatFollowCount(user?.following)}
                                </Text>
                                <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.networkRow}
                                onPress={() => navigation.navigate("FollowList", { mode: "followers" })}
                            >
                                <View style={styles.networkRowLeft}>
                                    <Feather name="users" size={18} color={colors.purpleAccent} />
                                    <Text style={[styles.networkRowLabel, { color: colors.foreground }]}>Followers</Text>
                                </View>
                                <Text style={[styles.networkRowMeta, { color: colors.mutedForeground }]}>
                                    {formatFollowCount(user?.followers)}
                                </Text>
                                <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
                            </TouchableOpacity>
                        </View>
                        <Text style={[styles.networkHint, { color: colors.mutedForeground }]}>
                            Freelancers you follow and who follow you back. Discover more from Jobs and Community.
                        </Text>
                    </>
                )}

                {/* Education Section */}
                {isFreelancer && (
                    <>
                        <View style={styles.sectionHeaderRow}>
                            <SectionHeader title="Education" icon="book" colors={colors} />
                            <TouchableOpacity style={[styles.addInlineBtn, { backgroundColor: colors.primary + "10" }]} onPress={() => openEduModal()}>
                                <Feather name="plus" size={16} color={colors.primary} />
                                <Text style={[styles.addInlineLabel, { color: colors.primary }]}>Add</Text>
                            </TouchableOpacity>
                        </View>

                        {education.length > 0 ? (
                            education.map((edu, idx) => (
                                <HistoryItem 
                                    key={`edu-${idx}`}
                                    title={edu.degree}
                                    subtitle={edu.institution}
                                    date={`${edu.startYear} - ${edu.endYear}`}
                                    icon="book"
                                    colors={colors}
                                    onEdit={() => openEduModal(idx)}
                                    onDelete={() => deleteEducation(idx)}
                                />
                            ))
                        ) : (
                            <EmptyHistory placeholder="No education history added yet." colors={colors} />
                        )}
                    </>
                )}

                {/* Experience Section */}
                {isFreelancer && (
                    <>
                        <View style={styles.sectionHeaderRow}>
                            <SectionHeader title="Experience" icon="award" colors={colors} />
                            <TouchableOpacity style={[styles.addInlineBtn, { backgroundColor: colors.primary + "10" }]} onPress={() => openExpModal()}>
                                <Feather name="plus" size={16} color={colors.primary} />
                                <Text style={[styles.addInlineLabel, { color: colors.primary }]}>Add</Text>
                            </TouchableOpacity>
                        </View>

                        {experience.length > 0 ? (
                            experience.map((exp, idx) => (
                                <HistoryItem 
                                    key={`exp-${idx}`}
                                    title={exp.role}
                                    subtitle={exp.company}
                                    date={`${exp.startYear} - ${exp.endYear}`}
                                    icon="award"
                                    colors={colors}
                                    onEdit={() => openExpModal(idx)}
                                    onDelete={() => deleteExperience(idx)}
                                />
                            ))
                        ) : (
                            <EmptyHistory placeholder="No work experience added yet." colors={colors} />
                        )}
                    </>
                )}

                <View style={{ height: 40 }} />
            </KeyboardAwareScrollViewCompat>

            {/* Modal: Add/Edit Education */}
            <Modal visible={isEduModalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={{ flex: 1 }} onPress={() => setIsEduModalVisible(false)} />
                    <KeyboardAvoidingView 
                        behavior={Platform.OS === "ios" ? "padding" : undefined}
                    >
                        <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.foreground }]}>{editingIndex !== null ? "Edit Education" : "Add Education"}</Text>
                                <TouchableOpacity onPress={() => setIsEduModalVisible(false)}>
                                    <Feather name="x" size={20} color={colors.mutedForeground} />
                                </TouchableOpacity>
                            </View>
                            
                            <KeyboardAwareScrollViewCompat style={{ maxHeight: 450 }} showsVerticalScrollIndicator={false}>
                                <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Institution</Text>
                                <TextInput 
                                    style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted + "05" }]} 
                                    value={eduForm.institution} 
                                    onChangeText={t => setEduForm({...eduForm, institution: t})}
                                    placeholder="School, college or institute"
                                    placeholderTextColor={colors.mutedForeground}
                                />

                                <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Degree</Text>
                                <TextInput 
                                    style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted + "05" }]} 
                                    value={eduForm.degree} 
                                    onChangeText={t => setEduForm({...eduForm, degree: t})}
                                    placeholder="e.g. Bachelor of Science in Design"
                                    placeholderTextColor={colors.mutedForeground}
                                />

                                <View style={styles.checkboxRow}>
                                    <TouchableOpacity 
                                        style={[styles.checkbox, { borderColor: eduForm.currentlyStudying ? colors.primary : colors.border, backgroundColor: eduForm.currentlyStudying ? colors.primary : "transparent" }]}
                                        onPress={() => {
                                            const newState = !eduForm.currentlyStudying;
                                            setEduForm({
                                                ...eduForm,
                                                currentlyStudying: newState,
                                                endYear: newState ? new Date().getFullYear().toString() : ""
                                            });
                                        }}
                                    >
                                        {eduForm.currentlyStudying && <Feather name="check" size={12} color="#fff" />}
                                    </TouchableOpacity>
                                    <Text style={[styles.checkboxLabel, { color: colors.foreground }]}>I am currently studying here</Text>
                                </View>

                                <View style={styles.modalRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Start Year</Text>
                                        <TextInput 
                                            style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted + "05" }]} 
                                            value={eduForm.startYear} 
                                            onChangeText={t => setEduForm({...eduForm, startYear: t.replace(/[^0-9]/g, "")})}
                                            keyboardType="number-pad"
                                            maxLength={4}
                                            placeholder="YYYY"
                                            placeholderTextColor={colors.mutedForeground}
                                        />
                                    </View>
                                    <View style={{ width: 16 }} />
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>End Year</Text>
                                        <TextInput 
                                            style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: eduForm.currentlyStudying ? colors.muted + "10" : colors.muted + "05" }]} 
                                            value={eduForm.endYear} 
                                            onChangeText={t => setEduForm({...eduForm, endYear: t})}
                                            placeholder="or Present"
                                            placeholderTextColor={colors.mutedForeground}
                                            editable={!eduForm.currentlyStudying}
                                        />
                                    </View>
                                </View>
                            </KeyboardAwareScrollViewCompat>

                            <View style={styles.modalActions}>
                                <TouchableOpacity style={[styles.modalCancelBtn, { borderColor: colors.border }]} onPress={() => setIsEduModalVisible(false)}>
                                    <Text style={[styles.modalCancelText, { color: colors.foreground }]}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.modalSaveBtn, { backgroundColor: colors.buttonPrimary }]} onPress={saveEducation}>
                                    <Text style={[styles.modalSaveText, { color: colors.onButtonPrimary }]}>Done</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            {/* Modal: Add/Edit Experience */}
            <Modal visible={isExpModalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={{ flex: 1 }} onPress={() => setIsExpModalVisible(false)} />
                    <KeyboardAvoidingView 
                        behavior={Platform.OS === "ios" ? "padding" : undefined}
                    >
                        <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.foreground }]}>{editingIndex !== null ? "Edit Experience" : "Add Experience"}</Text>
                                <TouchableOpacity onPress={() => setIsExpModalVisible(false)}>
                                    <Feather name="x" size={20} color={colors.mutedForeground} />
                                </TouchableOpacity>
                            </View>
                            
                            <KeyboardAwareScrollViewCompat style={{ maxHeight: 500 }} showsVerticalScrollIndicator={false}>
                                <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Company</Text>
                                <TextInput 
                                    style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted + "05" }]} 
                                    value={expForm.company} 
                                    onChangeText={t => setExpForm({...expForm, company: t})}
                                    placeholder="Company or client"
                                    placeholderTextColor={colors.mutedForeground}
                                />

                                <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Role</Text>
                                <TextInput 
                                    style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted + "05" }]} 
                                    value={expForm.role} 
                                    onChangeText={t => setExpForm({...expForm, role: t})}
                                    placeholder="Your role or headline"
                                    placeholderTextColor={colors.mutedForeground}
                                />

                                <View style={styles.checkboxRow}>
                                    <TouchableOpacity 
                                        style={[styles.checkbox, { borderColor: expForm.currentlyWorking ? colors.primary : colors.border, backgroundColor: expForm.currentlyWorking ? colors.primary : "transparent" }]}
                                        onPress={() => {
                                            const newState = !expForm.currentlyWorking;
                                            setExpForm({
                                                ...expForm,
                                                currentlyWorking: newState,
                                                endYear: newState ? new Date().getFullYear().toString() : ""
                                            });
                                        }}
                                    >
                                        {expForm.currentlyWorking && <Feather name="check" size={12} color="#fff" />}
                                    </TouchableOpacity>
                                    <Text style={[styles.checkboxLabel, { color: colors.foreground }]}>I am currently working in this role</Text>
                                </View>

                                <View style={styles.modalRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Start Year</Text>
                                        <TextInput 
                                            style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted + "05" }]} 
                                            value={expForm.startYear} 
                                            onChangeText={t => setExpForm({...expForm, startYear: t.replace(/[^0-9]/g, "")})}
                                            keyboardType="number-pad"
                                            maxLength={4}
                                            placeholder="YYYY"
                                            placeholderTextColor={colors.mutedForeground}
                                        />
                                    </View>
                                    <View style={{ width: 16 }} />
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>End Year</Text>
                                        <TextInput 
                                            style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: expForm.currentlyWorking ? colors.muted + "10" : colors.muted + "05" }]} 
                                            value={expForm.endYear} 
                                            onChangeText={t => setExpForm({...expForm, endYear: t})}
                                            placeholder="or Present"
                                            placeholderTextColor={colors.mutedForeground}
                                            editable={!expForm.currentlyWorking}
                                        />
                                    </View>
                                </View>

                                <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Description</Text>
                                <TextInput 
                                    style={[styles.modalInput, { height: 100, paddingVertical: 10, textAlignVertical: "top", color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted + "05" }]} 
                                    value={expForm.description} 
                                    onChangeText={t => setExpForm({...expForm, description: t})}
                                    multiline
                                    placeholder="Describe your responsibilities and achievements..."
                                    placeholderTextColor={colors.mutedForeground}
                                />
                            </KeyboardAwareScrollViewCompat>

                            <View style={styles.modalActions}>
                                <TouchableOpacity style={[styles.modalCancelBtn, { borderColor: colors.border }]} onPress={() => setIsExpModalVisible(false)}>
                                    <Text style={[styles.modalCancelText, { color: colors.foreground }]}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.modalSaveBtn, { backgroundColor: colors.buttonPrimary }]} onPress={saveExperience}>
                                    <Text style={[styles.modalSaveText, { color: colors.onButtonPrimary }]}>Done</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            {/* Modal: Add Social Link */}
            <Modal visible={isSocialModalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={{ flex: 1 }} onPress={() => setIsSocialModalVisible(false)} />
                    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
                        <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.foreground }]}>Add Social Link</Text>
                                <TouchableOpacity onPress={() => setIsSocialModalVisible(false)}>
                                    <Feather name="x" size={20} color={colors.mutedForeground} />
                                </TouchableOpacity>
                            </View>

                            <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Platform</Text>
                            <View style={styles.platformGrid}>
                                {SOCIAL_PLATFORMS.map((p) => (
                                    <TouchableOpacity
                                        key={p.id}
                                        style={[
                                            styles.platformOption,
                                            {
                                                backgroundColor: socialPlatform === p.id ? colors.primary + '15' : colors.muted + '10',
                                                borderColor: socialPlatform === p.id ? colors.primary : 'transparent',
                                            }
                                        ]}
                                        onPress={() => setSocialPlatform(p.id)}
                                    >
                                        <Ionicons name={p.icon as any} size={18} color={socialPlatform === p.id ? colors.primary : colors.mutedForeground} />
                                        <Text style={[
                                            styles.platformOptionText,
                                            { color: socialPlatform === p.id ? colors.primary : colors.foreground }
                                        ]}>{p.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>URL</Text>
                            <TextInput
                                style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted + '05' }]}
                                value={socialUrl}
                                onChangeText={setSocialUrl}
                                placeholder="https://github.com/username"
                                placeholderTextColor={colors.mutedForeground}
                                keyboardType="url"
                                autoCapitalize="none"
                                autoCorrect={false}
                            />

                            <View style={styles.modalActions}>
                                <TouchableOpacity style={[styles.modalCancelBtn, { borderColor: colors.border }]} onPress={() => setIsSocialModalVisible(false)}>
                                    <Text style={[styles.modalCancelText, { color: colors.foreground }]}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.modalSaveBtn, { backgroundColor: colors.buttonPrimary }]} onPress={addSocialLink}>
                                    <Text style={[styles.modalSaveText, { color: colors.onButtonPrimary }]}>Add</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            {/* Cover Photo ActionSheet */}
            <CustomActionSheet
                visible={isCoverSheetVisible}
                onClose={() => setIsCoverSheetVisible(false)}
                title="Update Cover Photo"
                description="Choose a banner image for your profile"
                actions={[
                    { label: "Take Photo", icon: "camera", onPress: () => pickCoverImage(true) },
                    { label: "Choose from Library", icon: "image", onPress: () => pickCoverImage(false) },
                    {
                        label: "Remove Cover",
                        icon: "trash-2",
                        destructive: true,
                        onPress: () => setCoverPhoto(''),
                    }
                ]}
            />
        </View>
    );
}

// --- Helper Components ---

function SectionHeader({ title, icon, colors }: { title: string; icon: string; colors: any }) {
    return (
        <View style={styles.sectionHeader}>
            <Feather name={icon as any} size={18} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
        </View>
    );
}

function HistoryItem({ title, subtitle, date, icon, colors, onEdit, onDelete }: any) {
    return (
        <View style={[styles.historyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.historyIconBox, { backgroundColor: colors.primary + "10" }]}>
                <Feather name={icon} size={20} color={colors.primary} />
            </View>
            <View style={styles.historyInfo}>
                <Text style={[styles.historyTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
                <Text style={[styles.historySubtitle, { color: colors.mutedForeground }]} numberOfLines={1}>{subtitle}</Text>
                <View style={styles.dateBadge}>
                    <Feather name="calendar" size={10} color={colors.mutedForeground} style={{ marginRight: 4 }} />
                    <Text style={[styles.historyDate, { color: colors.mutedForeground }]}>{date}</Text>
                </View>
            </View>
            <View style={styles.historyActions}>
                <TouchableOpacity onPress={onEdit} style={[styles.actionIconButton, { backgroundColor: colors.primary + "10" }]}>
                    <Feather name="edit-2" size={14} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={onDelete} style={[styles.actionIconButton, { backgroundColor: colors.destructive + "10" }]}>
                    <Feather name="trash-2" size={14} color={colors.destructive} />
                </TouchableOpacity>
            </View>
        </View>
    );
}

function EmptyHistory({ placeholder, colors }: { placeholder: string, colors: any }) {
    return (
        <View style={[styles.emptyCard, { borderColor: colors.border }]}>
            <Text style={{ color: colors.mutedForeground, fontStyle: "italic", fontSize: 13 }}>{placeholder}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    portfolioLinkRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    container: { flex: 1 },
    saveBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
    scrollContent: { padding: 16 },
    sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10, marginTop: 8 },
    sectionTitle: { fontSize: 14, fontWeight: "800" },
    sectionHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10, marginTop: 16 },
    card: { padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 10 },
    inputLabel: { fontSize: 11, fontWeight: "700", marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.3 },
    input: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, borderWidth: 1 },
    textArea: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, height: 90, textAlignVertical: "top", borderWidth: 1 },
    addInlineBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
    addInlineLabel: { fontSize: 12, fontWeight: "700" },
    historyCard: { 
        flexDirection: "row", 
        alignItems: "center", 
        padding: 16, 
        borderRadius: 18, 
        borderWidth: 1, 
        marginBottom: 12, 
        gap: 14,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 8,
        elevation: 1,
    },
    historyIconBox: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    historyInfo: { flex: 1 },
    historyTitle: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
    historySubtitle: { fontSize: 13, fontWeight: "500", opacity: 0.8 },
    dateBadge: { flexDirection: "row", alignItems: "center", marginTop: 6 },
    historyDate: { fontSize: 11, fontWeight: "600" },
    historyActions: { flexDirection: "row", gap: 8 },
    actionIconButton: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    emptyCard: { padding: 24, borderRadius: 18, borderWidth: 1, borderStyle: "dashed", alignItems: "center", justifyContent: "center" },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    modalContent: { 
        borderTopLeftRadius: 32, 
        borderTopRightRadius: 32, 
        padding: 24, 
        paddingBottom: Platform.OS === "ios" ? 40 : 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 20,
    },
    modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    modalTitle: { fontSize: 20, fontFamily: Fonts.headingHeavy},
    modalLabel: { fontSize: 12, fontWeight: "700", marginBottom: 8, marginTop: 16, textTransform: "uppercase", letterSpacing: 0.5 },
    modalInput: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, borderWidth: 1 },
    modalRow: { flexDirection: "row" },
    modalActions: { flexDirection: "row", gap: 12, marginTop: 28 },
    modalCancelBtn: { flex: 1, height: 50, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    modalCancelText: { fontSize: 15, fontWeight: "600" },
    modalSaveBtn: { flex: 2, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    modalSaveText: { fontSize: 15, fontWeight: "700" },
    checkboxRow: { flexDirection: "row", alignItems: "center", marginTop: 20, marginBottom: 4 },
    checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginRight: 10 },
    checkboxLabel: { fontSize: 14, fontWeight: "600" },
    networkRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 8,
    },
    networkRowLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
    networkRowLabel: { fontSize: 14, fontWeight: "600" },
    networkRowMeta: { fontSize: 13, fontWeight: "600", marginRight: 2 },
    networkHint: { fontSize: 11, lineHeight: 16, marginTop: 6, marginBottom: 6, paddingHorizontal: 4 },
    addServiceRow: { flexDirection: "row", gap: 8, alignItems: "center" },
    addBtnSmall: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    servicesChipContainer: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
    serviceChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
    serviceChipText: { fontSize: 12, fontWeight: "600" },
    portfolioInputRow: {
        flexDirection: "row",
        alignItems: "center",
        position: "relative",
        gap: 8,
    },
    portfolioEyeBtn: {
        width: 40,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
    },
    resumeIconActions: { flexDirection: "row", alignItems: "center", gap: 14 },
    resumeRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        marginTop: 10,
    },
    resumeName: { flex: 1, fontSize: 14, fontWeight: "600" },
    uploadResumeBtn: {
        marginTop: 12,
        paddingVertical: 12,
        borderRadius: 10,
        borderWidth: 1.5,
        alignItems: "center",
        justifyContent: "center",
    },
    inputIconLeft: { position: "absolute", left: 14, zIndex: 1 },

    // ===== COVER PHOTO =====
    coverSection: {
        position: 'relative',
        marginBottom: 30,
    },
    coverImage: {
        width: '100%',
        height: COVER_HEIGHT,
        borderRadius: 16,
        overflow: 'hidden',
        resizeMode: 'cover',
    },
    coverOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.1)',
        borderRadius: 16,
    },
    coverPlaceholder: {
        width: '100%',
        height: COVER_HEIGHT,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 6,
    },
    coverPlaceholderText: {
        fontSize: 12,
        fontWeight: '600',
    },
    coverCameraBtn: {
        position: 'absolute',
        top: 10,
        right: 10,
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: 'rgba(0,0,0,0.45)',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 5,
    },
    coverAvatarOverlap: {
        position: 'absolute',
        bottom: -24,
        left: 16,
        zIndex: 10,
    },
    coverAvatarBorder: {
        width: 64,
        height: 64,
        borderRadius: 32,
        borderWidth: 3,
        alignItems: 'center',
        justifyContent: 'center',
    },
    coverAvatarImg: {
        width: 54,
        height: 54,
        borderRadius: 27,
    },
    coverAvatarFallback: {
        width: 54,
        height: 54,
        borderRadius: 27,
        alignItems: 'center',
        justifyContent: 'center',
    },
    coverAvatarInitial: {
        color: '#fff',
        fontSize: 22,
        fontWeight: '700',
    },

    // ===== SOCIAL LINKS =====
    socialLinkRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 10,
    },
    socialLinkIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    socialLinkInfo: {
        flex: 1,
    },
    socialLinkPlatform: {
        fontSize: 14,
        fontWeight: '600',
    },
    socialLinkUrl: {
        fontSize: 12,
        marginTop: 1,
    },
    addSocialBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        marginTop: 12,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1.5,
    },
    platformGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 8,
    },
    platformOption: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1.5,
    },
    platformOptionText: {
        fontSize: 12,
        fontWeight: '600',
    },
});
