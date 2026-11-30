import React, { useState } from "react";
import {
    Alert,
    Linking,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Feather from "react-native-vector-icons/Feather";

import { BRAND_NAME, BRAND_PLUS } from "@/constants/brand";
import { useColors } from "@/hooks/useColors";
import { Fonts } from "@/theme";

const FAQS = [
    { q: "How do I delete my account or data?", a: "Open Settings, tap Delete account, confirm, and enter your current password. Your account and personal data are removed immediately. Some records may be retained only where required by law (for example tax or accounting). This applies to freelancers and hiring partners alike." },
    { q: "How do I apply to a job?", a: "Open the Jobs tab, tap a job, and press Apply. Add a short note to the client and, if you like, your own price and delivery time. You can follow each step of your application on the job's page." },
    { q: "How does the payment process work?", a: `${BRAND_NAME} doesn't handle job payments. You and the client agree on the price and how you'll be paid in chat, and pay each other directly. Agree on the details before starting, and report anyone who asks for payment outside what you agreed.` },
    { q: "How do I unlock more client chats?", a: `Free accounts can message up to 3 people. Upgrade to ${BRAND_PLUS} for unlimited messaging.` },
    { q: "Can I be both a freelancer and a hiring partner?", a: "Each account has one role, chosen at sign-up. To do both, create a second account with a different email." },
    { q: "What does the verified badge mean?", a: "Our team adds the verified badge after reviewing an account. Always check reviews and agree on details in chat before starting work or paying." },
];

/**
 * HelpScreen provides users with documentation, FAQs, and support channels.
 * Designed for self-service problem resolution.
 */
export default function HelpScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

    const topInsetOffset = Platform.OS === "ios" ? insets.top : 20;

    const SUPPORT_EMAIL = "kaleshabox8@gmail.com";

    const openMail = (subject: string) => {
        const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
        Linking.openURL(url).catch(() => {
            Alert.alert(
                "Couldn't open email",
                `Please email us directly at ${SUPPORT_EMAIL}.`
            );
        });
    };

    return (
        <View style={[styles.helpRoot, { backgroundColor: colors.background }]}>
            <View style={[styles.helpHeaderBar, { paddingTop: topInsetOffset + 6, backgroundColor: colors.headerBackground, borderBottomColor: "rgba(0,0,0,0.1)" }]}>
                <TouchableOpacity
                    style={[styles.circularNavBtn, { backgroundColor: "rgba(255,255,255,0.15)", borderColor: "rgba(255,255,255,0.2)" }]}
                    onPress={() => navigation.goBack()}
                >
                    <Feather name="arrow-left" size={20} color="#fff" />
                </TouchableOpacity>
                <Text style={[styles.headerHeadingLabel, { color: "#fff" }]}>Help & Support</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={[styles.helpContentArea, { paddingBottom: 40 }]} showsVerticalScrollIndicator={false}>
                <View style={[styles.heroContextCard, { backgroundColor: colors.navyDeep }]}>
                    <Feather name="help-circle" size={32} color="rgba(255,255,255,0.8)" />
                    <Text style={styles.heroHeadingTitle}>How can we help?</Text>
                    <Text style={styles.heroSubDescription}>Browse FAQs or contact our support team</Text>
                </View>

                <Text style={[styles.sectionHeadingTitle, { color: colors.foreground }]}>Frequently Asked Questions</Text>
                {FAQS.map((faq, i) => (
                    <TouchableOpacity
                        key={i}
                        style={[styles.faqAccordionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                        onPress={() => setOpenFaqIndex(openFaqIndex === i ? null : i)}
                        activeOpacity={0.85}
                    >
                        <View style={styles.faqHeaderSummary}>
                            <Text style={[styles.faqQuestionText, { color: colors.foreground }]}>{faq.q}</Text>
                            <Feather
                                name={openFaqIndex === i ? "chevron-up" : "chevron-down"}
                                size={18}
                                color={colors.mutedForeground}
                            />
                        </View>
                        {openFaqIndex === i && (
                            <Text style={[styles.faqAnswerBody, { color: colors.mutedForeground }]}>{faq.a}</Text>
                        )}
                    </TouchableOpacity>
                ))}

                <Text style={[styles.sectionHeadingTitle, { color: colors.foreground }]}>Contact Support</Text>
                <View style={styles.supportChannelsRow}>
                    {[
                        {
                            icon: "mail" as const,
                            label: "Email Us",
                            sub: SUPPORT_EMAIL,
                            color: colors.purpleAccent,
                            onPress: () => openMail("Kaam Hub Connect — Support Request"),
                        },
                        {
                            icon: "alert-octagon" as const,
                            label: "Report a Bug",
                            sub: "We'll triage within 24h",
                            color: colors.primary,
                            onPress: () => openMail("Kaam Hub Connect — Bug Report"),
                        },
                    ].map(item => (
                        <TouchableOpacity
                            key={item.label}
                            style={[styles.supportChannelCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                            activeOpacity={0.85}
                            onPress={item.onPress}
                        >
                            <View style={[styles.channelIconSurface, { backgroundColor: item.color + "18" }]}>
                                <Feather name={item.icon} size={22} color={item.color} />
                            </View>
                            <Text style={[styles.channelPrimaryLabel, { color: colors.foreground }]}>{item.label}</Text>
                            <Text style={[styles.channelSecondaryLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{item.sub}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    helpRoot: { flex: 1 },
    helpHeaderBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1 },
    circularNavBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    headerHeadingLabel: { fontSize: 18, fontWeight: '700' },
    helpContentArea: { padding: 16, gap: 12 },
    heroContextCard: { borderRadius: 20, padding: 24, alignItems: "center", gap: 8, marginBottom: 6 },
    heroHeadingTitle: { color: "#fff", fontSize: 20, fontFamily: Fonts.heading},
    heroSubDescription: { color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: '400' },
    sectionHeadingTitle: { fontSize: 17, fontWeight: '700', marginTop: 4 },
    faqAccordionCard: { borderRadius: 14, padding: 16, borderWidth: 1 },
    faqHeaderSummary: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
    faqQuestionText: { flex: 1, fontSize: 14, fontWeight: '600', lineHeight: 20 },
    faqAnswerBody: { fontSize: 13, fontWeight: '400', lineHeight: 19, marginTop: 10 },
    supportChannelsRow: { flexDirection: "row", gap: 12 },
    supportChannelCard: { flex: 1, borderRadius: 14, padding: 16, borderWidth: 1, alignItems: "center", gap: 6 },
    channelIconSurface: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    channelPrimaryLabel: { fontSize: 14, fontWeight: '700' },
    channelSecondaryLabel: { fontSize: 11, fontWeight: '400', textAlign: "center" },
});
