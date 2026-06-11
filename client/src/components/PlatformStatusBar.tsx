import React from 'react';
import { Platform, StatusBar, StatusBarProps } from 'react-native';

/**
 * Android-only StatusBar. On iOS, RN's StatusBar calls RCTStatusBarManager, which
 * conflicts with UIViewControllerBasedStatusBarAppearance=true (required by
 * react-native-screens). Use navigation screen options (statusBarStyle) on iOS.
 */
export function PlatformStatusBar(props: StatusBarProps) {
    // Web and iOS use navigation options / no RCTStatusBarManager on web
    if (Platform.OS !== 'android') {
        return null;
    }
    return <StatusBar {...props} />;
}
