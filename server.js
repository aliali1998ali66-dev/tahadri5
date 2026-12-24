const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Serve generated image assets and attached public assets safely
app.use('/src/assets/images', express.static(path.join(__dirname, 'src/assets/images')));
app.use('/assets', express.static(path.join(__dirname, 'public/assets')));

// Serve only public static assets to avoid exposing server/config files
const staticFiles = new Set([
  'index.html',
  'manifest.json',
  'sw.js',
  'icon-192.png',
  'icon-512.png'
]);

function sendNoCacheFile(res, filePath) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  return res.sendFile(filePath);
}

app.get('/', (req, res) => {
  return sendNoCacheFile(res, path.join(__dirname, 'index.html'));
});

app.get('/:file', (req, res, next) => {
  const file = req.params.file;
  if (staticFiles.has(file)) {
    const filePath = path.join(__dirname, file);
    if (file === 'index.html' || file === 'sw.js') {
      return sendNoCacheFile(res, filePath);
    }
    return res.sendFile(filePath);
  }
  return next();
});

app.use((req, res) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return sendNoCacheFile(res, path.join(__dirname, 'index.html'));
  }
  return res.status(404).send('Not found');
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
