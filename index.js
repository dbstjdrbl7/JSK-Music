require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const path = require('path');
const authRoutes = require('./routes/auth');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3020;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set('trust proxy', 1);

app.use(session({
  store: new SQLiteStore({ db: 'sessions.db', dir: __dirname, concurrentDB: true }),
  secret: process.env.SESSION_SECRET || 'music-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000
  }
}));

app.use('/auth', authRoutes);

// 세션 유저 주입
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

app.use('/api', apiRoutes);

app.get('/', (req, res) => {
  const error = req.query.error || null;
  res.render('index', { user: req.session.user || null, error });
});

app.get('/callback', (req, res) => {
  res.render('callback');
});

app.get('/dashboard', (req, res) => {
  res.render('dashboard');
});

app.listen(PORT, () => {
  console.log(`🎵 Music Service running on port ${PORT}`);
});
