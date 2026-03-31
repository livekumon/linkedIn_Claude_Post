const axios = require('axios');

/**
 * Exchange authorization code for access token (uses .env LinkedIn app settings).
 */
async function exchangeAuthorizationCode(code) {
  const clientId = process.env.LINKEDIN_CLIENT_ID?.trim();
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET?.trim();
  const redirectUri = process.env.LINKEDIN_REDIRECT_URI?.trim();

  if (!clientId || !clientSecret || !redirectUri) {
    const err = new Error(
      'LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET, and LINKEDIN_REDIRECT_URI must be set'
    );
    err.statusCode = 500;
    throw err;
  }

  const params = new URLSearchParams();
  params.append('grant_type', 'authorization_code');
  params.append('code', code.trim());
  params.append('redirect_uri', redirectUri);
  params.append('client_id', clientId);
  params.append('client_secret', clientSecret);

  const { data } = await axios.post(
    'https://www.linkedin.com/oauth/v2/accessToken',
    params.toString(),
    {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }
  );

  return data;
}

module.exports = { exchangeAuthorizationCode };
