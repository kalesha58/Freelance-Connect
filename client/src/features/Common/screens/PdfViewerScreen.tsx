import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { PdfViewer } from "@/components/PdfViewer";
import { useColors } from "@/hooks/useColors";
import { RootStackParamList } from "@/navigation/types";
import { getDefaultPdfViewerTitle } from "@/utils/pdfViewer";

type Props = NativeStackScreenProps<RootStackParamList, "PdfViewer">;

/**
 * Full-screen PDF viewer route — wraps the shared {@link PdfViewer} component.
 */
export default function PdfViewerScreen({ navigation, route }: Props) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const { url, publicId, title, fileName } = route.params;

    return (
        <View
            style={[
                styles.root,
                {
                    backgroundColor: colors.background,
                    paddingTop: insets.top,
                    paddingBottom: insets.bottom,
                },
            ]}
        >
            <PdfViewer
                url={url}
                publicId={publicId}
                title={title ?? getDefaultPdfViewerTitle(fileName)}
                fileName={fileName}
                onBack={() => navigation.goBack()}
                showHeader
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
});
