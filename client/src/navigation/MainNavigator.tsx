import React, { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, StyleSheet, View } from 'react-native';
import { createNativeBottomTabNavigator } from '@bottom-tabs/react-navigation';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MainAppHeader } from '@/components/MainAppHeader';
import { SideMenuDrawer } from '@/components/SideMenuDrawer';
import FeedScreen from '@/features/Feed/screens/FeedScreen';
import CreatePostScreen from '@/features/Feed/screens/CreatePostScreen';
import HomeScreen from '@/features/Jobs/screens/HomeScreen';
import MyJobsScreen from '@/features/Jobs/screens/MyJobsScreen';
import NotificationsScreen from '@/features/Common/screens/NotificationsScreen';
import { MainSearchProvider } from '@/context/MainSearchContext';
import { useColors } from '@/hooks/useColors';
import { useApp } from '@/context/AppContext';
import { MainTabParamList } from './types';
import { withScreenBoundary } from '@/components/ErrorBoundary/withScreenBoundary';
import { hapticSelection } from '@/utils/haptics';
import { isHiringRole as checkHiringRole } from '@/utils/roles';

const IOSTab = createNativeBottomTabNavigator<MainTabParamList>();
const AndroidTab = createBottomTabNavigator<MainTabParamList>();

// Each tab gets its own crash guard so one broken screen doesn't take down the app
const SafeFeedScreen = withScreenBoundary(FeedScreen);
const SafeHomeScreen = withScreenBoundary(HomeScreen);
const SafeMyJobsScreen = withScreenBoundary(MyJobsScreen);
const SafeNotificationsScreen = withScreenBoundary(NotificationsScreen);

/**
 * MainTabNavigator provides the core tab-based navigation for the application.
 * Uses native Apple liquid-glass tabs on iOS, and a customized floating pill bar on Android/Web.
 */
/**
 * "+" button: freelancers go straight to a new post; hiring partners choose between
 * posting a job and sharing a community post, so the result never depends on the current tab.
 */
function openCreateFor(isHiringRole: boolean, navigation: any) {
    if (!isHiringRole) {
        navigation?.navigate('CreatePost');
        return;
    }
    const options = ['Post a job', 'Create a post', 'Cancel'];
    const go = (i: number) => {
        if (i === 0) navigation?.navigate('CreateJob');
        if (i === 1) navigation?.navigate('CreatePost');
    };
    if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 2, title: 'Create' }, go);
    } else {
        Alert.alert('Create', undefined, [
            { text: 'Post a job', onPress: () => go(0) },
            { text: 'Create a post', onPress: () => go(1) },
            { text: 'Cancel', style: 'cancel' },
        ]);
    }
}

