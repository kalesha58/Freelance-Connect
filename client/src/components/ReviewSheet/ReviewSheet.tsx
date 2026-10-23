import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useColors } from "@/hooks/useColors";
import { Fonts } from "@/theme";
import { hapticSelection, hapticSuccess } from "@/utils/haptics";
import { submitReview } from "@/utils/workApi";

const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

interface ReviewSheetProps {
    visible: boolean;
    onClose: () => void;
    /** Person being reviewed */
    userId: string;
    userName: string;
    applicationId: string;
    jobTitle?: string;
    onSubmitted?: () => void;
}

export function ReviewSheet({ visible, onClose, userId, userName, applicationId, jobTitle, onSubmitted }: ReviewSheetProps) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (visible) {
            setRating(0);
            setComment("");
        }
    }, [visible]);

    const handleSubmit = async () => {
        if (!rating || submitting) return;
        setSubmitting(true);
        try {
            await submitReview(userId, applicationId, rating, comment.trim());
            hapticSuccess();
            onSubmitted?.();
            onClose();
        } catch (e: unknown) {
            Alert.alert("Couldn't send review", e instanceof Error ? e.message : "Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <View style={styles.overlay}>
                <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} activeOpacity={1} />
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
                    <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
                        <View style={[styles.handle, { backgroundColor: colors.border }]} />
                        <Text style={[styles.title, { color: colors.foreground }]}>How was working with {userName}?</Text>
                        {jobTitle ? <Text style={[styles.sub, { color: colors.mutedForeground }]}>{jobTitle}</Text> : null}

                        <View style={styles.stars}>
                            {[1, 2, 3, 4, 5].map((n) => (
                                <TouchableOpacity
                                    key={n}
                                    onPress={() => {
                                        hapticSelection();
                                        setRating(n);
                                    }}
                                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                                    accessibilityLabel={`${n} star${n > 1 ? "s" : ""}`}
                                >
                                    <Ionicons
                                        name={n <= rating ? "star" : "star-outline"}
                                        size={38}
                                        color={n <= rating ? colors.warning : colors.border}
                                    />
                                </TouchableOpacity>
                            ))}
                        </View>
                        <Text style={[styles.ratingWord, { color: rating ? colors.foreground : colors.mutedForeground }]}>
                            {rating ? RATING_WORDS[rating] : "Tap a star to rate"}
                        </Text>

                        <TextInput
                            style={[styles.input, { color: colors.foreground, backgroundColor: colors.muted }]}
                            placeholder="Share a few words about the work (optional)"
                            placeholderTextColor={colors.mutedForeground}
                            value={comment}
                            onChangeText={setComment}
                            multiline
                            maxLength={1000}
                            textAlignVertical="top"
                        />

                        <TouchableOpacity
                            style={[styles.submit, { backgroundColor: rating ? colors.buttonPrimary : colors.muted }]}
                            disabled={!rating || submitting}
                            onPress={handleSubmit}
                        >
                            {submitting ? (
                                <ActivityIndicator color={colors.onButtonPrimary} />
                            ) : (
                                <Text style={[styles.submitText, { color: rating ? colors.onButtonPrimary : colors.mutedForeground }]}>
                                    Post review
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
    sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 10 },
    handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 16 },
    title: { fontSize: 20, fontFamily: Fonts.heading, textAlign: "center" },
    sub: { fontSize: 14, textAlign: "center", marginTop: 4 },
    stars: { flexDirection: "row", justifyContent: "center", gap: 8, marginTop: 20 },
    ratingWord: { fontSize: 15, fontWeight: "600", textAlign: "center", marginTop: 8, marginBottom: 16 },
    input: { minHeight: 96, borderRadius: 12, padding: 12, fontSize: 15 },
    submit: { height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", marginTop: 16 },
    submitText: { fontSize: 16, fontWeight: "700" },
});
