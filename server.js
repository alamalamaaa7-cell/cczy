const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const axios = require('axios');
const path = require('path');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-Memory Database / Store
const users = {
  'lamzy': { username: 'lamzy', password: 'adminzyy969', role: 'admin' }
};

const stats = { total: 0, success: 0, failed: 0 };
const activityLogs = [];

function addLog(username, platform, url, status, message) {
  const logItem = {
    id: Date.now(),
    timestamp: new Date().toLocaleTimeString('id-ID'),
    username,
    platform: platform.toUpperCase(),
    url: url.length > 30 ? url.substring(0, 30) + '...' : url,
    status, // 'SUCCESS' | 'FAILED' | 'PENDING'
    message
  };
  activityLogs.unshift(logItem);
  if (activityLogs.length > 50) activityLogs.pop(); // Keep last 50 logs
  
  io.emit('new_activity_log', logItem);
  io.emit('stats_update', stats);
  return logItem;
}

// API Endpoints Mapping
const API_ENDPOINTS = {
  tiktok: 'https://api.ikyyxd.my.id/download/tiktokv3?url=',
  instagram: 'https://api.ikyyxd.my.id/download/igv2?url=',
  youtube: 'https://api.ikyyxd.my.id/download/ytmp4?q=',
  capcut: 'https://api.ikyyxd.my.id/download/capcut?url=',
  facebook: 'https://api.ikyyxd.my.id/download/facebook?url=',
  spotify: 'https://api.ikyyxd.my.id/download/spotifydl?url=',
  terabox: 'https://api.ikyyxd.my.id/download/terabox?url='
};

// Auth APIs
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username & Password wajib diisi' });
  if (users[username]) return res.status(400).json({ error: 'Username sudah terdaftar' });
  
  users[username] = { username, password, role: 'user' };
  res.json({ success: true, message: 'Akun berhasil dibuat! Silakan login.' });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = users[username];
  if (!user || user.password !== password) {
    return res.status(401).json({ error: 'Username atau password salah!' });
  }
  res.json({ success: true, username: user.username, role: user.role });
});

// Download Proxy
app.post('/api/download', async (req, res) => {
  const { platform, url, resolution, username } = req.body;
  const userStr = username || 'Guest';

  if (!platform || !url) return res.status(400).json({ error: 'Platform dan URL wajib diisi' });

  const endpointBase = API_ENDPOINTS[platform.toLowerCase()];
  if (!endpointBase) return res.status(400).json({ error: 'Platform tidak didukung' });

  stats.total++;
  addLog(userStr, platform, url, 'PENDING', `Requesting (${resolution || '1080p'})...`);

  try {
    const targetUrl = endpointBase + encodeURIComponent(url);
    const response = await axios.get(targetUrl, { timeout: 15000 });
    
    // Perbaikan: Pastikan data API memiliki struktur yang bisa di-parse
    if (response.data && (response.data.status === true || response.data.result || response.data.url)) {
      stats.success++;
      addLog(userStr, platform, url, 'SUCCESS', 'Berhasil mengekstrak media link!');
      return res.json({ success: true, data: response.data });
    } else {
      throw new Error('API down atau mengembalikan format yang tidak valid.');
    }
  } catch (err) {
    stats.failed++;
    const errMsg = err.response ? `API Error HTTP ${err.response.status}` : (err.message || 'API Timeout/Down');
    addLog(userStr, platform, url, 'FAILED', errMsg);
    return res.status(500).json({ error: 'Gagal mengunduh media dari API penyedia: ' + errMsg });
  }
});

// Socket.io Connection
io.on('connection', (socket) => {
  socket.emit('init_data', { stats, activityLogs });

  socket.on('send_chat', (data) => {
    io.emit('receive_chat', {
      username: data.username || 'Anonymous',
      message: data.message,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    });
  });

  socket.on('admin_broadcast', (data) => {
    if (data.role === 'admin') {
      io.emit('global_notification', {
        title: '📢 PENGUMUMAN ADMIN',
        message: data.message,
        time: new Date().toLocaleTimeString('id-ID')
      });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`SnapLam Server running on port ${PORT}`));
