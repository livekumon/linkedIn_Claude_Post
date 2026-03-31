/**
 * Env used by this service (loaded after dotenv in server.js).
 */
function getAccessToken() {
  const token = process.env.LINKEDIN_ACCESS_TOKEN?.trim();
  if (!token) {
    const err = new Error('LINKEDIN_ACCESS_TOKEN is not set in environment');
    err.statusCode = 500;
    throw err;
  }
  return token;
}

/** Person id (sub) from LINKEDIN_PERSON_URN=urn:li:person:{id} or raw id */
function getPersonIdFromEnv() {
  const urn = process.env.LINKEDIN_PERSON_URN?.trim();
  if (!urn) return null;
  if (urn.startsWith('urn:li:person:')) {
    return urn.replace(/^urn:li:person:/, '');
  }
  return urn;
}

module.exports = { getAccessToken, getPersonIdFromEnv };
