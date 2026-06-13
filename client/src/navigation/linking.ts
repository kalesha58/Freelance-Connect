import { LinkingOptions } from '@react-navigation/native';
import { RootStackParamList } from './types';

/** Browser origin without referencing `window` (RN TS config has no DOM lib). */
function getWebOrigin(): string {
    const g = globalThis as typeof globalThis & {
        location?: { origin?: string };
    };
    if (g.location?.origin) {
        return g.location.origin;
    }
    return 'http://localhost:3000';
}

const webPrefix = getWebOrigin();

/**
 * Deep linking / browser history for web only.
 */
export const webLinking: LinkingOptions<RootStackParamList> = {
    prefixes: [webPrefix],
    config: {
        screens: {
            Splash: 'splash',
            Onboarding: 'onboarding',
            Login: 'login',
            Signup: 'signup',
            ForgotPassword: 'forgot-password',
            OTPVerification: 'otp',
            ResetPassword: 'reset-password',
            ProfileSetup: 'profile-setup',
            Main: {
                screens: {
                    Feed: '',
                    Jobs: 'jobs',
                    MyJobs: 'my-jobs',
                    Notifications: 'notifications',
                    Profile: 'profile',
                },
            },
            JobDetail: 'jobs/:id',
            Chat: 'chat/:conversationId',
            UserProfile: 'user/:userId',
            Settings: 'settings',
            Messages: 'messages',
            Terms: 'terms',
            Help: 'help',
        },
    },
};
