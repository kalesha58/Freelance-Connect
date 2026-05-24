import { Linking } from "react-native";
import { toast } from "@/components/AppFeedback";

export function normalizeWhatsAppNumber(raw: string): string {
    return String(raw || "").replace(/\D/g, "");
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
    const digits = normalizeWhatsAppNumber(phone);
    const base = `https://wa.me/${digits}`;
    const trimmed = String(message || "").trim();
    if (!trimmed) return base;
    return `${base}?text=${encodeURIComponent(trimmed)}`;
}

export async function openWhatsApp(phone: string, message?: string): Promise<void> {
    const url = buildWhatsAppUrl(phone, message);
    try {
        const canOpen = await Linking.canOpenURL(url);
        if (!canOpen) {
            toast.error("WhatsApp is not available on this device.");
            return;
        }
        await Linking.openURL(url);
    } catch {
        toast.error("Could not open WhatsApp. Please try again.");
    }
}

export async function openExternalLink(url: string): Promise<void> {
    const trimmed = String(url || "").trim();
    if (!trimmed) return;
    try {
        const canOpen = await Linking.canOpenURL(trimmed);
        if (!canOpen) {
            toast.error("Could not open this link.");
            return;
        }
        await Linking.openURL(trimmed);
    } catch {
        toast.error("Could not open this link.");
    }
}
