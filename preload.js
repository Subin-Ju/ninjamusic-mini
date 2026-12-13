const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desk', {
  platform: process.platform,
  getState: () => ipcRenderer.invoke('state:get'),
  setState: (s) => ipcRenderer.invoke('state:set', s),
  setStateSync: (s) => ipcRenderer.sendSync('state:setSync', s),
  setMode: (m) => ipcRenderer.invoke('mode:set', m),
  win: (action) => ipcRenderer.invoke('win', action),
  // 지금 재생 정보 (전체 창 → 플로팅 창)
  pushNow: (now) => ipcRenderer.send('now:push', now),
  getNow: () => ipcRenderer.invoke('now:get'),
  onNow: (fn) => ipcRenderer.on('now', (_e, n) => fn(n)),
  control: (cmd) => ipcRenderer.send('control', cmd),
  // 유튜브
  oembed: (url) => ipcRenderer.invoke('yt:oembed', url),
  ytSearch: (q) => ipcRenderer.invoke('yt:search', q),
  spOembed: (url) => ipcRenderer.invoke('sp:oembed', url),
  // 스포티파이: 로컬 앱 제어
  splState: () => ipcRenderer.invoke('spl:state'),
  splCmd: (cmd, uri) => ipcRenderer.invoke('spl:cmd', { cmd, uri }),
  // 스포티파이: 계정 연결 (선택)
  spotifyLogin: () => ipcRenderer.invoke('spotify:login'),
  spotifyLogout: () => ipcRenderer.invoke('spotify:logout'),
  spotify: (req) => ipcRenderer.invoke('spotify:call', req),
  onMode: (fn) => ipcRenderer.on('mode', (_e, m) => fn(m)),
  onHotkey: (fn) => ipcRenderer.on('hotkey', (_e, k) => fn(k))
});
