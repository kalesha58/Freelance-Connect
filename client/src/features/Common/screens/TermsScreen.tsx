import React from "react";
import {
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

import { useColors } from "@/hooks/useColors";

/**
 * TermsScreen displays the legal documents and privacy policies.
 * High-readability layout for dense procedural content.
 */
export default function TermsScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();

    const topInsetOffset = Platform.OS === "ios" ? insets.top : 20;

    const LEGAL_SECTIONS = [
        {
            title: "1. Acceptance of Terms",
            body: "By accessing or using the Kaam Hub Connect platform, you agree to be bound by these Terms of Service. If you disagree with any part of these terms, you may not access the service.",
        },
        {
            title: "2. User Accounts",
            body: "You are responsible for maintaining the confidentiality of your account credentials. You agree to notify us immediately of any unauthorized use of your account.",
        },
        {
            title: "3. Community rules",
            body:
                "There is no tolerance for objectionable content or abusive users. You may not post or send content that is hateful, harassing, threatening, sexually explicit, violent, misleading, fraudulent, or that infringes someone else's rights, and you may not use the platform to spam or scam others. You can report any post, comment, status, job or user, and block anyone from their profile, post, comment, status or chat. We review reports within 24 hours, remove content that breaks these rules, and suspend or remove the accounts responsible.",
        },
        {
            title: "4. Payments & Fees",
            body: "Kaam Hub Connect does not process payments for jobs and does not hold funds. Clients and freelancers agree on price, schedule and payment method between themselves and pay each other directly; Kaam Hub Connect is not a party to that agreement and is not responsible for payment disputes. Optional subscription plans (for example, unlimited chats) are billed separately and shown with their price before you buy.",
        },
        {
            title: "5. Intellectual Property",
            body: "Ownership of work created for a job is agreed between the client and the freelancer. Unless they agree otherwise, rights pass to the client once the agreed payment is made. You keep ownership of content you post, and give Kaam Hub Connect permission to display it in the app.",
        },
        {
            title: "6. Privacy Policy",
            body: "Your privacy is important to us. We collect only the information necessary to provide our services. We do not sell your personal data to third parties.",
        },
        {
            title: "7. Your data and account deletion",
            body:
                "You may delete your account and associated personal data at any time, whether you use Kaam Hub Connect as a freelancer or as a hiring partner. In the app, open Settings, tap Delete account, confirm, and enter your current password. Deletion takes effect immediately. More information is available at https://skill-link-portfolio.vercel.app/account-deletion-info. If you cannot access the app, you may email kaleshabox8@gmail.com for assistance. We may retain certain records only where required by law (for example, tax or accounting).",
        },
        {
            title: "8. Limitation of Liability",
            body: "Kaam Hub Connect is not liable for any indirect, incidental, or consequential damages resulting from your use of the service.",
        },
    ];

    return (
        <View style={[styles.termsRoot, { backgroundColor: colors.background }]}>
            <View style={[styles.termsHeaderBar, { paddingTop: topInsetOffset + 6, backgroundColor: colors.headerBackground, borderBottomColor: "rgba(0,0,0,0.1)" }]}>
                <TouchableOpacity
                    style={[styles.circularNavBtn, { backgroundColor: "rgba(255,255,255,0.15)", borderColor: "rgba(255,255,255,0.2)" }]}
                    onPress={() => navigation.goBack()}
                >
                    <Feather name="arrow-left" size={20} color="#fff" />
                </TouchableOpacity>
                <Text style={[styles.headerHeadingTitle, { color: "#fff" }]}>Terms & Privacy</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={[styles.termsContentArea, { paddingBottom: 40 }]} showsVerticalScrollIndicator={false}>
                <View style={[styles.legalSummaryCard, { backgroundColor: colors.blueLight, borderColor: colors.primary + "30" }]}>
                    <Feather name="file-text" size={22} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.summaryPrimaryTitle, { color: colors.primary }]}>Terms of Service & Privacy Policy</Text>
                        <Text style={[styles.summaryRevisionDate, { color: colors.mutedForeground }]}>Last updated: January 1, 2025</Text>
                    </View>
                </View>

                {LEGAL_SECTIONS.map(section => (
                    <View key={section.title} style={styles.legalSectionGroup}>
                        <Text style={[styles.legalSectionHeading, { color: colors.foreground }]}>{section.title}</Text>
                        <Text style={[styles.legalSectionBodyCopy, { color: colors.mutedForeground }]}>{section.body}</Text>
                    </View>
                ))}

                <View style={[styles.supportContactCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.contactPrimaryHeading, { color: colors.foreground }]}>Questions?</Text>
                    <Text style={[styles.contactSecondaryDesc, { color: colors.mutedForeground }]}>
                        If you have any questions about our Terms of Service or Privacy Policy, please contact us at:
                    </Text>
                    <Text style={[styles.contactEmailActionLabel, { color: colors.primary }]}>kaleshabox8@gmail.com</Text>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    termsRoot: { flex: 1 },
    termsHeaderBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1 },
    circularNavBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    headerHeadingTitle: { fontSize: 18, fontWeight: '700' },
    termsContentArea: { padding: 16, gap: 20 },
    legalSummaryCard: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
    summaryPrimaryTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
    summaryRevisionDate: { fontSize: 12, fontWeight: '400' },
    legalSectionGroup: { gap: 8 },
    legalSectionHeading: { fontSize: 15, fontWeight: '700' },
    legalSectionBodyCopy: { fontSize: 13, fontWeight: '400', lineHeight: 21 },
    supportContactCard: { borderRadius: 16, padding: 16, borderWidth: 1, alignItems: "center", gap: 8 },
    contactPrimaryHeading: { fontSize: 16, fontWeight: '700' },
    contactSecondaryDesc: { fontSize: 13, fontWeight: '400', textAlign: "center", lineHeight: 19 },
    contactEmailActionLabel: { fontSize: 14, fontWeight: '600' },
});
