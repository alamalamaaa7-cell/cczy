
const socket = io();
let selectedPlatform = 'tiktok';
let currentUser = null;

document.getElementById('theme-select').addEventListener('change', e => document.documentElement.setAttribute('data-theme', e.target.value));
document.getElementById('toggle-chat-btn').addEventListener('click', () => document.getElementById('chat-sidebar').classList.toggle('hidden'));
document.getElementById('close-chat-btn').addEventListener('click', () => document.getElementById('chat-sidebar').classList.add('hidden'));
document.getElementById('open-auth-modal').addEventListener('click', () => document.getElementById('auth-modal').classList.remove('hidden'));
document.getElementById('close-auth-modal').addEventListener('click', () => document.getElementById('auth-modal').classList.add('hidden'));

document.querySelectorAll('.platform-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.platform-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedPlatform = btn.dataset.platform;
  });
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const u = document.getElementById('login-username').value;
  const p = document.getElementById('login-password').value;
  const res = await fetch('/api/login', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({username: u, password: p}) });
  const data = await res.json();
  if(data.success) {
    currentUser = {username: data.username, role: data.role};
    document.getElementById('auth-modal').classList.add('hidden');
    if(currentUser.role === 'admin') document.getElementById('admin-panel').classList.remove('hidden');
  } else alert(data.error);
});

document.getElementById('download-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = document.getElementById('url-input').value;
  const resBox = document.getElementById('result-box');
  const resContent = document.getElementById('result-content');
  resBox.classList.remove('hidden');
  resContent.innerHTML = `Memproses...`;

  try {
    const res = await fetch('/api/download', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({platform: selectedPlatform, url, resolution: '1080p', username: currentUser ? currentUser.username : 'Guest'})
    });
    const result = await res.json();
    if(result.success) {
      const link = result.data.result || result.data.url || '#';
      resContent.innerHTML = `<h3 style="color:#22c55e;">Sukses!</h3><a href="${link}" target="_blank" class="btn-primary" style="display:inline-block; margin-top:10px; text-decoration:none;">Download Media</a>`;
    } else {
      resContent.innerHTML = `<p style="color:#ef4444;">Error: ${result.error}</p>`;
    }
  } catch(err) { resContent.innerHTML = `<p style="color:#ef4444;">Server Error.</p>`; }
});

socket.on('new_activity_log', log => {
  const c = document.getElementById('console-logs');
  c.innerHTML = `<div class="log-line ${log.status}">[${log.timestamp}] ${log.username}: ${log.platform} -> ${log.url} [${log.status}]</div>` + c.innerHTML;
});

socket.on('stats_update', s => {
  document.getElementById('stat-total').innerText = s.total;
  document.getElementById('stat-success').innerText = s.success;
  document.getElementById('stat-failed').innerText = s.failed;
});

document.getElementById('send-chat-btn').addEventListener('click', () => {
  const msg = document.getElementById('chat-input').value;
  if(msg) { socket.emit('send_chat', {username: currentUser?currentUser.username:'Guest', message: msg}); document.getElementById('chat-input').value = ''; }
});

socket.on('receive_chat', data => {
  document.getElementById('chat-messages').innerHTML += `<div style="margin-bottom:5px;"><b>${data.username}:</b> ${data.message}</div>`;
});

document.getElementById('send-broadcast-btn').addEventListener('click', () => {
  const msg = document.getElementById('broadcast-input').value;
  if(msg && currentUser && currentUser.role === 'admin') socket.emit('admin_broadcast', {role: 'admin', message: msg});
});

socket.on('global_notification', data => {
  document.getElementById('broadcast-msg').innerText = data.message;
  document.getElementById('broadcast-banner').classList.remove('hidden');
});
