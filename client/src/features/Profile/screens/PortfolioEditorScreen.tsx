import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import { launchImageLibrary } from "react-native-image-picker";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { uploadImage } from "@/utils/apiClient";
import { AppImage as Image } from "@/components/AppImage";
import { PortfolioProject, projectImages } from "@/components/PortfolioViewer";
import { toast } from "@/components/AppFeedback";
import { Fonts } from "@/theme";

const MAX_PROJECTS = 12;
const MAX_IMAGES = 6;

/** Freelancers manage portfolio projects: several photos, a description and a link each. */
export default function PortfolioEditorScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { user, updateProfile } = useApp();

    const [projects, setProjects] = useState<PortfolioProject[]>(
        ((user as any)?.portfolioItems ?? []).map((p: PortfolioProject) => ({ ...p, images: projectImages(p) }))
    );
    const [editIndex, setEditIndex] = useState<number | null>(null);
    const [draft, setDraft] = useState<PortfolioProject>({ images: [] });
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);

    const persist = async (next: PortfolioProject[]) => {
        setSaving(true);
        try {
            await updateProfile({
                portfolioItems: next.map((p) => ({
                    title: (p.title || "").trim(),
                    description: (p.description || "").trim(),
                    link: (p.link || "").trim(),
                    images: p.images ?? [],
                    imageUrl: p.images?.[0] ?? "",
                })),
            } as any);
            setProjects(next);
        } catch (e: unknown) {
            toast.error(e instanceof Error ? e.message : "Couldn't save your portfolio.");
            throw e;
        } finally {
            setSaving(false);
        }
    };

    const openEditor = (index: number | null) => {
        setEditIndex(index);
        setDraft(index === null ? { images: [] } : { ...projects[index], images: [...(projects[index].images ?? [])] });
    };

    const addPhotos = async () => {
        const room = MAX_IMAGES - (draft.images?.length ?? 0);
        if (room <= 0) return;
        const result = await launchImageLibrary({ mediaType: "photo", quality: 0.7, maxWidth: 1600, maxHeight: 1600, selectionLimit: room });
        if (result.didCancel || !result.assets?.length) return;
        setUploading(true);
        try {
            const urls: string[] = [];
            for (const a of result.assets) {
                if (!a.uri) continue;
                const up = await uploadImage(a.uri);
                urls.push(up.url);
            }
            setDraft((d) => ({ ...d, images: [...(d.images ?? []), ...urls].slice(0, MAX_IMAGES) }));
        } catch (e: unknown) {
            toast.error(e instanceof Error ? e.message : "Upload failed.");
        } finally {
            setUploading(false);
        }
    };

    const saveDraft = async () => {
        if (!draft.title?.trim()) return toast.error("Give the project a title.");
        if (!draft.images?.length) return toast.error("Add at least one photo.");
        const next = editIndex === null ? [draft, ...projects] : projects.map((p, i) => (i === editIndex ? draft : p));
        try {
            await persist(next);
            setEditIndex(null);
            setDraft({ images: [] });
            setEditorOpen(false);
        } catch {
            // toast already shown
        }
    };

    const removeProject = (index: number) => {
        Alert.alert("Delete this project?", projects[index].title, [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => persist(projects.filter((_, i) => i !== index)).catch(() => undefined) },
        ]);
    };

    const [editorOpen, setEditorOpen] = useState(false);
    const topInset = Platform.OS === "ios" ? insets.top : 12;

    return (
        <View style={[styles.root, { backgroundColor: colors.card }]}>
            <View style={[styles.topBar, { paddingTop: topInset + 4, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.topBtn} accessibilityLabel="Go back">
                    <Feather name="chevron-left" size={28} color={colors.foreground} />
                </TouchableOpacity>
                <Text style={[styles.topTitle, { color: colors.foreground }]}>Portfolio</Text>
                {saving ? <ActivityIndicator style={styles.topBtn} color={colors.primary} /> : <View style={styles.topBtn} />}
            </View>

            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 12 }}>
                <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                    Show clients your best work. Each project can have up to {MAX_IMAGES} photos.
                </Text>
                {projects.length < MAX_PROJECTS ? (
                    <TouchableOpacity
                        style={[styles.addBtn, { borderColor: colors.primary }]}
                        onPress={() => {
                            openEditor(null);
                            setEditorOpen(true);
                        }}
                    >
                        <Feather name="plus" size={18} color={colors.primary} />
                        <Text style={[styles.addText, { color: colors.primary }]}>Add a project</Text>
                    </TouchableOpacity>
                ) : null}

                {projects.map((p, i) => {
                    const imgs = projectImages(p);
                    return (
                        <View key={`${p.title}-${i}`} style={[styles.card, { borderColor: colors.border }]}>
                            {imgs[0] ? <Image source={{ uri: imgs[0] }} style={styles.cardImage} /> : null}
                            <View style={styles.cardBody}>
                                <Text style={[styles.cardTitle, { color: colors.foreground }]} numberOfLines={1}>{p.title}</Text>
                                <Text style={[styles.cardMeta, { color: colors.mutedForeground }]}>
                                    {imgs.length} {imgs.length === 1 ? "photo" : "photos"}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={() => { openEditor(i); setEditorOpen(true); }} style={styles.iconBtn} accessibilityLabel="Edit project">
                                <Feather name="edit-2" size={18} color={colors.foreground} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => removeProject(i)} style={styles.iconBtn} accessibilityLabel="Delete project">
                                <Feather name="trash-2" size={18} color={colors.destructive} />
                            </TouchableOpacity>
                        </View>
                    );
                })}
            </ScrollView>

            <Modal visible={editorOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditorOpen(false)}>
                <View style={[styles.root, { backgroundColor: colors.card }]}>
                    <View style={[styles.topBar, { paddingTop: 12, borderBottomColor: colors.border }]}>
                        <TouchableOpacity onPress={() => setEditorOpen(false)} style={styles.topBtn} accessibilityLabel="Close">
                            <Feather name="x" size={24} color={colors.foreground} />
                        </TouchableOpacity>
                        <Text style={[styles.topTitle, { color: colors.foreground }]}>{editIndex === null ? "New project" : "Edit project"}</Text>
                        <TouchableOpacity onPress={saveDraft} disabled={saving || uploading} style={styles.saveBtn}>
                            <Text style={[styles.saveText, { color: saving || uploading ? colors.mutedForeground : colors.primary }]}>Save</Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                            {(draft.images ?? []).map((u, i) => (
                                <View key={`${u}-${i}`}>
                                    <Image source={{ uri: u }} style={styles.thumb} />
                                    <TouchableOpacity
                                        style={[styles.thumbRemove, { backgroundColor: colors.foreground }]}
                                        onPress={() => setDraft((d) => ({ ...d, images: (d.images ?? []).filter((_, j) => j !== i) }))}
                                        accessibilityLabel="Remove photo"
                                    >
                                        <Feather name="x" size={12} color={colors.card} />
                                    </TouchableOpacity>
                                </View>
                            ))}
                            {(draft.images?.length ?? 0) < MAX_IMAGES ? (
                                <TouchableOpacity style={[styles.thumb, styles.thumbAdd, { borderColor: colors.border }]} onPress={addPhotos} disabled={uploading}>
                                    {uploading ? <ActivityIndicator color={colors.primary} /> : <Feather name="image" size={22} color={colors.mutedForeground} />}
                                    {!uploading ? <Text style={[styles.thumbAddText, { color: colors.mutedForeground }]}>Add photos</Text> : null}
                                </TouchableOpacity>
                            ) : null}
                        </ScrollView>
                        <TextInput
                            style={[styles.input, { color: colors.foreground, backgroundColor: colors.muted }]}
                            placeholder="Project title"
                            placeholderTextColor={colors.mutedForeground}
                            value={draft.title}
                            onChangeText={(t) => setDraft((d) => ({ ...d, title: t }))}
                            maxLength={80}
                        />
                        <TextInput
                            style={[styles.input, styles.multiline, { color: colors.foreground, backgroundColor: colors.muted }]}
                            placeholder="What you did, for whom, and the result (optional)"
                            placeholderTextColor={colors.mutedForeground}
                            value={draft.description}
                            onChangeText={(t) => setDraft((d) => ({ ...d, description: t }))}
                            multiline
                            maxLength={500}
                            textAlignVertical="top"
                        />
                        <TextInput
                            style={[styles.input, { color: colors.foreground, backgroundColor: colors.muted }]}
                            placeholder="Link to the project (optional)"
                            placeholderTextColor={colors.mutedForeground}
                            value={draft.link}
                            onChangeText={(t) => setDraft((d) => ({ ...d, link: t }))}
                            autoCapitalize="none"
                            keyboardType="url"
                        />
                    </ScrollView>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
    topBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    topTitle: { fontSize: 17, fontWeight: "700" },
    saveBtn: { paddingHorizontal: 12, height: 40, justifyContent: "center" },
    saveText: { fontSize: 16, fontWeight: "700" },
    hint: { fontSize: 14, lineHeight: 20 },
    addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 46, borderRadius: 23, borderWidth: 1.5 },
    addText: { fontSize: 15, fontWeight: "700" },
    card: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 12, padding: 10 },
    cardImage: { width: 56, height: 56, borderRadius: 8 },
    cardBody: { flex: 1, minWidth: 0 },
    cardTitle: { fontSize: 15, fontFamily: Fonts.heading },
    cardMeta: { fontSize: 12, marginTop: 2 },
    iconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
    thumb: { width: 96, height: 96, borderRadius: 10 },
    thumbAdd: { borderWidth: 1.5, borderStyle: "dashed", alignItems: "center", justifyContent: "center", gap: 4 },
    thumbAddText: { fontSize: 11, fontWeight: "600" },
    thumbRemove: { position: "absolute", top: 4, right: 4, width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    input: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, fontSize: 15 },
    multiline: { minHeight: 96 },
});
