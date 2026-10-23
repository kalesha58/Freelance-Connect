const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Post = require('../models/Post');
const Follow = require('../models/Follow');
const { getBlockedUserIdsFor, hasBlockingRelationship, toObjectId } = require('../utils/blocking');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { parseLimit, buildCursorFilter, paginatedResponse } = require('../utils/pagination');
const {
    notifyPostLike,
    notifyPostComment,
    notifyCommentReply,
    notifyFollowersOnNewPost,
} = require('../utils/notificationHelpers');

const FEED_VISIBILITY = {
    $or: [
        { type: { $ne: 'marketing' } },
        { type: 'marketing', isActive: { $ne: false } },
    ],
};

function isMarketingPost(post) {
    return post?.type === 'marketing';
}

// ─────────────────────────────────────────────
// GET /api/posts  — Paginated feed; ?limit=20&cursor=<ISO date>
// ─────────────────────────────────────────────
router.get('/', optionalAuth, async (req, res) => {
    try {
        const limit = parseLimit(req.query.limit);
        const baseQuery = {
            ...buildCursorFilter(req.query.cursor, 'createdAt'),
            ...FEED_VISIBILITY,
        };

        if (req.user?._id) {
            const blockedUserIds = await getBlockedUserIdsFor(req.user._id);
            if (blockedUserIds.length > 0) {
                baseQuery.userId = { $nin: blockedUserIds.map((id) => toObjectId(id)).filter(Boolean) };
            }
        }

        const posts = await Post.find(baseQuery)
            .sort({ createdAt: -1 })
            .limit(limit + 1)
            .lean();

        const hasMore = posts.length > limit;
        const page = hasMore ? posts.slice(0, limit) : posts;

        const savedPostIds = req.user?.savedPosts
            ? new Set(req.user.savedPosts.map((id) => String(id)))
            : null;

        let items = page.map((p) => ({
            ...p,
            savedByMe: savedPostIds ? savedPostIds.has(String(p._id)) : false,
        }));

        if (req.user && req.user.role === 'freelancer') {
            const myId = String(req.user._id);
            const candidateIds = new Set();
            for (const p of page) {
                if (p.userRole === 'freelancer' && String(p.userId) !== myId) {
                    candidateIds.add(String(p.userId));
                }
            }

            let followSet = new Set();
            if (candidateIds.size > 0) {
                const oids = [...candidateIds].map((id) => new mongoose.Types.ObjectId(id));
                const edges = await Follow.find({
                    followerId: req.user._id,
                    followingId: { $in: oids },
                })
                    .select('followingId')
                    .lean();
                followSet = new Set(edges.map((e) => String(e.followingId)));
            }

            items = items.map((p) => ({
                ...p,
                isFollowingAuthor:
                    p.userRole === 'freelancer' &&
                    String(p.userId) !== myId &&
                    followSet.has(String(p.userId)),
            }));
        }

        const last = items[items.length - 1];
        res.json({
            items,
            nextCursor: hasMore && last ? new Date(last.createdAt).toISOString() : null,
            hasMore,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─────────────────────────────────────────────
// GET /api/posts/saved  — Current user's bookmarked posts (Protected)
// ─────────────────────────────────────────────
router.get('/saved', protect, async (req, res) => {
    try {
        const User = require('../models/User');
        const me = await User.findById(req.user._id).select('savedPosts').lean();
        const savedIds = (me?.savedPosts || []).map((id) => String(id));
        if (savedIds.length === 0) {
            return res.json({ items: [] });
        }

        let blockedUserIds = [];
        if (req.user._id) {
            blockedUserIds = await getBlockedUserIdsFor(req.user._id);
        }
        const blockedSet = new Set(blockedUserIds.map(String));

        const oids = savedIds
            .map((id) => toObjectId(id))
            .filter(Boolean);
        const posts = await Post.find({ _id: { $in: oids } }).lean();
        const byId = new Map(posts.map((p) => [String(p._id), p]));

        let items = savedIds
            .map((id) => byId.get(id))
            .filter(Boolean)
            .filter((p) => !blockedSet.has(String(p.userId)))
            .filter((p) => !isMarketingPost(p))
            .map((p) => ({ ...p, savedByMe: true }));

        if (req.user.role === 'freelancer') {
            const myId = String(req.user._id);
            const candidateIds = new Set();
            for (const p of items) {
                if (p.userRole === 'freelancer' && String(p.userId) !== myId) {
                    candidateIds.add(String(p.userId));
                }
            }
            let followSet = new Set();
            if (candidateIds.size > 0) {
                const followOids = [...candidateIds].map((id) => new mongoose.Types.ObjectId(id));
                const edges = await Follow.find({
                    followerId: req.user._id,
                    followingId: { $in: followOids },
                })
                    .select('followingId')
                    .lean();
                followSet = new Set(edges.map((e) => String(e.followingId)));
            }
            items = items.map((p) => ({
                ...p,
                isFollowingAuthor:
                    p.userRole === 'freelancer' &&
                    String(p.userId) !== myId &&
                    followSet.has(String(p.userId)),
            }));
        }

        res.json({ items });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─────────────────────────────────────────────
// GET /api/posts/user/:userId  — Posts by user (Public)
// ─────────────────────────────────────────────
router.get('/user/:userId', optionalAuth, async (req, res) => {
    try {
        if (req.user?._id) {
            const blocked = await hasBlockingRelationship(req.user._id, req.params.userId);
            if (blocked) return res.json([]);
        }
        const posts = await Post.find({
            userId: req.params.userId,
            type: { $ne: 'marketing' },
        }).sort({ createdAt: -1 });
        res.json(posts);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─────────────────────────────────────────────
// POST /api/posts  — Create post (Protected)
// ─────────────────────────────────────────────
router.post('/', protect, async (req, res) => {
    if (req.body.type === 'marketing') {
        return res.status(403).json({ message: 'Marketing posts can only be created by admins.' });
    }
    const post = new Post({
        userId: req.user._id,
        userName: req.user.name,
        userAvatar: req.user.profilePic || req.user.avatar,
        userRole: req.user.role,
        type: req.body.type || 'social',
        imageUrl: req.body.imageUrl,
        caption: req.body.caption,
        tags: req.body.tags || []
    });

    try {
        const newPost = await post.save();
        notifyFollowersOnNewPost({ author: req.user, post: newPost }).catch(() => {});
        res.status(201).json(newPost);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// ─────────────────────────────────────────────
// POST /api/posts/:id/like  — Toggle like (Protected)
// ─────────────────────────────────────────────
router.post('/:id/like', protect, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ message: 'Post not found' });
        if (isMarketingPost(post)) {
            return res.status(400).json({ message: 'Likes are not available on marketing posts.' });
        }

        const userId = req.user._id;
        const alreadyLiked = post.likes.some(id => id.toString() === userId.toString());

        if (alreadyLiked) {
            post.likes = post.likes.filter(id => id.toString() !== userId.toString());
        } else {
            post.likes.push(userId);
            notifyPostLike({ post, actor: req.user }).catch(() => {});
        }

        await post.save();
        res.json({ likes: post.likes, likesCount: post.likes.length, likedByMe: !alreadyLiked });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─────────────────────────────────────────────
// GET /api/posts/:id/comments  — Get comments (Public)
// ─────────────────────────────────────────────
router.get('/:id/comments', optionalAuth, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id).select('comments userId');
        if (!post) return res.status(404).json({ message: 'Post not found' });

        // Hide comments and replies from people the viewer blocked or who blocked them
        const blocked = req.user?._id ? new Set(await getBlockedUserIdsFor(req.user._id)) : new Set();
        const comments = blocked.size
            ? post.comments
                .filter((c) => !blocked.has(String(c.userId)))
                .map((c) => {
                    const plain = c.toObject();
                    plain.replies = (plain.replies || []).filter((r) => !blocked.has(String(r.userId)));
                    return plain;
                })
            : post.comments;

        res.json({ comments, postOwnerId: post.userId });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─────────────────────────────────────────────
// POST /api/posts/:id/comments  — Add comment (Protected)
// ─────────────────────────────────────────────
router.post('/:id/comments', protect, async (req, res) => {
    try {
        const { text } = req.body;
        if (!text || !text.trim()) return res.status(400).json({ message: 'Comment text required' });

        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ message: 'Post not found' });
        if (isMarketingPost(post)) {
            return res.status(400).json({ message: 'Comments are not available on marketing posts.' });
        }
        const blocked = await hasBlockingRelationship(req.user._id, post.userId);
        if (blocked) return res.status(403).json({ message: 'You cannot interact with this post' });

        const newComment = {
            userId: req.user._id,
            userName: req.user.name,
            userAvatar: req.user.profilePic || req.user.avatar,
            text: text.trim(),
            likes: [],
            replies: []
        };

        post.comments.push(newComment);
        await post.save();

        const savedComment = post.comments[post.comments.length - 1];
        notifyPostComment({ post, actor: req.user, commentText: text.trim() }).catch(() => {});
        res.status(201).json(savedComment);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─────────────────────────────────────────────
// POST /api/posts/:id/comments/:commentId/reply  — Reply to comment (Protected)
// ─────────────────────────────────────────────
router.post('/:id/comments/:commentId/reply', protect, async (req, res) => {
    try {
        const { text } = req.body;
        if (!text || !text.trim()) return res.status(400).json({ message: 'Reply text required' });

        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ message: 'Post not found' });
        if (isMarketingPost(post)) {
            return res.status(400).json({ message: 'Comments are not available on marketing posts.' });
        }
        const blocked = await hasBlockingRelationship(req.user._id, post.userId);
        if (blocked) return res.status(403).json({ message: 'You cannot interact with this post' });

        const comment = post.comments.id(req.params.commentId);
        if (!comment) return res.status(404).json({ message: 'Comment not found' });

        const newReply = {
            userId: req.user._id,
            userName: req.user.name,
            userAvatar: req.user.profilePic || req.user.avatar,
            text: text.trim()
        };

        comment.replies.push(newReply);
        await post.save();

        const savedReply = comment.replies[comment.replies.length - 1];
        notifyCommentReply({ post, comment, actor: req.user, replyText: text.trim() }).catch(() => {});
        res.status(201).json(savedReply);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});


// ─────────────────────────────────────────────
// DELETE /api/posts/:id  — Delete post (Protected: Owner or Admin)
// ─────────────────────────────────────────────
router.delete('/:id', protect, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ message: 'Post not found' });

        // Only owner or admin can delete
        if (post.userId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Not authorized to delete this post' });
        }

        await Post.findByIdAndDelete(req.params.id);
        res.json({ message: 'Post deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});


// ─────────────────────────────────────────────
// DELETE /api/posts/:id/comments/:commentId[/replies/:replyId]
// The comment's author or the post's owner can remove it.
// ─────────────────────────────────────────────
async function deleteCommentOrReply(req, res) {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ message: 'Post not found' });
        const comment = post.comments.id(req.params.commentId);
        if (!comment) return res.status(404).json({ message: 'Comment not found' });

        const me = String(req.user._id);
        const isPostOwner = String(post.userId) === me || req.user.role === 'admin';
        const target = req.params.replyId ? comment.replies.id(req.params.replyId) : comment;
        if (!target) return res.status(404).json({ message: 'Reply not found' });
        if (String(target.userId) !== me && !isPostOwner) {
            return res.status(403).json({ message: 'Not authorized to delete this comment' });
        }

        target.deleteOne();
        await post.save();
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
}

router.delete('/:id/comments/:commentId', protect, deleteCommentOrReply);
router.delete('/:id/comments/:commentId/replies/:replyId', protect, deleteCommentOrReply);

module.exports = router;
