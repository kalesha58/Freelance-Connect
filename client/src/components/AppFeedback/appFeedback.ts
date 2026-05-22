import type {
    AppFeedbackController,
    ShowActionSheetOptions,
    ShowAlertOptions,
    ShowToastOptions,
    ToastVariant,
} from './types';

let controller: AppFeedbackController | null = null;

export function registerAppFeedback(c: AppFeedbackController | null): void {
    controller = c;
}

export function showAlert(options: ShowAlertOptions): void {
    controller?.showAlert(options);
}

export function showActionSheet(options: ShowActionSheetOptions): void {
    controller?.showActionSheet(options);
}

export function showToast(options: ShowToastOptions | string): void {
    const opts: ShowToastOptions =
        typeof options === 'string' ? { message: options } : options;
    controller?.showToast(opts);
}

export const toast = {
    show: (message: string, variant?: ToastVariant) =>
        showToast({ message, variant: variant ?? 'info' }),
    success: (message: string) => showToast({ message, variant: 'success' }),
    error: (message: string) => showToast({ message, variant: 'error' }),
    info: (message: string) => showToast({ message, variant: 'info' }),
};
