import React from "react";
import { ImageProps, ImageStyle, PixelRatio, StyleSheet, View } from "react-native";
import FastImage, { OnLoadEvent, ResizeMode } from "@d11/react-native-fast-image";

/**
 * Drop-in replacement for React Native's <Image> that caches remote images on disk and in memory,
 * so they don't flicker or re-download when lists scroll or screens reopen.
 */

const CLOUDINARY_UPLOAD = "/image/upload/";

/** Ask Cloudinary for an image sized for its slot (small avatars no longer download full photos). */
export function sizedImageUrl(uri: string, displayWidth?: number): string {
    if (!displayWidth || !uri.includes("res.cloudinary.com") || !uri.includes(CLOUDINARY_UPLOAD)) return uri;
    const [, rest] = uri.split(CLOUDINARY_UPLOAD);
    // Skip if a transformation is already present
    if (/^[a-z]_[^/]+[,/]/.test(rest)) return uri;
    const px = Math.min(2000, Math.ceil(PixelRatio.getPixelSizeForLayoutSize(displayWidth) / 100) * 100);
    return uri.replace(CLOUDINARY_UPLOAD, `${CLOUDINARY_UPLOAD}w_${px},c_limit,q_auto,f_auto/`);
}

/** Warm the cache, e.g. for the next screen's hero image. */
export function preloadImages(uris: (string | undefined | null)[]) {
    const sources = uris.filter((u): u is string => !!u && /^https?:/.test(u)).map((uri) => ({ uri }));
    if (sources.length) FastImage.preload(sources);
}

type AppImageProps = Omit<ImageProps, "onLoad"> & {
    onLoad?: (e: OnLoadEvent) => void;
};

const RESIZE: Record<string, ResizeMode> = {
    cover: FastImage.resizeMode.cover,
    contain: FastImage.resizeMode.contain,
    stretch: FastImage.resizeMode.stretch,
    center: FastImage.resizeMode.center,
    repeat: FastImage.resizeMode.cover,
};

export function AppImage({ source, style, resizeMode, onLoad, onError, accessibilityLabel, testID }: AppImageProps) {
    const flat = (StyleSheet.flatten(style) || {}) as ImageStyle;
    const mode = RESIZE[resizeMode || (flat.resizeMode as string) || "cover"] ?? FastImage.resizeMode.cover;

    if (typeof source === "number") {
        return <FastImage source={source} style={style as any} resizeMode={mode} onLoad={onLoad} accessibilityLabel={accessibilityLabel} testID={testID} />;
    }

    const uri = (source as { uri?: string } | undefined)?.uri?.trim();
    if (!uri) {
        // Keep the layout slot instead of crashing or collapsing
        return <View style={style as any} accessibilityLabel={accessibilityLabel} testID={testID} />;
    }

    const width = typeof flat.width === "number" ? flat.width : undefined;
    return (
        <FastImage
            source={{ uri: sizedImageUrl(uri, width), priority: FastImage.priority.normal, cache: FastImage.cacheControl.immutable }}
            style={style as any}
            resizeMode={mode}
            onLoad={onLoad}
            onError={onError as any}
            accessibilityLabel={accessibilityLabel}
            testID={testID}
        />
    );
}

export default AppImage;
