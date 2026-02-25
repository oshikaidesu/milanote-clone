const express = require('express');

const router = express.Router();

const isYouTube = (url) => /youtube\.com|youtu\.be/i.test(url);

/** YouTube: URL から動画IDを抽出してサムネイルを直接生成（API不要） */
function fetchYouTubeOgp(url) {
  let videoId = null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      videoId = u.pathname.slice(1).split('/')[0];
    } else {
      videoId = u.searchParams.get('v');
    }
  } catch {}
  if (!videoId) throw new Error('YouTube video ID not found');
  return {
    title: null,
    description: null,
    image: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
    url: url,
  };
}

/** その他: Microlink API（無料枠あり・APIキー不要） */
async function fetchMicrolinkOgp(url) {
  const res = await fetch(`https://api.microlink.io?url=${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error('Microlink failed');
  const json = await res.json();
  if (json.status !== 'success') throw new Error(json.message || 'Microlink error');
  const d = json.data;
  return {
    title: d.title ?? null,
    description: d.description ?? null,
    image: d.image?.url ?? null,
    url: d.url ?? url,
  };
}

/** URL から OGP メタデータを取得 */
router.get('/', async (req, res) => {
  const url = req.query.url;
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ message: 'url is required' });
  }

  try {
    new URL(url);
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return res.status(400).json({ message: 'Invalid protocol' });
    }
  } catch {
    return res.status(400).json({ message: 'Invalid URL' });
  }

  try {
    const data = isYouTube(url) ? await fetchYouTubeOgp(url) : await fetchMicrolinkOgp(url);
    res.json(data);
  } catch (err) {
    res.status(502).json({ message: err.message || 'Failed to fetch URL' });
  }
});

module.exports = router;
