import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '@/navigation/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Input from '@/components/Input';
import Button from '@/components/Button';
import ProgressBar from '@/components/ProgressBar';
import { Typography, Spacing, BorderRadius } from '@/theme';
import { validateSignup, SignupErrors } from '@/utils/validation';
import { useApp } from '@/context/AppContext';
import { useColors } from '@/hooks/useColors';
import { getAuthErrorMessage } from '@/features/Auth/utils/authErrors';
import { showAlert } from '@/components/AppFeedback';

type Props = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'Signup'>;
    route: RouteProp<RootStackParamList, 'Signup'>;
};

type UserRole = 'freelancer' | 'hiring';

const SignupScreen: React.FC<Props> = ({ navigation, route }) => {
    const insets = useSafeAreaInsets();
    const colors = useColors();
    const [role, setRole] = useState<UserRole>((route.params?.role as UserRole) || 'freelancer');
    const { signUp } = useApp();

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [referredByCode, setReferredByCode] = useState('');
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [errors, setErrors] = useState<SignupErrors>({});
    const [loading, setLoading] = useState(false);

    const statusBarInset =
        Platform.OS === 'android'
            ? Math.max(insets.top, StatusBar.currentHeight ?? 0)
            : insets.top;

    useEffect(() => {
        const paramRole = route.params?.role as UserRole | undefined;
        if (paramRole === 'freelancer' || paramRole === 'hiring') {
            setRole(paramRole);
        }
    }, [route.params?.role]);

    const clearError = (field: keyof SignupErrors) => {
        setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const handleSignup = async () => {
        if (loading) return;

        const trimmedName = name.trim();
        const trimmedEmail = email.trim();
        const trimmedReferral = referredByCode.trim();

        const validationErrors = validateSignup(
            trimmedName, trimmedEmail, password, confirmPassword, termsAccepted
        );

        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        setErrors({});
        setLoading(true);

        try {
            const { email: pendingEmail, emailSent } = await signUp(
                trimmedName,
                trimmedEmail,
                password,
                role,
                trimmedReferral || undefined,
            );
            setLoading(false);
            // Account created: confirm the email before logging in
            navigation.navigate('OTPVerification', { email: pendingEmail, flow: 'verify-email' });
            if (emailSent === false) {
                showAlert({
                    title: "We couldn't send the code",
                    message: 'Your account was created. Tap "Resend" on the next screen in a minute to get your code.',
                });
            }
        } catch (error: unknown) {
            setLoading(false);
            showAlert({
                title: 'Signup Failed',
                message: getAuthErrorMessage(error, 'There was an error creating your account.'),
            });
        }
    };

    const passwordStrength = () => {
        if (!password) return null;
        if (password.length < 6) return { label: 'Too short', color: colors.error };
        if (password.length < 8) return { label: 'Weak', color: colors.warning };
        if (password.length < 12) return { label: 'Good', color: colors.secondary };
        return { label: 'Strong', color: colors.success };
    };

    const strength = passwordStrength();

    return (
        <View style={[styles.container, { backgroundColor: colors.headerBackground }]}>
            <StatusBar
                barStyle="light-content"
                backgroundColor={Platform.OS === 'android' ? 'transparent' : colors.headerBackground}
                translucent
            />

            {Platform.OS === 'android' && statusBarInset > 0 && (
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
            )}

            <View
                style={[
                    styles.headerSolid,
                    {
                        backgroundColor: colors.headerBackground,
                        paddingTop: statusBarInset,
                    },
                ]}
            >
                <View style={styles.headerContent}>
                    <Text style={styles.headerStep}>Step 1 of 2</Text>
                    <Text style={styles.headerTitle}>Create Account</Text>
                    <Text style={styles.headerSubtitle}>
                        Enter your details to get started
                    </Text>
                </View>
            </View>

            <KeyboardAvoidingView
                style={[styles.contentPanel, { backgroundColor: colors.background }]}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={[
                        styles.scrollContent,
                        { paddingBottom: Spacing['3xl'] + insets.bottom },
                    ]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                >
                    <ProgressBar currentStep={1} totalSteps={2} showLabel={false} />

                    <View style={styles.roleContainer}>
                        <Text style={[styles.roleTitle, { color: colors.foreground }]}>
                            I want to join as a:
                        </Text>
                        <View style={[styles.roleSwitch, { backgroundColor: colors.muted }]}>
                            <TouchableOpacity
                                style={[
                                    styles.roleOption,
                                    role === 'freelancer' && [styles.roleActive, { backgroundColor: colors.card }],
                                ]}
                                onPress={() => setRole('freelancer')}
                                activeOpacity={0.8}
                                disabled={loading}
                            >
                                <Text
                                    style={[
                                        styles.roleText,
                                        { color: role === 'freelancer' ? colors.primary : colors.foreground },
                                        role === 'freelancer' && styles.roleTextActive,
                                    ]}
                                >
                                    Freelancer
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[
                                    styles.roleOption,
                                    role === 'hiring' && [styles.roleActive, { backgroundColor: colors.card }],
                                ]}
                                onPress={() => setRole('hiring')}
                                activeOpacity={0.8}
                                disabled={loading}
                            >
                                <Text
                                    style={[
                                        styles.roleText,
                                        { color: role === 'hiring' ? colors.primary : colors.foreground },
                                        role === 'hiring' && styles.roleTextActive,
                                    ]}
                                >
                                    Hiring Partner
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View style={styles.form}>
                        <Input
                            label="Full Name"
                            placeholder="Your full name"
                            value={name}
                            onChangeText={(t) => { setName(t); clearError('name'); }}
                            error={errors.name}
                            autoCapitalize="words"
                            autoComplete="name"
                            leftIcon="user"
                            editable={!loading}
                        />

                        <Input
                            label="Email Address"
                            placeholder="you@example.com"
                            value={email}
                            onChangeText={(t) => { setEmail(t); clearError('emailOrPhone'); }}
                            error={errors.emailOrPhone}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoComplete="email"
                            leftIcon="mail"
                            editable={!loading}
                        />

                        <Input
                            label="Password"
                            placeholder="Min. 6 characters"
                            value={password}
                            onChangeText={(t) => {
                                setPassword(t);
                                clearError('password');
                                if (confirmPassword && t === confirmPassword) {
                                    clearError('confirmPassword');
                                }
                            }}
                            error={errors.password}
                            isPassword
                            hint={strength ? undefined : '1 uppercase, 1 number, 1 special'}
                            leftIcon="lock"
                            editable={!loading}
                        />

                        {strength && (
                            <View style={styles.strengthRow}>
                                <View style={[styles.strengthBar, { backgroundColor: colors.border }]}>
                                    <View
                                        style={[
                                            styles.strengthFill,
                                            {
                                                width: `${Math.min((password.length / 12) * 100, 100)}%`,
                                                backgroundColor: strength.color,
                                            },
                                        ]}
                                    />
                                </View>
                                <Text style={[styles.strengthLabel, { color: strength.color }]}>
                                    {strength.label}
                                </Text>
                            </View>
                        )}

                        <Input
                            label="Confirm Password"
                            placeholder="Repeat password"
                            value={confirmPassword}
                            onChangeText={(t) => { setConfirmPassword(t); clearError('confirmPassword'); }}
                            error={errors.confirmPassword}
                            isPassword
                            leftIcon="shield"
                            editable={!loading}
                        />

                        <Input
                            label="Referral Code (Optional)"
                            placeholder="Pick a username"
                            value={referredByCode}
                            onChangeText={setReferredByCode}
                            leftIcon="user-plus"
                            autoCapitalize="none"
                            editable={!loading}
                        />

                        <View style={styles.termsRow}>
                            <TouchableOpacity
                                style={styles.checkboxTouch}
                                onPress={() => setTermsAccepted(!termsAccepted)}
                                activeOpacity={0.7}
                                disabled={loading}
                            >
                                <View style={[
                                    styles.checkbox,
                                    { borderColor: colors.border },
                                    termsAccepted && {
                                        backgroundColor: colors.headerBackground,
                                        borderColor: colors.headerBackground,
                                    },
                                ]}>
                                    {termsAccepted && <Text style={styles.checkmark}>✓</Text>}
                                </View>
                            </TouchableOpacity>
                            <Text style={[styles.termsText, { color: colors.textSecondary }]}>
                                I agree to the{' '}
                                <Text
                                    style={[styles.link, { color: colors.primary }]}
                                    onPress={() => navigation.navigate('Terms')}
                                >
                                    Terms & Conditions
                                </Text>
                                {' '}and{' '}
                                <Text
                                    style={[styles.link, { color: colors.primary }]}
                                    onPress={() => navigation.navigate('Terms')}
                                >
                                    Privacy Policy
                                </Text>
                            </Text>
                        </View>
                        {errors.terms && <Text style={[styles.errorText, { color: colors.error }]}>{errors.terms}</Text>}
                    </View>

                    <Button
                        title="Create Account"
                        onPress={handleSignup}
                        loading={loading}
                        style={styles.submitBtn}
                    />

                    <View style={styles.loginRow}>
                        <Text style={[styles.loginText, { color: colors.textSecondary }]}>
                            Already have an account?{' '}
                        </Text>
                        <TouchableOpacity onPress={() => navigation.navigate('Login')} disabled={loading}>
                            <Text style={[styles.link, { color: colors.primary }]}>Login</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    statusBarFill: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    headerSolid: {
        width: '100%',
        paddingBottom: Spacing.lg,
    },
    headerContent: {
        alignItems: 'center',
        paddingHorizontal: Spacing.xl,
        paddingTop: Spacing.lg,
    },
    headerStep: {
        fontSize: Typography.sm,
        fontWeight: Typography.medium,
        color: 'rgba(255,255,255,0.85)',
        marginBottom: Spacing.xs,
    },
    headerTitle: {
        fontSize: Typography['3xl'],
        fontWeight: Typography.bold,
        color: '#FFFFFF',
        marginBottom: Spacing.xs,
    },
    headerSubtitle: {
        fontSize: Typography.base,
        color: 'rgba(255,255,255,0.75)',
        textAlign: 'center',
    },
    contentPanel: {
        flex: 1,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: -2 },
                shadowOpacity: 0.08,
                shadowRadius: 6,
            },
            android: { elevation: 4 },
        }),
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        paddingHorizontal: Spacing.xl,
        paddingTop: Spacing.lg,
    },
    roleContainer: {
        marginTop: Spacing.base,
        marginBottom: Spacing.xl,
    },
    roleTitle: {
        fontSize: Typography.base,
        fontWeight: Typography.semibold,
        marginBottom: Spacing.sm,
    },
    roleSwitch: {
        flexDirection: 'row',
        padding: 4,
        borderRadius: BorderRadius.md,
    },
    roleOption: {
        flex: 1,
        paddingVertical: Spacing.md,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: BorderRadius.sm,
        marginHorizontal: 2,
    },
    roleActive: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    roleText: {
        fontSize: Typography.sm,
        fontWeight: Typography.medium,
        textAlign: 'center',
    },
    roleTextActive: {
        fontWeight: Typography.semibold,
    },
    form: {
        gap: 0,
    },
    strengthRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginTop: -Spacing.sm,
        marginBottom: Spacing.md,
    },
    strengthBar: {
        flex: 1,
        height: 4,
        borderRadius: 2,
        overflow: 'hidden',
    },
    strengthFill: {
        height: '100%',
        borderRadius: 2,
    },
    strengthLabel: {
        fontSize: Typography.xs,
        fontWeight: Typography.medium,
        minWidth: 50,
        textAlign: 'right',
    },
    termsRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: Spacing.sm,
        marginBottom: Spacing.md,
        marginTop: Spacing.xs,
    },
    checkboxTouch: {
        paddingTop: 1,
    },
    checkbox: {
        width: 20,
        height: 20,
        borderRadius: 5,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 1,
    },
    checkmark: {
        color: '#FFFFFF',
        fontSize: 11,
        fontWeight: Typography.bold,
    },
    termsText: {
        flex: 1,
        fontSize: Typography.sm,
        lineHeight: Typography.sm * Typography.relaxed,
    },
    link: {
        fontWeight: Typography.medium,
    },
    errorText: {
        fontSize: Typography.xs,
        marginTop: -Spacing.sm,
        marginBottom: Spacing.sm,
    },
    submitBtn: {
        marginTop: Spacing.base,
        marginBottom: Spacing.lg,
    },
    loginRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: Spacing.base,
    },
    loginText: {
        fontSize: Typography.sm,
    },
});

export default SignupScreen;
