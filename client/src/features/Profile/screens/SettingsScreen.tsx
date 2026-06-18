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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { useApp } from "@/context/AppContext";
import { ThemeMode, useTheme } from "@/context/ThemeContext";
import { useColors } from "@/hooks/useColors";
import { BrowseHeaderIconButton, JobsBrowseChrome, JobsBrowseHeader } from "@/features/Jobs/components";
import { apiClient } from "@/utils/apiClient";
import { signOutFirebase } from "@/services/firebaseAuthBridge";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

/**
 * SettingsScreen provides account configuration and application preferences.
 * High-fidelity settings categories using native React components.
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

    const THEME_OPTIONS: { label: string; value: ThemeMode; icon: string; desc: string }[] = [
        { label: "Light", value: "light", icon: "sun", desc: "Always light" },
        { label: "Dark", value: "dark", icon: "moon", desc: "Always dark" },
        { label: "System", value: "system", icon: "smartphone", desc: "Follow device" },
    ];

    return (
        <View style={[styles.settingsRoot, { backgroundColor: colors.background }]}>
            <StatusBar
                barStyle="light-content"
                backgroundColor={Platform.OS === "android" ? "transparent" : colors.headerBackground}
                translucent
            />
            {Platform.OS === "android" && statusBarInset > 0 ? (
                <View
                    pointerEvents="none"
                    style={[
                        styles.statusBarFill,
                        {
                            height: statusBarInset,
                            backgroundColor: colors.headerBackground,
                        },
                    ]}
                />
            ) : null}

            <JobsBrowseChrome
                header={
                    <JobsBrowseHeader
                        paddingTop={statusBarInset}
                        paddingBottom={14}
                        title="Settings"
                        subtitle="Preferences & account"
                        leftAction={
                            <BrowseHeaderIconButton onPress={() => navigation.goBack()} accessibilityLabel="Go back">
                                <Feather name="arrow-left" size={20} color="#fff" />
                            </BrowseHeaderIconButton>
                        }
                    />
                }
            />

            <ScrollView contentContainerStyle={[styles.settingsScrollPadding, { paddingBottom: 60 }]} showsVerticalScrollIndicator={false}>
                {user && (
                    <TouchableOpacity
                        style={[styles.profileBriefCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate("EditProfile")}
                    >
                        <View style={[styles.bigAvatarCircle, { backgroundColor: colors.headerBackground }]}>
                            <Text style={styles.bigAvatarLabel}>{user.name.charAt(0)}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.briefProfileName, { color: colors.foreground }]}>{user.name}</Text>
                            <Text style={[styles.briefProfileEmail, { color: colors.mutedForeground }]}>{user.email}</Text>
                        </View>
                        <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
                    </TouchableOpacity>
                )}

                <SettingSection title="APPEARANCE" colors={colors}>
                    <View style={[styles.singleSettingRow, styles.rowWithBorder, { borderBottomColor: colors.border }]}>
                        <View style={[styles.rowIconSurface, { backgroundColor: isDark ? colors.navyMid : colors.blueLight }]}>
                            <Feather name={isDark ? "moon" : "sun"} size={18} color={colors.primary} />
                        </View>
                        <View style={styles.rowMainContent}>
                            <Text style={[styles.rowPrimaryLabel, { color: colors.foreground }]}>{isDark ? "Dark Mode" : "Light Mode"}</Text>
                            <Text style={[styles.rowSecondarySub, { color: colors.mutedForeground }]}>{themeMode === "system" ? "Follows system" : `Manual: ${themeMode}`}</Text>
                        </View>
                        <Switch
                            value={isDark}
                            onValueChange={val => setThemeMode(val ? "dark" : "light")}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#fff"
                        />
                    </View>
                    <View style={styles.themePickerTogglesRow}>
                        {THEME_OPTIONS.map(opt => {
                            const isActive = themeMode === opt.value;
                            return (
                                <TouchableOpacity
                                    key={opt.value}
                                    style={[styles.individualThemeBox, { backgroundColor: isActive ? colors.primary : colors.muted, borderColor: isActive ? colors.primary : colors.border }]}
                                    onPress={() => setThemeMode(opt.value)}
                                    activeOpacity={0.8}
                                >
                                    <View style={[styles.themeBoxIconSurface, isActive ? styles.themeActiveIconBg : { backgroundColor: colors.background }]}>
                                        <Feather name={opt.icon as any} size={16} color={isActive ? "#fff" : colors.mutedForeground} />
                                    </View>
                                    <Text style={[styles.themeBoxPrimaryLabel, { color: isActive ? "#fff" : colors.foreground }]}>{opt.label}</Text>
                                    {isActive && <View style={styles.activeCheckmarkMarker}><Feather name="check" size={10} color="#fff" /></View>}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </SettingSection>

                <SettingSection title="ACCOUNT" colors={colors}>
                    <SettingRow
                        icon="edit-3"
                        label="Edit profile"
                        sublabel="Photo, bio, skills & portfolio"
                        onPress={() => navigation.navigate("EditProfile")}
                        colors={colors}
                    />
                    <SettingRow
                        icon="layers"
                        label="Guided profile setup"
                        sublabel="Step-by-step if you skipped steps"
                        onPress={() => navigation.navigate("ProfileSetup")}
                        colors={colors}
                    />
                    <SettingRow icon="user-plus" label="Refer a Friend" sublabel="Share your code" onPress={() => navigation.navigate("Referral")} colors={colors} />
                    <SettingRow icon="zap" label="Subscription" sublabel="Monthly, Quarterly & Annual plans" onPress={() => navigation.navigate("Subscription")} colors={colors} />
                    <SettingRow icon="credit-card" label="Payment Methods" sublabel="Manage cards & billing" onPress={() => navigation.navigate("PaymentMethods")} colors={colors} />
                    <SettingRow icon="star" label="My Reviews" onPress={() => navigation.navigate("Ratings")} colors={colors} />
                    <SettingRow icon="shield" label="Security" sublabel="Password & Verification" onPress={() => navigation.navigate("Security")} colors={colors} />
                    <SettingRow
                        icon="trash-2"
                        label="Delete account"
                        sublabel="Permanently remove your account and data"
                        onPress={() => setShowDeleteAccountModal(true)}
                        isDanger
                        isLast
                        colors={colors}
                    />
                </SettingSection>

                <SettingSection title="NOTIFICATIONS" colors={colors}>
                    <SettingRow icon="briefcase" label="Job Alerts" rightElement={<Switch value={notifJobs} onValueChange={setNotifJobs} trackColor={{ true: colors.primary }} thumbColor="#fff" />} colors={colors} />
                    <SettingRow icon="message-circle" label="Messages" rightElement={<Switch value={notifMessages} onValueChange={setNotifMessages} trackColor={{ true: colors.primary }} thumbColor="#fff" />} colors={colors} />
                    <SettingRow icon="activity" label="Activity" rightElement={<Switch value={notifActivity} onValueChange={setNotifActivity} trackColor={{ true: colors.primary }} thumbColor="#fff" />} isLast colors={colors} />
                </SettingSection>

                <SettingSection title="LEGAL & SUPPORT" colors={colors}>
                    <SettingRow icon="life-buoy" label="Help & Support" onPress={() => navigation.navigate("Help")} colors={colors} />

                    <SettingRow icon="flag" label="Report an Issue" onPress={() => navigation.navigate("Report")} colors={colors} />
                    <SettingRow icon="file-text" label="Terms of Service" onPress={() => navigation.navigate("Terms")} isLast colors={colors} />
                </SettingSection>

                <SettingSection title="ACTIONS" colors={colors}>
                    <SettingRow icon="log-out" label="Sign Out" isDanger onPress={() => setShowLogoutModal(true)} isLast colors={colors} />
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

const SettingSection = ({ title, children, colors }: { title: string; children: React.ReactNode; colors: any }) => (
    <View style={styles.settingsSectionWrapper}>
        <Text style={[styles.sectionHeadingLabel, { color: colors.mutedForeground }]}>{title}</Text>
        <View style={[styles.sectionContentCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {children}
        </View>
    </View>
);

const SettingRow = ({
    icon, label, sublabel, onPress, rightElement, isDanger, isLast, colors,
}: { icon: string; label: string; sublabel?: string; onPress?: () => void; rightElement?: React.ReactNode; isDanger?: boolean; isLast?: boolean; colors: any }) => (
    <TouchableOpacity
        style={[styles.singleSettingRow, !isLast && styles.rowWithBorder, !isLast && { borderBottomColor: colors.border }]}
        onPress={onPress}
        disabled={!onPress && !rightElement}
        activeOpacity={0.7}
    >
        <View style={[styles.rowIconSurface, { backgroundColor: isDanger ? colors.destructive + "15" : colors.muted }]}>
            <Feather name={icon as any} size={18} color={isDanger ? colors.destructive : colors.foreground} />
        </View>
        <View style={styles.rowMainContent}>
            <Text style={[styles.rowPrimaryLabel, { color: isDanger ? colors.destructive : colors.foreground }]}>{label}</Text>
            {sublabel && <Text style={[styles.rowSecondarySub, { color: colors.mutedForeground }]}>{sublabel}</Text>}
        </View>
        {rightElement ?? (onPress && <Feather name="chevron-right" size={18} color={colors.mutedForeground} />)}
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
    settingsScrollPadding: { padding: 16 },
    profileBriefCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 20 },
    bigAvatarCircle: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    bigAvatarLabel: { color: "#fff", fontSize: 20, fontWeight: '700' },
    briefProfileName: { fontSize: 15, fontWeight: '700' },
    briefProfileEmail: { fontSize: 12, fontWeight: '400' },
    settingsSectionWrapper: { marginBottom: 20 },
    sectionHeadingLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 8, paddingLeft: 4 },
    sectionContentCard: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
    singleSettingRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
    rowIconSurface: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    rowPrimaryLabel: { fontSize: 14, fontWeight: '600' },
    rowSecondarySub: { fontSize: 11, fontWeight: '400', marginTop: 1 },
    themePickerTogglesRow: { flexDirection: "row", gap: 8, padding: 12 },
    individualThemeBox: { flex: 1, borderRadius: 14, padding: 12, borderWidth: 1.5, alignItems: "center", gap: 6, position: "relative" },
    themeBoxIconSurface: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    themeBoxPrimaryLabel: { fontSize: 12, fontWeight: '700' },
    activeCheckmarkMarker: { position: "absolute", top: 6, right: 6, width: 16, height: 16, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.3)", alignItems: "center", justifyContent: "center" },
    modalBackdropOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", zIndex: 100 },
    confirmationDialogBox: { width: "85%", borderRadius: 24, padding: 24, borderWidth: 1, alignItems: "center", gap: 12 },
    dangerIconSurface: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    dialogTitleHeading: { fontSize: 20, fontWeight: '700' },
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
    rowWithBorder: { borderBottomWidth: 1 },
    rowMainContent: { flex: 1 },
    themeActiveIconBg: { backgroundColor: "rgba(255,255,255,0.2)" },
});
