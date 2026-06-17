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
import JobPreviewScreen from '@/features/Jobs/screens/JobPreviewScreen';
import ApplicantsScreen from '@/features/Jobs/screens/ApplicantsScreen';
import HireConfirmScreen from '@/features/Jobs/screens/HireConfirmScreen';
import FreelancerProfileScreen from '@/features/Jobs/screens/FreelancerProfileScreen';
import SearchScreen from '@/features/Jobs/screens/SearchScreen';
import FilterModal from '@/features/Jobs/screens/FilterModal';
import { CreatePostScreen, PostCommentsScreen } from '@/features/Feed/screens';
import SavedPostsScreen from '@/features/Feed/screens/SavedPostsScreen';
import ProfileSetupScreen from '@/features/Profile/screens/ProfileSetupScreen';
import EditProfileScreen from '@/features/Profile/screens/EditProfileScreen';
import FollowListScreen from '@/features/Profile/screens/FollowListScreen';
import SettingsScreen from '@/features/Profile/screens/SettingsScreen';
import ReferralScreen from '@/features/Profile/screens/ReferralScreen';
import SubscriptionScreen from '@/features/Profile/screens/SubscriptionScreen';
import RatingsScreen from '@/features/Profile/screens/RatingsScreen';
import PaymentMethodsScreen from '@/features/Profile/screens/PaymentMethodsScreen';
import SecurityScreen from '@/features/Profile/screens/SecurityScreen';
import NotificationsScreen from '@/features/Common/screens/NotificationsScreen';
import HelpScreen from '@/features/Common/screens/HelpScreen';
import TermsScreen from '@/features/Common/screens/TermsScreen';
import ReportScreen from '@/features/Common/screens/ReportScreen';
import WebContentScreen from '@/features/Common/screens/WebContentScreen';
import PdfViewerScreen from '@/features/Common/screens/PdfViewerScreen';

import UserProfileScreen from '@/features/Profile/screens/UserProfileScreen';
import ProfileScreen from '@/features/Profile/screens/ProfileScreen';
import StatusViewerScreen from '@/features/Feed/screens/StatusViewerScreen';
import CreateStatusScreen from '@/features/Feed/screens/CreateStatusScreen';
import { MainTabNavigator } from './MainNavigator';

import { useApp, userHasCompletedProfile } from '@/context/AppContext';
import { useColors } from '@/hooks/useColors';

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
                    <Stack.Screen name="Terms" component={TermsScreen} />
                </>
            ) : needsProfileSetup ? (
                <>
                    <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} options={authHeaderScreenOptions} />
                    <Stack.Screen
                        name="WebContent"
                        component={WebContentScreen}
                        options={{ headerShown: false, animation: 'slide_from_right' }}
                    />
                    <Stack.Screen
                        name="PdfViewer"
                        component={PdfViewerScreen}
                        options={{ headerShown: false, animation: 'slide_from_right' }}
                    />
                </>
            ) : (
                <>
                    <Stack.Screen name="Main" component={MainTabNavigator} />
                    {/* Re-registered here so users can re-open the guided setup from
                        Settings ("Guided profile setup") after they've already finished it once. */}
                    <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} options={authHeaderScreenOptions} />
                    <Stack.Screen name="Chat" component={ChatScreen} />
                    <Stack.Screen name="JobDetail" component={JobDetailScreen} />
                    <Stack.Screen name="CreateJob" component={CreateJobScreen} />
                    <Stack.Screen name="MyJobs" component={MyJobsScreen} />
                    <Stack.Screen name="JobPreview" component={JobPreviewScreen} />
                    <Stack.Screen name="Applicants" component={ApplicantsScreen} />
                    <Stack.Screen name="HireConfirm" component={HireConfirmScreen} />
                    <Stack.Screen name="FreelancerProfile" component={FreelancerProfileScreen} />
                    <Stack.Screen name="Search" component={SearchScreen} />
                    <Stack.Screen name="FilterModal" component={FilterModal} options={{ presentation: 'modal' }} />
                    <Stack.Screen name="CreatePost" component={CreatePostScreen} options={{ presentation: 'fullScreenModal' }} />
                    <Stack.Screen name="SavedPosts" component={SavedPostsScreen} />
                    <Stack.Screen name="PostComments" component={PostCommentsScreen} options={{ presentation: 'fullScreenModal' }} />
                    <Stack.Screen name="Settings" component={SettingsScreen} />
                    <Stack.Screen name="EditProfile" component={EditProfileScreen} />
                    <Stack.Screen name="Profile" component={ProfileScreen} />
                    <Stack.Screen name="FollowList" component={FollowListScreen} />
                    <Stack.Screen name="Referral" component={ReferralScreen} />
                    <Stack.Screen name="Subscription" component={SubscriptionScreen} />
                    <Stack.Screen name="Ratings" component={RatingsScreen} />
                    <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
                    <Stack.Screen name="Security" component={SecurityScreen} />
                    <Stack.Screen name="Notifications" component={NotificationsScreen} />
                    <Stack.Screen name="Help" component={HelpScreen} />
                    <Stack.Screen name="Terms" component={TermsScreen} />
                    <Stack.Screen name="Report" component={ReportScreen} />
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
                        component={CreateStatusScreen}
                        options={{ headerShown: false, presentation: "fullScreenModal" }}
                    />
                    <Stack.Screen
                        name="WebContent"
                        component={WebContentScreen}
                        options={{ headerShown: false, animation: 'slide_from_right' }}
                    />
                    <Stack.Screen
                        name="PdfViewer"
                        component={PdfViewerScreen}
                        options={{ headerShown: false, animation: 'slide_from_right' }}
                    />
                </>
            )}
        </Stack.Navigator>
    );
};
