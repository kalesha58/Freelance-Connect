import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Alert,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
} from "react-native";
import { AppImage as Image } from "@/components/AppImage";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '@/navigation/types';
import Input from '@/components/Input';
import Button from '@/components/Button';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Typography, Spacing } from '@/theme';
import { validateLogin, LoginErrors } from '@/utils/validation';
import { useApp } from '@/context/AppContext';
import { useColors } from '@/hooks/useColors';
import { getAuthErrorMessage } from '@/features/Auth/utils/authErrors';

const REMEMBER_EMAIL_KEY = 'skill_link_remember_email';

type Props = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'Login'>;
};

const LoginScreen: React.FC<Props> = ({ navigation }) => {
    const { signIn } = useApp();
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const [emailOrPhone, setEmailOrPhone] = useState('');
    const [password, setPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(false);
    const [errors, setErrors] = useState<LoginErrors>({});
    const [loading, setLoading] = useState(false);

    const statusBarInset =
        Platform.OS === 'android'
            ? Math.max(insets.top, StatusBar.currentHeight ?? 0)
            : insets.top;

    useEffect(() => {
        let mounted = true;
        AsyncStorage.getItem(REMEMBER_EMAIL_KEY).then((saved) => {
            if (mounted && saved) {
                setEmailOrPhone(saved);
                setRememberMe(true);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const clearError = (field: keyof LoginErrors) => {
        setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const handleLogin = async () => {
        if (loading) return;

        const trimmedIdentifier = emailOrPhone.trim();
        const validationErrors = validateLogin(trimmedIdentifier, password);

        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        setErrors({});
        setLoading(true);

        try {
            await signIn(trimmedIdentifier, password);
            if (rememberMe) {
                await AsyncStorage.setItem(REMEMBER_EMAIL_KEY, trimmedIdentifier);
            } else {
                await AsyncStorage.removeItem(REMEMBER_EMAIL_KEY);
            }
        } catch (error: unknown) {
            setLoading(false);
            // New account that hasn't confirmed its email yet: a code was just sent
            const err = error as { code?: string; data?: { email?: string } };
            if (err?.code === 'EMAIL_NOT_VERIFIED') {
                navigation.navigate('OTPVerification', { email: err.data?.email || trimmedIdentifier, flow: 'verify-email' });
                return;
            }
            Alert.alert(
                'Login Failed',
                getAuthErrorMessage(error, 'Please check your credentials and try again.'),
            );
        }
    };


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
                    <Text style={styles.headerTitle}>Welcome back</Text>
                    <Text style={styles.headerSubtitle}>
                        Sign in to your Kaam Hub Connect account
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
                    <View style={styles.hero}>
                        <Image
                            source={require('../../../assets/SkillLynk_Logo.png')}
                            style={styles.logoImage}
                            resizeMode="contain"
                        />
                    </View>

                    <View style={styles.form}>
                            <Input
                                label="Email or Phone"
                                placeholder="you@example.com"
                                value={emailOrPhone}
                                onChangeText={(t) => {
                                    setEmailOrPhone(t);
                                    clearError('emailOrPhone');
                                }}
                                error={errors.emailOrPhone}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoComplete="email"
                                returnKeyType="next"
                                leftIcon="mail"
                                editable={!loading}
                            />

                            <Input
                                label="Password"
                                placeholder="Your password"
                                value={password}
                                onChangeText={(t) => {
                                    setPassword(t);
                                    clearError('password');
                                }}
                                error={errors.password}
                                isPassword
                                returnKeyType="done"
                                onSubmitEditing={handleLogin}
                                leftIcon="lock"
                                editable={!loading}
                            />

                            <View style={styles.optionsRow}>
                                <TouchableOpacity
                                    style={styles.rememberRow}
                                    onPress={() => setRememberMe(!rememberMe)}
                                    activeOpacity={0.7}
                                >
                                    <View style={[
                                        styles.checkbox,
                                        { borderColor: colors.border },
                                        rememberMe && { backgroundColor: colors.headerBackground, borderColor: colors.headerBackground },
                                    ]}>
                                        {rememberMe && <Text style={styles.checkmark}>✓</Text>}
                                    </View>
                                    <Text style={[styles.rememberText, { color: colors.mutedForeground }]}>Remember me</Text>
                                </TouchableOpacity>

                                <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
                                    <Text style={[styles.forgotText, { color: colors.primary }]}>Forgot Password?</Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <Button
                            title="Login"
                            onPress={handleLogin}
                            loading={loading}
                            style={styles.loginBtn}
                        />

                        <View style={styles.signupRow}>
                            <Text style={[styles.noAccountText, { color: colors.mutedForeground }]}>Don't have an account? </Text>
                            <TouchableOpacity
                                onPress={() => navigation.navigate('Signup', { role: 'freelancer' })}
                                disabled={loading}
                            >
                                <Text style={[styles.signupAction, { color: colors.primary }]}>Create Account</Text>
                            </TouchableOpacity>
                        </View>

                        <Text style={[styles.terms, { color: colors.mutedForeground }]}>
                            By logging in, you agree to our{' '}
                            <Text style={{ color: colors.primary }} onPress={() => navigation.navigate("Terms")}>Terms of Service</Text>
                            {' '}and{' '}
                            <Text style={{ color: colors.primary }} onPress={() => navigation.navigate("Terms")}>Privacy Policy</Text>
                        </Text>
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
    scroll: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        paddingHorizontal: Spacing.xl,
        paddingTop: Spacing.xl,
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
    hero: {
        alignItems: 'center',
        marginBottom: Spacing.lg,
    },
    logoImage: {
        width: 160,
        height: 95,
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
    form: {
        gap: 0,
        marginBottom: Spacing.sm,
    },
    optionsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: Spacing.lg,
        marginTop: -Spacing.xs,
    },
    rememberRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
    },
    checkbox: {
        width: 18,
        height: 18,
        borderRadius: 4,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkmark: {
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: Typography.bold,
    },
    rememberText: {
        fontSize: Typography.sm,
    },
    forgotText: {
        fontSize: Typography.sm,
        fontWeight: Typography.medium,
    },
    loginBtn: {
        marginBottom: Spacing.lg,
    },
    signupRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: Spacing.xl,
    },
    noAccountText: {
        fontSize: Typography.base,
    },
    signupAction: {
        fontSize: Typography.base,
        fontWeight: Typography.semibold,
    },
    terms: {
        fontSize: Typography.xs,
        textAlign: 'center',
        marginTop: Spacing.base,
        lineHeight: Typography.xs * Typography.relaxed,
        paddingHorizontal: Spacing.lg,
    },
});

export default LoginScreen;
