import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import CustomActionSheet from '@/components/CustomActionSheet';
import { registerAppFeedback } from './appFeedback';
import { ThemedAlert } from './ThemedAlert';
import { ThemedToast } from './ThemedToast';
import type { ShowActionSheetOptions, ShowAlertOptions, ShowToastOptions } from './types';

export function AppFeedbackProvider({ children }: { children: React.ReactNode }) {
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertOptions, setAlertOptions] = useState<ShowAlertOptions | null>(null);

    const [sheetVisible, setSheetVisible] = useState(false);
    const [sheetOptions, setSheetOptions] = useState<ShowActionSheetOptions | null>(null);

    const [toastOptions, setToastOptions] = useState<ShowToastOptions | null>(null);

    const hideAlert = useCallback(() => {
        setAlertVisible(false);
        setAlertOptions(null);
    }, []);

    const hideActionSheet = useCallback(() => {
        setSheetVisible(false);
        setSheetOptions(null);
    }, []);

    const showAlert = useCallback((options: ShowAlertOptions) => {
        setAlertOptions(options);
        setAlertVisible(true);
    }, []);

    const showActionSheet = useCallback((options: ShowActionSheetOptions) => {
        setSheetOptions(options);
        setSheetVisible(true);
    }, []);

    const showToast = useCallback((options: ShowToastOptions) => {
        setToastOptions(options);
    }, []);

    const clearToast = useCallback(() => {
        setToastOptions(null);
    }, []);

    useEffect(() => {
        registerAppFeedback({
            showAlert,
            hideAlert,
            showActionSheet,
            hideActionSheet,
            showToast,
        });
        return () => registerAppFeedback(null);
    }, [showAlert, hideAlert, showActionSheet, hideActionSheet, showToast]);

    return (
        <View style={styles.root}>
            {children}
            <ThemedAlert visible={alertVisible} options={alertOptions} onDismiss={hideAlert} />
            <CustomActionSheet
                visible={sheetVisible}
                onClose={hideActionSheet}
                title={sheetOptions?.title}
                description={sheetOptions?.description}
                actions={sheetOptions?.actions ?? []}
            />
            <ThemedToast toast={toastOptions} onHide={clearToast} />
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },
});
