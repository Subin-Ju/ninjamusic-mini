// Workspace — 화면 로직
// 홈 = 채널(재생목록), DM = 플레이리스트 만들기, 내 활동 = 붙여넣은 곡 기록, 더 보기 = 설정
// 메시지 = 곡, 스레드 패널 = 유튜브 플레이어, 허들 = Spotify 재생
'use strict';

const bridge = window.desk || null; // Electron 밖(브라우저 미리보기)에서는 null

// ---------- 위장용 문구 ----------
const DEFAULT_PEOPLE = [
  { id: 'p1', name: '김지훈', color: '#7c9cbf', online: true },
  { id: 'p2', name: '박서연', color: '#c48a9a', online: true },
  { id: 'p3', name: '이도윤', color: '#8fa98a', online: false },
  { id: 'p4', name: '최하은', color: '#c49a6c', online: true }
];
const PERSON_COLORS = ['#7c9cbf', '#c48a9a', '#8fa98a', '#c49a6c', '#9a8fbf', '#7fb3a8', '#b39a7f', '#8f9fb3'];
const ME_COLOR = '#8b8fa3';
const PHRASES = [
  '3분기 리뷰 자료 공유드립니다', '어제 논의한 내용 정리 영상이에요', '온보딩 세션 녹화본 올립니다',
  '디자인 QA 화면 녹화 공유드려요', '고객 인터뷰 녹화본 참고 부탁드려요 🙏', '주간 싱크 녹화본입니다',
  '데모 영상 확인 부탁드려요', '레퍼런스로 보면 좋을 것 같아서 공유해요', '릴리즈 노트 설명 영상이에요',
  '버그 재현 영상입니다. 확인 부탁드려요', '세미나 다시보기 링크 공유해요', '타운홀 녹화본 올라왔어요',
  '경쟁사 분석 정리 영상입니다', '프로토타입 시연 영상이에요', '킥오프 미팅 녹화본 공유드립니다'
];
const AUDIO_PHRASES = ['스탠드업 녹음 공유드려요', '회의 녹음본 올립니다', '인터뷰 녹음 참고 부탁드려요', '어제 싱크 콜 녹음이에요', '브레인스토밍 녹음 공유해요'];
const FILES = ['Q3_review_recording.mp4', 'weekly_sync_1211.mp4', 'onboarding_session_02.mp4', 'design_QA_screen.mov', 'customer_interview_07.mp4', 'demo_walkthrough_v3.mp4', 'release_notes_brief.mp4', 'bug_repro_android.mov', 'townhall_dec.mp4', 'kickoff_recording.mp4'];
const AUDIO_FILES = ['meeting_audio_1211.m4a', 'standup_rec.m4a', 'interview_audio_03.m4a', 'sync_call_notes.m4a', 'brainstorm_rec.m4a'];
const REPLIES = ['확인했습니다!', '감사합니다 🙏', '공유 감사해요', '오 좋네요 👍', '참고하겠습니다', '👀', '내일 싱크 때 같이 봐요', '넵 확인 중이에요', '이거 정리 잘 됐네요'];
const REACTS = ['👍', '🙏', '👀', '✅', '🙌'];
const SRC_LABEL = { youtube: 'YouTube', ytmusic: 'YouTube Music', spotify: 'Spotify' };
const SRC_COLOR = { youtube: '#e01e1e', ytmusic: '#ff0033', spotify: '#1db954' };

