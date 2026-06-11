type FetchConfig = {
    fileCache?: boolean;
};

const ReactNativeBlobUtil = {
    config(_cfg: FetchConfig) {
        return {
            async fetch(method: string, url: string) {
                const response = await fetch(url, { method });
                const blob = await response.blob();
                const objectUrl = URL.createObjectURL(blob);
                return {
                    path: () => objectUrl,
                    flush: () => URL.revokeObjectURL(objectUrl),
                };
            },
        };
    },
};

export default ReactNativeBlobUtil;
