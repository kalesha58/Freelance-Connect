type RazorpayCheckoutError = {
    code?: number | string;
    description?: string;
    message?: string;
    reason?: string;
    details?: { reason?: string };
};

export function isRazorpayPaymentCancelled(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;

    const err = error as RazorpayCheckoutError;
    const code = err.code;
    const description = String(err.description || err.message || "").toLowerCase();
    const reason = String(err.reason || err.details?.reason || "").toLowerCase();

    // react-native-razorpay commonly uses 0 (Android) or 2 (iOS) when the user closes checkout.
    if (code === 0 || code === 2 || code === "0" || code === "2") return true;
    if (reason === "payment_cancelled") return true;
    if (description.includes("cancel")) return true;
    if (description.includes("user closed") || description.includes("dismissed")) return true;

    return false;
}

export function getRazorpayCheckoutErrorMessage(error: unknown): string {
    if (isRazorpayPaymentCancelled(error)) {
        return "Payment cancelled. No charge was made.";
    }

    if (error && typeof error === "object") {
        const err = error as RazorpayCheckoutError;
        if (err.description?.trim()) return err.description.trim();
        if (err.message?.trim()) return err.message.trim();
    }

    if (error instanceof Error && error.message.trim()) {
        return error.message.trim();
    }

    return "Payment could not be completed. Please try again.";
}