// ---------- 유틸 ----------
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const pick = (arr, seed, k = 0) => arr[(seed + k * 7) % arr.length];
const fmtTime = (ts) => new Date(ts).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
const fmtDur = (ms) => { const s = Math.floor((ms || 0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const dayLabel = (ts) => {
  const d = new Date(ts), t = new Date();
  if (d.toDateString() === t.toDateString()) return '오늘';
  const y = new Date(t); y.setDate(t.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return '어제';
  return d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
};
function toast(msg, ms = 2800) {
  const el = $('#toast'); el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hidden'), ms);
}
const PERSON = '<svg class="person" viewBox="0 0 36 36"><circle cx="18" cy="14" r="6.6"/><path d="M5 36c0-7.6 5.8-12.6 13-12.6S31 28.4 31 36z"/></svg>';
const av = (color, cls = '') => `<span class="avatar ${cls}" style="background:${color}">${PERSON}</span>`;
const ICON = {
  video: '<svg viewBox="0 0 20 20"><rect x="3" y="5" width="10" height="10" rx="2"/><path d="m13 9 4-2.5v7L13 11"/></svg>',
  audio: '<svg viewBox="0 0 20 20"><path d="M8 15V5l8-1.5v10"/><circle cx="6" cy="15" r="2"/><circle cx="14" cy="13.5" r="2"/></svg>',
  reply: '<svg viewBox="0 0 20 20"><path d="M4 5h12v8H9l-3 3v-3H4z"/></svg>',
  play: '<svg viewBox="0 0 20 20"><path d="M6.5 4.5v11l9-5.5z" class="fill"/></svg>',
  plus: '<svg viewBox="0 0 20 20"><path d="M10 4.5v11M4.5 10h11"/></svg>',
  emoji: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><path d="M7.5 11.5a3 3 0 0 0 5 0"/><path d="M8 8.2v.1M12 8.2v.1"/></svg>',
  trash: '<svg viewBox="0 0 20 20"><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6"/></svg>',
  pencil: '<svg viewBox="0 0 20 20"><path d="M13.5 3.5 16.5 6.5 8 15H5v-3z"/></svg>',
  speaker: '<svg viewBox="0 0 20 20"><path d="M4 8v4h3l4 3V5L7 8z"/><path d="M14 7.5a3.5 3.5 0 0 1 0 5"/></svg>',
  headphone: '<svg viewBox="0 0 20 20"><path d="M4 12v-1a6 6 0 0 1 12 0v1M4 12h2.5v4H4zM13.5 12H16v4h-2.5z"/></svg>'
};

// ---------- 상태 (자동 저장) ----------
const DEFAULT_STATE = () => ({
  version: 2,
  workspace: 'Acme Corp',
  me: '나',
  disguise: true,
  floatTheme: 'auto',
  volume: 60,
  onboarded: false,
  active: 'c1',
  activePl: null,
  spotifyLogChannel: 'c3',
  people: DEFAULT_PEOPLE.map((p) => ({ ...p })),
  channels: [
    { id: 'c1', name: 'general', items: [] },
    { id: 'c2', name: 'marketing-sync', items: [] },
    { id: 'c3', name: 'data-pipeline', items: [] }
  ],
  playlists: [],
  history: []
});

let S = DEFAULT_STATE();
const R = {                        // 저장하지 않는 실행 상태
  view: 'home',
  mode: 'full',
  now: null,                        // { listId, itemId }
  source: null,                     // 'yt' | 'sp' | null
  yt: null, ytReady: false, ytPlaying: false, pendingVideo: null,
  sp: { connected: false, playing: false, progress: 0, duration: 0, track: null, poll: null },
  spl: { lastKey: null, wasPlaying: false, running: false, timer: null },
  threadOpen: false,
  actFilter: 'all',
  armed: null,                      // 두 번 눌러 확인하는 버튼
  cfg: { appName: 'Workspace', hasYoutubeKey: false, hasSpotifyClient: false }
};

// 예전 버전 저장 데이터를 새 구조로 옮김
function migrate(raw) {
  const d = DEFAULT_STATE();
  const s = { ...d, ...raw };
  s.version = 2;
  s.people = Array.isArray(raw.people) && raw.people.length ? raw.people : d.people;
  s.playlists = Array.isArray(raw.playlists) ? raw.playlists : [];
  s.history = Array.isArray(raw.history) ? raw.history : [];
  s.channels = (Array.isArray(raw.channels) && raw.channels.length ? raw.channels : d.channels).map((c) => ({ id: c.id, name: c.name, items: (c.items || []).filter((i) => !(i.kind === 'sp' && !i.uri && !i.title)) }));
  let gen = s.channels.find((c) => c.id === 'c1');
  if (!gen) { gen = { id: 'c1', name: 'general', items: [] }; s.channels.unshift(gen); }
  gen.name = 'general';
  if (!s.channels.find((c) => c.id === s.active)) s.active = 'c1';
  return s;
}

const people = () => (S.people.length ? S.people : DEFAULT_PEOPLE);
const chById = (id) => S.channels.find((c) => c.id === id);
const plById = (id) => S.playlists.find((p) => p.id === id);
const HISTORY_LIST = { id: 'history', name: '내 활동', get items() { return S.history; } };
const getList = (id) => (id === 'history' ? HISTORY_LIST : chById(id) || plById(id));
const listLabel = (id) => (chById(id) ? `# ${chById(id).name}` : plById(id) ? plById(id).name : '내 활동');
const activeCh = () => chById(S.active) || S.channels[0];
const activePl = () => plById(S.activePl) || S.playlists[0] || null;
const findItem = (listId, itemId) => getList(listId)?.items.find((i) => i.id === itemId);
const nowItem = () => (R.now ? findItem(R.now.listId, R.now.itemId) : null);
const isTrack = (i) => i && (i.kind === 'yt' || i.kind === 'sp');
const isList = (item) => item?.kind === 'yt' && item.listId && !item.videoId;
const realTitle = (item) => {
  if (item.kind === 'yt') return item.title || (item.videoId ? `youtu.be/${item.videoId}` : 'YouTube 재생목록');
  return item.title ? `${item.title}${item.artist ? ' — ' + item.artist : ''}` : 'Spotify';
};

function disguiseOf(item) {
  const h = hash(item.id);
  const ps = people();
  const person = item.mine ? { name: S.me, color: ME_COLOR } : pick(ps, h);
  const replies = [];
  const nrep = (h % 3) + 1;
  for (let k = 0; k < nrep; k++) {
    let p = pick(ps, h, k + 1);
    if (p.name === person.name && ps.length > 1) p = pick(ps, h, k + 2);
    replies.push({ p, text: pick(REPLIES, h, k), ts: (item.ts || Date.now()) + (k + 1) * 60000 * ((h % 7) + 2) });
  }
  return {
    person,
    phrase: item.kind === 'sp' ? pick(AUDIO_PHRASES, h) : pick(PHRASES, h),
    file: item.kind === 'sp' ? pick(AUDIO_FILES, h) : pick(FILES, h),
    replies,
    react: h % 2 ? [{ e: pick(REACTS, h), n: (h % 4) + 1 }] : []
  };
}

// ---------- 저장 ----------
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 200);
}
function flush() {
  clearTimeout(saveTimer);
  if (bridge) bridge.setState(S);
  else { try { localStorage.setItem('workspace-state', JSON.stringify(S)); } catch { /* 미리보기 */ } }
}
async function load() {
  let raw = null;
  if (bridge) {
    const st = await bridge.getState();
    raw = st.app;
    R.sp.connected = st.spotifyConnected;
    if (st.config) R.cfg = st.config;
    document.title = R.cfg.appName;
  } else {
    try { raw = JSON.parse(localStorage.getItem('workspace-state') || 'null'); } catch { raw = null; }
  }
  S = raw ? migrate(raw) : DEFAULT_STATE();
}

// ---------- 링크 해석 ----------
// 유튜브·유튜브 뮤직: 영상(v=, youtu.be, shorts) 또는 재생목록(list=)
// Spotify: 곡·앨범·플레이리스트 링크 또는 spotify: URI
function parseLinks(text) {
  const out = [];
  for (const m of String(text).matchAll(/spotify:(track|album|playlist):([A-Za-z0-9]{22})/g)) {
    out.push({ kind: 'sp', src: 'spotify', uri: `spotify:${m[1]}:${m[2]}`, url: `https://open.spotify.com/${m[1]}/${m[2]}` });
  }
  for (const raw of String(text).match(/https?:\/\/\S+|(?:www\.|m\.|music\.)?youtu(?:be\.com|\.be)\/\S+|open\.spotify\.com\/\S+/g) || []) {
    let u;
    try { u = new URL(raw.startsWith('http') ? raw : 'https://' + raw); } catch { continue; }
    if (u.hostname === 'open.spotify.com') {
      const m = u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([A-Za-z0-9]{22})/);
      if (m) out.push({ kind: 'sp', src: 'spotify', uri: `spotify:${m[1]}:${m[2]}`, url: `https://open.spotify.com/${m[1]}/${m[2]}` });
      continue;
    }
    const music = u.hostname.startsWith('music.');
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    if (host !== 'youtube.com' && host !== 'youtu.be' && host !== 'youtube-nocookie.com') continue;
    let videoId = null;
    if (host === 'youtu.be') videoId = u.pathname.slice(1, 12);
    else if (u.searchParams.get('v')) videoId = u.searchParams.get('v');
    else { const m = u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/); if (m) videoId = m[1]; }
    const listId = u.searchParams.get('list');
    const src = music ? 'ytmusic' : 'youtube';
    if (videoId && /^[\w-]{11}$/.test(videoId)) out.push({ kind: 'yt', src, videoId, listId: null, url: `https://${music ? 'music.' : 'www.'}youtube.com/watch?v=${videoId}` });
    else if (listId) out.push({ kind: 'yt', src, videoId: null, listId, url: `https://${music ? 'music.' : 'www.'}youtube.com/playlist?list=${listId}` });
  }
  return out;
}
const trackKey = (t) => t.uri || (t.videoId ? 'v:' + t.videoId : t.listId ? 'l:' + t.listId : t.id);

// 곡 객체 복사 (다른 채널·플레이리스트에 넣을 때)
const cloneTrack = (t, extra = {}) => ({
  id: uid(), kind: t.kind, src: t.src, videoId: t.videoId || null, listId: t.listId || null, uri: t.uri || null,
  url: t.url || null, title: t.title || '', artist: t.artist || '', art: t.art || null, ts: Date.now(), ...extra
});

// 제목·커버 채우기 (유튜브 oEmbed / Spotify oEmbed)
async function fillMeta(track) {
  if (track.title) return;
  let meta = null;
  try {
    if (track.kind === 'yt') {
      const url = isList(track) ? `https://www.youtube.com/playlist?list=${track.listId}` : `https://www.youtube.com/watch?v=${track.videoId}`;
      meta = bridge ? await bridge.oembed(url) : null;
      if (!meta && isList(track)) meta = { title: 'YouTube 재생목록', author: '' };
      if (meta) { track.title = meta.title; track.artist = meta.author || ''; }
    } else if (track.kind === 'sp' && bridge?.spOembed) {
      meta = await bridge.spOembed(track.url);
      if (meta) { track.title = meta.title; track.art = meta.thumbnail || null; }
    }
  } catch { /* 제목 없이 진행 */ }
  if (!meta) return;
  // 같은 곡(같은 링크)을 가진 다른 목록·기록에도 반영
  const key = trackKey(track);
  for (const list of [...S.channels, ...S.playlists, HISTORY_LIST]) {
    for (const i of list.items) if (isTrack(i) && !i.title && trackKey(i) === key) { i.title = track.title; i.artist = track.artist; i.art = i.art || track.art; }
  }
  save(); renderView(); if (R.now) renderThread();
}

// 기록(내 활동)에 남기기: 같은 곡은 맨 위로 올림
function recordHistory(track) {
  const key = trackKey(track);
  const prev = S.history.find((h) => trackKey(h) === key);
  if (prev) { prev.ts = Date.now(); S.history = [prev, ...S.history.filter((h) => h !== prev)]; return prev; }
  const h = cloneTrack(track);
  S.history.unshift(h);
  if (S.history.length > 500) S.history.length = 500;
  return h;
}

// 링크를 목록(채널/플레이리스트)에 추가
function addLinks(list, text, { mine = true, withText = true } = {}) {
  const links = parseLinks(text);
  const added = links.map((l, k) => {
    const item = cloneTrack(l, { mine, text: withText && k === 0 ? text : '' });
    list.items.push(item);
    const h = recordHistory(item);
    fillMeta(item); if (h !== item) fillMeta(h);
    return item;
  });
  if (added.length) save();
  return added;
}