export const MainTabNavigator = () => {
    const insets = useSafeAreaInsets();
    const colors = useColors();
    const { user, notificationUnreadCount } = useApp();
    const isIOS = Platform.OS === 'ios';
    const [activeTab, setActiveTab] = useState<keyof MainTabParamList>('Feed');
    const [drawerVisible, setDrawerVisible] = useState(false);
    const isHiringRole = checkHiringRole(user?.role);
    const openCreate = (navigation: any) => openCreateFor(isHiringRole, navigation);

    return (
        <MainSearchProvider activeTab={activeTab}>
            <View style={styles.shell}>
                <MainAppHeader
                    onAvatarPress={() => setDrawerVisible(true)}
                    title={activeTab === 'Notifications' ? 'Notifications' : undefined}
                />
                {isIOS ? (
                    <IOSTab.Navigator
                        initialRouteName="Feed"
                        screenListeners={{
                            tabPress: () => hapticSelection(),
                            state: (e) => {
                                const state = e.data.state;
                                const name = state?.routes?.[state.index]?.name as keyof MainTabParamList | undefined;
                                if (name) setActiveTab(name);
                            },
                        }}
                        // iOS 26+: the tab bar shrinks to a compact pill while scrolling down and expands on scroll up (like Instagram)
                        minimizeBehavior="onScrollDown"
                        tabBarActiveTintColor={colors.primary}
                        tabBarInactiveTintColor={colors.mutedForeground}
                    >
                        <IOSTab.Screen
                            name="Feed"
                            component={SafeFeedScreen}
                            options={{
                                tabBarLabel: 'Community',
                                tabBarIcon: () => ({ sfSymbol: 'newspaper' }),
                            }}
                        />
                        <IOSTab.Screen
                            name="Jobs"
                            component={SafeHomeScreen}
                            options={{
                                tabBarLabel: 'Jobs',
                                tabBarIcon: () => ({ sfSymbol: 'briefcase' }),
                            }}
                        />
                        <IOSTab.Screen
                            name="CreateTab"
                            component={View}
                            listeners={({ navigation }) => ({
                                tabPress: (e) => {
                                    e.preventDefault();
                                    openCreate(navigation);
                                },
                            })}
                            options={{
                                tabBarLabel: 'Create',
                                tabBarIcon: () => ({ sfSymbol: 'plus.circle.fill' }),
                            }}
                        />
                        <IOSTab.Screen
                            name="MyJobs"
                            component={SafeMyJobsScreen}
                            options={{
                                tabBarLabel: 'My jobs',
                                tabBarIcon: () => ({ sfSymbol: 'folder' }),
                            }}
                        />
                        <IOSTab.Screen
                            name="Notifications"
                            component={SafeNotificationsScreen}
                            options={{
                                tabBarLabel: 'Notifications',
                                tabBarIcon: () => ({ sfSymbol: 'bell' }),
                                tabBarBadge: notificationUnreadCount > 0
                                ? (notificationUnreadCount > 99 ? '99+' : String(notificationUnreadCount))
                                : undefined,
                            }}
                        />
                    </IOSTab.Navigator>
                ) : (
                    <AndroidTab.Navigator
                        initialRouteName="Feed"
                        screenListeners={{
                            tabPress: () => hapticSelection(),
                            state: (e) => {
                                const state = e.data.state;
                                const name = state?.routes?.[state.index]?.name as keyof MainTabParamList | undefined;
                                if (name) setActiveTab(name);
                            },
                        }}
                        screenOptions={{
                            headerShown: false,
                            tabBarActiveTintColor: colors.primary,
                            tabBarInactiveTintColor: colors.mutedForeground,
                            tabBarHideOnKeyboard: true,
                            tabBarStyle: {
                                position: 'absolute',
                                left: 16,
                                right: 16,
                                bottom: Math.max(insets.bottom, 12),
                                height: 64,
                                borderRadius: 32,
                                backgroundColor: colors.card,
                                borderTopWidth: 0,
                                borderWidth: 1,
                                borderColor: colors.border,
                                elevation: 8,
                                shadowColor: '#000',
                                shadowOffset: { width: 0, height: 4 },
                                shadowOpacity: 0.1,
                                shadowRadius: 12,
                                paddingBottom: 6,
                                paddingTop: 6,
                            },
                            tabBarLabelStyle: {
                                fontSize: 10,
                                fontWeight: '600',
                                marginTop: 1,
                            },
                        }}
                    >
                        <AndroidTab.Screen
                            name="Feed"
                            component={SafeFeedScreen}
                            options={{
                                tabBarLabel: 'Community',
                                tabBarIcon: ({ color, focused }) => (
                                    <View style={[styles.iconPill, focused && { backgroundColor: colors.primary + '18' }]}>
                                        <Ionicons name={focused ? 'newspaper' : 'newspaper-outline'} size={20} color={color} />
                                    </View>
                                ),
                            }}
                        />
                        <AndroidTab.Screen
                            name="Jobs"
                            component={SafeHomeScreen}
                            options={{
                                tabBarLabel: 'Jobs',
                                tabBarIcon: ({ color, focused }) => (
                                    <View style={[styles.iconPill, focused && { backgroundColor: colors.primary + '18' }]}>
                                        <Feather name="briefcase" size={19} color={color} />
                                    </View>
                                ),
                            }}
                        />
                        <AndroidTab.Screen
                            name="CreateTab"
                            component={View}
                            listeners={({ navigation }) => ({
                                tabPress: (e) => {
                                    e.preventDefault();
                                    openCreate(navigation);
                                },
                            })}
                            options={{
                                tabBarLabel: 'Create',
                                tabBarIcon: ({ color, focused }) => (
                                    <View style={[styles.iconPill, focused && { backgroundColor: colors.primary + '18' }]}>
                                        <Ionicons name={focused ? 'add-circle' : 'add-circle-outline'} size={22} color={color} />
                                    </View>
                                ),
                            }}
                        />
                        <AndroidTab.Screen
                            name="MyJobs"
                            component={SafeMyJobsScreen}
                            options={{
                                tabBarLabel: 'My jobs',
                                tabBarIcon: ({ color, focused }) => (
                                    <View style={[styles.iconPill, focused && { backgroundColor: colors.primary + '18' }]}>
                                        <Feather name="folder" size={19} color={color} />
                                    </View>
                                ),
                            }}
                        />
                        <AndroidTab.Screen
                            name="Notifications"
                            component={SafeNotificationsScreen}
                            options={{
                                tabBarLabel: 'Notifications',
                                tabBarIcon: ({ color, focused }) => (
                                    <View style={[styles.iconPill, focused && { backgroundColor: colors.primary + '18' }]}>
                                        <Ionicons name={focused ? 'notifications' : 'notifications-outline'} size={20} color={color} />
                                    </View>
                                ),
                                tabBarBadge: notificationUnreadCount > 0
                                    ? (notificationUnreadCount > 99 ? '99+' : notificationUnreadCount)
                                    : undefined,
                                tabBarBadgeStyle: {
                                    backgroundColor: '#EF4444',
                                    fontSize: 9,
                                    minWidth: 16,
                                    height: 16,
                                    lineHeight: 16,
                                    borderRadius: 8,
                                },
                            }}
                        />
                    </AndroidTab.Navigator>
                )}
                <SideMenuDrawer visible={drawerVisible} onClose={() => setDrawerVisible(false)} />
            </View>
        </MainSearchProvider>
    );
};

const styles = StyleSheet.create({
    shell: {
        flex: 1,
    },
    iconPill: {
        width: 44,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
