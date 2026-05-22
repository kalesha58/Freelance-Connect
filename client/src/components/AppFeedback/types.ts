import type { ActionSheetAction } from '@/components/CustomActionSheet';

export type AlertButtonStyle = 'default' | 'cancel' | 'destructive';

export interface AlertButton {
    text: string;
    style?: AlertButtonStyle;
    onPress?: () => void;
}

export interface ShowAlertOptions {
    title: string;
    message?: string;
    buttons?: AlertButton[];
}

export interface ShowActionSheetOptions {
    title?: string;
    description?: string;
    actions: ActionSheetAction[];
}

export type ToastVariant = 'success' | 'error' | 'info';

export interface ShowToastOptions {
    message: string;
    variant?: ToastVariant;
    durationMs?: number;
}

export interface AppFeedbackController {
    showAlert: (options: ShowAlertOptions) => void;
    hideAlert: () => void;
    showActionSheet: (options: ShowActionSheetOptions) => void;
    hideActionSheet: () => void;
    showToast: (options: ShowToastOptions) => void;
}
