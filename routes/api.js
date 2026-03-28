const express = require('express');
const axios = require('axios');
const router = express.Router();

const API_KEY = process.env.LASTFM_API_KEY;
const BASE = 'https://ws.audioscrobbler.com/2.0/';

async function lastfm(method, params = {}) {
  const res = await axios.get(BASE, {
    params: { method, api_key: API_KEY, format: 'json', ...params }
  });
  if (res.data.error) throw new Error(res.data.message);
  return res.data;
}

// 유저 검증
router.get('/user/:username', async (req, res) => {
  try {
    const data = await lastfm('user.getinfo', { user: req.params.username });
    const u = data.user;
    res.json({
      name: u.name,
      realname: u.realname,
      image: u.image?.find(i => i.size === 'large')?.['#text'] || '',
      playcount: u.playcount,
      url: u.url
    });
  } catch(e) {
    res.status(404).json({ error: e.message });
  }
});

// 탑 트랙
router.get('/top-tracks/:username', async (req, res) => {
  try {
    const { period = '1month' } = req.query;
    const data = await lastfm('user.gettoptracks', {
      user: req.params.username, period, limit: 20
    });
    const tracks = data.toptracks.track.map((t, i) => ({
      rank: i + 1,
      name: t.name,
      artist: t.artist.name,
      playcount: t.playcount,
      url: t.url,
      image: t.image?.find(i => i.size === 'large')?.['#text'] || ''
    }));
    res.json({ tracks });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// 탑 아티스트
router.get('/top-artists/:username', async (req, res) => {
  try {
    const { period = '1month' } = req.query;
    const data = await lastfm('user.gettopartists', {
      user: req.params.username, period, limit: 12
    });
    const artists = data.topartists.artist.map((a, i) => ({
      rank: i + 1,
      name: a.name,
      playcount: a.playcount,
      url: a.url,
      image: a.image?.find(i => i.size === 'large')?.['#text'] || ''
    }));
    res.json({ artists });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// 최근 재생
router.get('/recent/:username', async (req, res) => {
  try {
    const data = await lastfm('user.getrecenttracks', {
      user: req.params.username, limit: 30
    });
    const tracks = data.recenttracks.track.map(t => ({
      name: t.name,
      artist: t.artist['#text'],
      album: t.album['#text'],
      url: t.url,
      image: t.image?.find(i => i.size === 'large')?.['#text'] || '',
      date: t.date?.['#text'] || '재생 중',
      nowPlaying: !!t['@attr']?.nowplaying
    }));
    res.json({ tracks });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// 탑 장르(태그)
router.get('/top-tags/:username', async (req, res) => {
  try {
    const data = await lastfm('user.getTopTags', { user: req.params.username, limit: 10 });
    const tags = data.toptags.tag.map(t => ({ name: t.name, count: t.count }));
    res.json({ tags });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// 추천 (탑 아티스트 기반 similar artists → 탑 트랙)
router.get('/recommendations/:username', async (req, res) => {
  try {
    // 탑 아티스트 3명 가져오기
    const topData = await lastfm('user.gettopartists', {
      user: req.params.username, period: '3month', limit: 3
    });
    const topArtists = topData.topartists.artist.map(a => a.name);

    // 비슷한 아티스트 각 5명씩
    const similarPromises = topArtists.map(artist =>
      lastfm('artist.getsimilar', { artist, limit: 5 })
        .then(d => d.similarartists.artist || [])
        .catch(() => [])
    );
    const similarResults = await Promise.all(similarPromises);
    const similarArtists = [...new Set(
      similarResults.flat().map(a => a.name).filter(n => !topArtists.includes(n))
    )].slice(0, 5);

    // 추천 아티스트별 탑 트랙
    const trackPromises = similarArtists.map(artist =>
      lastfm('artist.gettoptracks', { artist, limit: 4 })
        .then(d => (d.toptracks.track || []).map(t => ({
          name: t.name,
          artist: artist,
          url: t.url,
          image: t.image?.find(i => i.size === 'large')?.['#text'] || '',
          playcount: t.playcount
        })))
        .catch(() => [])
    );
    const trackResults = await Promise.all(trackPromises);
    const tracks = trackResults.flat().slice(0, 20);

    res.json({ tracks, basedOn: topArtists, similarArtists });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
