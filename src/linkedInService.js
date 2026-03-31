const axios = require('axios');
const { getPersonIdFromEnv } = require('./config');

const LINKEDIN_MAX_CHARS = 3000;

/** Use LINKEDIN_PERSON_URN from .env when set; otherwise GET /v2/userinfo */
async function resolveLinkedInPersonId(accessToken) {
  const fromEnv = getPersonIdFromEnv();
  if (fromEnv) return fromEnv;
  const profileResponse = await axios.get('https://api.linkedin.com/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return profileResponse.data.sub;
}

const convertMarkdownToLinkedIn = (content) => {
  if (!content) return '';
  let text = content;

  if (text.includes('<') && text.includes('>')) {
    text = text
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n\n$1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n\n$1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n\n$1\n\n')
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '$1')
      .replace(/<b[^>]*>(.*?)<\/b>/gi, '$1')
      .replace(/<ul[^>]*>/gi, '\n')
      .replace(/<\/ul>/gi, '\n')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '• $1\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"');
  }

  const lines = text.split('\n');
  const processedLines = [];
  let inList = false;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const trimmedLine = line.trim();

    if (trimmedLine === '') {
      if (inList) inList = false;
      processedLines.push('');
      continue;
    }

    if (trimmedLine.match(/^#{1,6}\s+(.+)$/)) {
      if (inList) inList = false;
      processedLines.push(trimmedLine.replace(/^#{1,6}\s+/, ''));
      processedLines.push('');
      continue;
    }

    if (trimmedLine.match(/^\s*[-*+]\s+(.+)$/)) {
      inList = true;
      processedLines.push(`• ${trimmedLine.replace(/^\s*[-*+]\s+/, '')}`);
      continue;
    }

    if (trimmedLine.match(/^\s*\d+\.\s+(.+)$/)) {
      inList = true;
      processedLines.push(`• ${trimmedLine.replace(/^\s*\d+\.\s+/, '')}`);
      continue;
    }

    if (inList) {
      inList = false;
      processedLines.push('');
    }

    line = line.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1').replace(/`(.*?)`/g, '$1');
    processedLines.push(line);
  }

  text = processedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return text;
};

const truncateForLinkedIn = (linkedInContent) => {
  if (linkedInContent.length <= LINKEDIN_MAX_CHARS) return linkedInContent;
  const truncated = linkedInContent.substring(0, LINKEDIN_MAX_CHARS - 50);
  const lastBreak = Math.max(
    truncated.lastIndexOf('.'),
    truncated.lastIndexOf('!'),
    truncated.lastIndexOf('?'),
    truncated.lastIndexOf('\n\n')
  );
  if (lastBreak > LINKEDIN_MAX_CHARS - 200) {
    return truncated.substring(0, lastBreak + 1);
  }
  return linkedInContent.substring(0, LINKEDIN_MAX_CHARS - 10) + '...';
};

async function getLinkedInUserId(accessToken) {
  return resolveLinkedInPersonId(accessToken);
}

async function registerImageUpload(accessToken) {
  const linkedInUserId = await resolveLinkedInPersonId(accessToken);

  const registerResponse = await axios.post(
    'https://api.linkedin.com/v2/assets?action=registerUpload',
    {
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
        owner: `urn:li:person:${linkedInUserId}`,
        serviceRelationships: [
          {
            relationshipType: 'OWNER',
            identifier: 'urn:li:userGeneratedContent',
          },
        ],
      },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
    }
  );

  const uploadUrl =
    registerResponse.data.value.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest']
      .uploadUrl;
  const asset = registerResponse.data.value.asset;
  return { uploadUrl, asset, linkedInUserId };
}

async function uploadImageToLinkedIn(uploadUrl, imageBuffer, contentType) {
  let buf = imageBuffer;
  if (!Buffer.isBuffer(buf)) buf = Buffer.from(buf);

  const response = await axios.put(uploadUrl, buf, {
    headers: { 'Content-Type': contentType },
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    timeout: 60000,
    validateStatus: (status) => status < 500,
    httpAgent: false,
    httpsAgent: false,
  });

  if (response.status >= 400) {
    throw new Error(`LinkedIn image upload failed: ${response.status} ${JSON.stringify(response.data)}`);
  }
}

async function postToLinkedIn(accessToken, content, imageAssetURN = null) {
  const linkedInUserId = await resolveLinkedInPersonId(accessToken);
  let linkedInContent = convertMarkdownToLinkedIn(content);
  linkedInContent = truncateForLinkedIn(linkedInContent);

  const shareContent = {
    shareCommentary: { text: linkedInContent },
    shareMediaCategory: imageAssetURN ? 'IMAGE' : 'NONE',
  };

  if (imageAssetURN) {
    shareContent.media = [
      {
        status: 'READY',
        description: { text: linkedInContent.substring(0, 200) },
        media: imageAssetURN,
        title: { text: 'Shared Image' },
      },
    ];
  }

  const postData = {
    author: `urn:li:person:${linkedInUserId}`,
    lifecycleState: 'PUBLISHED',
    specificContent: {
      'com.linkedin.ugc.ShareContent': shareContent,
    },
    visibility: {
      'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
    },
  };

  const response = await axios.post('https://api.linkedin.com/v2/ugcPosts', postData, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
  });

  return {
    success: true,
    postId: response.data.id,
    message: 'Posted to LinkedIn successfully',
  };
}

/**
 * Full flow: optional image buffer → register → upload → post text
 */
async function createPostWithOptionalImage(accessToken, text, imageBuffer = null, imageContentType = 'image/png') {
  let imageAssetURN = null;

  if (imageBuffer && imageBuffer.length > 0) {
    const { uploadUrl, asset } = await registerImageUpload(accessToken);
    await uploadImageToLinkedIn(uploadUrl, imageBuffer, imageContentType);
    imageAssetURN = asset;
  }

  return postToLinkedIn(accessToken, text, imageAssetURN);
}

module.exports = {
  convertMarkdownToLinkedIn,
  registerImageUpload,
  uploadImageToLinkedIn,
  postToLinkedIn,
  createPostWithOptionalImage,
  getLinkedInUserId,
  LINKEDIN_MAX_CHARS,
};
