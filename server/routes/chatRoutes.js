/**
 * @deprecated Legacy MongoDB chat — mobile app uses Firebase Firestore.
 * These routes return 410 Gone. Kept mounted for API compatibility.
 */
const express = require('express');
const router = express.Router();

const gone = (_req, res) => {
    res.status(410).json({
        message: 'Chat has moved to Firebase. Update the app to the latest version.',
    });
};

router.get('/conversations', gone);
router.get('/conversations/:id/messages', gone);
router.post('/messages', gone);

module.exports = router;
