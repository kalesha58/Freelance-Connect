import React, { useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

/** Shown to signed-in users whose email isn't verified yet (mainly accounts from before verification). */
export function VerifyEmailBanner() {
    const colors = useColors();
    const navigation = useNavigation<any>();
    const { user, sendVerification } = useApp();
    const [sending, setSending] = useState(false);

    if (!user || user.emailVerified === true) return null;

    const start = async () => {
        if (sending) return;
        setSending(true);
        try {
            const { email } = await sendVerification();
            navigation.navigate("OTPVerification", { email: email || user.email, flow: "verify-email" });
        } catch (e: any) {
            // A code sent less than a minute ago is still valid: go enter it
            if (e?.status === 429) {
                navigation.navigate("OTPVerification", { email: user.email, flow: "verify-email" });
            } else {
                Alert.alert("Couldn't send the code", e?.message || "Please try again.");
            }
        } finally {
            setSending(false);
        }
    };

    return (
        <View style={[styles.wrap, { backgroundColor: colors.warning + "18", borderColor: colors.warning + "55" }]}>
            <Feather name="mail" size={18} color={colors.warning} />
            <View style={styles.body}>
                <Text style={[styles.title, { color: colors.foreground }]}>Verify your email</Text>
                <Text style={[styles.sub, { color: colors.mutedForeground }]} numberOfLines={2}>
                    Confirm {user.email} so you can recover your account and get job updates.
                </Text>
            </View>
            <TouchableOpacity style={[styles.btn, { backgroundColor: colors.buttonPrimary }]} onPress={start} disabled={sending}>
                {sending ? (
                    <ActivityIndicator size="small" color={colors.onButtonPrimary} />
                ) : (
                    <Text style={[styles.btnText, { color: colors.onButtonPrimary }]}>Verify</Text>
                )}
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginVertical: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
    body: { flex: 1, minWidth: 0 },
    title: { fontSize: 14, fontWeight: "700" },
    sub: { fontSize: 12, lineHeight: 17, marginTop: 2 },
    btn: { minWidth: 70, height: 34, paddingHorizontal: 14, borderRadius: 17, alignItems: "center", justifyContent: "center" },
    btnText: { fontSize: 13, fontWeight: "700" },
});
