import React, { useState, useEffect, useRef, useCallback } from "react";
import {
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Image,
    Alert,
    Keyboard,
    StatusBar,
    KeyboardAvoidingView,
    ActivityIndicator,
    Modal,
    ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { uploadImage, generateAIImage } from "@/utils/apiClient";
import { fetchBusinessConfig, isAiImageGenerationEnabled, type BusinessConfig } from "@/constants/businessConfig";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat/KeyboardAwareScrollViewCompat";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { showActionSheet } from "@/components/AppFeedback";

const SUGGESTED_TAGS = ['Creative', 'Work', 'Design', 'Freelance', 'Available', 'Hiring'];

type PostActionItem = {
    id: string;
    icon: string;
    label: string;
    color: string;
    action: () => void;
    tagHint?: string;
    comingSoon?: boolean;
};

/**
 * Phase 2 Redesign for a "Rich & Premium" UI.
 * Optimized with KeyboardAwareScrollViewCompat for robust keyboard handling.
 */
export default function CreatePostScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { user, addPost } = useApp();

    const [caption, setCaption] = useState("");
    const [tagInput, setTagInput] = useState("");
    const [tags, setTags] = useState<string[]>([]);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [postType, setPostType] = useState<"social" | "portfolio">(user?.role === "freelancer" ? "portfolio" : "social");
    const [isPosting, setIsPosting] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
    const [isTagInputFocused, setIsTagInputFocused] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    const [isGeneratingAIImage, setIsGeneratingAIImage] = useState(false);
    const [businessConfig, setBusinessConfig] = useState<BusinessConfig | null>(null);
    const tagInputRef = useRef<TextInput>(null);

    const aiImageGenerationEnabled = isAiImageGenerationEnabled(businessConfig ?? undefined);

    const isFreelancer = user?.role === "freelancer";
    const formattedRoleLabel = isFreelancer ? "Freelancer" : "Hiring Partner";
    const roleDisplayColor = isFreelancer ? colors.primary : colors.purpleAccent;
    const topInsetOffset = Platform.OS === "ios" ? insets.top : 20;

    const focusTagInput = useCallback(() => {
        tagInputRef.current?.focus();
    }, []);

    useEffect(() => {
        fetchBusinessConfig().then(setBusinessConfig).catch(() => setBusinessConfig(null));
    }, []);

    useEffect(() => {
        const showSubscription = Keyboard.addListener(
            Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
            () => setIsKeyboardVisible(true)
        );
        const hideSubscription = Keyboard.addListener(
            Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
            () => setIsKeyboardVisible(false)
        );

        return () => {
            showSubscription.remove();
            hideSubscription.remove();
        };
    }, []);

    const addTag = (raw?: string) => {
        const source = raw ?? tagInput;
        const cleanTag = source.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
        if (cleanTag && !tags.includes(cleanTag)) {
            setTags(prev => [...prev, cleanTag]);
        }
        if (!raw) setTagInput("");
    };

    const addSuggestedTag = (tag: string) => {
        const cleanTag = tag.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
        if (cleanTag && !tags.includes(cleanTag)) {
            setTags(prev => [...prev, cleanTag]);
        }
    };

    const removeTag = (tag: string) => {
        setTags(prev => prev.filter(t => t !== tag));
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
                Alert.alert("Error", result.errorMessage || "Could not access media.");
                return;
            }
            if (result.assets && result.assets.length > 0) {
                setSelectedImage(result.assets[0].uri || null);
            }
        } catch (err) {
            console.error("ImagePicker Error:", err);
            Alert.alert("Permission Error", "Please ensure camera/photo permissions are granted in settings.");
        }
    };

    const handleAIImageGenerate = async () => {
        if (!aiImageGenerationEnabled) return;

        if (!caption.trim()) {
            Alert.alert(
                "Prompt Required",
                "Please write a text description in the post input first. It will be used as the prompt to generate your AI image."
            );
            return;
        }

        setIsGeneratingAIImage(true);
        setSelectedImage(null);
        Keyboard.dismiss();

        try {
            const result = await generateAIImage(caption.trim());
            setSelectedImage(result.url);
            Alert.alert("Success", "AI Image generated and attached to your post!");
        } catch (error: any) {
            console.error("AI Image Generation Error:", error);
            Alert.alert("Generation Failed", error.message || "Failed to generate image. Please try again.");
        } finally {
            setIsGeneratingAIImage(false);
        }
    };

    const handlePost = async () => {
        if (!caption.trim() || !selectedImage || isPosting || isUploading) return;
        setIsPosting(true);
        setShowPreview(false);
        Keyboard.dismiss();

        try {
            let imageUrl: string | undefined;
            if (selectedImage) {
                setIsUploading(true);
                const uploadResult = await uploadImage(selectedImage);
                imageUrl = uploadResult.url;
                setIsUploading(false);
            }

            await addPost({
                caption: caption.trim(),
                tags,
                type: postType,
                imageUrl,
            });

            navigation.goBack();
        } catch (error: any) {
            Alert.alert("Post Failed", error.message || "Something went wrong while sharing your post.");
        } finally {
            setIsPosting(false);
            setIsUploading(false);
        }
    };

    const openPostTypePicker = () => {
        if (!isFreelancer) return;
        showActionSheet({
            title: "Post Type",
            description: "Choose how this post appears in the community.",
            actions: [
                {
                    label: "Social Update",
                    icon: "message-circle",
                    onPress: () => setPostType("social"),
                },
                {
                    label: "Portfolio Piece",
                    icon: "briefcase",
                    onPress: () => setPostType("portfolio"),
                },
            ],
        });
    };

    const openPreview = () => {
        if (!canSubmit) return;
        Keyboard.dismiss();
        setShowPreview(true);
    };

    const canSubmit = caption.trim().length > 0 && !!selectedImage && !isPosting && !isUploading && !isGeneratingAIImage;
    const isBusy = isPosting || isUploading || isGeneratingAIImage;

    const actionItems: PostActionItem[] = [
        { id: "photo", icon: "image", label: "Photo", color: colors.primary, action: () => pickImage(false) },
        { id: "camera", icon: "camera", label: "Camera", color: "#fbbf24", action: () => pickImage(true) },
        ...(aiImageGenerationEnabled
            ? [{
                id: "aiImage",
                icon: "command",
                label: "AI Image",
                color: "#8b5cf6",
                action: handleAIImageGenerate,
            } as PostActionItem]
            : []),
        {
            id: "poll",
            icon: "bar-chart-2",
            label: "Poll",
            tagHint: "+ #tags",
            color: "#10b981",
            comingSoon: true,
            action: () => Alert.alert("Coming Soon", "Polls will be available soon. Add hashtags below so people can discover your post."),
        },
        {
            id: "event",
            icon: "calendar",
            label: "Event",
            tagHint: "+ #tags",
            color: "#f43f5e",
            comingSoon: true,
            action: () => Alert.alert("Coming Soon", "Events will be available soon. Add hashtags below so people can discover your post."),
        },
        ...(isFreelancer
            ? [{
                id: "portfolio",
                icon: "briefcase",
                label: "Portfolio",
                tagHint: "+ #tags",
                color: "#8b5cf6",
                action: () => {
                    setPostType("portfolio");
                    focusTagInput();
                },
            } as PostActionItem]
            : []),
        {
            id: "tag",
            icon: "hash",
            label: "Add Tag",
            color: colors.mutedForeground,
            action: focusTagInput,
        },
    ];

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar barStyle="light-content" backgroundColor={colors.headerBackground} />
            
            {/* Branded header */}
            <View style={[styles.headerSolid, { backgroundColor: colors.headerBackground, paddingTop: topInsetOffset + 6 }]}>
                <View style={styles.headerContent}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
                        <Feather name="x" size={24} color="#fff" />
                    </TouchableOpacity>

                    <Text style={[styles.headerTitle, { color: "#fff" }]}>Create Post</Text>

                    <TouchableOpacity
                        style={[
                            styles.headerPreviewBtn,
                            { backgroundColor: canSubmit ? "#fff" : "rgba(255,255,255,0.2)" },
                        ]}
                        onPress={openPreview}
                        disabled={!canSubmit || isBusy}
                    >
                        {isBusy ? (
                            <ActivityIndicator size="small" color={colors.headerBackground} />
                        ) : (
                            <Text
                                style={[
                                    styles.headerPreviewLabel,
                                    { color: canSubmit ? colors.headerBackground : "rgba(255,255,255,0.6)" },
                                ]}
                            >
                                {isUploading ? "Uploading…" : "Preview"}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>

            {/* Pinned attachment preview — stays visible while scrolling (not inside ScrollView). */}
            {isGeneratingAIImage ? (
                <View style={[styles.attachedPhotoBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <View style={[styles.attachedThumbnail, { backgroundColor: colors.muted + "20", alignItems: "center", justifyContent: "center" }]}>
                        <ActivityIndicator color={colors.primary} size="small" />
                    </View>
                    <View style={styles.attachedPhotoMeta}>
                        <Text style={[styles.attachedPhotoTitle, { color: colors.foreground }]}>Generating AI Image...</Text>
                        <Text style={[styles.attachedPhotoHint, { color: colors.mutedForeground }]} numberOfLines={1}>
                            Creating image from prompt
                        </Text>
                    </View>
                </View>
            ) : selectedImage ? (
                <View style={[styles.attachedPhotoBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <Image source={{ uri: selectedImage }} style={[styles.attachedThumbnail, { backgroundColor: colors.muted }]} resizeMode="cover" />
                    <View style={styles.attachedPhotoMeta}>
                        <Text style={[styles.attachedPhotoTitle, { color: colors.foreground }]}>Photo attached</Text>
                        <Text style={[styles.attachedPhotoHint, { color: colors.mutedForeground }]} numberOfLines={1}>
                            Shown on your post after you tap Post
                        </Text>
                    </View>
                    <TouchableOpacity
                        style={[styles.attachedRemoveBtn, { backgroundColor: colors.muted + "40" }]}
                        onPress={() => setSelectedImage(null)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel="Remove attached photo"
                    >
                        <Feather name="trash-2" size={18} color={colors.destructive} />
                    </TouchableOpacity>
                </View>
            ) : null}

            <KeyboardAvoidingView
                style={styles.keyboardAvoiding}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                keyboardVerticalOffset={0}
            >
                <KeyboardAwareScrollViewCompat
                    style={styles.scrollFlex}
                    contentContainerStyle={[
                        styles.scrollContent,
                        {
                            paddingBottom: isKeyboardVisible
                                ? (isTagInputFocused ? 120 : 16)
                                : 200 + insets.bottom,
                        },
                    ]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="always"
                >
                {/* User Info Section */}
                <View style={styles.userRow}>
                    <Image
                        source={{ uri: user?.avatar || "https://ui-avatars.com/api/?name=" + (user?.name || "User") }}
                        style={[styles.avatar, { borderColor: colors.card }]}
                    />
                    <View style={styles.userInfo}>
                        <View style={styles.nameRow}>
                            <Text style={[styles.userName, { color: colors.foreground }]}>{user?.name || "User"}</Text>
                            <VerifiedBadge isVerified={user?.isVerified} size={14} style={styles.verifiedIcon} />
                        </View>
                        <View style={styles.metaRow}>
                            <View style={[styles.rolePill, { backgroundColor: roleDisplayColor + "18" }]}>
                                <Text style={[styles.rolePillText, { color: roleDisplayColor }]}>
                                    {formattedRoleLabel}
                                </Text>
                            </View>
                            <TouchableOpacity
                                style={[styles.postTypeBadge, { backgroundColor: colors.card, borderColor: colors.border }]}
                                onPress={openPostTypePicker}
                                disabled={!isFreelancer}
                            >
                                <Feather name={postType === "portfolio" ? "briefcase" : "message-circle"} size={12} color={colors.primary} />
                                <Text style={[styles.postTypeText, { color: colors.mutedForeground }]}>
                                    {postType === "portfolio" ? "Portfolio Piece" : "Social Update"}
                                </Text>
                                {isFreelancer ? (
                                    <Feather name="chevron-down" size={12} color={colors.mutedForeground} />
                                ) : null}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {/* Compose card */}
                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.cardHeader}>
                        <Ionicons name="create-outline" size={20} color={colors.primary} />
                        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Write your post</Text>
                    </View>
                    <TextInput
                        style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                        placeholder="What do you want to talk about?"
                        placeholderTextColor={colors.mutedForeground}
                        multiline
                        value={caption}
                        onChangeText={setCaption}
                        autoFocus
                        textAlignVertical="top"
                        maxLength={1000}
                    />
                    <Text
                        style={[
                            styles.charCountInline,
                            { color: caption.length > 950 ? colors.destructive : colors.mutedForeground },
                        ]}
                    >
                        {caption.length}/1000
                    </Text>
                </View>

                {/* Unified Tags card */}
                <View style={[styles.card, styles.tagsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.cardHeader}>
                        <Feather name="hash" size={18} color={colors.primary} />
                        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Tags</Text>
                    </View>
                    <Text style={[styles.tagsHelper, { color: colors.mutedForeground }]}>
                        Tap a suggestion or type and press Add
                    </Text>

                    {tags.length > 0 ? (
                        <View style={styles.tagsChipRow}>
                            {tags.map((tag) => (
                                <TouchableOpacity
                                    key={tag}
                                    style={[styles.tagChip, { backgroundColor: colors.background, borderColor: colors.border }]}
                                    onPress={() => removeTag(tag)}
                                >
                                    <Text style={[styles.tagChipText, { color: colors.foreground }]}>#{tag}</Text>
                                    <Feather name="x" size={14} color={colors.mutedForeground} />
                                </TouchableOpacity>
                            ))}
                        </View>
                    ) : null}

                    <View style={[styles.tagInputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <Feather name="hash" size={18} color={colors.mutedForeground} />
                        <TextInput
                            ref={tagInputRef}
                            style={[styles.tagInputField, { color: colors.foreground }]}
                            placeholder="Add tags (e.g. design, freelance)"
                            placeholderTextColor={colors.mutedForeground}
                            value={tagInput}
                            onChangeText={setTagInput}
                            onSubmitEditing={() => addTag()}
                            onFocus={() => setIsTagInputFocused(true)}
                            onBlur={() => setIsTagInputFocused(false)}
                            returnKeyType="done"
                            autoCapitalize="none"
                            autoCorrect={false}
                        />
                        <TouchableOpacity
                            onPress={() => addTag()}
                            style={[styles.tagAddBtn, { backgroundColor: colors.primary }]}
                            hitSlop={{ top: 8, bottom: 8 }}
                        >
                            <Text style={styles.tagAddBtnText}>Add</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestedTagsRow}>
                        {SUGGESTED_TAGS.map((tag) => {
                            const isSelected = tags.includes(tag.toLowerCase());
                            return (
                                <TouchableOpacity
                                    key={tag}
                                    style={[
                                        styles.suggestedChip,
                                        {
                                            backgroundColor: isSelected ? colors.primary : colors.background,
                                            borderColor: isSelected ? colors.primary : colors.border,
                                        },
                                    ]}
                                    onPress={() => addSuggestedTag(tag)}
                                >
                                    <Text style={[styles.suggestedChipText, { color: isSelected ? "#fff" : colors.foreground }]}>
                                        #{tag}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>

                </KeyboardAwareScrollViewCompat>

                {/* Pinned above keyboard (not position:absolute) so it stays tappable */}
                {isKeyboardVisible ? (
                    <View
                        style={[
                            styles.keyboardToolbar,
                            {
                                backgroundColor: colors.background,
                                borderTopColor: colors.border,
                                paddingBottom: Math.max(insets.bottom, 10),
                            },
                        ]}
                    >
                        <View style={styles.toolbarContent}>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.toolbarIconsScroll}
                                keyboardShouldPersistTaps="always"
                            >
                                {actionItems.map((item) => (
                                    <TouchableOpacity
                                        key={item.id}
                                        onPress={item.action}
                                        style={styles.toolbarIconBtn}
                                        hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                                        accessibilityLabel={
                                            item.tagHint ? `${item.label}. ${item.tagHint}` : item.label
                                        }
                                    >
                                        <Feather name={item.icon as any} size={22} color={item.color} />
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                            <Text
                                style={[
                                    styles.charCount,
                                    { color: caption.length > 950 ? colors.destructive : colors.mutedForeground },
                                ]}
                            >
                                {caption.length}/1000
                            </Text>
                        </View>
                    </View>
                ) : null}
            </KeyboardAvoidingView>

            {/* Sticky footer: horizontal actions + Preview | Post row */}
            {!isKeyboardVisible && (
                <View
                    style={[
                        styles.stickyFooter,
                        {
                            backgroundColor: colors.background,
                            borderTopColor: colors.border,
                            paddingBottom: insets.bottom + 12,
                        },
                    ]}
                >
                    <View style={[styles.stickyActionSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Text style={[styles.stickyActionTitle, { color: colors.foreground }]}>Add to your post</Text>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.stickyActionScroll}
                            keyboardShouldPersistTaps="always"
                        >
                            {actionItems.map((item) => {
                                const isPortfolioActive = item.id === "portfolio" && postType === "portfolio";
                                return (
                                    <TouchableOpacity
                                        key={item.id}
                                        style={styles.stickyActionItem}
                                        onPress={item.action}
                                        accessibilityLabel={item.label}
                                    >
                                        <View
                                            style={[
                                                styles.stickyActionIcon,
                                                {
                                                    backgroundColor: isPortfolioActive
                                                        ? colors.primary + "20"
                                                        : item.color + "15",
                                                    borderColor: isPortfolioActive ? colors.primary : "transparent",
                                                },
                                            ]}
                                        >
                                            <Feather name={item.icon as any} size={22} color={item.color} />
                                            {item.comingSoon ? (
                                                <View style={[styles.stickySoonDot, { backgroundColor: colors.mutedForeground }]} />
                                            ) : null}
                                        </View>
                                        <Text
                                            style={[styles.stickyActionLabel, { color: colors.mutedForeground }]}
                                            numberOfLines={1}
                                        >
                                            {item.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>

                    <View style={styles.bottomBtnRow}>
                        <TouchableOpacity
                            style={[
                                styles.bottomBtnSecondary,
                                {
                                    borderColor: colors.border,
                                    backgroundColor: colors.card,
                                    opacity: canSubmit && !isBusy ? 1 : 0.5,
                                },
                            ]}
                            onPress={openPreview}
                            disabled={!canSubmit || isBusy}
                            activeOpacity={0.85}
                        >
                            <Feather name="eye" size={18} color={colors.foreground} />
                            <Text style={[styles.bottomBtnSecondaryText, { color: colors.foreground }]}>Preview</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.bottomBtnPrimary,
                                {
                                    backgroundColor: canSubmit ? colors.buttonPrimary : colors.muted,
                                },
                            ]}
                            onPress={handlePost}
                            disabled={!canSubmit || isBusy}
                            activeOpacity={0.85}
                        >
                            {isBusy ? (
                                <ActivityIndicator color={colors.onButtonPrimary} size="small" />
                            ) : (
                                <>
                                    <Text
                                        style={[
                                            styles.bottomBtnPrimaryText,
                                            { color: canSubmit ? colors.onButtonPrimary : colors.mutedForeground },
                                        ]}
                                    >
                                        {isUploading ? "Uploading…" : "Post"}
                                    </Text>
                                    <Feather name="send" size={16} color={canSubmit ? colors.onButtonPrimary : colors.mutedForeground} />
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {/* Post preview modal */}
            <Modal visible={showPreview} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowPreview(false)}>
                <View style={[styles.previewRoot, { backgroundColor: colors.background }]}>
                    <View style={[styles.previewHeader, { borderBottomColor: colors.border, paddingTop: topInsetOffset + 8 }]}>
                        <TouchableOpacity onPress={() => setShowPreview(false)} style={styles.previewHeaderBtn}>
                            <Feather name="x" size={22} color={colors.foreground} />
                        </TouchableOpacity>
                        <Text style={[styles.previewHeaderTitle, { color: colors.foreground }]}>Post Preview</Text>
                        <View style={styles.previewHeaderBtn} />
                    </View>

                    <ScrollView contentContainerStyle={styles.previewContent} showsVerticalScrollIndicator={false}>
                        <View style={styles.previewUserRow}>
                            <Image
                                source={{ uri: user?.avatar || "https://ui-avatars.com/api/?name=" + (user?.name || "User") }}
                                style={[styles.previewAvatar, { borderColor: colors.border }]}
                            />
                            <View style={styles.previewUserMeta}>
                                <Text style={[styles.previewUserName, { color: colors.foreground }]}>{user?.name || "User"}</Text>
                                <View style={styles.previewMetaRow}>
                                    <View style={[styles.rolePill, { backgroundColor: roleDisplayColor + "18" }]}>
                                        <Text style={[styles.rolePillText, { color: roleDisplayColor }]}>{formattedRoleLabel}</Text>
                                    </View>
                                    <Text style={[styles.previewPostType, { color: colors.mutedForeground }]}>
                                        {postType === "portfolio" ? "Portfolio Piece" : "Social Update"}
                                    </Text>
                                </View>
                            </View>
                        </View>

                        {selectedImage ? (
                            <Image source={{ uri: selectedImage }} style={styles.previewImage} resizeMode="cover" />
                        ) : null}

                        <Text style={[styles.previewCaption, { color: colors.foreground }]}>{caption.trim()}</Text>

                        {tags.length > 0 ? (
                            <View style={styles.previewTagsRow}>
                                {tags.map((tag) => (
                                    <View key={tag} style={[styles.previewTagChip, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        <Text style={[styles.previewTagText, { color: colors.primary }]}>#{tag}</Text>
                                    </View>
                                ))}
                            </View>
                        ) : null}
                    </ScrollView>

                    <View style={[styles.previewActions, { borderTopColor: colors.border, paddingBottom: insets.bottom + 12 }]}>
                        <TouchableOpacity
                            style={[styles.previewEditBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
                            onPress={() => setShowPreview(false)}
                            disabled={isBusy}
                        >
                            <Feather name="edit-2" size={18} color={colors.foreground} />
                            <Text style={[styles.previewEditBtnText, { color: colors.foreground }]}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.previewPostBtn, { backgroundColor: colors.buttonPrimary }]}
                            onPress={handlePost}
                            disabled={isBusy}
                        >
                            {isBusy ? (
                                <ActivityIndicator color={colors.onButtonPrimary} size="small" />
                            ) : (
                                <>
                                    <Text style={[styles.previewPostBtnText, { color: colors.onButtonPrimary }]}>
                                        {isUploading ? "Uploading…" : "Post"}
                                    </Text>
                                    <Feather name="send" size={16} color={colors.onButtonPrimary} />
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    keyboardAvoiding: { flex: 1 },
    scrollFlex: { flex: 1 },
    headerSolid: {
        width: "100%",
        paddingBottom: 16,
        borderBottomLeftRadius: 20,
        borderBottomRightRadius: 20,
    },
    headerContent: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 10,
    },
    headerBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.1)",
    },
    headerTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
    headerPreviewBtn: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 18,
        minWidth: 80,
        alignItems: "center",
        justifyContent: "center",
    },
    headerPreviewLabel: { fontSize: 13, fontWeight: "800" },

    attachedPhotoBar: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 12,
    },
    attachedThumbnail: {
        width: 56,
        height: 56,
        borderRadius: 10,
        resizeMode: 'cover',
    },
    attachedPhotoMeta: { flex: 1, minWidth: 0 },
    attachedPhotoTitle: { fontSize: 14, fontWeight: "700" },
    attachedPhotoHint: { fontSize: 12, marginTop: 2, fontWeight: "500" },
    attachedRemoveBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },

    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 16,
        gap: 14,
    },

    userRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 4,
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        marginRight: 12,
        borderWidth: 1.5,
    },
    userInfo: { flex: 1 },
    nameRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 6,
    },
    userName: { fontSize: 15, fontWeight: "700", letterSpacing: -0.2 },
    verifiedIcon: { marginLeft: 4 },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 8,
    },
    rolePill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    rolePillText: { fontSize: 10, fontWeight: "700" },
    postTypeBadge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 10,
        borderWidth: 1,
        gap: 4,
    },
    postTypeText: { fontSize: 11, fontWeight: "700" },

    card: {
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 8,
        elevation: 1,
    },
    tagsCard: {
        width: "100%",
        alignSelf: "stretch",
    },
    cardHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 12,
    },
    cardTitle: { fontSize: 14, fontWeight: "700" },
    tagsHelper: {
        fontSize: 12,
        fontWeight: "500",
        marginBottom: 10,
        marginTop: -4,
    },

    input: {
        fontSize: 16,
        lineHeight: 24,
        minHeight: 100,
        fontWeight: "500",
        borderRadius: 10,
        borderWidth: 1,
        padding: 12,
        textAlignVertical: "top",
    },
    charCountInline: {
        fontSize: 11,
        fontWeight: "600",
        alignSelf: "flex-end",
        marginTop: 6,
    },

    tagsChipRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        width: "100%",
        alignSelf: "stretch",
        alignItems: "flex-start",
        marginBottom: 10,
    },
    tagInputRow: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
        gap: 8,
        width: "100%",
    },
    tagInputField: {
        flex: 1,
        fontSize: 15,
        fontWeight: "500",
        paddingVertical: 6,
    },
    tagAddBtn: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 10,
    },
    tagAddBtnText: {
        color: "#fff",
        fontSize: 13,
        fontWeight: "700",
    },
    tagChip: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1,
        gap: 5,
    },
    tagChipText: { fontSize: 13, fontWeight: "600" },
    suggestedTagsRow: {
        flexDirection: "row",
        gap: 8,
        paddingTop: 12,
    },
    suggestedChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
        borderWidth: 1,
    },
    suggestedChipText: { fontSize: 12, fontWeight: "600" },

    stickyFooter: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        borderTopWidth: 1,
        paddingHorizontal: 16,
        paddingTop: 10,
        gap: 12,
    },
    stickyActionSection: {
        borderRadius: 14,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 8,
    },
    stickyActionTitle: {
        fontSize: 13,
        fontWeight: "700",
        marginBottom: 10,
    },
    stickyActionScroll: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 4,
        paddingRight: 8,
    },
    stickyActionItem: {
        alignItems: "center",
        width: 68,
    },
    stickyActionIcon: {
        width: 48,
        height: 48,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1.5,
        marginBottom: 4,
    },
    stickySoonDot: {
        position: "absolute",
        top: 4,
        right: 4,
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    stickyActionLabel: {
        fontSize: 10,
        fontWeight: "600",
        textAlign: "center",
    },

    keyboardToolbar: {
        borderTopWidth: 1,
        width: "100%",
    },
    toolbarContent: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 10,
        minHeight: 48,
        gap: 8,
    },
    toolbarIconsScroll: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingRight: 8,
    },
    toolbarIconBtn: { padding: 4 },
    charCount: { fontSize: 12, fontWeight: "700", opacity: 0.6 },

    bottomBtnRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    bottomBtnSecondary: {
        flex: 1,
        height: 50,
        borderRadius: 14,
        borderWidth: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
    },
    bottomBtnSecondaryText: { fontSize: 15, fontWeight: "700" },
    bottomBtnPrimary: {
        flex: 1,
        height: 50,
        borderRadius: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 3,
    },
    bottomBtnPrimaryText: { fontSize: 15, fontWeight: "700" },

    previewRoot: { flex: 1 },
    previewHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    previewHeaderBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
    previewHeaderTitle: { fontSize: 17, fontWeight: "800" },
    previewContent: { padding: 16, paddingBottom: 40 },
    previewUserRow: { flexDirection: "row", alignItems: "center", marginBottom: 16, gap: 12 },
    previewAvatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1 },
    previewUserMeta: { flex: 1 },
    previewUserName: { fontSize: 16, fontWeight: "700", marginBottom: 4 },
    previewMetaRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
    previewPostType: { fontSize: 12, fontWeight: "600" },
    previewImage: {
        width: "100%",
        aspectRatio: 1,
        borderRadius: 12,
        marginBottom: 16,
        resizeMode: 'cover',
    },
    previewCaption: { fontSize: 16, lineHeight: 24, fontWeight: "500", marginBottom: 12 },
    previewTagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    previewTagChip: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
    },
    previewTagText: { fontSize: 12, fontWeight: "600" },
    previewActions: {
        flexDirection: "row",
        gap: 12,
        paddingHorizontal: 16,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    previewEditBtn: {
        flex: 1,
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
    },
    previewEditBtnText: { fontSize: 15, fontWeight: "700" },
    previewPostBtn: {
        flex: 2,
        height: 48,
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
    },
    previewPostBtnText: { fontSize: 15, fontWeight: "700" },
});
