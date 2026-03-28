const express = require('express');
const axios = require('axios');
const router = express.Router();

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const CALLBACK_URL = process.env.SPOTIFY_CALLBACK_URL;
const SCOPES = [
  'user-read-private', 'user-read-email',
  'user-top-read', 'user-read-recently-played',
  'user-library-read', 'playlist-read-private'
].join(' ');

router.get('/spotify', (req, res) => {
  const state = Math.random().toString(36).substring(2);
  req.session.oauthState = state;
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    scope: SCOPES,
    redirect_uri: CALLBACK_URL,
    state
  });
  res.redirect(`https://accounts.spotify.com/authorize?${params}`);
});

router.get('/spotify/callback', async (req, res) => {
  const { code, state, error } = req.query;

  if (error) return res.redirect('/?error=' + error);

  try {
    // 토큰 교환
    const tokenRes = await axios.post('https://accounts.spotify.com/api/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: CALLBACK_URL,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const { access_token, refresh_token } = tokenRes.data;

    // 프로필 가져오기
    const profileRes = await axios.get('https://api.spotify.com/v1/me', {
      headers: { Authorization: `Bearer ${access_token}` }
    });

    const profile = profileRes.data;
    req.session.user = {
      id: profile.id,
      name: profile.display_name || profile.id,
      email: profile.email,
      avatar: profile.images?.[0]?.url || null,
      accessToken: access_token,
      refreshToken: refresh_token
    };

    await new Promise((resolve, reject) => req.session.save(e => e ? reject(e) : resolve()));
    console.log('[Auth] 로그인 성공:', profile.id, profile.display_name);
    res.redirect('/dashboard');
  } catch (e) {
    console.error('[Auth] 콜백 에러:', e.response?.status, JSON.stringify(e.response?.data), e.message);
    res.redirect('/?error=auth_failed');
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

module.exports = router;
