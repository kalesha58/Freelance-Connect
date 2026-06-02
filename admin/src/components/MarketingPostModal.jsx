import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import Modal from './Modal';
import api from '../utils/api';

const labelStyle = {
    display: 'block',
    fontSize: '0.875rem',
    fontWeight: 600,
    color: 'var(--text-main)',
};

const defaultForm = {
    title: '',
    caption: '',
    imageUrl: '',
    whatsappNumber: '',
    whatsappMessage: '',
    externalLink: '',
    ctaWhatsAppLabel: 'Contact on WhatsApp',
    ctaLinkLabel: 'Learn more',
    isActive: true,
    userName: 'Kaam Hub Connect',
};

const FILE_INPUT_ID = 'marketing-post-image-upload';

const MarketingPostModal = ({ open, onClose, onSave, saving, initial }) => {
    const [form, setForm] = useState(defaultForm);
    const [imagePreview, setImagePreview] = useState(null);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const isEdit = !!initial?._id;

    useEffect(() => {
        if (open) {
            setForm({
                title: initial?.title || '',
                caption: initial?.caption || '',
                imageUrl: initial?.imageUrl || '',
                whatsappNumber: initial?.whatsappNumber || '',
                whatsappMessage: initial?.whatsappMessage || '',
                externalLink: initial?.externalLink || '',
                ctaWhatsAppLabel: initial?.ctaWhatsAppLabel || 'Contact on WhatsApp',
                ctaLinkLabel: initial?.ctaLinkLabel || 'Learn more',
                isActive: initial?.isActive !== false,
                userName: initial?.userName || 'Kaam Hub Connect',
            });
            setImagePreview(initial?.imageUrl || null);
            setUploadError('');
        }
    }, [open, initial]);

    const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

    const openFilePicker = () => {
        document.getElementById(FILE_INPUT_ID)?.click();
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        setUploadError('');

        const reader = new FileReader();
        reader.onloadend = () => setImagePreview(reader.result);
        reader.readAsDataURL(file);

        setUploadingImage(true);
        const uploadData = new FormData();
        uploadData.append('image', file);

        try {
            const response = await api.post('/api/upload', uploadData);
            const url = response.data?.url;
            if (!url) {
                throw new Error('Upload succeeded but no image URL was returned.');
            }
            setField('imageUrl', url);
            setImagePreview(url);
            setUploadError('');
        } catch (err) {
            console.error('Upload Error Details:', err.response?.data || err.message);
            const message = err.response?.data?.message || err.message || 'Upload failed';
            setUploadError(message);
        } finally {
            setUploadingImage(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (uploadingImage) {
            alert('Please wait for the image to finish uploading.');
            return;
        }
        onSave(form);
    };

    return (
        <Modal
            isOpen={open}
            onClose={onClose}
            title={isEdit ? 'Edit marketing post' : 'Create marketing post'}
            maxWidth="560px"
        >
            <p style={{ margin: '0 0 1.25rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                Posts appear in the Community feed with WhatsApp and optional website CTAs.
            </p>

            <form onSubmit={handleSubmit}>
                <label style={labelStyle}>
                    Display name
                    <input
                        className="input"
                        value={form.userName}
                        onChange={(e) => setField('userName', e.target.value)}
                        placeholder="Kaam Hub Connect"
                        style={{ marginTop: '0.35rem', width: '100%' }}
                    />
                </label>

                <label style={{ ...labelStyle, marginTop: '1rem' }}>
                    Title
                    <input
                        className="input"
                        value={form.title}
                        onChange={(e) => setField('title', e.target.value)}
                        placeholder="Summer offer"
                        required
                        style={{ marginTop: '0.35rem', width: '100%' }}
                    />
                </label>

                <label style={{ ...labelStyle, marginTop: '1rem' }}>
                    Caption
                    <textarea
                        className="input"
                        value={form.caption}
                        onChange={(e) => setField('caption', e.target.value)}
                        placeholder="Short description shown under the image"
                        rows={3}
                        style={{ marginTop: '0.35rem', width: '100%', resize: 'vertical' }}
                    />
                </label>

                <div style={{ marginTop: '1rem' }}>
                    <span style={labelStyle}>Image</span>
                    <div
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                openFilePicker();
                            }
                        }}
                        onClick={openFilePicker}
                        style={{
                            marginTop: '0.35rem',
                            border: '2px dashed var(--border)',
                            borderRadius: '12px',
                            padding: '1rem',
                            textAlign: 'center',
                            cursor: 'pointer',
                            background: 'var(--bg-muted)',
                            minHeight: '120px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.5rem',
                            position: 'relative',
                        }}
                    >
                        {imagePreview ? (
                            <div style={{ position: 'relative', width: '100%' }}>
                                <img
                                    src={imagePreview}
                                    alt="Preview"
                                    style={{ maxHeight: '160px', maxWidth: '100%', borderRadius: '8px', objectFit: 'contain' }}
                                />
                                {uploadingImage && (
                                    <div
                                        style={{
                                            position: 'absolute',
                                            inset: 0,
                                            backgroundColor: 'rgba(255,255,255,0.75)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            borderRadius: '8px',
                                        }}
                                    >
                                        <Loader2 size={28} className="animate-spin" color="var(--primary)" />
                                    </div>
                                )}
                                <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>
                                    Click to change image
                                </div>
                            </div>
                        ) : uploadingImage ? (
                            <>
                                <Loader2 size={24} className="animate-spin" />
                                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Uploading…</span>
                            </>
                        ) : (
                            <>
                                <div style={{ padding: '0.5rem', backgroundColor: 'white', borderRadius: '10px', color: 'var(--text-muted)' }}>
                                    <ImageIcon size={20} />
                                </div>
                                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Click to upload image</span>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>JPG, PNG or WEBP (max 10MB)</span>
                            </>
                        )}
                        <input
                            id={FILE_INPUT_ID}
                            type="file"
                            hidden
                            accept="image/jpeg,image/jpg,image/png,image/webp"
                            onChange={handleImageUpload}
                        />
                    </div>
                    {uploadError ? (
                        <span style={{ fontSize: '0.75rem', color: 'var(--danger)', marginTop: '0.35rem', display: 'block' }}>
                            {uploadError}
                        </span>
                    ) : null}
                    {!form.imageUrl && !uploadingImage && !uploadError ? (
                        <span style={{ fontSize: '0.75rem', color: 'var(--danger)', marginTop: '0.25rem', display: 'block' }}>
                            Image is required
                        </span>
                    ) : null}
                    {form.imageUrl && !uploadingImage ? (
                        <span style={{ fontSize: '0.75rem', color: '#10b981', marginTop: '0.25rem', display: 'block' }}>
                            Image uploaded successfully
                        </span>
                    ) : null}
                </div>

                <label style={{ ...labelStyle, marginTop: '1rem' }}>
                    WhatsApp number
                    <input
                        className="input"
                        value={form.whatsappNumber}
                        onChange={(e) => setField('whatsappNumber', e.target.value)}
                        placeholder="919876543210"
                        required
                        style={{ marginTop: '0.35rem', width: '100%' }}
                    />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
                        Include country code, digits only (e.g. 91 for India).
                    </span>
                </label>

                <label style={{ ...labelStyle, marginTop: '1rem' }}>
                    WhatsApp prefilled message (optional)
                    <input
                        className="input"
                        value={form.whatsappMessage}
                        onChange={(e) => setField('whatsappMessage', e.target.value)}
                        placeholder="Hi, I saw your post on Kaam Hub Connect…"
                        style={{ marginTop: '0.35rem', width: '100%' }}
                    />
                </label>

                <label style={{ ...labelStyle, marginTop: '1rem' }}>
                    External link (optional)
                    <input
                        className="input"
                        type="url"
                        value={form.externalLink}
                        onChange={(e) => setField('externalLink', e.target.value)}
                        placeholder="https://example.com"
                        style={{ marginTop: '0.35rem', width: '100%' }}
                    />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                    <label style={labelStyle}>
                        WhatsApp button label
                        <input
                            className="input"
                            value={form.ctaWhatsAppLabel}
                            onChange={(e) => setField('ctaWhatsAppLabel', e.target.value)}
                            style={{ marginTop: '0.35rem', width: '100%' }}
                        />
                    </label>
                    <label style={labelStyle}>
                        Link button label
                        <input
                            className="input"
                            value={form.ctaLinkLabel}
                            onChange={(e) => setField('ctaLinkLabel', e.target.value)}
                            style={{ marginTop: '0.35rem', width: '100%' }}
                        />
                    </label>
                </div>

                {isEdit && (
                    <label style={{ ...labelStyle, marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <input
                            type="checkbox"
                            checked={form.isActive}
                            onChange={(e) => setField('isActive', e.target.checked)}
                        />
                        Active (visible in Community feed)
                    </label>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                    <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={saving || uploadingImage || !form.title.trim() || !form.imageUrl || !form.whatsappNumber.trim()}
                    >
                        {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create post'}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export default MarketingPostModal;
