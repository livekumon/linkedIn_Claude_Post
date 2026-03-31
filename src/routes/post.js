const express = require('express');
const multer = require('multer');
const { createPostWithOptionalImage } = require('../linkedInService');
const { getAccessToken } = require('../config');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = express.Router();

/**
 * POST /api/post
 * JSON body: { "text": "...", "imageBase64": "optional", "imageContentType": "image/png" }
 */
router.post('/post', express.json({ limit: '12mb' }), async (req, res) => {
  try {
    const accessToken = getAccessToken();
    const { text, imageBase64, imageContentType = 'image/png' } = req.body;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({
        success: false,
        error: 'text is required (non-empty string)',
      });
    }

    let imageBuffer = null;
    let contentType = imageContentType;

    if (imageBase64) {
      const raw = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      imageBuffer = Buffer.from(raw, 'base64');
      if (imageBuffer.length === 0) {
        return res.status(400).json({ success: false, error: 'Invalid imageBase64' });
      }
      if (!/^image\/(png|jpeg|jpg)$/i.test(contentType)) {
        contentType = 'image/png';
      }
    }

    const result = await createPostWithOptionalImage(
      accessToken,
      text.trim(),
      imageBuffer,
      contentType
    );

    res.status(201).json({ success: true, ...result });
  } catch (err) {
    const status = err.statusCode || (err.response?.status >= 400 ? err.response.status : 500);
    const message =
      err.response?.data?.message ||
      err.message ||
      'Failed to post to LinkedIn';

    console.error('POST /api/post error:', err.response?.data || err.message);
    res.status(status).json({ success: false, error: message });
  }
});

/**
 * POST /api/post/multipart
 * multipart: field "text" (string), optional file field "image"
 */
router.post('/post/multipart', upload.single('image'), async (req, res) => {
  try {
    const accessToken = getAccessToken();
    const text = req.body.text;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({
        success: false,
        error: 'text field is required',
      });
    }

    let imageBuffer = null;
    let contentType = 'image/png';

    if (req.file) {
      imageBuffer = req.file.buffer;
      contentType = req.file.mimetype || 'image/jpeg';
      if (!/^image\/(png|jpeg|jpg)$/i.test(contentType)) {
        return res.status(400).json({
          success: false,
          error: 'Image must be image/png or image/jpeg',
        });
      }
    }

    const result = await createPostWithOptionalImage(
      accessToken,
      text.trim(),
      imageBuffer,
      contentType
    );

    res.status(201).json({ success: true, ...result });
  } catch (err) {
    const status = err.statusCode || (err.response?.status >= 400 ? err.response.status : 500);
    const message =
      err.response?.data?.message ||
      err.message ||
      'Failed to post to LinkedIn';

    console.error('POST /api/post/multipart error:', err.response?.data || err.message);
    res.status(status).json({ success: false, error: message });
  }
});

module.exports = router;
