import React, { useEffect, useRef } from 'react';
import { Platform, StatusBar } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { ThemeProvider } from '@/context/ThemeContext';
import { AppFeedbackProvider } from '@/components/AppFeedback';
import { AppProvider, useApp, userHasCompletedProfile } from '@/context/AppContext';
import { FirebaseProvider } from '@/context/FirebaseContext';
import { RootNavigator } from '@/navigation/RootNavigator';
import { webLinking } from '@/navigation/linking';
import { navigationRef, resetToCommunityFeed } from '@/navigation/navigationRef';
import { ErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundary';

if (Platform.OS === 'ios') {
    const noop = () => {};
    const statusBar = StatusBar as any;
    statusBar.setBarStyle = noop;
    statusBar.setHidden = noop;
    statusBar.setBackgroundColor = noop;
    statusBar.setTranslucent = noop;
    statusBar.setNetworkActivityIndicatorVisible = noop;
    statusBar.replaceStackEntry = noop;
    statusBar.popStackEntry = noop;
    statusBar.pushStackEntry = (props: any) => props;
}

/**
 * When profile setup completes, ensure the main stack shows Community (Feed).
 */
function ProfileCompletionNavigation(): null {
    const { user } = useApp();
    const wasCompleteRef = useRef(userHasCompletedProfile(user));

    useEffect(() => {
        const isComplete = userHasCompletedProfile(user);
        if (isComplete && !wasCompleteRef.current) {
            requestAnimationFrame(() => resetToCommunityFeed());
        }
        wasCompleteRef.current = isComplete;
    }, [user?.isProfileComplete, user?._id]);

    return null;
}

/**
 * Inner wrapper so we can read `user._id` from AppContext
 * and pass it into FirebaseProvider.
 */
function AppWithFirebase(): React.JSX.Element {
    const { user } = useApp();
    return (
        <FirebaseProvider currentUserId={user?._id ?? null}>
            <NavigationContainer
                ref={navigationRef}
                linking={Platform.OS === 'web' ? webLinking : undefined}
            >
                <ProfileCompletionNavigation />
                <RootNavigator />
            </NavigationContainer>
        </FirebaseProvider>
    );
}

/**
 * Root Component of the application.
 * Wraps the app in necessary providers for navigation, safe area, and global state.
 */
function App(): React.JSX.Element {
    return (
        <SafeAreaProvider>
            <KeyboardProvider statusBarTranslucent={true}>
                <ThemeProvider>
                    {/* Last line of defence: shows the restart screen instead of a white crash */}
                    <ErrorBoundary>
                    <AppProvider>
                        <AppFeedbackProvider>
                            <AppWithFirebase />
                        </AppFeedbackProvider>
                    </AppProvider>
                    </ErrorBoundary>
                </ThemeProvider>
            </KeyboardProvider>
        </SafeAreaProvider>
    );
}

export default App;
