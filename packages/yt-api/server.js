const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const validator = require('validator');
const ytSearch = require('yt-search');
const YTMusic = require('ytmusic-api');
const ytmusic = new YTMusic();

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi-l3.onrender.com',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.yt'
];

async function fetchWithTimeout(url, timeout = 15000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (e) {
    clearTimeout(id);
    throw e;
  }
}

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

const RATE_LIMIT = {
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  api: parseInt(process.env.RATE_LIMIT_API) || 100,
  youtubeWindow: parseInt(process.env.RATE_LIMIT_YOUTUBE_WINDOW_MS) || 60 * 1000,
  youtube: parseInt(process.env.RATE_LIMIT_YOUTUBE) || 30,
  stream: parseInt(process.env.RATE_LIMIT_STREAM) || 20
};

const apiLimiter = rateLimit({
  windowMs: RATE_LIMIT.windowMs,
  max: RATE_LIMIT.api,
  message: { error: 'Too many requests, please try again later' }
});
const youtubeLimiter = rateLimit({
  windowMs: RATE_LIMIT.youtubeWindow,
  max: RATE_LIMIT.youtube,
  message: { error: 'Too many YouTube requests, please slow down' }
});
const streamLimiter = rateLimit({
  windowMs: RATE_LIMIT.youtubeWindow,
  max: RATE_LIMIT.stream,
  message: { error: 'Too many stream requests, please slow down' }
});

app.use('/api/', apiLimiter);
app.use('/api/youtube/search', youtubeLimiter);
app.use('/api/youtube/music-search', youtubeLimiter);
app.use('/api/youtube/stream', streamLimiter);

app.get('/api/youtube/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? validator.trim(req.query.q).slice(0, 200) : '';

  if (!q) {
    return res.status(400).json({ error: 'Search query required' });
  }

  try {

    const searchResults = await ytSearch(q);

    if (!searchResults || !searchResults.videos || searchResults.videos.length === 0) {
      return res.json({ videos: [] });
    }

    const videos = searchResults.videos.slice(0, 10).map(v => ({
      id: v.videoId,
      title: v.title || 'Unknown',
      author: v.author?.name || 'Unknown',
      length: v.duration?.timestamp || v.timestamp || '',
      thumbnail: v.thumbnail || ''
    }));

    res.json({ videos });
  } catch (error) {
    console.error('YouTube search error:', error.message);
    res.status(500).json({ error: 'Failed to search YouTube' });
  }
});

app.get('/api/youtube/music-search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? validator.trim(req.query.q).slice(0, 200) : '';

  if (!q) {
    return res.status(400).json({ error: 'Search query required' });
  }

  try {

    const searchResults = await ytmusic.searchSongs(q);

    if (!searchResults || searchResults.length === 0) {
      return res.json({ videos: [] });
    }

    const videos = searchResults.slice(0, 10).map(v => ({
      id: v.videoId,
      title: v.name || v.title || 'Unknown',
      author: (v.artists && v.artists.length > 0) ? v.artists.map(a => a.name).join(', ') : 'Unknown',
      length: typeof v.duration === 'number' ? new Date(v.duration).toISOString().substr(14, 5) : '',
      thumbnail: v.thumbnails && v.thumbnails.length > 0 ? v.thumbnails[v.thumbnails.length - 1].url : ''
    }));

    res.json({ videos });
  } catch (error) {
    console.error('YouTube Music search error:', error.message);
    res.status(500).json({ error: 'Failed to search YouTube Music' });
  }
});

app.get('/api/youtube/stream', async (req, res) => {
  const videoId = typeof req.query.videoId === 'string' ? validator.trim(req.query.videoId).slice(0, 100) : '';

  if (!videoId) {
    return res.status(400).json({ error: 'Video ID required' });
  }

  try {

    let videoIdentifier = videoId;
    if (videoId.includes('youtube.com') || videoId.includes('youtu.be')) {
      const urlObj = new URL(videoId);
      videoIdentifier = urlObj.searchParams.get('v') || urlObj.pathname.slice(1);
    }

    let data = null;
    let lastError = null;

    for (const instance of PIPED_INSTANCES) {
      try {
        const pipedResponse = await fetchWithTimeout(`${instance}/streams/${videoIdentifier}`, 15000);

        if (pipedResponse.ok) {
          data = await pipedResponse.json();
          break;
        } else {
          lastError = `Status: ${pipedResponse.status}`;
        }
      } catch (instanceError) {
        lastError = instanceError.message;
      }
    }

    if (!data) {
      return res.status(502).json({ error: 'Failed to get stream from YouTube' });
    }

    if (!data.audioStreams || data.audioStreams.length === 0) {
      return res.status(404).json({ error: 'No audio stream available' });
    }

    const audioStreams = data.audioStreams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    const bestAudio = audioStreams[0];


    res.json({
      url: bestAudio.url,
      title: data.title || 'Unknown',
      author: data.uploader || 'Unknown',
      thumbnail: data.thumbnailUrl || ''
    });
  } catch (error) {
    console.error('YouTube stream error:', error.message);
    res.status(500).json({ error: 'Failed to get stream URL' });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'yt-api' });
});

async function start() {
  try {
    await ytmusic.initialize();
    console.log('YTMusic API initialized');
  } catch (error) {
    console.error('Failed to initialize YTMusic:', error);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YT-API Server running on port ${PORT}`);
    console.log(`Health: http://0.0.0.0:${PORT}/health`);
  });
}

start();
