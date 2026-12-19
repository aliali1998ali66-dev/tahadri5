const express = require('express');
const path = require('path');

const onesignalCountHandler = require('./api/onesignal-count');
const onesignalSendHandler = require('./api/onesignal-send');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API routes migrated from serverless functions
app.all('/api/onesignal-count', (req, res) => onesignalCountHandler(req, res));
app.all('/api/onesignal-send', (req, res) => onesignalSendHandler(req, res));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Serve generated image assets safely
app.use('/src/assets/images', express.static(path.join(__dirname, 'src/assets/images')));

// Serve only public static assets to avoid exposing server/config files
const staticFiles = new Set([
  'index.html',
  'manifest.json',
  'sw.js',
  'OneSignalSDKWorker.js',
  'icon-192.png',
  'icon-512.png'
]);

app.get('/:file', (req, res, next) => {
  const file = req.params.file;
  if (staticFiles.has(file)) {
    return res.sendFile(path.join(__dirname, file));
  }
  return next();
});

app.use((req, res) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return res.sendFile(path.join(__dirname, 'index.html'));
  }
  return res.status(404).send('Not found');
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
