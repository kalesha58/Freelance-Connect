import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { createNativeBottomTabNavigator } from '@bottom-tabs/react-navigation';

import { MainAppHeader } from '@/components/MainAppHeader';
import { SideMenuDrawer } from '@/components/SideMenuDrawer';
import FeedScreen from '@/features/Feed/screens/FeedScreen';
import HomeScreen from '@/features/Jobs/screens/HomeScreen';
import MyJobsScreen from '@/features/Jobs/screens/MyJobsScreen';
import NotificationsScreen from '@/features/Common/screens/NotificationsScreen';
import { MainSearchProvider } from '@/context/MainSearchContext';
import { useColors } from '@/hooks/useColors';
import { useApp } from '@/context/AppContext';
import { MainTabParamList } from './types';
import { hapticSelection } from '@/utils/haptics';

const Tab = createNativeBottomTabNavigator<MainTabParamList>();

/**
 * MainTabNavigator provides the core tab-based navigation for the application.
 */
export const MainTabNavigator = () => {
    const colors = useColors();
    const { user, notificationUnreadCount } = useApp();
    const isIOS = Platform.OS === 'ios';
    const [activeTab, setActiveTab] = useState<keyof MainTabParamList>('Feed');
    const [drawerVisible, setDrawerVisible] = useState(false);
    const isHiringRole = user?.role === 'hiring' || user?.role === 'requester';

    return (
        <MainSearchProvider activeTab={activeTab}>
            <View style={styles.shell}>
                <MainAppHeader
                    onAvatarPress={() => setDrawerVisible(true)}
                    title={activeTab === 'Notifications' ? 'Notifications' : undefined}
                />
                <Tab.Navigator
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
                    <Tab.Screen
                        name="Feed"
                        component={FeedScreen}
                        options={{
                            tabBarLabel: 'Community',
                            tabBarIcon: () => isIOS ? { sfSymbol: 'newspaper' } : (undefined as any),
                        }}
                    />
                    <Tab.Screen
                        name="Jobs"
                        component={HomeScreen}
                        options={{
                            tabBarLabel: 'Jobs',
                            tabBarIcon: () => isIOS ? { sfSymbol: 'briefcase' } : (undefined as any),
                        }}
                    />
                    <Tab.Screen
                        name="CreateTab"
                        component={View}
                        listeners={({ navigation }) => ({
                            tabPress: (e) => {
                                e.preventDefault();
                                // Hiring roles post jobs from job tabs; everywhere else "+" creates a community post.
                                const target = isHiringRole && activeTab !== 'Feed' ? 'CreateJob' : 'CreatePost';
                                (navigation as any)?.navigate(target);
                            },
                        })}
                        options={{
                            tabBarLabel: 'Create',
                            tabBarIcon: () => isIOS ? { sfSymbol: 'plus.circle.fill' } : (undefined as any),
                        }}
                    />
                    <Tab.Screen
                        name="MyJobs"
                        component={MyJobsScreen}
                        options={{
                            tabBarLabel: 'My jobs',
                            tabBarIcon: () => isIOS ? { sfSymbol: 'folder' } : (undefined as any),
                        }}
                    />
                    <Tab.Screen
                        name="Notifications"
                        component={NotificationsScreen}
                        options={{
                            tabBarLabel: 'Notifications',
                            tabBarIcon: () => isIOS ? { sfSymbol: 'bell' } : (undefined as any),
                            tabBarBadge: notificationUnreadCount > 0
                                ? (notificationUnreadCount > 99 ? '99+' : String(notificationUnreadCount))
                                : undefined,
                        }}
                    />
                </Tab.Navigator>
                <SideMenuDrawer visible={drawerVisible} onClose={() => setDrawerVisible(false)} />
            </View>
        </MainSearchProvider>
    );
};

const styles = StyleSheet.create({
    shell: {
        flex: 1,
    },
});
