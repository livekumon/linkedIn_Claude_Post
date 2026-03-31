/**
 * If LINKEDIN_POST_API_SECRET is set, require Authorization: Bearer <secret>
 * or X-API-Key: <secret>
 */
function apiAuth(req, res, next) {
  const secret = process.env.LINKEDIN_POST_API_SECRET;
  if (!secret) return next();

  const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  const apiKey = req.headers['x-api-key'];

  if (bearer === secret || apiKey === secret) {
    return next();
  }

  return res.status(401).json({
    success: false,
    error: 'Unauthorized',
    message: 'Provide Authorization: Bearer <LINKEDIN_POST_API_SECRET> or X-API-Key header',
  });
}

module.exports = { apiAuth };
