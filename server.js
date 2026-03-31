require('dotenv').config();
const express = require('express');
const postRoutes = require('./src/routes/post');
const oauthRoutes = require('./src/routes/oauth');
const { apiAuth } = require('./src/middleware/apiAuth');

const app = express();
const PORT = process.env.PORT || 3010;

app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'linkedIn_Claude_Post', time: new Date().toISOString() });
});

app.use('/api', apiAuth, postRoutes);
app.use('/api/oauth', apiAuth, oauthRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ success: false, error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`linkedIn_Claude_Post listening on http://localhost:${PORT}`);
  console.log('Endpoints:');
  console.log(`  POST http://localhost:${PORT}/api/post  (JSON: text, optional imageBase64)`);
  console.log(`  POST http://localhost:${PORT}/api/post/multipart  (form: text + file image)`);
  console.log(`  POST http://localhost:${PORT}/api/oauth/exchange  (JSON: code — uses CLIENT_ID/SECRET/REDIRECT_URI)`);
  if (process.env.LINKEDIN_PERSON_URN) {
    console.log('Using LINKEDIN_PERSON_URN for author / image owner (skips /v2/userinfo when possible)');
  }
  if (process.env.LINKEDIN_POST_API_SECRET) {
    console.log('API auth: Bearer or X-API-Key required');
  } else {
    console.log('Warning: LINKEDIN_POST_API_SECRET not set — /api is open on this host');
  }
  if (!process.env.LINKEDIN_ACCESS_TOKEN) {
    console.log('Warning: LINKEDIN_ACCESS_TOKEN not set — posts will fail until you add it');
  }
});
