require('dotenv').config();
const express = require('express');
const path = require('path');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3020;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

app.use('/api', apiRoutes);

app.get('/', (req, res) => {
  res.render('index', { error: req.query.error || null });
});

app.get('/dashboard', (req, res) => {
  if (!req.query.user) return res.redirect('/');
  res.render('dashboard');
});

app.listen(PORT, () => {
  console.log(`🎵 Music Service running on port ${PORT}`);
});
