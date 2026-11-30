import React, { useState } from "react";
import { Dimensions, FlatList, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Feather from "react-native-vector-icons/Feather";

import { AppImage as Image } from "@/components/AppImage";
import { Fonts } from "@/theme";

export type PortfolioProject = { title?: string; description?: string; link?: string; imageUrl?: string; images?: string[] };

export const projectImages = (p: PortfolioProject): string[] =>
    (p.images && p.images.length ? p.images : p.imageUrl ? [p.imageUrl] : []).filter(Boolean);

/** Full-screen, swipeable view of one portfolio project. */
export function PortfolioViewer({
    project,
    onClose,
    onOpenLink,
}: {
    project: PortfolioProject | null;
    onClose: () => void;
    onOpenLink?: (url: string) => void;
}) {
    const insets = useSafeAreaInsets();
    const [index, setIndex] = useState(0);
    const width = Dimensions.get("window").width;
    const images = project ? projectImages(project) : [];

    return (
        <Modal visible={!!project} animationType="fade" onRequestClose={onClose} onShow={() => setIndex(0)}>
            <View style={styles.root}>
                <FlatList
                    data={images}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(u, i) => `${u}-${i}`}
                    onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
                    renderItem={({ item }) => (
                        <View style={{ width, flex: 1, justifyContent: "center" }}>
                            <Image source={{ uri: item }} style={styles.image} resizeMode="contain" />
                        </View>
                    )}
                />
                <TouchableOpacity style={[styles.close, { top: insets.top + 8 }]} onPress={onClose} accessibilityLabel="Close">
                    <Feather name="x" size={24} color="#FFFFFF" />
                </TouchableOpacity>
                {images.length > 1 ? (
                    <Text style={[styles.counter, { top: insets.top + 16 }]}>{index + 1} / {images.length}</Text>
                ) : null}
                <View style={[styles.info, { paddingBottom: insets.bottom + 16 }]}>
                    {project?.title ? <Text style={styles.title}>{project.title}</Text> : null}
                    {project?.description ? <Text style={styles.desc}>{project.description}</Text> : null}
                    {project?.link && onOpenLink ? (
                        <TouchableOpacity style={styles.link} onPress={() => onOpenLink(project.link!)}>
                            <Feather name="external-link" size={14} color="#FFFFFF" />
                            <Text style={styles.linkText}>View project</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            </View>
        </Modal>
    );
}

// The viewer is always dark like a photo viewer, so it uses fixed light-on-dark colors
const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: "#000000" },
    image: { width: "100%", height: "100%" },
    close: { position: "absolute", left: 12, width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    counter: { position: "absolute", alignSelf: "center", color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
    info: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 16, backgroundColor: "rgba(0,0,0,0.55)", gap: 6 },
    title: { color: "#FFFFFF", fontSize: 18, fontFamily: Fonts.heading },
    desc: { color: "rgba(255,255,255,0.85)", fontSize: 14, lineHeight: 20 },
    link: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
    linkText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700", textDecorationLine: "underline" },
});
