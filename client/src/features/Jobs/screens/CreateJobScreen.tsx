import React, { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    StatusBar,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import { apiClient } from "@/utils/apiClient";
import { useApp } from "@/context/AppContext";
import { clearDraft, createJobDraftKey, lastJobPrefsKey, loadDraft, saveDraft } from "@/utils/drafts";
import { toast } from "@/components/AppFeedback";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat/KeyboardAwareScrollViewCompat";
import {
    buildJobPayload,
    canProceedCreateJob,
    type CreateJobForm,
    validateCreateJobForm,
} from "@/utils/jobValidation";

/**
 * CreateJobScreen allows requesters to post new project requirements.
 */
const STARTER_CATEGORIES = ["Design", "Development", "Marketing", "Sales", "Writing", "Photography", "Tutoring", "Video"];

export default function CreateJobScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const editJob = route.params?.job as
        | { _id: string; title: string; description?: string; budget: string; budgetType?: "fixed" | "hourly"; category: string; location: string; deadline?: string; deadlineLabel?: string; skills?: string[] }
        | undefined;
    const isEdit = !!editJob;

    const [title, setTitle] = useState(editJob?.title ?? "");
    const [description, setDescription] = useState(editJob?.description ?? "");
    const [budget, setBudget] = useState(editJob ? String(editJob.budget).replace(/[^0-9.]/g, "") : "");
    const [budgetType, setBudgetType] = useState<"fixed" | "hourly">(editJob?.budgetType ?? "fixed");
    const [category, setCategory] = useState(editJob?.category ?? "");
    const [deadline, setDeadline] = useState(editJob?.deadlineLabel || (editJob?.deadline ? String(editJob.deadline).slice(0, 10) : ""));
    const [location, setLocation] = useState(editJob?.location ?? "");
    const [skills, setSkills] = useState((editJob?.skills ?? []).join(", "));
    const [isSubmitting, setIsSubmitting] = useState(false);

    const topInsetOffset = Platform.OS === "ios" ? insets.top : 20;

    const form: CreateJobForm = useMemo(
        () => ({ title, description, budget, budgetType, category, location, deadline, skills }),
        [title, description, budget, budgetType, category, location, deadline, skills]
    );

    const errors = validateCreateJobForm(form);
    const canProceed = canProceedCreateJob(form);

    const { user, jobs } = useApp();
    const draftKey = createJobDraftKey(user?._id);
    const [draftRestored, setDraftRestored] = useState(false);
    const hydrated = React.useRef(isEdit);

    // New job: restore an unfinished draft, otherwise prefill from the last job posted
    React.useEffect(() => {
        if (isEdit) return;
        (async () => {
            const draft = await loadDraft<Record<string, string>>(draftKey);
            if (draft && Object.values(draft).some((v) => String(v || "").trim())) {
                setTitle(draft.title ?? "");
                setDescription(draft.description ?? "");
                setBudget(draft.budget ?? "");
                setBudgetType((draft.budgetType as "fixed" | "hourly") ?? "fixed");
                setCategory(draft.category ?? "");
                setDeadline(draft.deadline ?? "");
                setLocation(draft.location ?? "");
                setSkills(draft.skills ?? "");
                setDraftRestored(true);
            } else {
                const prefs = await loadDraft<{ category?: string; location?: string }>(lastJobPrefsKey(user?._id));
                setCategory(prefs?.category ?? "");
                setLocation(prefs?.location || user?.location || "Remote");
            }
            hydrated.current = true;
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Keep the draft up to date while typing (new jobs only)
    React.useEffect(() => {
        if (isEdit || !hydrated.current) return;
        const t = setTimeout(() => {
            saveDraft(draftKey, { title, description, budget, budgetType, category, deadline, location, skills });
        }, 400);
        return () => clearTimeout(t);
    }, [isEdit, draftKey, title, description, budget, budgetType, category, deadline, location, skills]);

    const discardDraft = () => {
        clearDraft(draftKey);
        setTitle(""); setDescription(""); setBudget(""); setBudgetType("fixed");
        setDeadline(""); setSkills(""); setCategory(""); setLocation(user?.location || "Remote");
        setDraftRestored(false);
    };

    // Suggestions from real jobs on the platform, so categories stay consistent
    const categorySuggestions = React.useMemo(() => {
        const counts = new Map<string, number>();
        for (const j of jobs) {
            const c = String(j.category || "").trim();
            if (c) counts.set(c, (counts.get(c) || 0) + 1);
        }
        const q = category.trim().toLowerCase();
        const fromJobs = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
        // Starting points only when nothing has been posted yet; real categories take over as jobs appear
        const pool = fromJobs.length >= 4 ? fromJobs : Array.from(new Set([...fromJobs, ...STARTER_CATEGORIES]));
        return pool
            .filter((c) => c.toLowerCase() !== q && (!q || c.toLowerCase().includes(q)))
            .slice(0, 6);
    }, [jobs, category]);
    const locationSuggestions = Array.from(new Set(["Remote", user?.location].filter(Boolean) as string[])).filter(
        (l) => l.toLowerCase() !== location.trim().toLowerCase()
    );

    const handleSaveEdit = async () => {
        if (!canProceed || !editJob || isSubmitting) return;
        setIsSubmitting(true);
        try {
            const payload = buildJobPayload(form);
            await apiClient(`/jobs/${editJob._id}`, {
                method: "PUT",
                body: { ...payload, deadline: payload.deadline ?? "", deadlineLabel: payload.deadlineLabel ?? "" },
            });
            toast.success("Job updated.");
            navigation.goBack();
        } catch (e: unknown) {
            toast.error(e instanceof Error ? e.message : "Couldn't save changes.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handlePreview = () => {
        if (isEdit) {
            handleSaveEdit();
            return;
        }
        if (!canProceed) return;
        const payload = buildJobPayload(form);
        navigation.navigate("JobPreview", {
            ...payload,
            deadline: deadline.trim(),
        });
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar barStyle="light-content" backgroundColor={colors.headerBackground} />

            <View style={[styles.headerSolid, { backgroundColor: colors.headerBackground, paddingTop: topInsetOffset + 6 }]}>
                <View style={styles.headerContent}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <Feather name="arrow-left" size={22} color="#fff" />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: "#fff" }]}>{isEdit ? "Edit job" : "Post your job"}</Text>
                    <TouchableOpacity
                        style={[styles.previewBtn, { backgroundColor: canProceed ? "#fff" : "rgba(255,255,255,0.2)" }]}
                        onPress={handlePreview}
                        disabled={!canProceed || isSubmitting}
                    >
                        {isSubmitting ? (
                            <ActivityIndicator size="small" color={colors.headerBackground} />
                        ) : (
                            <Text style={[styles.previewLabel, { color: canProceed ? colors.headerBackground : "rgba(255,255,255,0.6)" }]}>
                                {isEdit ? "Save" : "Preview"}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>

            <KeyboardAwareScrollViewCompat
                contentContainerStyle={[styles.scrollPadding, { paddingBottom: 60 + insets.bottom }]}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.stepperContainer}>
                    {[1, 2, 3].map((i) => {
                        const isActive = i === 1;
                        return (
                            <React.Fragment key={i}>
                                <View
                                    style={[
                                        styles.stepCircle,
                                        {
                                            backgroundColor: isActive ? colors.headerBackground : colors.background,
                                            borderColor: isActive ? colors.headerBackground : colors.border,
                                            borderWidth: 2,
                                        },
                                    ]}
                                >
                                    <Text style={[styles.stepNum, { color: isActive ? "#fff" : colors.mutedForeground }]}>{i}</Text>
                                </View>
                                {i < 3 && <View style={[styles.stepLine, { backgroundColor: colors.border }]} />}
                            </React.Fragment>
                        );
                    })}
                </View>

                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.cardHeader}>
                        <Ionicons name="create-outline" size={20} color={colors.primary} />
                        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Define Requirements</Text>
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Main Headline*</Text>
                        <TextInput
                            style={[styles.inputBox, { backgroundColor: colors.background, borderColor: errors.title ? colors.destructive : colors.border, color: colors.foreground }]}
                            placeholder="What do you need done?"
                            placeholderTextColor={colors.mutedForeground}
                            value={title}
                            onChangeText={setTitle}
                            maxLength={120}
                        />
                        {errors.title ? <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.title}</Text> : null}
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Detailed Description*</Text>
                        <TextInput
                            style={[styles.textArea, { backgroundColor: colors.background, borderColor: errors.description ? colors.destructive : colors.border, color: colors.foreground }]}
                            placeholder="Briefly describe the key tasks, required tech stack, and expected deliverables..."
                            placeholderTextColor={colors.mutedForeground}
                            value={description}
                            onChangeText={setDescription}
                            multiline
                            maxLength={1000}
                        />
                        <Text style={[styles.counter, { color: colors.mutedForeground }]}>{description.length}/1000</Text>
                        {errors.description ? <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.description}</Text> : null}
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Required Skills</Text>
                        <TextInput
                            style={[styles.inputBox, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground, height: 44 }]}
                            placeholder="e.g. React Native, Figma, Node.js"
                            placeholderTextColor={colors.mutedForeground}
                            value={skills}
                            onChangeText={setSkills}
                        />
                        <Text style={[styles.hint, { color: colors.mutedForeground }]}>Separate skills with commas</Text>
                    </View>

                    {draftRestored ? (
                        <View style={[styles.draftBanner, { backgroundColor: colors.primaryLight }]}>
                            <Feather name="file-text" size={14} color={colors.primary} />
                            <Text style={[styles.draftText, { color: colors.foreground }]}>We kept your unfinished job.</Text>
                            <TouchableOpacity onPress={discardDraft} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <Text style={[styles.draftAction, { color: colors.primary }]}>Start over</Text>
                            </TouchableOpacity>
                        </View>
                    ) : null}

                    <View style={styles.fieldGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Category*</Text>
                        <TextInput
                            style={[styles.inputBox, { backgroundColor: colors.background, borderColor: errors.category ? colors.destructive : colors.border, color: colors.foreground }]}
                            placeholder="e.g. Design, Mobile Dev, Backend"
                            placeholderTextColor={colors.mutedForeground}
                            value={category}
                            onChangeText={setCategory}
                        />
                        {categorySuggestions.length ? (
                            <View style={styles.suggestRow}>
                                {categorySuggestions.map((c) => (
                                    <TouchableOpacity key={c} onPress={() => setCategory(c)} style={[styles.suggestChip, { borderColor: colors.border }]}>
                                        <Text style={[styles.suggestText, { color: colors.foreground }]}>{c}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        ) : null}
                        {errors.category ? <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.category}</Text> : null}
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Location*</Text>
                        <TextInput
                            style={[styles.inputBox, { backgroundColor: colors.background, borderColor: errors.location ? colors.destructive : colors.border, color: colors.foreground }]}
                            placeholder="City, area or Remote"
                            placeholderTextColor={colors.mutedForeground}
                            value={location}
                            onChangeText={setLocation}
                        />
                        {locationSuggestions.length ? (
                            <View style={styles.suggestRow}>
                                {locationSuggestions.map((l) => (
                                    <TouchableOpacity key={l} onPress={() => setLocation(l)} style={[styles.suggestChip, { borderColor: colors.border }]}>
                                        <Text style={[styles.suggestText, { color: colors.foreground }]}>{l}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        ) : null}
                        {errors.location ? <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.location}</Text> : null}
                    </View>
                </View>

                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.cardHeader}>
                        <Ionicons name="wallet-outline" size={20} color={colors.primary} />
                        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Budget & Rates</Text>
                    </View>

                    <View style={styles.selectorRow}>
                        {(["fixed", "hourly"] as const).map((type) => (
                            <TouchableOpacity
                                key={type}
                                style={[
                                    styles.selectorBtn,
                                    {
                                        backgroundColor: budgetType === type ? colors.buttonPrimary : colors.background,
                                        borderColor: budgetType === type ? colors.buttonPrimary : colors.border,
                                    },
                                ]}
                                onPress={() => setBudgetType(type)}
                            >
                                <Text style={[styles.selectorLabel, { color: budgetType === type ? colors.onButtonPrimary : colors.mutedForeground }]}>
                                    {type === "fixed" ? "Milestone-Based" : "Time & Material"}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                            {budgetType === "fixed" ? "Estimated Budget*" : "Hourly Rate*"}
                        </Text>
                        <View style={[styles.inputWrapper, { backgroundColor: colors.background, borderColor: errors.budget ? colors.destructive : colors.border }]}>
                            <Text style={[styles.symbol, { color: colors.primary }]}>₹</Text>
                            <TextInput
                                style={[styles.numInput, { color: colors.foreground }]}
                                placeholder={budgetType === "fixed" ? "5000" : "85"}
                                placeholderTextColor={colors.mutedForeground}
                                value={budget}
                                onChangeText={setBudget}
                                keyboardType="numeric"
                            />
                            {budgetType === "hourly" && <Text style={[styles.unit, { color: colors.mutedForeground }]}>/hr</Text>}
                        </View>
                        {errors.budget ? <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.budget}</Text> : null}
                    </View>
                </View>

                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.cardHeader}>
                        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Timeline</Text>
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Submission Deadline</Text>
                        <View style={[styles.iconInput, { backgroundColor: colors.background, borderColor: colors.border }]}>
                            <Ionicons name="time-outline" size={18} color={colors.mutedForeground} />
                            <TextInput
                                style={[styles.iconText, { color: colors.foreground }]}
                                placeholder="Deadline (optional)"
                                placeholderTextColor={colors.mutedForeground}
                                value={deadline}
                                onChangeText={setDeadline}
                            />
                        </View>
                        <Text style={[styles.hint, { color: colors.mutedForeground }]}>Leave blank for flexible deadline</Text>
                    </View>
                </View>

                <TouchableOpacity
                    style={[styles.submitBtn, { backgroundColor: canProceed ? colors.buttonPrimary : colors.muted }]}
                    onPress={handlePreview}
                    disabled={!canProceed || isSubmitting}
                    activeOpacity={0.8}
                >
                    {isSubmitting ? (
                        <ActivityIndicator color={colors.onButtonPrimary} />
                    ) : (
                        <Text style={[styles.submitLabel, { color: canProceed ? colors.onButtonPrimary : colors.mutedForeground }]}>
                            {isEdit ? "Save changes" : "Review project brief"}
                        </Text>
                    )}
                </TouchableOpacity>
            </KeyboardAwareScrollViewCompat>
        </View>
    );
}

const styles = StyleSheet.create({
    draftBanner: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, marginBottom: 12 },
    draftText: { flex: 1, fontSize: 13 },
    draftAction: { fontSize: 13, fontWeight: "700" },
    suggestRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
    suggestChip: { height: 30, paddingHorizontal: 12, borderRadius: 15, borderWidth: 1, justifyContent: "center" },
    suggestText: { fontSize: 13, fontWeight: "600" },
    container: { flex: 1 },
    headerSolid: { width: "100%", paddingBottom: 16, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
    headerContent: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 10 },
    backBtn: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: "700" },
    previewBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, minWidth: 72, alignItems: "center" },
    previewLabel: { fontSize: 12, fontWeight: "700" },
    scrollPadding: { paddingHorizontal: 14, paddingTop: 16 },
    stepperContainer: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 20 },
    stepCircle: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
    stepNum: { fontSize: 12, fontWeight: "700" },
    stepLine: { width: 30, height: 2, marginHorizontal: 4 },
    card: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 8, elevation: 1 },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
    cardTitle: { fontSize: 14, fontWeight: "700" },
    fieldGroup: { marginBottom: 12 },
    fieldLabel: { fontSize: 12, fontWeight: "600", marginBottom: 6 },
    fieldError: { fontSize: 11, fontWeight: "500", marginTop: 4 },
    hint: { fontSize: 11, marginTop: 4 },
    inputBox: { height: 44, borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 12, fontSize: 14 },
    textArea: { minHeight: 100, borderRadius: 10, borderWidth: 1.5, padding: 12, fontSize: 14, textAlignVertical: "top", lineHeight: 20 },
    counter: { fontSize: 9, fontWeight: "400", alignSelf: "flex-end", marginTop: 4 },
    selectorRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
    selectorBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, alignItems: "center" },
    selectorLabel: { fontSize: 12, fontWeight: "600" },
    inputWrapper: { flexDirection: "row", alignItems: "center", height: 44, borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 12, gap: 6 },
    symbol: { fontSize: 16, fontWeight: "700" },
    numInput: { flex: 1, fontSize: 16, fontWeight: "700" },
    unit: { fontSize: 13, fontWeight: "500" },
    iconInput: { flexDirection: "row", alignItems: "center", height: 44, borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 12, gap: 8 },
    iconText: { flex: 1, fontSize: 14 },
    submitBtn: { height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 8, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 3 },
    submitLabel: { fontSize: 15, fontWeight: "700" },
});
