import React, { useState, useEffect, useMemo, useRef } from "react";
import {
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Alert,
    Keyboard,
    StatusBar,
    KeyboardAvoidingView,
    ActivityIndicator,
    ScrollView,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { uploadImage, generateAIImage } from "@/utils/apiClient";
import { fetchBusinessConfig, isAiImageGenerationEnabled, type BusinessConfig } from "@/constants/businessConfig";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { hapticLight, hapticSuccess } from "@/utils/haptics";

const MAX_LENGTH = 3000;
const SUGGESTED_TAGS = ['freelance', 'hiring', 'available', 'design', 'work'];

/** Pulls #hashtags out of the caption so people can tag inline while typing. */
function extractHashtags(text: string): string[] {
    const matches = text.match(/#([a-zA-Z0-9_]+)/g) || [];
    return matches.map((m) => m.slice(1).toLowerCase());
}

export default function CreatePostScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { user, addPost, editPost } = useApp();
    const route = useRoute<any>();
    // With a post param the screen edits that post's text (the photo stays as posted)
    const editing = route.params?.post as { _id: string; caption?: string; imageUrl?: string } | undefined;

    const isFreelancer = user?.role === "freelancer";

    const [caption, setCaption] = useState(editing?.caption ?? "");
    const [selection, setSelection] = useState({ start: 0, end: 0 });
    const [selectedImage, setSelectedImage] = useState<string | null>(editing?.imageUrl ?? null);
    const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
    const [postType, setPostType] = useState<"social" | "portfolio">("social");
    const [isPosting, setIsPosting] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [isGeneratingAIImage, setIsGeneratingAIImage] = useState(false);
    const [businessConfig, setBusinessConfig] = useState<BusinessConfig | null>(null);
    const inputRef = useRef<TextInput>(null);

    const aiImageGenerationEnabled = isAiImageGenerationEnabled(businessConfig ?? undefined);
    const topInset = Platform.OS === "ios" ? insets.top : 12;

    useEffect(() => {
        fetchBusinessConfig().then(setBusinessConfig).catch(() => setBusinessConfig(null));
    }, []);

    const hashtags = useMemo(() => Array.from(new Set(extractHashtags(caption))), [caption]);
    const isBusy = isPosting || isUploading || isGeneratingAIImage;
    const hasContent = caption.trim().length > 0 || !!selectedImage;
    const canSubmit = hasContent && !isBusy;
    const remaining = MAX_LENGTH - caption.length;

    const insertAtCursor = (text: string) => {
        const before = caption.slice(0, selection.start);
        const after = caption.slice(selection.end);
        const needsSpace = before.length > 0 && !/\s$/.test(before);
        const insert = (needsSpace ? " " : "") + text;
        setCaption(before + insert + after);
        const cursor = before.length + insert.length;
        setSelection({ start: cursor, end: cursor });
        inputRef.current?.focus();
    };

    const addSuggestedTag = (tag: string) => {
        if (hashtags.includes(tag)) return;
        hapticLight();
        insertAtCursor(`#${tag} `);
    };

    const pickImage = async (useCamera: boolean) => {
        const options: any = {
            mediaType: 'photo',
            quality: 0.5,
            maxWidth: 1000,
            maxHeight: 1000,
            saveToPhotos: useCamera,
        };

        try {
            const result = useCamera ? await launchCamera(options) : await launchImageLibrary(options);
            if (result.didCancel) return;
            if (result.errorCode) {
                Alert.alert("Couldn't open photos", result.errorMessage || "Check photo access in Settings.");
                return;
            }
            if (result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                setSelectedImage(asset.uri || null);
                setImageSize(asset.width && asset.height ? { width: asset.width, height: asset.height } : null);
            }
        } catch (err) {
            console.error("ImagePicker Error:", err);
            Alert.alert("Permission needed", "Allow camera and photo access in Settings to add a picture.");
        }
    };

    const handleAIImageGenerate = async () => {
        if (!aiImageGenerationEnabled) return;

        if (!caption.trim()) {
            Alert.alert("Write something first", "Your post text is used to create the image.");
            return;
        }

        setIsGeneratingAIImage(true);
        setSelectedImage(null);
        Keyboard.dismiss();

        try {
            const result = await generateAIImage(caption.trim());
            setSelectedImage(result.url);
            setImageSize(null);
        } catch (error: any) {
            console.error("AI Image Generation Error:", error);
            Alert.alert("Couldn't create image", error.message || "Please try again.");
        } finally {
            setIsGeneratingAIImage(false);
        }
    };

    const handlePost = async () => {
        if (!canSubmit) return;
        setIsPosting(true);
        Keyboard.dismiss();

        try {
            if (editing) {
                await editPost(editing._id, { caption: caption.trim(), tags: hashtags });
                hapticSuccess();
                navigation.goBack();
                return;
            }
            let imageUrl: string | undefined;
            if (selectedImage) {
                setIsUploading(true);
                const uploadResult = await uploadImage(selectedImage);
                imageUrl = uploadResult.url;
                setIsUploading(false);
            }

            await addPost({
                caption: caption.trim(),
                tags: hashtags,
                type: postType,
                imageUrl,
                // Lets the feed reserve the right height before the photo downloads
                ...(imageUrl && imageSize ? { imageWidth: imageSize.width, imageHeight: imageSize.height } : {}),
            });

            hapticSuccess();
            navigation.goBack();
        } catch (error: any) {
            Alert.alert("Couldn't post", error.message || "Please try again.");
        } finally {
            setIsPosting(false);
            setIsUploading(false);
        }
    };

    const handleClose = () => {
        if (!hasContent || isBusy) {
            navigation.goBack();
            return;
        }
        Keyboard.dismiss();
        // Native alert: the themed one renders below this full-screen modal and would be hidden.
        Alert.alert("Discard this post?", "What you've written will be lost.", [
            { text: "Keep editing", style: "cancel", onPress: () => inputRef.current?.focus() },
            { text: "Discard", style: "destructive", onPress: () => navigation.goBack() },
        ]);
    };

    const openPostTypePicker = () => {
        Keyboard.dismiss();
        Alert.alert("Post as", undefined, [
            { text: "Update", onPress: () => setPostType("social") },
            { text: "Portfolio work", onPress: () => setPostType("portfolio") },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    const avatarUri = user?.profilePic || user?.avatar;
    const postLabel = isUploading ? "Uploading" : editing ? "Save" : "Post";

    const toolbarItems = [
        ...(editing
            ? []
            : [
                { id: "photo", icon: "image", label: "Add photo", onPress: () => pickImage(false) },
                { id: "camera", icon: "camera", label: "Take photo", onPress: () => pickImage(true) },
                ...(aiImageGenerationEnabled
                    ? [{ id: "ai", icon: "zap", label: "Create image from text", onPress: handleAIImageGenerate }]
                    : []),
            ]),
        { id: "tag", icon: "hash", label: "Add hashtag", onPress: () => insertAtCursor("#") },
    ];

    return (
        <View style={[styles.container, { backgroundColor: colors.card }]}>
            <StatusBar barStyle={colors.background === "#F5F7FA" ? "dark-content" : "light-content"} backgroundColor={colors.card} />

            {/* Top bar */}
            <View style={[styles.topBar, { paddingTop: topInset + 4, borderBottomColor: colors.border }]}>
                <TouchableOpacity
                    onPress={handleClose}
                    style={styles.closeBtn}
                    accessibilityLabel="Close"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="x" size={24} color={colors.foreground} />
                </TouchableOpacity>

                <View style={styles.flexSpacer} />

                <TouchableOpacity
                    style={[
                        styles.postBtn,
                        { backgroundColor: canSubmit ? colors.buttonPrimary : colors.muted },
                    ]}
                    onPress={handlePost}
                    disabled={!canSubmit}
                    activeOpacity={0.85}
                    accessibilityLabel="Post"
                >
                    {isPosting || isUploading ? (
                        <ActivityIndicator size="small" color={colors.onButtonPrimary} />
                    ) : (
                        <Text style={[styles.postBtnText, { color: canSubmit ? colors.onButtonPrimary : colors.textTertiary }]}>
                            {postLabel}
                        </Text>
                    )}
                </TouchableOpacity>
            </View>

            <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {/* Author */}
                    <View style={styles.authorRow}>
                        {avatarUri ? (
                            <Image source={{ uri: avatarUri }} style={styles.avatar} />
                        ) : (
                            <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.primaryLight }]}>
                                <Text style={[styles.avatarInitial, { color: colors.primary }]}>
                                    {(user?.name || "?").charAt(0).toUpperCase()}
                                </Text>
                            </View>
                        )}
                        <View style={styles.authorMeta}>
                            <View style={styles.nameRow}>
                                <Text style={[styles.authorName, { color: colors.foreground }]} numberOfLines={1}>
                                    {user?.name}
                                </Text>
                                <VerifiedBadge isVerified={user?.isVerified} size={14} style={styles.verifiedIcon} />
                            </View>
                            {isFreelancer ? (
                                <TouchableOpacity
                                    style={[styles.typePill, { borderColor: colors.border }]}
                                    onPress={openPostTypePicker}
                                    activeOpacity={0.7}
                                >
                                    <Feather
                                        name={postType === "portfolio" ? "briefcase" : "message-circle"}
                                        size={12}
                                        color={colors.mutedForeground}
                                    />
                                    <Text style={[styles.typePillText, { color: colors.mutedForeground }]}>
                                        {postType === "portfolio" ? "Portfolio work" : "Update"}
                                    </Text>
                                    <Feather name="chevron-down" size={13} color={colors.mutedForeground} />
                                </TouchableOpacity>
                            ) : (
                                <Text style={[styles.audienceText, { color: colors.mutedForeground }]}>
                                    Posting to the community
                                </Text>
                            )}
                        </View>
                    </View>

                    {/* Text */}
                    <TextInput
                        ref={inputRef}
                        style={[styles.input, { color: colors.foreground }]}
                        placeholder="What do you want to talk about?"
                        placeholderTextColor={colors.textTertiary}
                        multiline
                        value={caption}
                        onChangeText={setCaption}
                        selection={selection}
                        onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
                        autoFocus
                        scrollEnabled={false}
                        textAlignVertical="top"
                        maxLength={MAX_LENGTH}
                    />

                    {/* Attached image */}
                    {isGeneratingAIImage ? (
                        <View style={[styles.imageFrame, styles.imageLoading, { backgroundColor: colors.muted }]}>
                            <ActivityIndicator color={colors.primary} />
                            <Text style={[styles.imageLoadingText, { color: colors.mutedForeground }]}>Creating image…</Text>
                        </View>
                    ) : selectedImage ? (
                        <View style={styles.imageFrame}>
                            <Image source={{ uri: selectedImage }} style={[styles.image, { backgroundColor: colors.muted }]} resizeMode="cover" />
                            {!editing ? (
                                <TouchableOpacity
                                    style={[styles.removeImageBtn, { backgroundColor: colors.foreground + "B3" }]}
                                    onPress={() => {
                                        setSelectedImage(null);
                                        setImageSize(null);
                                    }}
                                    accessibilityLabel="Remove photo"
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                >
                                    <Feather name="x" size={16} color={colors.card} />
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    ) : null}
                </ScrollView>

                {/* Hashtag suggestions */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="always"
                    style={styles.suggestionsBar}
                    contentContainerStyle={styles.suggestionsRow}
                >
                    {SUGGESTED_TAGS.filter((t) => !hashtags.includes(t)).map((tag) => (
                        <TouchableOpacity
                            key={tag}
                            onPress={() => addSuggestedTag(tag)}
                            style={[styles.suggestionChip, { backgroundColor: colors.primaryLight }]}
                        >
                            <Text style={[styles.suggestionText, { color: colors.primary }]}>#{tag}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                {/* Toolbar */}
                <View
                    style={[
                        styles.toolbar,
                        { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 10) },
                    ]}
                >
                    {toolbarItems.map((item) => (
                        <TouchableOpacity
                            key={item.id}
                            onPress={item.onPress}
                            style={styles.toolbarBtn}
                            disabled={isBusy}
                            accessibilityLabel={item.label}
                            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                        >
                            <Feather name={item.icon as any} size={22} color={colors.mutedForeground} />
                        </TouchableOpacity>
                    ))}
                    <View style={styles.flexSpacer} />
                    {remaining <= 300 ? (
                        <Text style={[styles.counter, { color: remaining <= 50 ? colors.destructive : colors.mutedForeground }]}>
                            {remaining}
                        </Text>
                    ) : null}
                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    flex: { flex: 1 },
    flexSpacer: { flex: 1 },

    topBar: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingBottom: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    closeBtn: {
        width: 40,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
    },
    postBtn: {
        minWidth: 72,
        height: 34,
        paddingHorizontal: 18,
        borderRadius: 17,
        alignItems: "center",
        justifyContent: "center",
    },
    postBtnText: { fontSize: 15, fontWeight: "700" },

    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 24,
        flexGrow: 1,
    },

    authorRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginBottom: 14,
    },
    avatar: { width: 48, height: 48, borderRadius: 24 },
    avatarFallback: { alignItems: "center", justifyContent: "center" },
    avatarInitial: { fontSize: 18, fontWeight: "700" },
    authorMeta: { flex: 1, gap: 4 },
    nameRow: { flexDirection: "row", alignItems: "center" },
    authorName: { fontSize: 16, fontWeight: "700", flexShrink: 1 },
    verifiedIcon: { marginLeft: 4 },
    typePill: {
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    typePillText: { fontSize: 12, fontWeight: "600" },
    audienceText: { fontSize: 12, fontWeight: "500" },

    input: {
        fontSize: 18,
        lineHeight: 26,
        minHeight: 160,
        padding: 0,
        textAlignVertical: "top",
    },

    imageFrame: {
        marginTop: 16,
        borderRadius: 12,
        overflow: "hidden",
    },
    image: { width: "100%", aspectRatio: 4 / 3 },
    imageLoading: {
        aspectRatio: 4 / 3,
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
    },
    imageLoadingText: { fontSize: 13, fontWeight: "500" },
    removeImageBtn: {
        position: "absolute",
        top: 10,
        right: 10,
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
    },

    suggestionsBar: { flexGrow: 0 },
    suggestionsRow: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        gap: 8,
    },
    suggestionChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
    },
    suggestionText: { fontSize: 13, fontWeight: "600" },

    toolbar: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingTop: 10,
        borderTopWidth: StyleSheet.hairlineWidth,
        gap: 6,
    },
    toolbarBtn: {
        width: 40,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
    },
    counter: { fontSize: 13, fontWeight: "600", paddingRight: 4 },
});
