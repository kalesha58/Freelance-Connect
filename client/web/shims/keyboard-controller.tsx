import React from 'react';
import {
    KeyboardAvoidingView,
    ScrollView,
    ScrollViewProps,
    KeyboardAvoidingViewProps,
} from 'react-native';

/** Web shim — passes through RN KeyboardAvoidingView / ScrollView. */
export function KeyboardProvider({
    children,
}: {
    children: React.ReactNode;
    statusBarTranslucent?: boolean;
}) {
    return children;
}

export function KeyboardAwareScrollView({
    children,
    keyboardShouldPersistTaps = 'handled',
    ...rest
}: ScrollViewProps) {
    return (
        <ScrollView keyboardShouldPersistTaps={keyboardShouldPersistTaps} {...rest}>
            {children}
        </ScrollView>
    );
}

export function KeyboardAvoidingViewCompat(
    props: KeyboardAvoidingViewProps & { children?: React.ReactNode }
) {
    return <KeyboardAvoidingView behavior="padding" {...props} />;
}
