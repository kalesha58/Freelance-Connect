import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getDeviceId } from './deviceId';
import { isRemoteImageUri, resolveImageMimeType } from './resolveImageMimeType';

// Use your local IP address for mobile devices, or 'http://localhost:5001/api' for iOS simulator
// and 'http://10.0.2.2:5001/api' for Android emulator.
const BASE_URL = 'https://freelance-connect.vercel.app/api';
// const BASE_URL = 'http://localhost:5001/api'; 

interface RequestOptions extends RequestInit {
    body?: any;
}

export const apiClient = async (endpoint: string, options: RequestOptions = {}) => {
    const token = await AsyncStorage.getItem('skill_link_token');
    const deviceId = await getDeviceId();

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
        'X-Device-Id': deviceId,
        'X-Client-Platform': Platform.OS,
        ...(options.headers as Record<string, string>),
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const config: RequestInit = {
        ...options,
        headers,
    };

    if (options.body && !(options.body instanceof FormData)) {
        config.body = JSON.stringify(options.body);
    }

    let response;
    try {
        response = await fetch(`${BASE_URL}${endpoint}`, config);

        const contentType = response.headers.get('content-type');
        let data;

        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            const text = await response.text();
            console.error(`Non-JSON response from ${endpoint}:`, text.substring(0, 200));
            throw new Error(`Server returned non-JSON response (${response.status})`);
        }

        if (!response.ok) {
            const error: any = new Error(data.message || 'Something went wrong');
            error.status = response.status;
            throw error;
        }

        return data;
    } catch (error: any) {
        // Do not trigger React Native's fatal LogBox red screen for expected auth expiry (401/403)
        if (error.status === 401 || error.status === 403) {
            console.warn(`API Auth (${endpoint}):`, error.message);
        } else {
            console.error(`API Error (${endpoint}):`, error.message);
        }
        throw error;
    }
};

export const uploadImage = async (imageUri: string) => {
    const trimmedUri = imageUri.trim();
    if (!trimmedUri) {
        throw new Error('No image selected.');
    }

    // Remote URLs (e.g. sharing a post image as status) are already hosted — skip multipart upload.
    if (isRemoteImageUri(trimmedUri)) {
        return { url: trimmedUri, imageUrl: trimmedUri, secure_url: trimmedUri };
    }

    const token = await AsyncStorage.getItem('skill_link_token');
    const deviceId = await getDeviceId();

    const formData = new FormData();
    const filename = trimmedUri.split('/').pop()?.split('?')[0] || 'upload.jpg';
    const type = resolveImageMimeType(trimmedUri, filename);

    if (Platform.OS === 'web') {
        try {
            const blobResponse = await fetch(trimmedUri);
            const blob = await blobResponse.blob();
            (formData as any).append('image', blob, filename);
        } catch (fetchErr: any) {
            console.error('Failed to fetch blob from URI on web:', fetchErr);
            throw new Error(`Failed to process selected file: ${fetchErr.message}`);
        }
    } else {
        formData.append('image', {
            uri: trimmedUri,
            name: filename.includes('.') ? filename : 'upload.jpg',
            type,
        } as any);
    }

    try {
        const response = await fetch(`${BASE_URL}/upload`, {
            method: 'POST',
            body: formData,
            headers: {
                'Authorization': `Bearer ${token}`,
                'X-Device-Id': deviceId,
                // Do NOT set Content-Type for FormData, the browser/fetch will set it with the boundary
            },
        });

        const contentType = response.headers.get('content-type');
        let data;

        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            const text = await response.text();
            console.error('Non-JSON response from upload:', text.substring(0, 200));
            throw new Error(`Server returned non-JSON response (${response.status})`);
        }

        if (!response.ok) {
            throw new Error(data.message || 'Image upload failed');
        }
        return data;
    } catch (error: any) {
        console.error('Upload Error Details:', {
            message: error.message,
            stack: error.stack,
            url: `${BASE_URL}/upload`
        });
        if (error.message === 'Network request failed') {
            throw new Error(
                `Could not upload the image. Check your internet connection and that the API at ${BASE_URL} is reachable. ` +
                'If you run the server locally, point apiClient.ts BASE_URL to your machine IP (not localhost on a physical device).'
            );
        }
        throw error;
    }

};

export interface ResumeUploadResult {
    url: string;
    public_id: string;
    fileName: string;
}

export interface ResumeDeliveryUrlResult {
    urls: string[];
    url: string | null;
}

/** Resolve canonical Cloudinary PDF URLs for viewing (image + legacy raw + stored). */
export const fetchResumeDeliveryUrls = async (
    options: { publicId?: string; url?: string },
): Promise<ResumeDeliveryUrlResult> => {
    const params = new URLSearchParams();
    const publicId = options.publicId?.trim().replace(/\.pdf$/i, '');
    if (publicId) {
        params.set('public_id', publicId);
    }
    if (options.url?.trim()) {
        params.set('url', options.url.trim());
    }
    const query = params.toString();
    if (!query) {
        throw new Error('public_id or url is required');
    }
    return apiClient(`/upload/resume/delivery-url?${query}`);
};

export const uploadResume = async (fileUri: string, fileName?: string): Promise<ResumeUploadResult> => {
    const trimmedUri = fileUri.trim();
    if (!trimmedUri) {
        throw new Error('No resume file selected.');
    }

    const token = await AsyncStorage.getItem('skill_link_token');
    const deviceId = await getDeviceId();
    const safeName = (fileName || trimmedUri.split('/').pop() || 'resume.pdf').replace(/[^\w.\-() ]/g, '_');
    const pdfName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;

    const formData = new FormData();
    if (Platform.OS === 'web') {
        try {
            const blobResponse = await fetch(trimmedUri);
            const blob = await blobResponse.blob();
            (formData as any).append('resume', blob, pdfName);
        } catch (fetchErr: any) {
            console.error('Failed to fetch resume blob on web:', fetchErr);
            throw new Error(`Failed to process resume file: ${fetchErr.message}`);
        }
    } else {
        formData.append('resume', {
            uri: trimmedUri,
            name: pdfName,
            type: 'application/pdf',
        } as any);
    }

    try {
        const response = await fetch(`${BASE_URL}/upload/resume`, {
            method: 'POST',
            body: formData,
            headers: {
                Authorization: `Bearer ${token}`,
                'X-Device-Id': deviceId,
            },
        });

        const contentType = response.headers.get('content-type');
        let data: ResumeUploadResult & { message?: string };

        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            const text = await response.text();
            console.error('Non-JSON response from resume upload:', text.substring(0, 200));
            throw new Error(`Server returned non-JSON response (${response.status})`);
        }

        if (!response.ok) {
            throw new Error(data.message || 'Resume upload failed');
        }

        return {
            url: data.url,
            public_id: data.public_id,
            fileName: data.fileName || pdfName,
        };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Resume upload failed';
        if (message === 'Network request failed') {
            throw new Error(
                `Could not upload your resume. Check your connection and that the API at ${BASE_URL} is reachable.`,
            );
        }
        throw error instanceof Error ? error : new Error(message);
    }
};

export const generateAIImage = async (prompt: string): Promise<{ url: string; public_id: string }> => {
    return apiClient('/upload/generate-image', {
        method: 'POST',
        body: { prompt },
    });
};
