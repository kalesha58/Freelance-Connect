/// <reference lib="dom" />
export const types = {
    pdf: 'application/pdf',
};

export const errorCodes = {
    OPERATION_CANCELED: 'OPERATION_CANCELED',
};

export function isErrorWithCode(err: unknown): err is { code: string } {
    return typeof err === 'object' && err !== null && 'code' in err;
}

type PickedFile = {
    uri: string;
    name?: string;
    type?: string;
};

export async function pick(options?: {
    type?: string[];
    allowMultiSelection?: boolean;
}): Promise<PickedFile[]> {
    const accept = options?.type?.join(',') ?? '*/*';

    return new Promise((resolve, reject) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        input.multiple = !!options?.allowMultiSelection;
        input.style.display = 'none';
        document.body.appendChild(input);

        input.onchange = () => {
            const files = input.files ? Array.from(input.files) : [];
            document.body.removeChild(input);
            if (files.length === 0) {
                reject({ code: errorCodes.OPERATION_CANCELED });
                return;
            }
            resolve(
                files.map((file) => ({
                    uri: URL.createObjectURL(file),
                    name: file.name,
                    type: file.type,
                }))
            );
        };

        input.click();
    });
}

export async function keepLocalCopy({
    files,
}: {
    files: Array<{ uri: string; fileName: string }>;
    destination?: string;
}) {
    return files.map((f) => ({
        status: 'success' as const,
        localUri: f.uri,
    }));
}
