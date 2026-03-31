const express = require('express');
const { exchangeAuthorizationCode } = require('../oauthService');

const router = express.Router();

/**
 * POST /api/oauth/exchange
 * Body: { "code": "<authorization_code_from_LinkedIn_redirect>" }
 * Returns LinkedIn token payload (access_token, expires_in, refresh_token, etc.).
 * Copy access_token into LINKEDIN_ACCESS_TOKEN in .env for posting.
 */
router.post('/exchange', express.json(), async (req, res) => {
  try {
    const { code } = req.body;
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ success: false, error: 'code is required' });
    }

    const data = await exchangeAuthorizationCode(code);
    res.json({
      success: true,
      ...data,
      _hint: 'Put access_token into LINKEDIN_ACCESS_TOKEN in .env for POST /api/post',
    });
  } catch (err) {
    const status = err.response?.status || err.statusCode || 500;
    const message =
      err.response?.data?.error_description ||
      err.response?.data?.error ||
      err.message;
    console.error('OAuth exchange error:', err.response?.data || err.message);
    res.status(status).json({ success: false, error: message });
  }
});

module.exports = router;
