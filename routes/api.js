const express = require('express');
const axios = require('axios');
const router = express.Router();

const isAuth = (req, res, next) => {
  if (req.session?.user) return next();
  res.status(401).json({ error: 'Unauthorized' });
};

// Spotify API 호출 헬퍼
async function spotify(token, endpoint, params = {}) {
  const res = await axios.get(`https://api.spotify.com/v1${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
    params
  });
  return res.data;
}

// 최근 재생
router.get('/recent', isAuth, async (req, res) => {
  try {
    const data = await spotify(req.session.user.accessToken, '/me/player/recently-played', { limit: 30 });
    const tracks = data.items.map(i => ({
      id: i.track.id,
      name: i.track.name,
      artist: i.track.artists.map(a => a.name).join(', '),
      album: i.track.album.name,
      image: i.track.album.images[1]?.url,
      url: i.track.external_urls.spotify,
      preview: i.track.preview_url,
      playedAt: i.played_at
    }));
    res.json({ tracks });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 탑 트랙
router.get('/top-tracks', isAuth, async (req, res) => {
  try {
    const { range = 'medium_term' } = req.query; // short_term, medium_term, long_term
    const data = await spotify(req.session.user.accessToken, '/me/top/tracks', { limit: 20, time_range: range });
    const tracks = data.items.map(t => ({
      id: t.id,
      name: t.name,
      artist: t.artists.map(a => a.name).join(', '),
      album: t.album.name,
      image: t.album.images[1]?.url,
      url: t.external_urls.spotify,
      preview: t.preview_url,
      popularity: t.popularity
    }));
    res.json({ tracks });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 탑 아티스트
router.get('/top-artists', isAuth, async (req, res) => {
  try {
    const { range = 'medium_term' } = req.query;
    const data = await spotify(req.session.user.accessToken, '/me/top/artists', { limit: 10, time_range: range });
    const artists = data.items.map(a => ({
      id: a.id,
      name: a.name,
      genres: a.genres,
      image: a.images[1]?.url,
      url: a.external_urls.spotify,
      popularity: a.popularity
    }));
    res.json({ artists });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 추천곡 (탑 트랙/아티스트 기반 Spotify Recommendations)
router.get('/recommendations', isAuth, async (req, res) => {
  try {
    // 탑 트랙 5개를 시드로 사용
    const topData = await spotify(req.session.user.accessToken, '/me/top/tracks', { limit: 5, time_range: 'medium_term' });
    const seedTracks = topData.items.map(t => t.id).join(',');

    const recData = await spotify(req.session.user.accessToken, '/recommendations', {
      seed_tracks: seedTracks,
      limit: 20
    });

    const tracks = recData.tracks.map(t => ({
      id: t.id,
      name: t.name,
      artist: t.artists.map(a => a.name).join(', '),
      album: t.album.name,
      image: t.album.images[1]?.url,
      url: t.external_urls.spotify,
      preview: t.preview_url
    }));
    res.json({ tracks, seedTracks: topData.items.map(t => t.name) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 내 프로필 + 취향 요약
router.get('/profile', isAuth, async (req, res) => {
  try {
    const [topArtists, topTracks] = await Promise.all([
      spotify(req.session.user.accessToken, '/me/top/artists', { limit: 5, time_range: 'medium_term' }),
      spotify(req.session.user.accessToken, '/me/top/tracks', { limit: 5, time_range: 'medium_term' })
    ]);

    // 장르 집계
    const genreCount = {};
    topArtists.items.forEach(a => {
      a.genres.forEach(g => { genreCount[g] = (genreCount[g] || 0) + 1; });
    });
    const topGenres = Object.entries(genreCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([genre]) => genre);

    res.json({
      user: req.user,
      topGenres,
      topArtists: topArtists.items.map(a => a.name),
      topTracks: topTracks.items.map(t => ({ name: t.name, artist: t.artists[0].name }))
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
