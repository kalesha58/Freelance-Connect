import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    StatusBar,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '@/navigation/types';
import Header from '@/components/Header';
import OTPInput from '@/components/OTPInput';
import Button from '@/components/Button';
import ProgressBar from '@/components/ProgressBar';
import useOTPTimer from '@/hooks/useOTPTimer';
import { Typography, Spacing, BorderRadius } from '@/theme';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/context/AppContext';

type Props = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'OTPVerification'>;
    route: RouteProp<RootStackParamList, 'OTPVerification'>;
};

const OTPVerificationScreen: React.FC<Props> = ({ navigation, route }) => {
    const insets = useSafeAreaInsets();
    const colors = useColors();
    const { user, verifyOTP, forgotPassword, verifyEmail, resendVerification, sendVerification } = useApp();
    const { email, flow } = route.params;
    // "signup" and "verify-email" both confirm the account email; "forgot" is password reset
    const isEmailVerification = flow !== 'forgot';
    const isLoggedIn = !!user?._id;
    const [otp, setOtp] = useState<string[]>(Array(6).fill(''));
    const [otpError, setOtpError] = useState(false);
    const [loading, setLoading] = useState(false);
    const [resendLoading, setResendLoading] = useState(false);

    const { timeLeft, isExpired, restart } = useOTPTimer(60);

    // Mask email/phone for display
    const maskedEmail = (() => {
        if (email.includes('@')) {
            const [user, domain] = email.split('@');
            return `${user.slice(0, 2)}***@${domain}`;
        }
        return `${email.slice(0, 3)}***${email.slice(-3)}`;
    })();

    const filledCount = otp.filter(Boolean).length;
    const isComplete = filledCount === 6;

    const handleVerify = async () => {
        if (!isComplete) return;

        const code = otp.join('');

        setOtpError(false);
        setLoading(true);
        try {
            if (!isEmailVerification) {
                await verifyOTP(email, code);
                setLoading(false);
                navigation.navigate('ResetPassword', { email, otp: code });
                return;
            }
            await verifyEmail(email, code);
            setLoading(false);
            if (isLoggedIn) {
                // Older account verifying from Profile/Settings
                Alert.alert('Email verified', 'Thanks! Your email is now verified.');
                navigation.goBack();
            }
            // New signups: the app switches to the main screens automatically once logged in
        } catch (e: any) {
            setLoading(false);
            setOtpError(true);
            setOtp(Array(6).fill(''));
            Alert.alert("Couldn't verify", e.message || 'Please check the code and try again.');
        }
    };

    // Submit as soon as all 6 digits are in (typed or pasted)
    React.useEffect(() => {
        if (isComplete && !loading && !otpError) handleVerify();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isComplete]);

    const handleResend = async () => {
        if (!isExpired) return;
        setResendLoading(true);
        setOtp(Array(6).fill(''));
        setOtpError(false);

        try {
            if (!isEmailVerification) await forgotPassword(email);
            else if (isLoggedIn) await sendVerification();
            else await resendVerification(email);
            setResendLoading(false);
            restart();
            Alert.alert('OTP Sent', `A new code has been sent to ${maskedEmail}`);
        } catch (e: any) {
            setResendLoading(false);
            Alert.alert('Error', e.message || 'Failed to resend OTP.');
        }
    };

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = (seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: colors.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <StatusBar barStyle={colors.background === '#F5F7FA' ? 'dark-content' : 'light-content'} backgroundColor={colors.background} />

            <Header
                onBack={() => navigation.goBack()}
                title={isEmailVerification ? 'Verify email' : 'Verify OTP'}
                rightElement={isLoggedIn ? undefined : <Text style={{ fontSize: 13, color: '#fff', fontWeight: '500' }}>Step 2 of 2</Text>}
                tintColor="#FFFFFF"
            />

            <View style={{ paddingHorizontal: 20, marginTop: 10 }}>
                <ProgressBar currentStep={2} totalSteps={2} showLabel={false} />
            </View>

            <ScrollView
                contentContainerStyle={[
                    styles.content,
                    { paddingBottom: Spacing['2xl'] + insets.bottom }
                ]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                {/* Icon */}
                <View style={[styles.iconWrap, { backgroundColor: colors.primaryLight }]}>
                    <Text style={styles.icon}>📩</Text>
                </View>

                {/* Title & description */}
                <Text style={[styles.heading, { color: colors.text }]}>Check your inbox</Text>
                <Text style={[styles.description, { color: colors.textSecondary }]}>
                    {isEmailVerification
                        ? "Enter the 6-digit code we emailed to confirm it's you. It expires in 10 minutes."
                        : "We've sent a 6-digit verification code to"}
                </Text>
                <Text style={[styles.email, { color: colors.text }]}>{maskedEmail}</Text>

                {/* OTP input */}
                <View style={styles.otpSection}>
                    <OTPInput
                        length={6}
                        value={otp}
                        onChange={(val) => {
                            setOtp(val);
                            setOtpError(false);
                        }}
                        error={otpError}
                    />

                    {otpError && (
                        <Text style={[styles.errorText, { color: colors.error }]}>
                            Incorrect code. Please check and try again.
                        </Text>
                    )}
                </View>

                {/* Timer */}
                <View style={styles.timerRow}>
                    {!isExpired ? (
                        <Text style={[styles.timerText, { color: colors.textSecondary }]}>
                            Code expires in{' '}
                            <Text style={[styles.timerCount, { color: colors.primary }]}>{formatTime(timeLeft)}</Text>
                        </Text>
                    ) : (
                        <Text style={[styles.timerExpired, { color: colors.error }]}>Code has expired</Text>
                    )}
                </View>

                {/* Resend */}
                <View style={styles.resendRow}>
                    <Text style={[styles.resendLabel, { color: colors.textSecondary }]}>Didn't receive the code? </Text>
                    <TouchableOpacity
                        onPress={handleResend}
                        disabled={!isExpired || resendLoading}
                        activeOpacity={0.7}
                    >
                        <Text style={[
                            styles.resendBtn,
                            { color: colors.primary },
                            (!isExpired || resendLoading) && { color: colors.textTertiary }
                        ]}>
                            {resendLoading ? 'Sending...' : 'Resend OTP'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Progress indicators */}
                <View style={styles.progressDots}>
                    {Array(6).fill(0).map((_, i) => (
                        <View
                            key={i}
                            style={[
                                styles.progressDot,
                                { borderColor: colors.border, backgroundColor: colors.border },
                                i < filledCount && { backgroundColor: colors.primary, borderColor: colors.primary },
                            ]}
                        />
                    ))}
                </View>

                <View style={styles.spacer} />

                {/* Verify button */}
                <Button
                    title={`Verify & Continue ${isComplete ? '→' : `(${filledCount}/6)`}`}
                    onPress={handleVerify}
                    loading={loading}
                    disabled={!isComplete}
                    style={styles.verifyBtn}
                />

                {/* Change email link */}
                <TouchableOpacity
                    style={styles.changeRow}
                    onPress={() => navigation.goBack()}
                >
                    <Text style={[styles.changeText, { color: colors.textSecondary }]}>
                        Wrong {email.includes('@') ? 'email' : 'number'}?{' '}
                        <Text style={[styles.changeLink, { color: colors.primary }]}>Change it</Text>
                    </Text>
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        flexGrow: 1,
        paddingHorizontal: Spacing.xl,
        paddingBottom: Spacing['2xl'],
        alignItems: 'center',
    },
    iconWrap: {
        width: 80,
        height: 80,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: Spacing.xl,
        marginBottom: Spacing.lg,
    },
    icon: {
        fontSize: 36,
    },
    heading: {
        fontSize: Typography['2xl'],
        fontWeight: Typography.bold,
        marginBottom: Spacing.sm,
        textAlign: 'center',
    },
    description: {
        fontSize: Typography.base,
        textAlign: 'center',
    },
    email: {
        fontSize: Typography.base,
        fontWeight: Typography.semibold,
        marginTop: 4,
        marginBottom: Spacing.base,
        textAlign: 'center',
    },
    otpSection: {
        width: '100%',
        marginBottom: Spacing.base,
    },
    errorText: {
        fontSize: Typography.sm,
        textAlign: 'center',
        marginTop: Spacing.sm,
    },
    timerRow: {
        marginBottom: Spacing.sm,
    },
    timerText: {
        fontSize: Typography.sm,
        textAlign: 'center',
    },
    timerCount: {
        fontWeight: Typography.semibold,
    },
    timerExpired: {
        fontSize: Typography.sm,
        textAlign: 'center',
    },
    resendRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.xl,
    },
    resendLabel: {
        fontSize: Typography.sm,
    },
    resendBtn: {
        fontSize: Typography.sm,
        fontWeight: Typography.semibold,
    },
    resendDisabled: {
    },
    progressDots: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: Spacing.lg,
    },
    progressDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 1.5,
    },
    progressDotFilled: {
    },
    spacer: { flex: 1, minHeight: Spacing.xl },
    verifyBtn: {
        width: '100%',
        marginBottom: Spacing.md,
    },
    changeRow: {
        paddingVertical: Spacing.xs,
    },
    changeText: {
        fontSize: Typography.sm,
        textAlign: 'center',
    },
    changeLink: {
        fontWeight: Typography.medium,
    },
});

export default OTPVerificationScreen;
