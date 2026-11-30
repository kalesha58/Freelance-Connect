import React from "react";
import { Image, ImageProps } from "react-native";

/** Web: the browser already caches images, so use the standard Image. */
export function sizedImageUrl(uri: string): string {
    return uri;
}

export function preloadImages(uris: (string | undefined | null)[]) {
    uris.forEach((u) => u && Image.prefetch(u));
}

export function AppImage(props: ImageProps) {
    const uri = (props.source as { uri?: string } | undefined)?.uri;
    if (typeof props.source !== "number" && !uri) return null;
    return <Image {...props} />;
}

export default AppImage;
