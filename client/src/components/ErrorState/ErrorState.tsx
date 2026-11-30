import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Feather from "react-native-vector-icons/Feather";

import { useColors } from "@/hooks/useColors";
import { Fonts } from "@/theme";

interface ErrorStateProps {
    message?: string;
    onRetry?: () => void;
}

/** Shown in place of a list or screen when loading failed, so users are never left on a blank or spinning screen. */
export function ErrorState({ message, onRetry }: ErrorStateProps) {
    const colors = useColors();
    return (
        <View style={styles.wrap}>
            <View style={[styles.icon, { backgroundColor: colors.muted }]}>
                <Feather name="wifi-off" size={26} color={colors.mutedForeground} />
            </View>
            <Text style={[styles.title, { color: colors.foreground }]}>Couldn't load this</Text>
            <Text style={[styles.body, { color: colors.mutedForeground }]}>
                {message || "Check your connection and try again."}
            </Text>
            {onRetry ? (
                <TouchableOpacity style={[styles.btn, { borderColor: colors.primary }]} onPress={onRetry}>
                    <Text style={[styles.btnText, { color: colors.primary }]}>Try again</Text>
                </TouchableOpacity>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40, paddingVertical: 48 },
    icon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: 14 },
    title: { fontSize: 18, fontFamily: Fonts.heading, textAlign: "center" },
    body: { fontSize: 14, lineHeight: 20, textAlign: "center", marginTop: 6 },
    btn: { marginTop: 18, height: 38, paddingHorizontal: 22, borderRadius: 19, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
    btnText: { fontSize: 15, fontWeight: "700" },
});
