// Workspace — 메인 프로세스
// - 앱 화면(app/)을 127.0.0.1 로컬 서버로 띄움 (유튜브 임베드는 file:// 에서 동작하지 않음)
// - 전체 창 + 플로팅 창(투명 별도 창), 전역 단축키(보스 키)
// - 스포티파이: ① 로그인 없이 내 컴퓨터의 Spotify 앱 제어 (기본) ② 선택: Web API 계정 연결

const { app, BrowserWindow, ipcMain, globalShortcut, screen, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const config = require('./config');

app.setName(config.APP_NAME);
// 유튜브가 키보드 미디어 키를 가로채지 않게 → 미디어 키는 Spotify 앱으로 감
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');

const APP_DIR = path.join(__dirname, 'app');
const STATE_FILE = () => path.join(app.getPath('userData'), 'state.json');
const SPOTIFY_REDIRECT = 'http://127.0.0.1:8888/callback';
const SPOTIFY_SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private';
const FLOAT = { width: 480, height: 232, margin: 8 };
const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';

let win = null;
let floatWin = null;
let serverUrl = null;
let mode = 'full';
let hiddenByPanic = false;
let lastNow = null;

// ---------- 상태 저장 ----------
function readState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8')); } catch { return {}; }
}
function writeState(patch) {
  const next = { ...readState(), ...patch };
  fs.mkdirSync(path.dirname(STATE_FILE()), { recursive: true });
  fs.writeFileSync(STATE_FILE(), JSON.stringify(next, null, 2));
  return next;
}

// ---------- 로컬 정적 서버 ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const file = path.normalize(path.join(APP_DIR, rel));
      if (!file.startsWith(APP_DIR)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, buf) => {
        if (err) { res.writeHead(404); return res.end('not found'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(buf);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${srv.address().port}/`));
  });
}

// ---------- 창 ----------
const webPreferences = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false };

function createWindows() {
  const saved = readState().windowBounds;
  win = new BrowserWindow({
    width: saved?.width || 1240, height: saved?.height || 800, x: saved?.x, y: saved?.y,
    minWidth: 720, minHeight: 480,
    title: config.APP_NAME,
    backgroundColor: '#3f0e40',
    frame: isMac,
    titleBarStyle: isMac ? 'hiddenInset' : undefined,
    trafficLightPosition: { x: 12, y: 12 },
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences
  });
  win.loadURL(serverUrl);
  win.on('close', () => { writeState({ windowBounds: win.getBounds() }); });
  win.on('closed', () => { win = null; app.quit(); });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });

  floatWin = new BrowserWindow({
    width: FLOAT.width, height: FLOAT.height,
    frame: false, transparent: true, resizable: false, show: false,
    alwaysOnTop: true, skipTaskbar: true, hasShadow: false, fullscreenable: false,
    backgroundColor: '#00000000',
    title: config.APP_NAME,
    webPreferences
  });
  floatWin.setAlwaysOnTop(true, 'floating');
  floatWin.loadURL(serverUrl + 'mini.html');
}

function placeFloat() {
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  floatWin.setPosition(area.x + area.width - FLOAT.width - FLOAT.margin, area.y + area.height - FLOAT.height - FLOAT.margin);
}

function setMode(next) {
  if (!win || !floatWin || next === mode) return;
  mode = next;
  if (mode === 'mini') {
    if (!floatWin.__placed) { placeFloat(); floatWin.__placed = true; }
    win.hide();
    floatWin.showInactive();
  } else {
    floatWin.hide();
    win.show(); win.focus();
  }
  win.webContents.send('mode', mode);
}

// ---------- 스포티파이 ① 로컬 앱 제어 (로그인 필요 없음) ----------
const run = (cmd, args) => new Promise((resolve) => {
  execFile(cmd, args, { timeout: 4000, windowsHide: true }, (err, out) => resolve(err ? '' : String(out).trim()));
});

const MAC_STATE = `
if application "Spotify" is running then
  tell application "Spotify"
    set s to player state as string
    if s is "stopped" then return "stopped"
    set t to current track
    return s & linefeed & (name of t) & linefeed & (artist of t) & linefeed & (id of t) & linefeed & (artwork url of t) & linefeed & (player position as string) & linefeed & ((duration of t) as string)
  end tell
else
  return "off"
end if`;

const WIN_TITLE = "Get-Process Spotify -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle } | Select-Object -First 1 -ExpandProperty MainWindowTitle";
const WIN_KEY = (vk) => `$s='[DllImport("user32.dll")] public static extern void keybd_event(byte b, byte s, uint f, UIntPtr e);'; Add-Type -MemberDefinition $s -Name K -Namespace W; [W.K]::keybd_event(${vk},0,0,[UIntPtr]::Zero); [W.K]::keybd_event(${vk},0,2,[UIntPtr]::Zero)`;
const WIN_VK = { toggle: '0xB3', next: '0xB0', prev: '0xB1' };

async function spotifyLocalState() {
  if (isMac) {
    const out = await run('osascript', ['-e', MAC_STATE]);
    if (!out || out === 'off') return { running: false };
    if (out === 'stopped') return { running: true, playing: false };
    const [s, name, artist, uri, art, pos, dur] = out.split('\n');
    return {
      running: true, playing: s === 'playing', name, artist, uri, art,
      progress: Math.round(parseFloat(String(pos).replace(',', '.')) * 1000) || 0,
      duration: parseInt(dur, 10) || 0
    };
  }
  if (isWin) {
    const title = await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', WIN_TITLE]);
    if (!title) return { running: false };
    if (!title.includes(' - ')) return { running: true, playing: false }; // "Spotify Premium" = 일시정지 상태
    const i = title.indexOf(' - ');
    return { running: true, playing: true, artist: title.slice(0, i), name: title.slice(i + 3) };
  }
  return { running: false, unsupported: true };
}

async function spotifyLocalCmd(cmd, uri) {
  if (isMac) {
    const scripts = {
      toggle: 'tell application "Spotify" to playpause',
      next: 'tell application "Spotify" to next track',
      prev: 'tell application "Spotify" to previous track',
      pause: 'tell application "Spotify" to pause',
      play: uri ? `tell application "Spotify" to play track "${String(uri).replace(/"/g, '')}"` : 'tell application "Spotify" to play'
    };
    if (scripts[cmd]) await run('osascript', ['-e', scripts[cmd]]);
    return true;
  }
  if (isWin) {
    const key = cmd === 'pause' || cmd === 'play' ? 'toggle' : cmd;
    if (cmd === 'pause' && !(await spotifyLocalState()).playing) return true;
    if (cmd === 'play' && (await spotifyLocalState()).playing) return true;
    if (WIN_VK[key]) await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', WIN_KEY(WIN_VK[key])]);
    return true;
  }
  return false;
}

