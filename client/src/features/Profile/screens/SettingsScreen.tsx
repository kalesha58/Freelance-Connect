import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    StatusBar,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { useApp } from "@/context/AppContext";
import { ThemeMode, useTheme } from "@/context/ThemeContext";
import { useColors } from "@/hooks/useColors";
import { apiClient } from "@/utils/apiClient";
import { signOutFirebase } from "@/services/firebaseAuthBridge";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Fonts } from "@/theme";
import { VerifyEmailBanner } from "@/components/VerifyEmailBanner";

/**
 * SettingsScreen: account, plans, notifications, theme and support.
 */
export default function SettingsScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { user, signOut, updateProfile } = useApp();
    const { themeMode, setThemeMode, isDark } = useTheme();

    const initialPrefs = user?.notificationPrefs;
    const [notifJobs, setNotifJobs] = useState<boolean>(initialPrefs?.jobAlerts ?? true);
    const [notifMessages, setNotifMessages] = useState<boolean>(initialPrefs?.messages ?? true);
    const [notifActivity, setNotifActivity] = useState<boolean>(initialPrefs?.activity ?? false);
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [showDeletePassword, setShowDeletePassword] = useState(false);
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);

    // Track previous toggle values so we only persist on real changes (and not on the
    // initial render or when an unrelated user-context update flows in).
    const persistedRef = useRef({
        jobAlerts: initialPrefs?.jobAlerts ?? true,
        messages: initialPrefs?.messages ?? true,
        activity: initialPrefs?.activity ?? false,
    });

    useEffect(() => {
        const prefs = user?.notificationPrefs;
        if (!prefs) return;
        if (prefs.jobAlerts !== undefined) {
            setNotifJobs(prefs.jobAlerts);
            persistedRef.current.jobAlerts = prefs.jobAlerts;
        }
        if (prefs.messages !== undefined) {
            setNotifMessages(prefs.messages);
            persistedRef.current.messages = prefs.messages;
        }
        if (prefs.activity !== undefined) {
            setNotifActivity(prefs.activity);
            persistedRef.current.activity = prefs.activity;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.notificationPrefs?.jobAlerts, user?.notificationPrefs?.messages, user?.notificationPrefs?.activity]);

    useEffect(() => {
        const next = { jobAlerts: notifJobs, messages: notifMessages, activity: notifActivity };
        const prev = persistedRef.current;
        if (next.jobAlerts === prev.jobAlerts && next.messages === prev.messages && next.activity === prev.activity) {
            return;
        }
        persistedRef.current = next;
        updateProfile({ notificationPrefs: next }).catch((err) => {
            console.warn("Failed to save notification prefs:", err?.message || err);
        });
    }, [notifJobs, notifMessages, notifActivity, updateProfile]);

    const closeDeleteAccountModal = () => {
        if (isDeletingAccount) return;
        setShowDeleteAccountModal(false);
        setDeletePassword("");
        setShowDeletePassword(false);
    };

    const handleDeleteAccount = async () => {
        if (!deletePassword.trim()) {
            Alert.alert("Password required", "Enter your current password to delete your account.");
            return;
        }
        try {
            setIsDeletingAccount(true);
            await apiClient("/auth/account", {
                method: "DELETE",
                body: { password: deletePassword },
            });
            closeDeleteAccountModal();
            await signOutFirebase();
            await signOut();
            Alert.alert(
                "Account deleted",
                "Your account and personal data have been permanently removed from Kaam Hub Connect."
            );
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : "Could not delete your account. Please try again.";
            Alert.alert("Deletion failed", message);
        } finally {
            setIsDeletingAccount(false);
        }
    };

    const statusBarInset =
        Platform.OS === "android"
            ? Math.max(insets.top, StatusBar.currentHeight ?? 0)
            : insets.top;

    const themeLabel = themeMode === "system" ? "System" : themeMode === "dark" ? "Dark" : "Light";
    const openThemePicker = () => {
        Alert.alert("Theme", undefined, [
            { text: "Light", onPress: () => setThemeMode("light") },
            { text: "Dark", onPress: () => setThemeMode("dark") },
            { text: "Use device setting", onPress: () => setThemeMode("system") },
            { text: "Cancel", style: "cancel" },
        ]);
    };
    const avatarUri = user?.profilePic || user?.avatar;
    const switchProps = { trackColor: { false: colors.border, true: colors.primary }, thumbColor: colors.white };

    return (
        <View style={[styles.settingsRoot, { backgroundColor: colors.card }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.card} />

            <View style={[styles.topBar, { paddingTop: statusBarInset + 4, borderBottomColor: colors.border }]}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.topBarBtn}
                    accessibilityLabel="Go back"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="chevron-left" size={28} color={colors.foreground} />
                </TouchableOpacity>
                <Text style={[styles.topBarTitle, { color: colors.foreground }]}>Settings</Text>
                <View style={styles.topBarBtn} />
            </View>

            <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
                {user && (
                    <TouchableOpacity
                        style={styles.profileRow}
                        activeOpacity={0.6}
                        onPress={() => navigation.navigate("EditProfile")}
                    >
                        {avatarUri ? (
                            <View style={[styles.profileAvatar, { overflow: "hidden" }]}>
                                <ImageAvatar uri={avatarUri} />
                            </View>
                        ) : (
                            <View style={[styles.profileAvatar, { backgroundColor: colors.primaryLight }]}>
                                <Text style={[styles.profileInitial, { color: colors.primary }]}>{user.name.charAt(0).toUpperCase()}</Text>
                            </View>
                        )}
                        <View style={styles.rowMainContent}>
                            <Text style={[styles.profileName, { color: colors.foreground }]} numberOfLines={1}>{user.name}</Text>
                            <Text style={[styles.profileEmail, { color: colors.mutedForeground }]} numberOfLines={1}>
                                {user.email}
                                {user.emailVerified === true ? <Text style={{ color: colors.success, fontWeight: "700" }}>  ✓ Verified</Text> : null}
                            </Text>
                        </View>
                        <Feather name="chevron-right" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                )}

                <VerifyEmailBanner />

                <SettingSection title="Your account" colors={colors}>
                    <SettingRow icon="user" label="Edit profile" onPress={() => navigation.navigate("EditProfile")} colors={colors} />
                    <SettingRow icon="layers" label="Profile setup" onPress={() => navigation.navigate("ProfileSetup")} colors={colors} />
                    <SettingRow icon="shield" label="Password and security" onPress={() => navigation.navigate("Security")} colors={colors} />
                    <SettingRow icon="star" label="Reviews" onPress={() => navigation.navigate("Ratings")} colors={colors} />
                </SettingSection>

                <SettingSection title="Plans and payments" colors={colors}>
                    <SettingRow icon="zap" label="Subscription" onPress={() => navigation.navigate("Subscription")} colors={colors} />
                    {/* Payment methods hidden until saved cards are used for payments */}
                    <SettingRow icon="gift" label="Invite friends" onPress={() => navigation.navigate("Referral")} colors={colors} />
                </SettingSection>

                <SettingSection title="Notifications" colors={colors}>
                    <SettingRow icon="briefcase" label="Job alerts" rightElement={<Switch value={notifJobs} onValueChange={setNotifJobs} {...switchProps} />} colors={colors} />
                    <SettingRow icon="message-circle" label="Messages" rightElement={<Switch value={notifMessages} onValueChange={setNotifMessages} {...switchProps} />} colors={colors} />
                    <SettingRow icon="heart" label="Likes, comments and follows" rightElement={<Switch value={notifActivity} onValueChange={setNotifActivity} {...switchProps} />} colors={colors} />
                </SettingSection>

                <SettingSection title="App" colors={colors}>
                    <SettingRow icon={isDark ? "moon" : "sun"} label="Theme" value={themeLabel} onPress={openThemePicker} colors={colors} />
                </SettingSection>

                <SettingSection title="Help and legal" colors={colors}>
                    <SettingRow icon="help-circle" label="Help" onPress={() => navigation.navigate("Help")} colors={colors} />
                    <SettingRow icon="flag" label="Report a problem" onPress={() => navigation.navigate("Report")} colors={colors} />
                    <SettingRow icon="file-text" label="Terms of service" onPress={() => navigation.navigate("Terms")} colors={colors} />
                </SettingSection>

                <SettingSection title="Login" colors={colors} last>
                    <TouchableOpacity style={styles.textActionRow} onPress={() => setShowLogoutModal(true)} activeOpacity={0.6}>
                        <Text style={[styles.textActionLabel, { color: colors.primary }]}>Log out</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.textActionRow} onPress={() => setShowDeleteAccountModal(true)} activeOpacity={0.6}>
                        <Text style={[styles.textActionLabel, { color: colors.destructive }]}>Delete account</Text>
                    </TouchableOpacity>
                </SettingSection>
            </ScrollView>

            {showDeleteAccountModal && (
                <View style={styles.modalBackdropOverlay}>
                    <TouchableOpacity
                        style={StyleSheet.absoluteFillObject}
                        activeOpacity={1}
                        onPress={closeDeleteAccountModal}
                    />
                    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
                        <View style={[styles.confirmationDialogBox, styles.deleteAccountDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <View style={[styles.dangerIconSurface, { backgroundColor: colors.destructive + "18" }]}>
                                <Feather name="trash-2" size={28} color={colors.destructive} />
                            </View>
                            <Text style={[styles.dialogTitleHeading, { color: colors.foreground }]}>Delete account?</Text>
                            <Text style={[styles.dialogContextCopy, { color: colors.mutedForeground }]}>
                                This permanently deletes your account, profile, posts, messages, and other personal data. This cannot be undone.
                            </Text>
                            <Text style={[styles.deletePasswordLabel, { color: colors.foreground }]}>Current password</Text>
                            <View style={[styles.deletePasswordRow, { borderColor: colors.border, backgroundColor: colors.muted }]}>
                                <TextInput
                                    style={[styles.deletePasswordInput, { color: colors.foreground }]}
                                    value={deletePassword}
                                    onChangeText={setDeletePassword}
                                    placeholder="Enter your password"
                                    placeholderTextColor={colors.mutedForeground}
                                    secureTextEntry={!showDeletePassword}
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    editable={!isDeletingAccount}
                                />
                                <TouchableOpacity
                                    onPress={() => setShowDeletePassword((v) => !v)}
                                    accessibilityLabel={showDeletePassword ? "Hide password" : "Show password"}
                                >
                                    <Feather
                                        name={showDeletePassword ? "eye-off" : "eye"}
                                        size={18}
                                        color={colors.mutedForeground}
                                    />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.dialogActionsRow}>
                                <TouchableOpacity
                                    style={[styles.dismissActionBtn, { borderColor: colors.border }]}
                                    onPress={closeDeleteAccountModal}
                                    disabled={isDeletingAccount}
                                >
                                    <Text style={[styles.dismissActionLabel, { color: colors.foreground }]}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[
                                        styles.primaryLogoutActionBtn,
                                        { backgroundColor: colors.destructive, opacity: isDeletingAccount || !deletePassword.trim() ? 0.6 : 1 },
                                    ]}
                                    onPress={() => void handleDeleteAccount()}
                                    disabled={isDeletingAccount || !deletePassword.trim()}
                                >
                                    {isDeletingAccount ? (
                                        <ActivityIndicator color="#fff" />
                                    ) : (
                                        <Text style={styles.primaryLogoutActionLabel}>Delete my account</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            )}

            {showLogoutModal && (
                <View style={styles.modalBackdropOverlay}>
                    <View style={[styles.confirmationDialogBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={[styles.dangerIconSurface, { backgroundColor: colors.destructive + "18" }]}>
                            <Feather name="log-out" size={28} color={colors.destructive} />
                        </View>
                        <Text style={[styles.dialogTitleHeading, { color: colors.foreground }]}>Sign Out?</Text>
                        <Text style={[styles.dialogContextCopy, { color: colors.mutedForeground }]}>Are you sure you want to sign out of your account?</Text>
                        <View style={styles.dialogActionsRow}>
                            <TouchableOpacity
                                style={[styles.dismissActionBtn, { borderColor: colors.border }]}
                                onPress={() => setShowLogoutModal(false)}
                            >
                                <Text style={[styles.dismissActionLabel, { color: colors.foreground }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.primaryLogoutActionBtn, { backgroundColor: colors.destructive }]}
                                onPress={async () => {
                                    setShowLogoutModal(false);
                                    await signOut();
                                }}
                            >
                                <Text style={styles.primaryLogoutActionLabel}>Sign Out</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            )}
        </View>
    );
}

const ImageAvatar = ({ uri }: { uri: string }) => (
    <Image source={{ uri }} style={StyleSheet.absoluteFillObject} />
);

const SettingSection = ({ title, children, colors, last }: { title: string; children: React.ReactNode; colors: any; last?: boolean }) => (
    <View style={[styles.section, !last && { borderBottomColor: colors.muted, borderBottomWidth: 8 }]}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title}</Text>
        {children}
    </View>
);

const SettingRow = ({
    icon, label, value, onPress, rightElement, colors,
}: { icon: string; label: string; value?: string; onPress?: () => void; rightElement?: React.ReactNode; colors: any }) => (
    <TouchableOpacity
        style={styles.row}
        onPress={onPress}
        disabled={!onPress}
        activeOpacity={0.6}
    >
        <Feather name={icon as any} size={22} color={colors.foreground} />
        <Text style={[styles.rowLabel, { color: colors.foreground }]} numberOfLines={1}>{label}</Text>
        {value ? <Text style={[styles.rowValue, { color: colors.mutedForeground }]}>{value}</Text> : null}
        {rightElement ?? (onPress ? <Feather name="chevron-right" size={20} color={colors.textTertiary} /> : null)}
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    settingsRoot: { flex: 1 },
    statusBarFill: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    topBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 8,
        paddingBottom: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    topBarBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    topBarTitle: { fontSize: 17, fontWeight: "700" },
    profileRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 16 },
    profileAvatar: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
    profileInitial: { fontSize: 22, fontWeight: "700" },
    profileName: { fontSize: 17, fontWeight: "700" },
    profileEmail: { fontSize: 13, marginTop: 2 },
    section: { paddingTop: 14, paddingBottom: 6 },
    sectionTitle: { fontSize: 13, fontWeight: "600", paddingHorizontal: 16, marginBottom: 4 },
    row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, minHeight: 52 },
    rowLabel: { flex: 1, fontSize: 16 },
    rowValue: { fontSize: 15 },
    textActionRow: { paddingHorizontal: 16, paddingVertical: 14 },
    textActionLabel: { fontSize: 16, fontWeight: "600" },
    modalBackdropOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", zIndex: 100 },
    confirmationDialogBox: { width: "85%", borderRadius: 24, padding: 24, borderWidth: 1, alignItems: "center", gap: 12 },
    dangerIconSurface: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    dialogTitleHeading: { fontSize: 20, fontFamily: Fonts.heading},
    dialogContextCopy: { fontSize: 13, fontWeight: '400', textAlign: "center", lineHeight: 19 },
    deleteAccountDialog: { width: "92%", maxWidth: 400 },
    deletePasswordLabel: { fontSize: 13, fontWeight: "600", alignSelf: "stretch", marginTop: 4 },
    deletePasswordRow: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "stretch",
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 4,
        gap: 8,
    },
    deletePasswordInput: { flex: 1, fontSize: 15, paddingVertical: 10 },
    dialogActionsRow: { flexDirection: "row", gap: 10, marginTop: 4, width: "100%" },
    dismissActionBtn: { flex: 1, borderWidth: 1.5, borderRadius: 14, paddingVertical: 13, alignItems: "center" },
    dismissActionLabel: { fontSize: 15, fontWeight: '600' },
    primaryLogoutActionBtn: { flex: 1, borderRadius: 14, paddingVertical: 13, alignItems: "center" },
    primaryLogoutActionLabel: { color: "#fff", fontSize: 15, fontWeight: '700' },
    rowMainContent: { flex: 1 },
});