// ---------- 렌더: 공통 ----------
function renderRail() {
  $$('.rail-item').forEach((el) => el.classList.toggle('active', el.dataset.view === R.view));
  $$('.sb-view').forEach((el) => el.classList.toggle('hidden', el.dataset.for !== R.view));
  $$('main .view').forEach((el) => el.classList.toggle('hidden', el.dataset.for !== R.view));
  const initials = S.workspace.replace(/[^A-Za-z가-힣0-9 ]/g, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'W';
  $('#wsBadge').textContent = initials;
  $$('.wsName').forEach((el) => { el.textContent = S.workspace; });
  $('#searchLabel').textContent = `${S.workspace} 검색`;
  $('#meAvatar').innerHTML = PERSON; $('#meAvatar').style.background = ME_COLOR;
}

function renderView() {
  renderRail();
  if (R.view === 'home') { renderHomeSidebar(); renderChannel(); }
  if (R.view === 'dm') { renderPlaylistSidebar(); renderPlaylist(); }
  if (R.view === 'activity') { renderActivitySidebar(); renderActivity(); }
  if (R.view === 'more') renderSettings();
  renderHuddle(); updateToggleLabels();
  requestAnimationFrame(layoutPlayer);
}
function renderAll() { renderView(); renderThread(); }

function setView(v) {
  R.view = v; hidePops();
  renderView();
  if (v === 'home') setTimeout(() => $('#input').focus(), 30);
  if (v === 'dm') setTimeout(() => $('#plInput')?.focus(), 30);
}

// ---------- 홈 ----------
function renderHomeSidebar() {
  $('#channelList').innerHTML = S.channels.map((c) => {
    const live = R.now?.listId === c.id && R.source;
    return `<div class="sb-item ${c.id === S.active ? 'active' : ''}" data-ch="${c.id}"><span class="hash">#</span><span class="sb-label">${esc(c.name)}</span>${live ? `<span class="live">${R.source === 'sp' ? ICON.headphone : ICON.speaker}</span>` : ''}</div>`;
  }).join('');
  $('#dmList').innerHTML = people().map((p) => `<div class="sb-item dm-row" data-person="${p.id}">
      <span class="sb-dm-av" style="background:${p.color}">${PERSON}<i class="${p.online ? 'on' : 'off'}"></i></span><span class="sb-label">${esc(p.name)}</span>
      <button class="sb-edit" data-edit-person="${p.id}" title="이름 바꾸기">${ICON.pencil}</button></div>`).join('')
    + `<div class="sb-item"><span class="sb-dm-av" style="background:${ME_COLOR}">${PERSON}<i class="on"></i></span>${esc(S.me)} <span style="opacity:.6;margin-left:4px">나</span></div>`;
}

function msgHTML(item, prev, { listId, disguise = S.disguise, tools = true } = {}) {
  const d = disguiseOf(item);
  const sameAuthor = prev && disguiseOf(prev).person.name === d.person.name && Math.abs((item.ts || 0) - (prev.ts || 0)) < 5 * 60 * 1000;
  const playing = R.now?.itemId === item.id && R.now?.listId === listId && R.source;
  let body = '';
  if (item.kind === 'text') {
    body = `<div class="msg-text">${esc(item.text).replace(/\n/g, '<br>')}</div>`;
  } else {
    const title = realTitle(item);
    const text = disguise ? d.phrase : title;
    body += `<div class="msg-text" title="${esc(title)}">${esc(text)}</div>`;
    if (disguise) {
      const isAudio = item.kind === 'sp';
      body += `<div class="file-card" data-play="${item.id}" title="${esc(title)}">
        <div class="file-ico" style="background:${isAudio ? '#2bac76' : '#e01e5a'}">${isAudio ? ICON.audio : ICON.video}</div>
        <div class="file-meta"><b>${esc(d.file)}</b><span>${isAudio ? '오디오' : '동영상'} · 클릭해서 스레드에서 보기</span></div></div>`;
    } else {
      const thumb = item.kind === 'yt' && item.videoId ? `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg` : item.art;
      body += `<div class="unfurl" data-play="${item.id}"><div class="uf-src"><i style="background:${SRC_COLOR[item.src] || '#999'}"></i>${SRC_LABEL[item.src] || ''}</div>
        <div class="uf-title">${esc(title)}</div>${thumb ? `<img src="${esc(thumb)}" alt="" class="${item.kind === 'sp' ? 'sq' : ''}">` : ''}</div>`;
    }
    if (d.react.length && disguise) body += `<div class="reactions">${d.react.map((r) => `<span>${r.e} ${r.n}</span>`).join('')}</div>`;
    if (disguise) {
      const last = d.replies[d.replies.length - 1];
      body += `<div class="thread-link" data-play="${item.id}"><span class="mini-av">${d.replies.map((r) => av(r.p.color)).join('')}</span>답글 ${d.replies.length}개 <span class="g">마지막 답글 ${fmtTime(last.ts)}</span></div>`;
    }
  }
  const cont = sameAuthor && item.kind === 'text';
  return `<div class="msg ${cont ? 'cont' : ''} ${playing ? 'playing' : ''}" data-id="${item.id}">
    ${av(d.person.color)}
    <div class="msg-main">
      ${cont ? '' : `<div class="msg-head"><b>${esc(d.person.name)}</b><time>${fmtTime(item.ts || Date.now())}</time></div>`}
      ${body}
    </div>
    ${tools ? `<div class="msg-tools">
      ${item.kind !== 'text' ? `<button title="재생" data-play="${item.id}">${ICON.play}</button><button title="다른 곳에 추가" data-addto="${item.id}">${ICON.plus}</button>` : `<button title="반응 추가">${ICON.emoji}</button>`}
      <button title="삭제" data-del="${item.id}">${ICON.trash}</button>
    </div>` : ''}
  </div>`;
}

function renderChannel() {
  const ch = activeCh();
  const isGeneral = ch.id === 'c1';
  $('#chTitle').innerHTML = `# ${esc(ch.name)} <svg viewBox="0 0 20 20"><path d="m6 8 4 4 4-4"/></svg>`;
  $('#input').placeholder = `#${ch.name}에 메시지 보내기`;
  $('#miRename').classList.toggle('disabled', isGeneral);
  $('#miLeave').classList.toggle('disabled', isGeneral);
  const h = hash(ch.id);
  $('#chMembers').innerHTML = `<span class="stack">${[0, 1, 2].map((k) => av(pick(people(), h, k).color)).join('')}</span><span style="margin-left:8px">${12 + (h % 30)}</span>`;
  $('#btnHuddle').classList.toggle('on', !!R.source);

  let html = `<div class="ch-intro"><h2># ${esc(ch.name)}</h2><p>${isGeneral ? '회사 전체 공지와 업무 공유를 위한 채널입니다.' : '이 채널에서 팀의 공유 자료와 논의를 확인하세요.'} 이 채널의 시작입니다.</p></div>`;
  let lastDay = null, prev = null;
  for (const it of ch.items) {
    const dl = dayLabel(it.ts || Date.now());
    if (dl !== lastDay) { html += `<div class="day"><span>${dl}</span></div>`; lastDay = dl; prev = null; }
    html += msgHTML(it, prev, { listId: ch.id });
    prev = it;
  }
  const box = $('#messages');
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.innerHTML = html;
  if (atBottom || renderChannel.last !== ch.id) box.scrollTop = box.scrollHeight;
  renderChannel.last = ch.id;
}

// ---------- DM = 플레이리스트 ----------
function renderPlaylistSidebar() {
  const pl = activePl();
  $('#playlistList').innerHTML = (S.playlists.length ? S.playlists.map((p) => {
    const live = R.now?.listId === p.id && R.source;
    const color = PERSON_COLORS[hash(p.id) % PERSON_COLORS.length];
    return `<div class="dm-card ${pl?.id === p.id ? 'active' : ''}" data-pl="${p.id}">
      ${av(color, 'sm')}
      <div class="dm-card-main"><div class="dm-card-top"><b>${esc(p.name)}</b>${live ? `<span class="live">${ICON.speaker}</span>` : ''}</div>
      <div class="dm-card-sub">곡 ${p.items.length}개</div></div></div>`;
  }).join('') : '') + `<div class="sb-item muted" id="btnNewPlaylist2"><span class="plus">+</span>새 플레이리스트</div>`;
}

function renderPlaylist() {
  const pl = activePl();
  const hasPl = !!pl;
  $('#plComposer').classList.toggle('hidden', !hasPl);
  $('#btnPlPlay').classList.toggle('hidden', !hasPl);
  $('#btnPlMenu').classList.toggle('hidden', !hasPl);
  if (!hasPl) {
    $('#plTitle').textContent = '플레이리스트';
    $('#plMessages').innerHTML = `<div class="empty"><div class="empty-ico">${ICON.audio}</div><h3>아직 플레이리스트가 없어요</h3>
      <p>플레이리스트를 만들고 유튜브·유튜브 뮤직·Spotify 링크를 붙여 넣어 곡을 모아 보세요.<br>만든 플레이리스트는 <b>채널 추가</b>에서 채널로 가져올 수 있어요.</p>
      <button class="primary-btn" id="btnNewPlaylist3">새 플레이리스트 만들기</button></div>`;
    return;
  }
  $('#plTitle').innerHTML = `${esc(pl.name)} <svg viewBox="0 0 20 20"><path d="m6 8 4 4 4-4"/></svg>`;
  $('#plInput').placeholder = `${pl.name}에 링크를 붙여 넣고 Enter → 곡 추가`;
  let html = `<div class="ch-intro"><h2>${esc(pl.name)}</h2><p>곡 ${pl.items.length}개 · 링크를 붙여 넣어 곡을 추가하고, 마우스를 올려 재생하거나 삭제할 수 있어요.</p></div>`;
  let prev = null;
  for (const it of pl.items) { html += msgHTML({ ...it, mine: true }, prev, { listId: pl.id, disguise: false }); prev = { ...it, mine: true }; }
  const box = $('#plMessages');
  box.innerHTML = html;
  if (renderPlaylist.last !== pl.id || renderPlaylist.count !== pl.items.length) box.scrollTop = box.scrollHeight;
  renderPlaylist.last = pl.id; renderPlaylist.count = pl.items.length;
}

// ---------- 내 활동 = 기록 ----------
function renderActivitySidebar() {
  const count = (src) => S.history.filter((h) => src === 'all' || h.src === src).length;
  const rows = [['all', '전체'], ['youtube', 'YouTube'], ['ytmusic', 'YouTube Music'], ['spotify', 'Spotify']];
  $('#activityFilters').innerHTML = rows.map(([k, label]) => `<div class="sb-item ${R.actFilter === k ? 'active' : ''}" data-filter="${k}">
    ${k === 'all' ? ICON.reply : `<i class="src-dot" style="background:${SRC_COLOR[k]}"></i>`}<span class="sb-label">${label}</span><span class="sb-count">${count(k)}</span></div>`).join('');
}

function renderActivity() {
  const list = S.history.filter((h) => R.actFilter === 'all' || h.src === R.actFilter);
  $('#actTitle').textContent = R.actFilter === 'all' ? '내 활동' : `내 활동 · ${SRC_LABEL[R.actFilter]}`;
  if (!list.length) {
    $('#activityList').innerHTML = `<div class="empty"><div class="empty-ico">${ICON.reply}</div><h3>아직 기록이 없어요</h3><p>채널이나 플레이리스트에 붙여 넣은 곡이 여기에 모여요.</p></div>`;
    return;
  }
  let html = '', lastDay = null;
  for (const h of list) {
    const dl = dayLabel(h.ts);
    if (dl !== lastDay) { html += `<div class="day"><span>${dl}</span></div>`; lastDay = dl; }
    const playing = R.now?.listId === 'history' && R.now?.itemId === h.id && R.source;
    const thumb = h.kind === 'yt' && h.videoId ? `https://i.ytimg.com/vi/${h.videoId}/default.jpg` : h.art;
    html += `<div class="act-row ${playing ? 'playing' : ''}" data-id="${h.id}">
      <div class="act-thumb" data-play="${h.id}">${thumb ? `<img src="${esc(thumb)}" alt="">` : ICON.audio}<span class="act-play">${ICON.play}</span></div>
      <div class="act-main"><div class="act-title" title="${esc(realTitle(h))}">${esc(realTitle(h))}</div>
        <div class="act-sub"><i class="src-dot" style="background:${SRC_COLOR[h.src] || '#999'}"></i>${SRC_LABEL[h.src] || ''} · ${fmtTime(h.ts)}</div></div>
      <div class="act-tools"><button class="btn-sm" data-play="${h.id}">재생</button><button class="btn-sm" data-addto="${h.id}">+ 추가</button><button class="tb-icon dark" data-del="${h.id}" title="기록에서 삭제">${ICON.trash}</button></div>
    </div>`;
  }
  $('#activityList').innerHTML = html;
}

// ---------- 더 보기 = 설정 ----------
function renderSettings() {
  const focused = document.activeElement?.id;
  if (focused !== 'setWs') $('#setWs').value = S.workspace;
  if (focused !== 'setMe') $('#setMe').value = S.me;
  $('#setDisguise').checked = S.disguise;
  $('#setFloatTheme').value = S.floatTheme || 'auto';
  $('#setSpLogCh').innerHTML = S.channels.map((c) => `<option value="${c.id}">#${esc(c.name)}</option>`).join('');
  $('#setSpLogCh').value = chById(S.spotifyLogChannel) ? S.spotifyLogChannel : 'c1';
  if (!$('#peopleEditor').contains(document.activeElement)) {
    $('#peopleEditor').innerHTML = people().map((p) => `<div class="person-row" data-pid="${p.id}">
      ${av(p.color, 'sm')}<input value="${esc(p.name)}" data-pname="${p.id}" maxlength="20">
      <label class="tiny"><input type="checkbox" data-ponline="${p.id}" ${p.online ? 'checked' : ''}> 온라인</label>
      <button class="tb-icon dark" data-pdel="${p.id}" title="삭제">${ICON.trash}</button></div>`).join('');
  }
  $('#spAccountRow').classList.toggle('hidden', !R.cfg.hasSpotifyClient);
  $('#spStatus').textContent = R.sp.connected ? '계정 연결됨 (검색·플레이리스트 사용 가능)' : '계정 연결 (선택): 검색·플레이리스트 불러오기';
  const mod = bridge?.platform === 'darwin' ? '⌘' : 'Ctrl';
  $$('[data-mod]').forEach((el) => { el.textContent = mod; });
  const tracks = S.channels.reduce((n, c) => n + c.items.filter(isTrack).length, 0);
  $('#dataStats').textContent = `채널 ${S.channels.length}개 (곡 ${tracks}개) · 플레이리스트 ${S.playlists.length}개 · 기록 ${S.history.length}개`;
}

// ---------- 스레드 / 허들 / 플로팅 창 ----------
function spCardHTML() {
  const t = R.sp.track;
  const pct = R.sp.duration ? Math.min(100, (R.sp.progress / R.sp.duration) * 100) : 0;
  const item = nowItem();
  const title = S.disguise ? '화면 공유 중' : t?.name || (item ? realTitle(item) : '재생 대기 중');
  const sub = S.disguise ? `${disguiseOf(item || { id: 'x' }).person.name} 님이 발표 중 · ${fmtDur(R.sp.progress)}` : (t ? `${t.artists || ''} · ${fmtDur(R.sp.progress)}${R.sp.duration ? ' / ' + fmtDur(R.sp.duration) : ''}` : '');
  const art = !S.disguise && (t?.art || item?.art) ? `<img src="${esc(t?.art || item.art)}" alt="">` : `<div class="sp-ph">${ICON.headphone}</div>`;
  return `<div class="sp-top"><span class="hb-dot"></span>허들 · ${esc(listLabel(R.now?.listId))}</div>
    <div class="sp-main">${art}<div style="min-width:0"><div class="sp-t">${esc(title)}</div><div class="sp-a">${esc(sub)}</div></div></div>
    <div class="sp-bar"><i style="width:${pct}%"></i></div>`;
}

function renderThread() {
  const item = nowItem();
  const th = $('#thread');
  if (!item || !R.threadOpen) { th.classList.add('hidden'); layoutPlayer(); return; }
  th.classList.remove('hidden');
  const inChannel = !!chById(R.now.listId);
  const d = disguiseOf(inChannel ? item : { ...item, mine: true });
  const disguise = S.disguise && inChannel;
  $('#thChannel').textContent = listLabel(R.now.listId);
  $('#thParent').innerHTML = `${av(d.person.color)}<div class="msg-main"><div class="msg-head"><b>${esc(d.person.name)}</b><time>${fmtTime(item.ts)}</time></div>
    <div class="msg-text" title="${esc(realTitle(item))}">${esc(disguise ? d.phrase : realTitle(item))}</div></div>`;
  const isYt = item.kind === 'yt';
  $('#slotThread').classList.toggle('hidden', !isYt);
  $('#spCardThread').classList.toggle('hidden', isYt);
  if (!isYt) $('#spCardThread').innerHTML = spCardHTML();
  $('#thReplyCount').textContent = `답글 ${d.replies.length}개`;
  $('#thReplies').innerHTML = d.replies.map((r) => `<div class="msg">${av(r.p.color)}<div class="msg-main"><div class="msg-head"><b>${esc(r.p.name)}</b><time>${fmtTime(r.ts)}</time></div><div class="msg-text">${esc(r.text)}</div></div></div>`).join('');
  layoutPlayer();
}

function renderHuddle() {
  const on = R.source === 'sp';
  $('#huddleBar').classList.toggle('hidden', !on);
  if (!on) return;
  $('#hbLabel').textContent = `${listLabel(R.now?.listId)} 허들`;
  $('#hbTime').textContent = fmtDur(R.sp.progress);
  const h = hash(R.now?.listId || '');
  $('#hbAvatars').innerHTML = [0, 1, 2].map((k) => av(pick(people(), h, k).color)).join('');
}

function pushNow() {
  const playing = R.source === 'yt' ? R.ytPlaying : R.source === 'sp' ? R.sp.playing : false;
  if (bridge) bridge.pushNow({ appName: R.cfg.appName, playing, theme: S.floatTheme || 'auto' });
}

function updateToggleLabels() {
  const playing = R.source === 'yt' ? R.ytPlaying : R.source === 'sp' ? R.sp.playing : false;
  $('#hpToggle').textContent = playing ? '일시정지' : '재생';
  $('#hbToggle').classList.toggle('muted', !playing);
  pushNow();
}

// ---------- 유튜브 플레이어 ----------
function layoutPlayer() {
  const host = $('#playerHost');
  if (R.mode === 'mini') return; // 플로팅 모드: 전체 창은 숨겨지고 재생은 계속
  const item = nowItem();
  const slot = R.source === 'yt' && item?.kind === 'yt' && R.threadOpen ? $('#slotThread') : null;
  if (!slot || slot.offsetParent === null) {
    host.classList.add('hidden');
    if (R.source === 'yt' && R.ytPlaying && R.yt) R.yt.pauseVideo();
    return;
  }
  const r = slot.getBoundingClientRect();
  Object.assign(host.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: Math.max(200, r.height) + 'px' });
  host.classList.remove('hidden');
}

