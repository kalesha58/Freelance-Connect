/// <reference lib="dom" />
type ImagePickerOptions = {
    mediaType?: string;
    quality?: number;
    maxWidth?: number;
    maxHeight?: number;
};

type ImagePickerResult = {
    didCancel?: boolean;
    assets?: Array<{
        uri: string;
        fileName?: string;
        type?: string;
    }>;
};

function pickViaInput(
    accept: string,
    capture?: boolean
): Promise<ImagePickerResult> {
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        if (capture) {
            input.setAttribute('capture', 'environment');
        }
        input.style.display = 'none';
        document.body.appendChild(input);

        input.onchange = () => {
            const file = input.files?.[0];
            document.body.removeChild(input);
            if (!file) {
                resolve({ didCancel: true });
                return;
            }
            const uri = URL.createObjectURL(file);
            resolve({
                assets: [
                    {
                        uri,
                        fileName: file.name,
                        type: file.type,
                    },
                ],
            });
        };

        input.oncancel = () => {
            document.body.removeChild(input);
            resolve({ didCancel: true });
        };

        input.click();
    });
}

export async function launchImageLibrary(
    _options?: ImagePickerOptions
): Promise<ImagePickerResult> {
    return pickViaInput('image/*');
}

export async function launchCamera(
    _options?: ImagePickerOptions
): Promise<ImagePickerResult> {
    return pickViaInput('image/*', true);
}
