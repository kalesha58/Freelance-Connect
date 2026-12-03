import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';

// Auth Screens
import SplashScreen from '@/features/Auth/screens/SplashScreen';
import OnboardingScreen from '@/features/Auth/screens/OnboardingScreen';
import LoginScreen from '@/features/Auth/screens/LoginScreen';
import SignupScreen from '@/features/Auth/screens/SignupScreen';
import ForgotPasswordScreen from '@/features/Auth/screens/ForgotPasswordScreen';
import OTPVerificationScreen from '@/features/Auth/screens/OTPVerificationScreen';
import ResetPasswordScreen from '@/features/Auth/screens/ResetPasswordScreen';

// Main App Screens
import ChatScreen from '@/features/Messages/screens/ChatScreen';
import MessagesScreen from '@/features/Messages/screens/MessagesScreen';
import NewChat from '@/features/Messages/screens/NewChat';
import MessageSettings from '@/features/Messages/screens/MessageSettings';
import SearchMessages from '@/features/Messages/screens/SearchMessages';
import JobDetailScreen from '@/features/Jobs/screens/JobDetailScreen';
import CreateJobScreen from '@/features/Jobs/screens/CreateJobScreen';
import MyJobsScreen from '@/features/Jobs/screens/MyJobsScreen';
import ApplicantsScreen from '@/features/Jobs/screens/ApplicantsScreen';
import FreelancerProfileScreen from '@/features/Jobs/screens/FreelancerProfileScreen';
import FilterModal from '@/features/Jobs/screens/FilterModal';
import { CreatePostScreen, PostCommentsScreen } from '@/features/Feed/screens';
import NotificationsScreen from '@/features/Common/screens/NotificationsScreen';

import UserProfileScreen from '@/features/Profile/screens/UserProfileScreen';
import ProfileScreen from '@/features/Profile/screens/ProfileScreen';
import StatusViewerScreen from '@/features/Feed/screens/StatusViewerScreen';
import { MainTabNavigator } from './MainNavigator';

import { useApp, userHasCompletedProfile } from '@/context/AppContext';
import { useColors } from '@/hooks/useColors';

// Rarely used screens use getComponent so their code only loads on first open, keeping startup light.
const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Root Stack Navigator for the application.
 * Manages switching between Auth and Main application stacks based on session.
 */