function loadYouTubeAPI() {
  window.onYouTubeIframeAPIReady = () => {
    R.yt = new YT.Player('ytPlayer', {
      width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0 },
      events: {
        onReady: () => {
          R.ytReady = true;
          R.yt.setVolume(S.volume);
          if (R.pendingVideo) { const it = R.pendingVideo; R.pendingVideo = null; ytPlay(it); }
        },
        onStateChange: (e) => {
          R.ytPlaying = e.data === YT.PlayerState.PLAYING;
          if (e.data === YT.PlayerState.ENDED) {
            const pl = R.yt.getPlaylist?.();
            if (isList(nowItem()) && pl && R.yt.getPlaylistIndex() < pl.length - 1) return; // 재생목록 안에서 자동으로 다음 곡
            nextItem();
          }
          updateToggleLabels();
        },
        onError: () => { toast('이 영상은 다른 앱에서 재생할 수 없게 막혀 있어요. 다음 곡으로 넘어갈게요.'); setTimeout(nextItem, 800); }
      }
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => toast('유튜브에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
  document.head.appendChild(s);
}

function ytPlay(item) {
  if (!R.ytReady) { R.pendingVideo = item; return; }
  R.yt.setVolume(S.volume);
  if (isList(item)) R.yt.loadPlaylist({ list: item.listId, listType: 'playlist', index: 0 });
  else R.yt.loadVideoById(item.videoId);
}

// ---------- Spotify ----------
const spApi = () => R.sp.connected;
async function sp(method, path, body, query) {
  if (!bridge) { toast('Spotify 연동은 데스크탑 앱에서만 동작해요.'); return { status: 0 }; }
  return bridge.spotify({ method, path, body, query });
}
async function spLocal(cmd, uri) {
  if (!bridge) { toast('Spotify 연동은 데스크탑 앱에서만 동작해요.'); return false; }
  if (!R.spl.running && cmd !== 'pause') {
    if (cmd === 'play' && uri) { window.open(uri); toast('Spotify 앱을 열었어요. 앱이 켜지면 한 번 더 눌러 주세요.'); return false; }
    toast('Spotify 앱을 먼저 켜 주세요. 켜 두면 자동으로 연결돼요.'); return false;
  }
  if (cmd === 'play' && uri && bridge.platform !== 'darwin') { window.open(uri); return true; } // 윈도우: Spotify 앱에서 해당 곡 열기
  return bridge.splCmd(cmd, uri);
}
async function spPlayItem(list, item) {
  if (!spApi()) { const ok = await spLocal('play', item.uri); if (ok) R.sp.playing = true; return ok; }
  const tracks = list.items.filter((i) => i.kind === 'sp' && i.uri?.startsWith('spotify:track:'));
  const body = item.uri.startsWith('spotify:track:')
    ? { uris: tracks.map((t) => t.uri), offset: { position: Math.max(0, tracks.indexOf(item)) } }
    : { context_uri: item.uri };
  let res = await sp('PUT', '/me/player/play', body);
  if (res.status === 404) {
    const dev = await sp('GET', '/me/player/devices');
    const d = dev.data?.devices?.[0];
    if (!d) { toast('재생할 기기가 없어요. Spotify 앱을 한 번 열어 둔 뒤 다시 눌러 주세요.'); return false; }
    res = await sp('PUT', '/me/player/play', body, { device_id: d.id });
  }
  if (res.status === 403) { toast('재생 제어는 Spotify Premium 계정에서만 가능해요.'); return false; }
  if (res.status >= 400 || res.status === 0) { if (res.status) toast(`Spotify 오류 (${res.status})`); return false; }
  R.sp.playing = true; startSpPoll();
  return true;
}
function startSpPoll() {
  clearInterval(R.sp.poll);
  const tick = async () => {
    if (R.source !== 'sp' || !spApi()) return clearInterval(R.sp.poll);
    const res = await sp('GET', '/me/player');
    if (res.status !== 200 || !res.data) return;
    const p = res.data;
    R.sp.playing = p.is_playing; R.sp.progress = p.progress_ms || 0;
    if (p.item) { R.sp.duration = p.item.duration_ms; R.sp.track = { name: p.item.name, artists: (p.item.artists || []).map((a) => a.name).join(', '), art: p.item.album?.images?.[1]?.url }; }
    if (!$('#spCardThread').classList.contains('hidden')) $('#spCardThread').innerHTML = spCardHTML();
    renderHuddle(); updateToggleLabels();
  };
  tick(); R.sp.poll = setInterval(tick, 3000);
}

// 내 컴퓨터의 Spotify 앱 감시 (로그인 없음): 앱에서 직접 튼 곡은 지정한 채널에 자동으로 올라옴
function startSpotifyLocal() {
  if (!bridge || bridge.platform === 'linux') return;
  const tick = async () => {
    if (spApi() && R.source === 'sp') return;
    let st;
    try { st = await bridge.splState(); } catch { return; }
    R.spl.running = !!st.running;
    if (!st.running) { if (R.source === 'sp') { R.sp.playing = false; renderHuddle(); updateToggleLabels(); } R.spl.wasPlaying = false; return; }
    const started = st.playing && !R.spl.wasPlaying;
    R.spl.wasPlaying = !!st.playing;
    if (st.name) {
      const key = st.uri || `${st.name}|${st.artist}`;
      R.sp.track = { name: st.name, artists: st.artist, art: st.art || null };
      R.sp.progress = st.progress || 0; R.sp.duration = st.duration || 0;
      // 지금 재생 목록 안에 같은 곡이 있으면 그걸로, 없으면 자동 기록 채널에 올림
      let list = R.now && getList(R.now.listId);
      let item = list?.items.find((i) => i.kind === 'sp' && (i.uri === st.uri || (!i.uri && i.title === st.name)));
      if (!item && st.playing && key !== R.spl.lastKey) {
        list = chById(S.spotifyLogChannel) || chById('c1');
        item = list.items.find((i) => i.kind === 'sp' && i.uri && i.uri === st.uri);
        if (!item) { item = { id: uid(), kind: 'sp', src: 'spotify', uri: st.uri || null, title: st.name, artist: st.artist, art: st.art || null, ts: Date.now() }; list.items.push(item); save(); }
      }
      if (item && (started || (R.source === 'sp' && key !== R.spl.lastKey))) {
        if (started && R.source === 'yt' && R.yt) R.yt.pauseVideo();
        R.source = 'sp'; R.now = { listId: list.id, itemId: item.id };
        if (R.mode !== 'mini') R.threadOpen = true;
        R.spl.lastKey = key; R.sp.playing = !!st.playing;
        renderAll();
        return;
      }
    }
    if (R.source === 'sp') {
      R.sp.playing = !!st.playing;
      if (!$('#spCardThread').classList.contains('hidden')) $('#spCardThread').innerHTML = spCardHTML();
      renderHuddle(); updateToggleLabels();
    }
  };
  tick(); R.spl.timer = setInterval(tick, 2500);
}

// ---------- 재생 제어 ----------
async function playItem(listId, itemId) {
  const list = getList(listId); const item = findItem(listId, itemId);
  if (!list || !isTrack(item)) return;
  if (item.kind === 'yt') {
    if (R.source === 'sp') { spApi() ? sp('PUT', '/me/player/pause') : spLocal('pause'); clearInterval(R.sp.poll); }
    R.now = { listId, itemId }; R.source = 'yt'; R.threadOpen = true;
    renderAll();                   // 플레이어를 먼저 보이게 한 뒤
    ytPlay(item);                  // 재생
  } else {
    if (R.source === 'yt' && R.yt) R.yt.pauseVideo();
    R.now = { listId, itemId }; R.source = 'sp'; R.threadOpen = true;
    R.spl.lastKey = item.uri || `${item.title}|${item.artist}`;
    renderAll();
    const ok = await spPlayItem(list, item);
    if (!ok) { R.source = null; renderAll(); }
  }
}
const playable = (list) => list.items.filter(isTrack);
function next() {
  if (!R.now) return;
  if (R.source === 'sp') { spApi() ? sp('POST', '/me/player/next') : spLocal('next'); return; }
  if (R.source === 'yt' && isList(nowItem()) && R.yt) {
    const pl = R.yt.getPlaylist?.();
    if (pl && R.yt.getPlaylistIndex() < pl.length - 1) return R.yt.nextVideo();
  }
  nextItem();
}
function nextItem() {
  if (!R.now) return;
  const list = getList(R.now.listId); if (!list) return;
  const l = playable(list); const i = l.findIndex((x) => x.id === R.now.itemId);
  if (l[i + 1]) playItem(list.id, l[i + 1].id);
  else { R.ytPlaying = false; updateToggleLabels(); }
}
function prev() {
  if (!R.now) return;
  if (R.source === 'sp') { spApi() ? sp('POST', '/me/player/previous') : spLocal('prev'); return; }
  if (R.source === 'yt' && isList(nowItem()) && R.yt && R.yt.getPlaylistIndex() > 0) return R.yt.previousVideo();
  const list = getList(R.now.listId); if (!list) return;
  const l = playable(list); const i = l.findIndex((x) => x.id === R.now.itemId);
  if (i > 0) playItem(list.id, l[i - 1].id);
  else if (R.yt) R.yt.seekTo(0, true);
}
function pause() {
  if (R.source === 'yt' && R.yt) R.yt.pauseVideo();
  if (R.source === 'sp') { spApi() ? sp('PUT', '/me/player/pause') : spLocal('pause'); R.sp.playing = false; updateToggleLabels(); }
}
function resume() {
  if (R.source === 'yt' && R.yt) { if (R.mode === 'full' && !R.threadOpen) { R.threadOpen = true; renderThread(); } R.yt.playVideo(); return; }
  if (R.source === 'sp') { spApi() ? sp('PUT', '/me/player/play') : spLocal('play'); R.sp.playing = true; updateToggleLabels(); return; }
  // 아무것도 안 틀었을 때: 지금 보고 있는 목록의 첫 곡
  const list = R.view === 'dm' ? activePl() : R.view === 'activity' ? HISTORY_LIST : activeCh();
  const first = list && playable(list)[0];
  if (first) playItem(list.id, first.id);
  else toast('재생할 곡이 없어요. 링크를 붙여 넣어 곡을 추가해 주세요.');
}
function togglePlay() {
  const playing = R.source === 'yt' ? R.ytPlaying : R.source === 'sp' ? R.sp.playing : false;
  playing ? pause() : resume();
}
let volTimer = null;
function setVolume(v) {
  S.volume = Math.max(0, Math.min(100, Math.round(v)));
  $('#hpVol').value = S.volume;
  if (R.yt && R.ytReady) R.yt.setVolume(S.volume);
  if (R.source === 'sp' && spApi()) { clearTimeout(volTimer); volTimer = setTimeout(() => sp('PUT', '/me/player/volume', null, { volume_percent: String(S.volume) }), 250); }
  save();
}
function stopIfRemoved(listId, itemId) {
  if (R.now?.listId === listId && (!itemId || R.now.itemId === itemId)) { pause(); R.now = null; R.source = null; R.threadOpen = false; }
}

// ---------- 입력 ----------
function handleCommand(cmd, arg) {
  switch (cmd) {
    case 'skip': case 'next': return next();
    case 'prev': return prev();
    case 'pause': return pause();
    case 'resume': case 'play': return resume();
    case 'vol': case 'volume': { const v = parseInt(arg, 10); if (Number.isNaN(v)) return toast(`현재 볼륨 ${S.volume}`); return setVolume(v); }
    case 'mini': case 'float': return setMode('mini');
    case 'disguise': S.disguise = !S.disguise; save(); renderAll(); return toast(S.disguise ? '위장 모드 켜짐' : '위장 모드 꺼짐');
    default: toast(`/${cmd} 명령어를 찾을 수 없어요.`);
  }
}

function sendChannel() {
  const input = $('#input');
  const text = input.value.trim();
  if (!text) return;
  input.value = ''; autoGrow(input);
  if (text.startsWith('/')) { const [, c, a] = text.match(/^\/(\S+)\s*([\s\S]*)$/) || []; return handleCommand((c || '').toLowerCase(), (a || '').trim()); }
  const ch = activeCh();
  const added = addLinks(ch, text);
  if (added.length) {
    renderView();
    if (!R.source) playItem(ch.id, added[0].id);
    else toast(added.length > 1 ? `${added.length}곡을 추가했어요.` : '곡을 추가했어요. 지금 곡이 끝나면 이어서 재생돼요.');
    return;
  }
  if (/https?:\/\//.test(text)) toast('재생할 수 있는 유튜브·Spotify 링크가 아니라서 일반 메시지로 보냈어요.');
  ch.items.push({ id: uid(), kind: 'text', text, mine: true, ts: Date.now() });   // 위장용 대화
  save(); renderChannel();
}

function sendPlaylist() {
  const input = $('#plInput');
  const text = input.value.trim();
  const pl = activePl();
  if (!text || !pl) return;
  const added = addLinks(pl, text, { withText: false });
  if (!added.length) return toast('유튜브·유튜브 뮤직·Spotify 링크를 붙여 넣어 주세요.');
  input.value = ''; autoGrow(input);
  renderView();
  toast(added.length > 1 ? `${added.length}곡을 추가했어요.` : '곡을 추가했어요.');
}

// ---------- 모드 ----------
function applyMode(m) {
  R.mode = m;
  hidePops();
  if (m === 'mini' && R.source === 'yt') R.threadOpen = true;
  requestAnimationFrame(() => { renderThread(); pushNow(); });
}
function setMode(m) {
  if (bridge) bridge.setMode(m);
  else applyMode(m);
}

// ---------- 팝오버 / 모달 ----------
function hidePops() {
  $$('.pop').forEach((p) => p.classList.add('hidden'));
  R.armed = null;
  $('#miLeave').textContent = '채널 나가기';
  $('#pmDelete').textContent = '플레이리스트 삭제';
}
function showPop(pop, anchor) {
  hidePops();
  const r = anchor.getBoundingClientRect();
  pop.classList.remove('hidden');
  pop.style.top = Math.min(window.innerHeight - pop.offsetHeight - 8, r.bottom + 6) + 'px';
  pop.style.left = Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, r.right - pop.offsetWidth)) + 'px';
}
function openModal(id) {
  $('#modalBack').classList.remove('hidden');
  $$('.modal').forEach((m) => m.classList.toggle('open', m.id === id));
}
function closeModal() { $('#modalBack').classList.add('hidden'); $$('.modal').forEach((m) => m.classList.remove('open')); layoutPlayer(); }

let promptCb = null;
function askName(title, value, cb, okLabel = '저장') {
  $('#promptTitle').textContent = title;
  $('#promptInput').value = value || '';
  $('#promptOk').textContent = okLabel;
  promptCb = cb;
  openModal('modalPrompt');
  setTimeout(() => { $('#promptInput').focus(); $('#promptInput').select(); }, 30);
}
const slugName = (s) => s.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9가-힣_-]/g, '');