// ---------- 스포티파이 ② Web API 계정 연결 (선택) ----------
const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const spotifyClientId = () => config.SPOTIFY_CLIENT_ID || readState().customSpotifyClientId || '';

async function spotifyToken(params) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.error || 'token error');
  return data;
}
function saveTokens(t, clientId) {
  const prev = readState().spotify || {};
  writeState({ spotify: { clientId, accessToken: t.access_token, refreshToken: t.refresh_token || prev.refreshToken, expiresAt: Date.now() + (t.expires_in - 60) * 1000 } });
}
function spotifyLogin() {
  const clientId = spotifyClientId();
  if (!clientId) return Promise.reject(new Error('no_client_id'));
  return new Promise((resolve, reject) => {
    const verifier = b64url(crypto.randomBytes(64));
    const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
    const stateParam = b64url(crypto.randomBytes(16));
    const authUrl = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
      client_id: clientId, response_type: 'code', redirect_uri: SPOTIFY_REDIRECT,
      code_challenge_method: 'S256', code_challenge: challenge, scope: SPOTIFY_SCOPES, state: stateParam
    });
    const authWin = new BrowserWindow({ width: 480, height: 720, parent: win, modal: true, title: '로그인', autoHideMenuBar: true });
    let done = false;
    const handle = async (event, url) => {
      if (done || !url || !url.startsWith(SPOTIFY_REDIRECT)) return;
      done = true;
      if (event?.preventDefault) event.preventDefault();
      const u = new URL(url);
      authWin.destroy();
      if (u.searchParams.get('state') !== stateParam) return reject(new Error('state mismatch'));
      const code = u.searchParams.get('code');
      if (!code) return reject(new Error(u.searchParams.get('error') || 'login cancelled'));
      try {
        saveTokens(await spotifyToken({ grant_type: 'authorization_code', code, redirect_uri: SPOTIFY_REDIRECT, client_id: clientId, code_verifier: verifier }), clientId);
        resolve(true);
      } catch (e) { reject(e); }
    };
    authWin.webContents.on('will-redirect', handle);
    authWin.webContents.on('will-navigate', handle);
    authWin.webContents.on('did-fail-load', (e, _c, _d, url) => handle(null, url));
    authWin.on('closed', () => { if (!done) { done = true; reject(new Error('login cancelled')); } });
    authWin.loadURL(authUrl);
  });
}
async function spotifyAccess() {
  const s = readState().spotify;
  if (!s?.accessToken) throw new Error('not_connected');
  if (Date.now() < s.expiresAt) return s.accessToken;
  const t = await spotifyToken({ grant_type: 'refresh_token', refresh_token: s.refreshToken, client_id: s.clientId });
  saveTokens(t, s.clientId);
  return t.access_token;
}
async function spotifyCall({ method = 'GET', path: p, query, body }) {
  const url = 'https://api.spotify.com/v1' + p + (query ? '?' + new URLSearchParams(query) : '');
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${await spotifyAccess()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

// ---------- IPC ----------
ipcMain.handle('state:get', () => {
  const s = readState();
  return {
    app: s.app || null,
    spotifyConnected: !!s.spotify?.refreshToken,
    config: { appName: config.APP_NAME, hasYoutubeKey: !!config.YOUTUBE_API_KEY, hasSpotifyClient: !!spotifyClientId() },
    platform: process.platform
  };
});
ipcMain.handle('state:set', (_e, appState) => { writeState({ app: appState }); return true; });
// 창을 닫을 때 마지막 상태를 바로 저장 (동기)
ipcMain.on('state:setSync', (e, appState) => { try { writeState({ app: appState }); } catch { /* 무시 */ } e.returnValue = true; });
ipcMain.handle('mode:set', (_e, m) => { setMode(m); return mode; });
ipcMain.handle('win', (_e, action) => {
  if (!win) return;
  if (action === 'minimize') win.minimize();
  if (action === 'maximize') win.isMaximized() ? win.unmaximize() : win.maximize();
  if (action === 'close') win.close();
});
// 전체 창 → 플로팅 창으로 지금 재생 정보 전달
ipcMain.on('now:push', (_e, now) => { lastNow = now; floatWin?.webContents.send('now', now); });
ipcMain.handle('now:get', () => lastNow);
// 플로팅 창 버튼 → 전체 창의 재생 제어
ipcMain.on('control', (_e, cmd) => {
  if (cmd === 'expand') return setMode('full');
  if (cmd === 'close') { win?.webContents.send('hotkey', 'panic'); setMode('full'); win?.minimize(); return; }
  win?.webContents.send('hotkey', cmd);
});

ipcMain.handle('yt:oembed', async (_e, videoUrl) => {
  try {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(videoUrl));
    if (!r.ok) return null;
    const j = await r.json();
    return { title: j.title, author: j.author_name };
  } catch { return null; }
});
// Spotify 링크 제목·커버 (로그인 없이 쓰는 공개 oEmbed)
ipcMain.handle('sp:oembed', async (_e, url) => {
  try {
    const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(url));
    if (!r.ok) return null;
    const j = await r.json();
    return { title: j.title, thumbnail: j.thumbnail_url };
  } catch { return null; }
});
ipcMain.handle('yt:search', async (_e, q) => {
  if (!config.YOUTUBE_API_KEY) throw new Error('no_key');
  const r = await fetch('https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({ part: 'snippet', type: 'video', maxResults: '5', videoEmbeddable: 'true', q, key: config.YOUTUBE_API_KEY }));
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || 'search failed');
  return j.items.map((it) => ({ id: it.id.videoId, title: it.snippet.title, author: it.snippet.channelTitle }));
});
ipcMain.handle('spl:state', () => spotifyLocalState());
ipcMain.handle('spl:cmd', (_e, { cmd, uri }) => spotifyLocalCmd(cmd, uri));
ipcMain.handle('spotify:login', () => spotifyLogin());
ipcMain.handle('spotify:logout', () => { writeState({ spotify: null }); return true; });
ipcMain.handle('spotify:call', async (_e, req) => {
  try { return await spotifyCall(req); } catch (e) { return { status: 0, error: e.message }; }
});

// ---------- 시작 ----------
app.whenReady().then(async () => {
  serverUrl = await startServer();
  createWindows();

  // 보스 키
  globalShortcut.register('CommandOrControl+Shift+M', () => setMode(mode === 'mini' ? 'full' : 'mini'));
  globalShortcut.register('CommandOrControl+Shift+Space', () => win?.webContents.send('hotkey', 'toggle-play'));
  globalShortcut.register('CommandOrControl+Shift+H', () => {
    if (!win) return;
    if (hiddenByPanic) { hiddenByPanic = false; mode === 'mini' ? floatWin.showInactive() : win.show(); return; }
    win.webContents.send('hotkey', 'panic'); // 재생 멈춤
    win.hide(); floatWin.hide(); hiddenByPanic = true;
  });
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