export const RootNavigator = () => {
    const { user, isLoading, isFirstLaunch } = useApp();
    const colors = useColors();

    const needsProfileSetup = !!user && !userHasCompletedProfile(user);
    const authHeaderScreenOptions = {
        statusBarStyle: 'light' as const,
        statusBarColor: colors.headerBackground,
        statusBarTranslucent: true,
        contentStyle: { backgroundColor: colors.headerBackground },
    };
    const navigatorKey = isLoading
        ? 'splash'
        : !user
            ? 'auth'
            : needsProfileSetup
                ? 'profile-setup'
                : 'main';

    return (
        <Stack.Navigator
            key={navigatorKey}
            screenOptions={{
                headerShown: false,
                animation: 'fade_from_bottom',
                statusBarStyle: 'light',
                contentStyle: { backgroundColor: colors.background }
            }}
        >
            {isLoading ? (
                <Stack.Screen name="Splash" component={SplashScreen} />
            ) : !user ? (
                <>
                    {/* Auth Stack: Initial route depends on isFirstLaunch */}
                    {isFirstLaunch ? (
                        <>
                            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
                            <Stack.Screen name="Login" component={LoginScreen} options={authHeaderScreenOptions} />
                        </>
                    ) : (
                        <>
                            <Stack.Screen name="Login" component={LoginScreen} options={authHeaderScreenOptions} />
                            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
                        </>
                    )}
                    <Stack.Screen name="Signup" component={SignupScreen} options={authHeaderScreenOptions} />
                    <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
                    <Stack.Screen name="OTPVerification" component={OTPVerificationScreen} />
                    <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
                    <Stack.Screen name="Terms" getComponent={() => require('@/features/Common/screens/TermsScreen').default} />
                </>
            ) : needsProfileSetup ? (
                <>
                    <Stack.Screen name="ProfileSetup" getComponent={() => require('@/features/Profile/screens/ProfileSetupScreen').default} options={authHeaderScreenOptions} />
                    <Stack.Screen
                        name="WebContent"
                        getComponent={() => require('@/features/Common/screens/WebContentScreen').default}
                        options={{ headerShown: false, animation: 'slide_from_right' }}
                    />
                    <Stack.Screen
                        name="PdfViewer"
                        getComponent={() => require('@/features/Common/screens/PdfViewerScreen').default}
                        options={{ headerShown: false, animation: 'slide_from_right' }}
                    />
                </>
            ) : (
                <>
                    <Stack.Screen name="Main" component={MainTabNavigator} />
                    {/* Logged-in users verifying their email from Profile/Settings */}
                    <Stack.Screen name="OTPVerification" component={OTPVerificationScreen} />
                    {/* Re-registered here so users can re-open the guided setup from
                        Settings ("Guided profile setup") after they've already finished it once. */}
                    <Stack.Screen name="ProfileSetup" getComponent={() => require('@/features/Profile/screens/ProfileSetupScreen').default} options={authHeaderScreenOptions} />
                    <Stack.Screen name="Chat" component={ChatScreen} />
                    <Stack.Screen name="JobDetail" component={JobDetailScreen} />
                    <Stack.Screen name="CreateJob" component={CreateJobScreen} />
                    <Stack.Screen name="MyJobs" component={MyJobsScreen} />
                    <Stack.Screen name="JobPreview" getComponent={() => require('@/features/Jobs/screens/JobPreviewScreen').default} />
                    <Stack.Screen name="Applicants" component={ApplicantsScreen} />
                    <Stack.Screen name="HireConfirm" getComponent={() => require('@/features/Jobs/screens/HireConfirmScreen').default} />
                    <Stack.Screen name="FreelancerProfile" component={FreelancerProfileScreen} />
                    <Stack.Screen name="Search" getComponent={() => require('@/features/Jobs/screens/SearchScreen').default} />
                    <Stack.Screen name="FilterModal" component={FilterModal} options={{ presentation: 'modal' }} />
                    <Stack.Screen name="CreatePost" component={CreatePostScreen} options={{ presentation: 'fullScreenModal' }} />
                    <Stack.Screen name="SavedPosts" getComponent={() => require('@/features/Feed/screens/SavedPostsScreen').default} />
                    <Stack.Screen name="PostComments" component={PostCommentsScreen} options={{ presentation: 'fullScreenModal' }} />
                    <Stack.Screen name="Settings" getComponent={() => require('@/features/Profile/screens/SettingsScreen').default} />
                    <Stack.Screen name="EditProfile" getComponent={() => require('@/features/Profile/screens/EditProfileScreen').default} />
                    <Stack.Screen name="Profile" component={ProfileScreen} />
                    <Stack.Screen name="FollowList" getComponent={() => require('@/features/Profile/screens/FollowListScreen').default} />
                    <Stack.Screen name="Referral" getComponent={() => require('@/features/Profile/screens/ReferralScreen').default} />
                    <Stack.Screen name="Subscription" getComponent={() => require('@/features/Profile/screens/SubscriptionScreen').default} />
                    <Stack.Screen name="Ratings" getComponent={() => require('@/features/Profile/screens/RatingsScreen').default} />
                    <Stack.Screen name="ProfileViewers" getComponent={() => require('@/features/Profile/screens/ProfileViewersScreen').default} />
                    <Stack.Screen name="PortfolioEditor" getComponent={() => require('@/features/Profile/screens/PortfolioEditorScreen').default} />
                    <Stack.Screen name="PaymentMethods" getComponent={() => require('@/features/Profile/screens/PaymentMethodsScreen').default} />
                    <Stack.Screen name="Security" getComponent={() => require('@/features/Profile/screens/SecurityScreen').default} />
                    <Stack.Screen name="Notifications" component={NotificationsScreen} />
                    <Stack.Screen name="Help" getComponent={() => require('@/features/Common/screens/HelpScreen').default} />
                    <Stack.Screen name="Terms" getComponent={() => require('@/features/Common/screens/TermsScreen').default} />
                    <Stack.Screen name="Report" getComponent={() => require('@/features/Common/screens/ReportScreen').default} />
                    <Stack.Screen name="NewChat" component={NewChat} />
                    <Stack.Screen name="MessageSettings" component={MessageSettings} />
                    <Stack.Screen name="SearchMessages" component={SearchMessages} />
                    <Stack.Screen name="Messages" component={MessagesScreen} />
                    <Stack.Screen name="UserProfile" component={UserProfileScreen} />
                    <Stack.Screen
                        name="StatusViewer"
                        component={StatusViewerScreen}
                        options={{
                            headerShown: false,
                            presentation: 'fullScreenModal',
                            animation: 'fade',
                            statusBarHidden: true,
                        }}
                    />
                    <Stack.Screen
                        name="CreateStatus"
                        getComponent={() => require('@/features/Feed/screens/CreateStatusScreen').default}
                        options={{ headerShown: false, presentation: "fullScreenModal" }}
                    />
                    <Stack.Screen
                        name="WebContent"
                        getComponent={() => require('@/features/Common/screens/WebContentScreen').default}
                        options={{ headerShown: false, animation: 'slide_from_right' }}
                    />
                    <Stack.Screen
                        name="PdfViewer"
                        getComponent={() => require('@/features/Common/screens/PdfViewerScreen').default}
                        options={{ headerShown: false, animation: 'slide_from_right' }}
                    />
                </>
            )}
        </Stack.Navigator>
    );
};