function openGuide() {
  const mod = bridge?.platform === 'darwin' ? '⌘' : 'Ctrl';
  $$('[data-mod]').forEach((el) => { el.textContent = mod; });
  openModal('modalGuide');
}

// "다른 곳에 추가": 채널·플레이리스트 목록
function openAddTo(item, anchor) {
  const pop = $('#addPop');
  pop.innerHTML = `<div class="pop-title">추가할 곳</div>
    ${S.channels.map((c) => `<div class="pop-item" data-target="${c.id}"># ${esc(c.name)}</div>`).join('')}
    ${S.playlists.length ? '<div class="pop-sep"></div>' + S.playlists.map((p) => `<div class="pop-item" data-target="${p.id}">♪ ${esc(p.name)}</div>`).join('') : ''}
    <div class="pop-sep"></div><div class="pop-item" data-target="__new">+ 새 플레이리스트에 추가</div>`;
  pop.dataset.item = item.id;
  showPop(pop, anchor);
}
function addItemTo(item, targetId) {
  const go = (list) => { list.items.push(cloneTrack(item)); save(); renderView(); toast(`${chById(list.id) ? '#' + list.name : list.name}에 추가했어요.`); };
  if (targetId === '__new') {
    return askName('새 플레이리스트', '', (name) => { const p = { id: uid(), name: name.trim() || '새 플레이리스트', items: [] }; S.playlists.push(p); go(p); }, '만들기');
  }
  const list = getList(targetId); if (list) go(list);
}

function autoGrow(t) { t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight) + 'px'; }

// 목록 화면 공통 클릭 처리 (재생 / 다른 곳에 추가 / 삭제)
function bindList(boxSel, getListFn) {
  $(boxSel).addEventListener('click', (e) => {
    const list = getListFn(); if (!list) return;
    const play = e.target.closest('[data-play]');
    const add = e.target.closest('[data-addto]');
    const del = e.target.closest('[data-del]');
    if (add) { e.stopPropagation(); const it = list.items.find((i) => i.id === add.dataset.addto); if (it) openAddTo(it, add); return; }
    if (del) {
      stopIfRemoved(list.id, del.dataset.del);
      const idx = list.items.findIndex((i) => i.id === del.dataset.del);
      if (idx >= 0) list.items.splice(idx, 1);
      save(); renderAll(); return;
    }
    if (play) {
      if (R.now?.listId === list.id && R.now.itemId === play.dataset.play && R.source) { R.threadOpen = true; renderThread(); return; }
      playItem(list.id, play.dataset.play);
    }
  });
}

// ---------- 이벤트 ----------
function bind() {
  if (bridge) {
    document.body.classList.add(bridge.platform === 'darwin' ? 'mac' : 'winframe');
    bridge.onMode(applyMode);
    bridge.onHotkey((k) => { if (k === 'toggle-play') togglePlay(); if (k === 'panic') pause(); if (k === 'next') next(); if (k === 'prev') prev(); });
    $$('[data-win]').forEach((b) => b.addEventListener('click', () => bridge.win(b.dataset.win)));
  }
  window.addEventListener('beforeunload', () => { if (bridge?.setStateSync) bridge.setStateSync(S); else flush(); });

  // 왼쪽 탭
  $$('.rail-item').forEach((el) => el.addEventListener('click', () => setView(el.dataset.view)));
  $$('[data-go]').forEach((el) => el.addEventListener('click', () => setView(el.dataset.go)));
  $('#wsBadge').addEventListener('click', () => setView('home'));
  $('#btnWorkspace').addEventListener('click', () => setView('more'));

  // 홈
  $('#channelList').addEventListener('click', (e) => {
    const el = e.target.closest('[data-ch]'); if (!el) return;
    S.active = el.dataset.ch; save(); renderView();
  });
  $('#dmList').addEventListener('click', (e) => {
    const ed = e.target.closest('[data-edit-person]');
    if (ed) {
      const p = S.people.find((x) => x.id === ed.dataset.editPerson);
      if (p) askName('동료 이름 바꾸기', p.name, (name) => { if (name.trim()) { p.name = name.trim().slice(0, 20); save(); renderAll(); } });
    }
  });
  const addPerson = () => askName('동료 추가', '', (name) => {
    if (!name.trim()) return;
    S.people.push({ id: uid(), name: name.trim().slice(0, 20), color: PERSON_COLORS[S.people.length % PERSON_COLORS.length], online: true });
    save(); renderAll();
  }, '추가');
  $('#btnAddPerson').addEventListener('click', addPerson);
  $('#btnAddPerson2').addEventListener('click', addPerson);
  bindList('#messages', activeCh);

  const input = $('#input');
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendChannel(); } });
  input.addEventListener('input', () => { autoGrow(input); $('[data-send="input"]').classList.toggle('ready', !!input.value.trim()); });
  $('[data-send="input"]').addEventListener('click', sendChannel);

  // 채널 메뉴
  $('#btnChMenu').addEventListener('click', (e) => { e.stopPropagation(); showPop($('#chMenu'), $('#btnChMenu')); });
  $('#chTitle').addEventListener('click', (e) => { e.stopPropagation(); showPop($('#chMenu'), $('#btnChMenu')); });
  $('#miRename').addEventListener('click', () => {
    const ch = activeCh(); hidePops();
    if (ch.id === 'c1') return toast('#general 채널은 이름을 바꿀 수 없어요.');
    askName('채널 이름 바꾸기', ch.name, (name) => { const n = slugName(name); if (!n) return; if (n === 'general') return toast('general은 쓸 수 없는 이름이에요.'); ch.name = n; save(); renderAll(); });
  });
  $('#miSaveAsPl').addEventListener('click', () => {
    const ch = activeCh(); hidePops();
    askName('플레이리스트로 저장', ch.name, (name) => {
      S.playlists.push({ id: uid(), name: name.trim() || ch.name, items: ch.items.filter(isTrack).map((t) => cloneTrack(t)) });
      save(); toast('DM 탭에 플레이리스트로 저장했어요.');
    }, '저장');
  });
  $('#miLeave').addEventListener('click', (e) => {
    e.stopPropagation();
    const ch = activeCh();
    if (ch.id === 'c1') { hidePops(); return toast('#general 채널은 나갈 수 없어요.'); }
    if (R.armed !== 'leave') { R.armed = 'leave'; e.target.textContent = '한 번 더 누르면 나가요 (곡 목록 삭제)'; return; }
    stopIfRemoved(ch.id);
    S.channels = S.channels.filter((c) => c.id !== ch.id); S.active = 'c1';
    hidePops(); save(); renderAll();
  });

  // 채널 추가 (플레이리스트 가져오기)
  $('#btnAddChannel').addEventListener('click', () => {
    $('#newChName').value = '';
    $('#newChPl').innerHTML = '<option value="">가져오지 않기 (빈 채널)</option>' + S.playlists.map((p) => `<option value="${p.id}">${esc(p.name)} (곡 ${p.items.length}개)</option>`).join('');
    openModal('modalChannel');
    setTimeout(() => $('#newChName').focus(), 30);
  });
  $('#newChPl').addEventListener('change', () => {
    const p = plById($('#newChPl').value);
    if (p && !$('#newChName').value.trim()) $('#newChName').value = slugName(p.name);
  });
  $('#btnCreateChannel').addEventListener('click', () => {
    const name = slugName($('#newChName').value);
    if (!name) return toast('채널 이름을 입력해 주세요.');
    if (name === 'general' || S.channels.some((c) => c.name === name)) return toast('이미 있는 채널 이름이에요.');
    const p = plById($('#newChPl').value);
    const c = { id: uid(), name, items: p ? p.items.map((t) => cloneTrack(t)) : [] };
    S.channels.push(c); S.active = c.id;
    closeModal(); save(); setView('home');
    if (p) toast(`'${p.name}' 플레이리스트의 곡 ${p.items.length}개를 가져왔어요.`);
  });

  // DM = 플레이리스트
  const newPlaylist = () => askName('새 플레이리스트', '', (name) => {
    const p = { id: uid(), name: name.trim() || `플레이리스트 ${S.playlists.length + 1}`, items: [] };
    S.playlists.push(p); S.activePl = p.id; save(); setView('dm');
  }, '만들기');
  $('#btnNewPlaylist').addEventListener('click', newPlaylist);
  $('#btnComposeHome').addEventListener('click', newPlaylist);
  $('#playlistList').addEventListener('click', (e) => {
    if (e.target.closest('#btnNewPlaylist2')) return newPlaylist();
    const el = e.target.closest('[data-pl]'); if (!el) return;
    S.activePl = el.dataset.pl; save(); renderView();
  });
  $('#plMessages').addEventListener('click', (e) => { if (e.target.closest('#btnNewPlaylist3')) newPlaylist(); });
  bindList('#plMessages', activePl);
  const plInput = $('#plInput');
  plInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendPlaylist(); } });
  plInput.addEventListener('input', () => { autoGrow(plInput); $('[data-send="plInput"]').classList.toggle('ready', !!plInput.value.trim()); });
  $('[data-send="plInput"]').addEventListener('click', sendPlaylist);
  $('#btnPlPlay').addEventListener('click', () => { const p = activePl(); const f = p && playable(p)[0]; if (f) playItem(p.id, f.id); else toast('곡을 먼저 추가해 주세요.'); });
  $('#btnPlMenu').addEventListener('click', (e) => { e.stopPropagation(); showPop($('#plMenu'), $('#btnPlMenu')); });
  $('#plTitle').addEventListener('click', (e) => { if (!activePl()) return; e.stopPropagation(); showPop($('#plMenu'), $('#btnPlMenu')); });
  $('#pmRename').addEventListener('click', () => {
    const p = activePl(); hidePops(); if (!p) return;
    askName('플레이리스트 이름 바꾸기', p.name, (name) => { if (name.trim()) { p.name = name.trim().slice(0, 40); save(); renderAll(); } });
  });
  $('#pmToChannel').addEventListener('click', () => {
    const p = activePl(); hidePops(); if (!p) return;
    $('#btnAddChannel').click();
    $('#newChPl').value = p.id; $('#newChName').value = slugName(p.name);
  });
  $('#pmDelete').addEventListener('click', (e) => {
    e.stopPropagation();
    const p = activePl(); if (!p) return;
    if (R.armed !== 'pldel') { R.armed = 'pldel'; e.target.textContent = '한 번 더 누르면 삭제돼요'; return; }
    stopIfRemoved(p.id);
    S.playlists = S.playlists.filter((x) => x.id !== p.id); S.activePl = S.playlists[0]?.id || null;
    hidePops(); save(); renderAll();
  });

  // 내 활동
  $('#activityFilters').addEventListener('click', (e) => { const el = e.target.closest('[data-filter]'); if (el) { R.actFilter = el.dataset.filter; renderView(); } });
  bindList('#activityList', () => HISTORY_LIST);
  $('#btnClearHistory').addEventListener('click', (e) => {
    if (!S.history.length) return;
    if (R.armed !== 'clear') { R.armed = 'clear'; e.target.textContent = '한 번 더 누르면 전부 삭제'; setTimeout(() => { if (R.armed === 'clear') { R.armed = null; e.target.textContent = '기록 전체 삭제'; } }, 3000); return; }
    R.armed = null; e.target.textContent = '기록 전체 삭제';
    stopIfRemoved('history'); S.history = []; save(); renderAll();
  });

  // 다른 곳에 추가 팝오버
  $('#addPop').addEventListener('click', (e) => {
    const el = e.target.closest('[data-target]'); if (!el) return;
    const itemId = $('#addPop').dataset.item;
    const item = [...S.channels, ...S.playlists, HISTORY_LIST].flatMap((l) => l.items).find((i) => i.id === itemId);
    hidePops();
    if (item) addItemTo(item, el.dataset.target);
  });

  // 더 보기 = 설정 (바꾸면 바로 저장)
  $('#setWs').addEventListener('input', (e) => { S.workspace = e.target.value.trim() || 'Acme Corp'; save(); renderRail(); });
  $('#setMe').addEventListener('input', (e) => { S.me = e.target.value.trim() || '나'; save(); });
  $('#setDisguise').addEventListener('change', (e) => { S.disguise = e.target.checked; save(); renderThread(); });
  $('#setFloatTheme').addEventListener('change', (e) => { S.floatTheme = e.target.value; save(); pushNow(); });
  $('#setSpLogCh').addEventListener('change', (e) => { S.spotifyLogChannel = e.target.value; save(); });
  $('#peopleEditor').addEventListener('input', (e) => {
    const id = e.target.dataset.pname; if (!id) return;
    const p = S.people.find((x) => x.id === id); if (p) { p.name = e.target.value.slice(0, 20) || p.name; save(); }
  });
  $('#peopleEditor').addEventListener('change', (e) => {
    const id = e.target.dataset.ponline; if (!id) return;
    const p = S.people.find((x) => x.id === id); if (p) { p.online = e.target.checked; save(); }
  });
  $('#peopleEditor').addEventListener('click', (e) => {
    const del = e.target.closest('[data-pdel]'); if (!del) return;
    if (S.people.length <= 1) return toast('최소 한 명은 있어야 해요.');
    S.people = S.people.filter((p) => p.id !== del.dataset.pdel); save();
    $('#peopleEditor').innerHTML = ''; renderSettings();
  });
  $$('[data-anchor]').forEach((el) => el.addEventListener('click', () => $('#' + el.dataset.anchor).scrollIntoView({ behavior: 'smooth', block: 'start' })));
  $('#btnOpenGuide').addEventListener('click', openGuide);
  $('#btnSpConnect').addEventListener('click', async () => {
    if (!bridge) return toast('데스크탑 앱에서 연결할 수 있어요.');
    try { await bridge.spotifyLogin(); R.sp.connected = true; renderSettings(); toast('Spotify 계정 연결 완료'); }
    catch { toast('연결하지 못했어요. 이 계정이 앱 사용자 목록에 등록돼 있는지 확인해 주세요.'); }
  });
  $('#btnSpDisconnect').addEventListener('click', async () => { if (bridge) await bridge.spotifyLogout(); R.sp.connected = false; renderSettings(); });

  // 스레드 / 플레이어
  $('#btnCloseThread').addEventListener('click', () => { R.threadOpen = false; if (R.source === 'yt') pause(); renderThread(); });
  $('#btnMini').addEventListener('click', () => setMode('mini'));
  $('#btnHuddle').addEventListener('click', (e) => { e.stopPropagation(); showPop($('#huddlePop'), $('#btnHuddle')); });
  $('#hpPrev').addEventListener('click', prev);
  $('#hpNext').addEventListener('click', next);
  $('#hpToggle').addEventListener('click', togglePlay);
  $('#hpVol').addEventListener('input', (e) => setVolume(+e.target.value));
  $('#hbPrev').addEventListener('click', prev);
  $('#hbNext').addEventListener('click', next);
  $('#hbToggle').addEventListener('click', togglePlay);
  $('#hbLeave').addEventListener('click', () => { pause(); R.source = null; R.now = null; R.threadOpen = false; clearInterval(R.sp.poll); renderAll(); });

  // 모달
  $('#btnHelp').addEventListener('click', openGuide);
  $('#btnGuideStart').addEventListener('click', () => { S.onboarded = true; save(); closeModal(); setTimeout(() => $('#input').focus(), 50); });
  $('#promptOk').addEventListener('click', () => { const cb = promptCb; promptCb = null; closeModal(); if (cb) cb($('#promptInput').value); });
  $('#promptInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('#promptOk').click(); } });
  $('#newChName').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('#btnCreateChannel').click(); } });
  $('#modalBack').addEventListener('click', (e) => { if (e.target.id === 'modalBack' || e.target.closest('[data-close]')) { promptCb = null; closeModal(); } });
  document.addEventListener('click', (e) => { if (!e.target.closest('.pop')) hidePops(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { hidePops(); closeModal(); } });

  window.addEventListener('resize', layoutPlayer);
  new ResizeObserver(layoutPlayer).observe($('#slotThread'));
}

// ---------- 시작 ----------
(async function init() {
  await load();
  $('#hpVol').value = S.volume;
  bind();
  startSpotifyLocal();
  renderAll();
  loadYouTubeAPI();
  if (!S.onboarded) openGuide();   // 처음 실행할 때 사용법 안내
  // 예전 버전에서 제목 없이 저장된 곡 채우기
  [...S.channels, ...S.playlists, HISTORY_LIST].forEach((l) => l.items.forEach((i) => { if (isTrack(i) && !i.title) fillMeta(i); }));
})();
