const SpotifyStrategy = require('passport-spotify').Strategy;
const axios = require('axios');

module.exports = (passport) => {
  passport.use(new SpotifyStrategy({
    clientID: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
    callbackURL: process.env.SPOTIFY_CALLBACK_URL,
    scope: [
      'user-read-private',
      'user-read-email',
      'user-top-read',
      'user-read-recently-played',
      'user-library-read',
      'playlist-read-private'
    ]
  }, async (accessToken, refreshToken, profile, done) => {
    console.log('[Spotify Auth] accessToken:', accessToken ? accessToken.substring(0,20)+'...' : 'MISSING');
    // 직접 프로필 호출해서 에러 확인
    try {
      const r = await axios.get('https://api.spotify.com/v1/me', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      console.log('[Spotify Auth] /me status:', r.status, r.data.id);
    } catch(e) {
      console.error('[Spotify Auth] /me error:', e.response?.status, JSON.stringify(e.response?.data));
    }
    const user = {
      id: profile.id,
      name: profile.displayName,
      email: profile.emails?.[0]?.value,
      avatar: profile.photos?.[0]?.value || null,
      accessToken,
      refreshToken
    };
    return done(null, user);
  }));

  passport.serializeUser((user, done) => done(null, user));
  passport.deserializeUser((user, done) => done(null, user));
};
