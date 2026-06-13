import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

const Tab = createBottomTabNavigator<MainTabParamList>();

/**
 * MainTabNavigator provides the core tab-based navigation for the application.
 * Implements premium aesthetics with optional blur on iOS and centralized theming.
 */
export const MainTabNavigator = () => {
    const insets = useSafeAreaInsets();
    const colors = useColors();
    const { user, notificationUnreadCount } = useApp();
    const isIOS = Platform.OS === 'ios';
    const [activeTab, setActiveTab] = useState<keyof MainTabParamList>('Feed');
    const [drawerVisible, setDrawerVisible] = useState(false);

    return (
        <MainSearchProvider activeTab={activeTab}>
            <View style={styles.shell}>
                <MainAppHeader onAvatarPress={() => setDrawerVisible(true)} />
                <Tab.Navigator
                    initialRouteName="Feed"
                    screenListeners={{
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
                        tabBarStyle: {
                            backgroundColor: colors.card,
                            borderTopWidth: 1,
                            borderTopColor: colors.border,
                            elevation: 8,
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: -2 },
                            shadowOpacity: 0.05,
                            shadowRadius: 10,
                            height: (isIOS ? 64 : 60) + insets.bottom,
                            paddingBottom: insets.bottom > 0 ? insets.bottom : (isIOS ? 12 : 8),
                            paddingTop: 8,
                        },
                        tabBarLabelStyle: {
                            fontSize: 11,
                            fontWeight: '600',
                            marginBottom: isIOS ? 0 : 4,
                        },
                    }}
                >
                    <Tab.Screen
                        name="Feed"
                        component={FeedScreen}
                        options={{
                            tabBarLabel: 'Community',
                            tabBarIcon: ({ color, size }) => <Ionicons name="newspaper-outline" size={size - 1} color={color} />,
                        }}
                    />
                    <Tab.Screen
                        name="Jobs"
                        component={HomeScreen}
                        options={{
                            tabBarLabel: 'Jobs',
                            tabBarIcon: ({ color, size }) => <Feather name="briefcase" size={size - 2} color={color} />,
                        }}
                    />
                    <Tab.Screen
                        name="MyJobs"
                        component={MyJobsScreen}
                        options={{
                            tabBarLabel: (user?.role === 'hiring' || user?.role === 'requester') ? 'Postings' : 'Projects',
                            tabBarIcon: ({ color, size }) => <Feather name="folder" size={size - 2} color={color} />,
                        }}
                    />
                    <Tab.Screen
                        name="Notifications"
                        component={NotificationsScreen}
                        options={{
                            tabBarLabel: 'Notifications',
                            tabBarIcon: ({ color, size }) => <Ionicons name="notifications-outline" size={size - 1} color={color} />,
                            tabBarBadge: notificationUnreadCount > 0
                                ? (notificationUnreadCount > 99 ? '99+' : notificationUnreadCount)
                                : undefined,
                            tabBarBadgeStyle: {
                                backgroundColor: '#EF4444',
                                fontSize: 10,
                                minWidth: 18,
                                height: 18,
                            },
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
