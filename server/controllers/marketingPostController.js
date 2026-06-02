const Post = require('../models/Post');

function normalizeWhatsAppNumber(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    return digits;
}

function validateWhatsAppNumber(raw) {
    const digits = normalizeWhatsAppNumber(raw);
    if (digits.length < 8 || digits.length > 15) {
        return { ok: false, message: 'WhatsApp number must be 8–15 digits (country code included).' };
    }
    return { ok: true, digits };
}

function validateExternalLink(url) {
    if (!url || !String(url).trim()) return { ok: true, value: '' };
    const trimmed = String(url).trim();
    try {
        const parsed = new URL(trimmed);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
            return { ok: false, message: 'External link must use http or https.' };
        }
        return { ok: true, value: trimmed };
    } catch {
        return { ok: false, message: 'External link must be a valid URL.' };
    }
}

function pickMarketingFields(body) {
    const {
        title,
        caption,
        imageUrl,
        whatsappNumber,
        whatsappMessage,
        externalLink,
        ctaWhatsAppLabel,
        ctaLinkLabel,
        isActive,
        userName,
    } = body;

    const phoneCheck = validateWhatsAppNumber(whatsappNumber);
    if (!phoneCheck.ok) {
        return { error: phoneCheck.message };
    }

    const linkCheck = validateExternalLink(externalLink);
    if (!linkCheck.ok) {
        return { error: linkCheck.message };
    }

    if (!imageUrl || !String(imageUrl).trim()) {
        return { error: 'Image is required for marketing posts.' };
    }

    const trimmedTitle = String(title || '').trim();
    if (!trimmedTitle) {
        return { error: 'Title is required.' };
    }

    return {
        data: {
            title: trimmedTitle,
            caption: String(caption || '').trim(),
            imageUrl: String(imageUrl).trim(),
            whatsappNumber: phoneCheck.digits,
            whatsappMessage: String(whatsappMessage || '').trim(),
            externalLink: linkCheck.value,
            ctaWhatsAppLabel: String(ctaWhatsAppLabel || 'Contact on WhatsApp').trim() || 'Contact on WhatsApp',
            ctaLinkLabel: String(ctaLinkLabel || 'Learn more').trim() || 'Learn more',
            isActive: isActive !== false,
            userName: String(userName || 'Kaam Hub Connect').trim() || 'Kaam Hub Connect',
        },
    };
}

const listMarketingPosts = async (req, res) => {
    try {
        const posts = await Post.find({ type: 'marketing' }).sort({ createdAt: -1 }).lean();
        res.json(posts);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const createMarketingPost = async (req, res) => {
    try {
        const picked = pickMarketingFields(req.body);
        if (picked.error) {
            return res.status(400).json({ message: picked.error });
        }

        const admin = req.user;
        const post = await Post.create({
            userId: admin._id,
            userName: picked.data.userName,
            userAvatar: admin.profilePic || admin.avatar,
            userRole: 'freelancer',
            type: 'marketing',
            title: picked.data.title,
            caption: picked.data.caption,
            imageUrl: picked.data.imageUrl,
            whatsappNumber: picked.data.whatsappNumber,
            whatsappMessage: picked.data.whatsappMessage,
            externalLink: picked.data.externalLink,
            ctaWhatsAppLabel: picked.data.ctaWhatsAppLabel,
            ctaLinkLabel: picked.data.ctaLinkLabel,
            isActive: picked.data.isActive,
            tags: [],
            likes: [],
            comments: [],
        });

        res.status(201).json(post);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const updateMarketingPost = async (req, res) => {
    try {
        const post = await Post.findOne({ _id: req.params.id, type: 'marketing' });
        if (!post) {
            return res.status(404).json({ message: 'Marketing post not found.' });
        }

        const picked = pickMarketingFields({
            title: req.body.title ?? post.title,
            caption: req.body.caption ?? post.caption,
            imageUrl: req.body.imageUrl ?? post.imageUrl,
            whatsappNumber: req.body.whatsappNumber ?? post.whatsappNumber,
            whatsappMessage: req.body.whatsappMessage ?? post.whatsappMessage,
            externalLink: req.body.externalLink ?? post.externalLink,
            ctaWhatsAppLabel: req.body.ctaWhatsAppLabel ?? post.ctaWhatsAppLabel,
            ctaLinkLabel: req.body.ctaLinkLabel ?? post.ctaLinkLabel,
            isActive: req.body.isActive !== undefined ? req.body.isActive : post.isActive,
            userName: req.body.userName ?? post.userName,
        });

        if (picked.error) {
            return res.status(400).json({ message: picked.error });
        }

        Object.assign(post, picked.data);
        await post.save();
        res.json(post);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const deleteMarketingPost = async (req, res) => {
    try {
        const post = await Post.findOne({ _id: req.params.id, type: 'marketing' });
        if (!post) {
            return res.status(404).json({ message: 'Marketing post not found.' });
        }
        await Post.deleteOne({ _id: post._id });
        res.json({ message: 'Marketing post deleted.' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    listMarketingPosts,
    createMarketingPost,
    updateMarketingPost,
    deleteMarketingPost,
};
