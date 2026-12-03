import React, { useState } from "react";
import {
    ActivityIndicator,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Alert,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp, CommonActions } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { buildJobPayload, type CreateJobForm } from "@/utils/jobValidation";
import { toast } from "@/components/AppFeedback";
import { Fonts } from "@/theme";
import { clearDraft, createJobDraftKey, lastJobPrefsKey, saveDraft } from "@/utils/drafts";

type JobPreviewParams = {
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

type JobPreviewRouteProp = RouteProp<{ JobPreview: JobPreviewParams }, "JobPreview">;

export default function JobPreviewScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<JobPreviewRouteProp>();
    const { user, addJob } = useApp();

    const params = route.params || {
        title: "",
        description: "",
        budget: "0",
        budgetType: "fixed",
        deadline: "",
        category: "General",
        location: "Remote",
        isRemote: true,
        skills: [],
    };

    const { title, description, budget, budgetType, deadline, category, location, isRemote, skills } = params;

    const [isPosting, setIsPosting] = useState(false);
    const topInsetOffset = Platform.OS === "ios" ? insets.top : 20;

    const handlePost = async () => {
        if (isPosting) return;
        setIsPosting(true);
        try {
            const form: CreateJobForm = {
                title,
                description,
                budget,
                budgetType: budgetType as "fixed" | "hourly",
                category,
                location,
                deadline,
                skills: Array.isArray(skills) ? skills.join(", ") : "",
            };
            const payload = buildJobPayload(form);
            await addJob(payload);
            // Posted: forget the draft and remember category/location for next time
            clearDraft(createJobDraftKey(user?._id));
            saveDraft(lastJobPrefsKey(user?._id), { category: payload.category, location: payload.location });
            toast.success("Job posted successfully!");
            navigation.dispatch(
                CommonActions.reset({
                    index: 0,
                    routes: [{ name: "Main", params: { screen: "Jobs" } }],
                })
            );
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : "Posting job failed";
            Alert.alert("Error", msg);
        } finally {
            setIsPosting(false);
        }
    };

    const displayDeadline = params.deadlineLabel || deadline || "Flexible";
    const skillList = Array.isArray(skills) ? skills : [];

    return (
        <View style={[styles.previewRootView, { backgroundColor: colors.background }]}>
            <View style={[styles.previewHeaderBar, { paddingTop: topInsetOffset + 6, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Feather name="arrow-left" size={22} color={colors.foreground} />
                </TouchableOpacity>
                <Text style={[styles.previewHeaderTextLabel, { color: colors.foreground }]}>Job Preview</Text>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Feather name="edit-2" size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={[styles.previewContentArea, { paddingBottom: 120 }]} showsVerticalScrollIndicator={false}>
                <View style={styles.stepperContainer}>
                    {[1, 2, 3].map((i) => {
                        const isCompleted = i < 2;
                        const isActive = i === 2;
                        return (
                            <React.Fragment key={i}>
                                <View
                                    style={[
                                        styles.stepCircle,
                                        {
                                            backgroundColor: isActive || isCompleted ? colors.headerBackground : colors.background,
                                            borderColor: isActive || isCompleted ? colors.headerBackground : colors.border,
                                            borderWidth: 2,
                                        },
                                    ]}
                                >
                                    <Text style={[styles.stepNum, { color: isActive || isCompleted ? "#fff" : colors.mutedForeground }]}>{i}</Text>
                                </View>
                                {i < 3 && <View style={[styles.stepLine, { backgroundColor: i < 2 ? colors.headerBackground : colors.border }]} />}
                            </React.Fragment>
                        );
                    })}
                </View>

                <View style={[styles.feedbackBannerRow, { backgroundColor: colors.blueLight, borderColor: colors.primary + "30" }]}>
                    <Feather name="eye" size={16} color={colors.primary} />
                    <Text style={[styles.feedbackBannerCopy, { color: colors.primary }]}>This is how your job will appear to freelancers</Text>
                </View>

                <View style={[styles.simulationJobCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={[styles.projectTypeBadge, { backgroundColor: colors.primary + "18" }]}>
                        <Text style={[styles.projectTypeLabel, { color: colors.primary }]}>{category}</Text>
                    </View>
                    <Text style={[styles.previewJobTitle, { color: colors.foreground }]}>{title || "Untitled Job"}</Text>

                    <View style={styles.metricsSummaryGrid}>
                        {[
                            { icon: "wallet" as const, label: "Budget", value: budget ? `₹${budget}${budgetType === "hourly" ? "/hr" : ""}` : "Not set", color: colors.primary },
                            { icon: "map-pin" as const, label: "Location", value: location || "Remote", color: colors.purpleAccent },
                            { icon: "calendar" as const, label: "Deadline", value: displayDeadline, color: colors.warning },
                        ].map((item) => (
                            <View key={item.label} style={[styles.metricDisplayCell, { backgroundColor: colors.muted }]}>
                                <View style={[styles.metricIconSurface, { backgroundColor: item.color + "18" }]}>
                                    <Feather name={item.icon as any} size={14} color={item.color} />
                                </View>
                                <Text style={[styles.metricLabelCopy, { color: colors.mutedForeground }]}>{item.label}</Text>
                                <Text style={[styles.metricValueCopy, { color: colors.foreground }]} numberOfLines={2}>{item.value}</Text>
                            </View>
                        ))}
                    </View>

                    {skillList.length > 0 ? (
                        <>
                            <Text style={[styles.descriptionHeaderLabel, { color: colors.foreground }]}>Required Skills</Text>
                            <View style={styles.skillsRow}>
                                {skillList.map((skill) => (
                                    <View key={skill} style={[styles.skillChip, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                        <Text style={[styles.skillChipText, { color: colors.foreground }]}>{skill}</Text>
                                    </View>
                                ))}
                            </View>
                        </>
                    ) : null}

                    <Text style={[styles.descriptionHeaderLabel, { color: colors.foreground }]}>Description</Text>
                    <Text style={[styles.descriptionBodyContext, { color: colors.mutedForeground }]}>{description || "No description provided."}</Text>

                    <View style={[styles.authorAttributionRow, { borderTopColor: colors.border }]}>
                        {user?.avatar ? (
                            <Image source={{ uri: user.avatar }} style={styles.authorAvatarImg} />
                        ) : (
                            <View style={[styles.authorAvatarSurface, { backgroundColor: colors.headerBackground }]}>
                                <Text style={styles.authorAvatarInitials}>{(user?.name || "U").charAt(0)}</Text>
                            </View>
                        )}
                        <View>
                            <Text style={[styles.authorRoleLabel, { color: colors.mutedForeground }]}>Posted by</Text>
                            <Text style={[styles.authorNameHeading, { color: colors.foreground }]}>{user?.name || "You"}</Text>
                        </View>
                    </View>
                </View>
            </ScrollView>

            <View
                style={[
                    styles.bottomConversionActionArea,
                    {
                        backgroundColor: colors.card,
                        borderTopColor: colors.border,
                        paddingBottom: Platform.OS === "ios" ? insets.bottom + 10 : 24,
                    },
                ]}
            >
                <TouchableOpacity
                    style={[styles.secondaryEditActionBtn, { borderColor: colors.border }]}
                    onPress={() => navigation.goBack()}
                    disabled={isPosting}
                >
                    <Feather name="edit-2" size={16} color={colors.foreground} />
                    <Text style={[styles.secondaryEditLabel, { color: colors.foreground }]}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.primaryPostActionBtn, { backgroundColor: colors.buttonPrimary, opacity: isPosting ? 0.7 : 1 }]}
                    onPress={handlePost}
                    disabled={isPosting}
                    activeOpacity={0.85}
                >
                    {isPosting ? (
                        <ActivityIndicator color={colors.onButtonPrimary} size="small" />
                    ) : (
                        <>
                            <Feather name="send" size={16} color={colors.onButtonPrimary} />
                            <Text style={[styles.primaryPostActionLabel, { color: colors.onButtonPrimary }]}>Post Job</Text>
                        </>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    previewRootView: { flex: 1 },
    previewHeaderBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
    previewHeaderTextLabel: { fontSize: 16, fontWeight: "700" },
    previewContentArea: { padding: 16 },
    feedbackBannerRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 16 },
    feedbackBannerCopy: { flex: 1, fontSize: 13, fontWeight: "500" },
    simulationJobCard: { borderRadius: 20, padding: 20, borderWidth: 1, marginBottom: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 4 },
    projectTypeBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, alignSelf: "flex-start", marginBottom: 10 },
    projectTypeLabel: { fontSize: 11, fontWeight: "600" },
    previewJobTitle: { fontSize: 20, fontFamily: Fonts.heading, lineHeight: 28, marginBottom: 14 },
    metricsSummaryGrid: { flexDirection: "row", gap: 10, marginBottom: 16 },
    metricDisplayCell: { flex: 1, borderRadius: 12, padding: 12, gap: 4 },
    metricIconSurface: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 2 },
    metricLabelCopy: { fontSize: 10, fontWeight: "400" },
    metricValueCopy: { fontSize: 13, fontWeight: "700" },
    descriptionHeaderLabel: { fontSize: 15, fontWeight: "700", marginBottom: 8, marginTop: 4 },
    descriptionBodyContext: { fontSize: 14, fontWeight: "400", lineHeight: 22, marginBottom: 16 },
    skillsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
    skillChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
    skillChipText: { fontSize: 12, fontWeight: "600" },
    authorAttributionRow: { flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, paddingTop: 14 },
    authorAvatarSurface: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    authorAvatarImg: { width: 36, height: 36, borderRadius: 18 },
    authorAvatarInitials: { color: "#fff", fontSize: 15, fontWeight: "700" },
    authorRoleLabel: { fontSize: 11, fontWeight: "400" },
    authorNameHeading: { fontSize: 13, fontWeight: "600" },
    bottomConversionActionArea: { flexDirection: "row", padding: 16, gap: 12, borderTopWidth: 1, position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 10 },
    secondaryEditActionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1.5, borderRadius: 14, paddingVertical: 14 },
    secondaryEditLabel: { fontSize: 15, fontWeight: "600" },
    primaryPostActionBtn: { flex: 2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, paddingVertical: 14 },
    primaryPostActionLabel: { fontSize: 15, fontWeight: "700" },
    stepperContainer: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 24 },
    stepCircle: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
    stepNum: { fontSize: 13, fontWeight: "700" },
    stepLine: { width: 40, height: 2, marginHorizontal: 4 },
});
