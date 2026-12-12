// Workspace — 화면 로직
// 채널 = 재생목록, 메시지 = 곡, 스레드 패널 = 유튜브 플레이어, 허들 = 스포티파이 재생
'use strict';

const bridge = window.desk || null; // Electron 밖(브라우저 미리보기)에서는 null

// ---------- 위장용 데이터 ----------
const PEOPLE = [
  { n: '김지훈', c: '#7c9cbf' }, { n: '박서연', c: '#c48a9a' }, { n: '이도윤', c: '#8fa98a' },
  { n: '최하은', c: '#c49a6c' }, { n: '정민재', c: '#9a8fbf' }, { n: '한예린', c: '#7fb3a8' }
];
const ME_COLOR = '#8b8fa3';
// 기본 프로필 이미지 (사람 실루엣)
const PERSON = '<svg class="person" viewBox="0 0 36 36"><circle cx="18" cy="14" r="6.6"/><path d="M5 36c0-7.6 5.8-12.6 13-12.6S31 28.4 31 36z"/></svg>';
const PHRASES = [
  '3분기 리뷰 자료 공유드립니다', '어제 논의한 내용 정리 영상이에요', '온보딩 세션 녹화본 올립니다',
  '디자인 QA 화면 녹화 공유드려요', '고객 인터뷰 녹화본 참고 부탁드려요 🙏', '주간 싱크 녹화본입니다',
  '데모 영상 확인 부탁드려요', '레퍼런스로 보면 좋을 것 같아서 공유해요', '릴리즈 노트 설명 영상이에요',
  '버그 재현 영상입니다. 확인 부탁드려요', '세미나 다시보기 링크 공유해요', '타운홀 녹화본 올라왔어요',
  '경쟁사 분석 정리 영상입니다', '프로토타입 시연 영상이에요', '킥오프 미팅 녹화본 공유드립니다'
];
const FILES = [
  'Q3_review_recording.mp4', 'weekly_sync_1211.mp4', 'onboarding_session_02.mp4', 'design_QA_screen.mov',
  'customer_interview_07.mp4', 'demo_walkthrough_v3.mp4', 'release_notes_brief.mp4', 'bug_repro_android.mov',
  'townhall_dec.mp4', 'kickoff_recording.mp4'
];
const AUDIO_PHRASES = ['스탠드업 녹음 공유드려요', '회의 녹음본 올립니다', '인터뷰 녹음 참고 부탁드려요', '어제 싱크 콜 녹음이에요', '브레인스토밍 녹음 공유해요'];
const AUDIO_FILES = ['meeting_audio_1211.m4a', 'standup_rec.m4a', 'interview_audio_03.m4a', 'sync_call_notes.m4a', 'brainstorm_rec.m4a'];
const REPLIES = ['확인했습니다!', '감사합니다 🙏', '공유 감사해요', '오 좋네요 👍', '참고하겠습니다', '👀', '내일 싱크 때 같이 봐요', '넵 확인 중이에요', '이거 정리 잘 됐네요'];
const REACTS = ['👍', '🙏', '👀', '✅', '🙌'];

// ---------- 유틸 ----------
const $ = (s) => document.querySelector(s);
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
function toast(msg, ms = 2600) {
  const el = $('#toast'); el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hidden'), ms);
}
const ICON = {
  video: '<svg viewBox="0 0 20 20"><rect x="3" y="5" width="10" height="10" rx="2"/><path d="m13 9 4-2.5v7L13 11"/></svg>',
  audio: '<svg viewBox="0 0 20 20"><path d="M8 15V5l8-1.5v10"/><circle cx="6" cy="15" r="2"/><circle cx="14" cy="13.5" r="2"/></svg>',
  reply: '<svg viewBox="0 0 20 20"><path d="M4 5h12v8H9l-3 3v-3H4z"/></svg>',
  emoji: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><path d="M7.5 11.5a3 3 0 0 0 5 0"/><path d="M8 8.2v.1M12 8.2v.1"/></svg>',
  trash: '<svg viewBox="0 0 20 20"><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6"/></svg>',
  speaker: '<svg viewBox="0 0 20 20"><path d="M4 8v4h3l4 3V5L7 8z"/><path d="M14 7.5a3.5 3.5 0 0 1 0 5"/></svg>',
  headphone: '<svg viewBox="0 0 20 20"><path d="M4 12v-1a6 6 0 0 1 12 0v1M4 12h2.5v4H4zM13.5 12H16v4h-2.5z"/></svg>'
};

// ---------- 상태 ----------
const DEFAULT_STATE = () => ({
  workspace: 'Acme Corp',
  me: '나',
  disguise: true,
  floatTheme: 'auto',
  onboarded: false,
  volume: 60,
  active: 'c1',
  channels: [
    {
      id: 'c1', name: 'general', type: 'youtube',
      items: [{ id: 'seed1', kind: 'yt', videoId: 'jfKfPfyJRdk', title: 'lofi hip hop radio 📚 beats to relax/study to', author: 'Lofi Girl', ts: Date.now() - 1000 * 60 * 42 }]
    },
    { id: 'c2', name: 'marketing-sync', type: 'youtube', items: [] },
    { id: 'c3', name: 'data-pipeline', type: 'spotify', items: [] }
  ]
});

let S = DEFAULT_STATE();
const R = {                       // 저장하지 않는 실행 상태
  mode: 'full',
  now: null,                       // { chId, itemId }
  source: null,                    // 'yt' | 'sp' | null
  yt: null, ytReady: false, ytPlaying: false, pendingVideo: null,
  sp: { connected: false, playing: false, progress: 0, duration: 0, track: null, poll: null },
  ephemeral: {},                   // chId -> [{ id, kind, rows }]
  threadOpen: false,
  leaveArmed: false,
  renameMode: false,
  cfg: { appName: 'Workspace', hasYoutubeKey: false, hasSpotifyClient: false },
  spl: { lastKey: null, wasPlaying: false, running: false, timer: null }   // Spotify 앱(로컬) 상태
};

const chById = (id) => S.channels.find((c) => c.id === id);
const activeCh = () => chById(S.active) || S.channels[0];
const findItem = (chId, itemId) => chById(chId)?.items.find((i) => i.id === itemId);
const nowItem = () => (R.now ? findItem(R.now.chId, R.now.itemId) : null);

function disguiseOf(item) {
  const h = hash(item.id);
  const person = item.mine ? { n: S.me, c: ME_COLOR } : pick(PEOPLE, h);
  const replies = [];
  const nrep = (h % 3) + 1;
  for (let k = 0; k < nrep; k++) {
    let p = pick(PEOPLE, h, k + 1);
    if (p.n === person.n) p = pick(PEOPLE, h, k + 4);
    replies.push({ p, text: pick(REPLIES, h, k), ts: (item.ts || Date.now()) + (k + 1) * 1000 * 60 * ((h % 7) + 2) });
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
  saveTimer = setTimeout(() => {
    if (bridge) bridge.setState(S);
    else { try { localStorage.setItem('workspace-state', JSON.stringify(S)); } catch { /* 미리보기에서는 무시 */ } }
  }, 300);
}
async function load() {
  if (bridge) {
    const st = await bridge.getState();
    if (st.app) S = { ...DEFAULT_STATE(), ...st.app };
    R.sp.connected = st.spotifyConnected;
    if (st.config) R.cfg = st.config;
    document.title = R.cfg.appName;
  } else {
    try { const raw = localStorage.getItem('workspace-state'); if (raw) S = { ...DEFAULT_STATE(), ...JSON.parse(raw) }; } catch { /* 무시 */ }
  }
}

// ---------- 렌더: 사이드바 ----------
function renderSidebar() {
  $('#wsName').textContent = S.workspace;
  $('#searchLabel').textContent = `${S.workspace} 검색`;
  const initials = S.workspace.replace(/[^A-Za-z가-힣0-9 ]/g, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'W';
  $('#wsBadge').textContent = initials;
  $('#meAvatar').innerHTML = PERSON; $('#meAvatar').style.background = ME_COLOR;

  $('#channelList').innerHTML = S.channels.map((c) => {
    const live = R.now?.chId === c.id && R.source;
    return `<div class="sb-item ${c.id === S.active ? 'active' : ''}" data-ch="${c.id}">
      <span class="hash">#</span>${esc(c.name)}${live ? `<span class="live">${c.type === 'spotify' ? ICON.headphone : ICON.speaker}</span>` : ''}</div>`;
  }).join('');

  const dms = [{ p: PEOPLE[0], on: true }, { p: PEOPLE[1], on: true, count: 1 }, { p: PEOPLE[2], on: false }, { p: { n: S.me, c: ME_COLOR }, on: true, me: true }];
  $('#dmList').innerHTML = dms.map((d) => `<div class="sb-item ${d.count ? 'unread' : ''}"><span class="sb-dm-av" style="background:${d.p.c}">${PERSON}<i class="${d.on ? 'on' : 'off'}"></i></span>${esc(d.p.n)}${d.me && S.me !== '나' ? ' <span style="opacity:.6">나</span>' : ''}${d.count ? `<span class="count">${d.count}</span>` : ''}</div>`).join('');
}

// ---------- 렌더: 채널 ----------
function msgHTML(item, ch, prev) {
  const d = disguiseOf(item);
  const sameAuthor = prev && disguiseOf(prev).person.n === d.person.n && Math.abs((item.ts || 0) - (prev.ts || 0)) < 5 * 60 * 1000;
  const playing = R.now?.itemId === item.id && R.source;
  let body = '';

  if (item.kind === 'text') {
    body = `<div class="msg-text">${esc(item.text).replace(/\n/g, '<br>')}</div>`;
  } else {
    const realTitle = item.kind === 'yt' ? item.title || (item.videoId ? `youtu.be/${item.videoId}` : 'YouTube 재생목록') : `${item.title}${item.artist ? ' — ' + item.artist : ''}`;
    const text = S.disguise ? d.phrase : (item.mine && item.text ? item.text : realTitle);
    body += `<div class="msg-text" title="${esc(realTitle)}">${esc(text)}</div>`;
    if (S.disguise) {
      const isAudio = item.kind === 'sp';
      body += `<div class="file-card" data-play="${item.id}" title="${esc(realTitle)}">
        <div class="file-ico" style="background:${isAudio ? '#2bac76' : '#e01e5a'}">${isAudio ? ICON.audio : ICON.video}</div>
        <div class="file-meta"><b>${esc(item.isContext ? 'meeting_notes_playlist.m4a' : d.file)}</b><span>${isAudio ? '오디오' : '동영상'} · 클릭해서 스레드에서 보기</span></div></div>`;
    } else if (item.kind === 'yt') {
      body += `<div class="unfurl" data-play="${item.id}"><div class="uf-src"><i style="background:#f00"></i>YouTube</div>
        <div class="uf-title">${esc(item.title || item.videoId || 'YouTube 재생목록')}</div>
        ${item.videoId ? `<img src="https://i.ytimg.com/vi/${esc(item.videoId)}/mqdefault.jpg" alt="">` : ''}</div>`;
    } else {
      body += `<div class="unfurl" data-play="${item.id}"><div class="uf-src"><i style="background:#1db954;border-radius:50%"></i>Spotify</div>
        <div class="uf-title">${esc(realTitle)}</div>${item.art ? `<img src="${esc(item.art)}" alt="" style="width:120px;height:120px">` : ''}</div>`;
    }
    if (d.react.length) body += `<div class="reactions">${d.react.map((r) => `<span>${r.e} ${r.n}</span>`).join('')}</div>`;
    const last = d.replies[d.replies.length - 1];
    body += `<div class="thread-link" data-play="${item.id}"><span class="mini-av">${d.replies.map((r) => `<span class="avatar" style="background:${r.p.c}">${PERSON}</span>`).join('')}</span>답글 ${d.replies.length}개 <span class="g">마지막 답글 ${fmtTime(last.ts)}</span></div>`;
  }

  return `<div class="msg ${sameAuthor && item.kind === 'text' ? 'cont' : ''} ${playing ? 'playing' : ''}" data-id="${item.id}">
    <div class="avatar" style="background:${d.person.c}">${PERSON}</div>
    <div class="msg-main">
      ${sameAuthor && item.kind === 'text' ? '' : `<div class="msg-head"><b>${esc(d.person.n)}</b><time>${fmtTime(item.ts || Date.now())}</time></div>`}
      ${body}
    </div>
    <div class="msg-tools">
      <button title="반응 추가">${ICON.emoji}</button>
      ${item.kind !== 'text' ? `<button title="스레드에 답글 달기" data-play="${item.id}">${ICON.reply}</button>` : ''}
      <button title="삭제" data-del="${item.id}">${ICON.trash}</button>
    </div>
  </div>`;
}

function ephemeralHTML(e) {
  const rows = e.rows.map((r, i) => `<div class="eph-row"><span title="${esc(r.label)}">${esc(r.label)}</span><button class="btn-sm" data-eph="${e.id}" data-row="${i}">추가</button></div>`).join('');
  return `<div class="ephemeral"><div class="eph-note">👁 나에게만 표시 · <a href="#" data-dismiss="${e.id}">닫기</a></div>${e.title ? `<div style="margin-bottom:4px">${esc(e.title)}</div>` : ''}${rows}</div>`;
}

function renderChannel() {
  const ch = activeCh();
  $('#chTitle').innerHTML = `# ${esc(ch.name)} <svg viewBox="0 0 20 20"><path d="m6 8 4 4 4-4"/></svg>`;
  $('#input').placeholder = `#${ch.name}에 메시지 보내기`;
  const h = hash(ch.id);
  $('#chMembers').innerHTML = `<span class="stack">${[0, 1, 2].map((k) => { const p = pick(PEOPLE, h, k); return `<span class="avatar" style="background:${p.c}">${PERSON}</span>`; }).join('')}</span><span style="margin-left:8px">${12 + (h % 30)}</span>`;
  $('#btnHuddle').classList.toggle('on', !!R.source);

  let html = `<div class="ch-intro"><h2># ${esc(ch.name)}</h2><p>${ch.type === 'spotify' ? '데이터 파이프라인 관련 공유와 허들을 위한 채널입니다.' : '이 채널에서 팀의 공유 자료와 논의를 확인하세요.'} 이 채널의 시작입니다.</p></div>`;
  let lastDay = null, prev = null;
  for (const it of ch.items) {
    const dl = dayLabel(it.ts || Date.now());
    if (dl !== lastDay) { html += `<div class="day"><span>${dl}</span></div>`; lastDay = dl; prev = null; }
    html += msgHTML(it, ch, prev);
    prev = it;
  }
  for (const e of R.ephemeral[ch.id] || []) html += ephemeralHTML(e);
  const box = $('#messages');
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.innerHTML = html;
  if (atBottom || renderChannel.first !== ch.id) box.scrollTop = box.scrollHeight;
  renderChannel.first = ch.id;
}

// ---------- 렌더: 스레드 / 미니 / 허들 ----------
function spCardHTML() {
  const t = R.sp.track;
  const pct = R.sp.duration ? Math.min(100, (R.sp.progress / R.sp.duration) * 100) : 0;
  const title = S.disguise ? '화면 공유 중' : t?.name || '재생 대기 중';
  const sub = S.disguise ? `${disguiseOf(nowItem() || { id: 'x' }).person.n} 님이 발표 중 · ${fmtDur(R.sp.progress)}` : (t ? `${t.artists} · ${fmtDur(R.sp.progress)} / ${fmtDur(R.sp.duration)}` : '');
  const art = !S.disguise && t?.art ? `<img src="${esc(t.art)}" alt="">` : `<div class="sp-ph">${ICON.headphone}</div>`;
  return `<div class="sp-top"><span class="hb-dot"></span>허들 · #${esc(chById(R.now?.chId)?.name || '')}</div>
    <div class="sp-main">${art}<div style="min-width:0"><div class="sp-t" title="${esc(t ? t.name + ' — ' + t.artists : '')}">${esc(title)}</div><div class="sp-a">${esc(sub)}</div></div></div>
    <div class="sp-bar"><i style="width:${pct}%"></i></div>
    ${S.disguise ? '' : '<div class="sp-src">Spotify에서 재생 중</div>'}`;
}

function renderThread() {
  const item = nowItem();
  const th = $('#thread');
  if (!item || !R.threadOpen) { th.classList.add('hidden'); layoutPlayer(); return; }
  th.classList.remove('hidden');
  const ch = chById(R.now.chId);
  const d = disguiseOf(item);
  $('#thChannel').textContent = `# ${ch.name}`;
  const realTitle = item.kind === 'yt' ? item.title || item.videoId || 'YouTube 재생목록' : `${item.title} — ${item.artist || ''}`;
  $('#thParent').innerHTML = `<div class="avatar" style="background:${d.person.c}">${PERSON}</div>
    <div class="msg-main"><div class="msg-head"><b>${esc(d.person.n)}</b><time>${fmtTime(item.ts)}</time></div>
    <div class="msg-text" title="${esc(realTitle)}">${esc(S.disguise ? d.phrase : realTitle)}</div></div>`;
  const isYt = item.kind === 'yt';
  $('#slotThread').classList.toggle('hidden', !isYt);
  $('#spCardThread').classList.toggle('hidden', isYt);
  if (!isYt) $('#spCardThread').innerHTML = spCardHTML();
  $('#thReplyCount').textContent = `답글 ${d.replies.length}개`;
  $('#thReplies').innerHTML = d.replies.map((r) => `<div class="msg"><div class="avatar" style="background:${r.p.c}">${PERSON}</div><div class="msg-main"><div class="msg-head"><b>${esc(r.p.n)}</b><time>${fmtTime(r.ts)}</time></div><div class="msg-text">${esc(r.text)}</div></div></div>`).join('');
  layoutPlayer();
}

// 플로팅 창에 보낼 지금 재생 정보 (사람 이름·곡 제목·커버는 보내지 않음)
function pushNow() {
  const item = nowItem();
  const playing = R.source === 'yt' ? R.ytPlaying : R.source === 'sp' ? R.sp.playing : false;
  if (bridge) bridge.pushNow({ appName: R.cfg.appName, playing, theme: S.floatTheme || 'auto' });
}

function renderHuddle() {
  const on = R.source === 'sp';
  $('#huddleBar').classList.toggle('hidden', !on);
  if (!on) return;
  const ch = chById(R.now.chId);
  $('#hbLabel').textContent = `#${ch?.name || ''} 허들`;
  $('#hbTime').textContent = fmtDur(R.sp.progress);
  const h = hash(ch?.id || '');
  $('#hbAvatars').innerHTML = [0, 1, 2].map((k) => { const p = pick(PEOPLE, h, k); return `<span class="avatar" style="background:${p.c}">${PERSON}</span>`; }).join('');
  $('#hbToggle').classList.toggle('muted', !R.sp.playing);
}

function updateToggleLabels() {
  const playing = R.source === 'yt' ? R.ytPlaying : R.source === 'sp' ? R.sp.playing : false;
  $('#hpToggle').textContent = playing ? '일시정지' : '재생';
  $('#hbToggle').classList.toggle('muted', !playing);
  pushNow();
}

function renderAll() {
  renderSidebar(); renderChannel(); renderThread(); renderHuddle(); updateToggleLabels();
}

// ---------- 유튜브 플레이어 ----------
// 정책상 플레이어는 항상 200×200 이상으로 보여야 함 → 숨겨야 할 땐 일시정지
function layoutPlayer() {
  const host = $('#playerHost');
  const item = nowItem();
  if (R.mode === 'mini') return;     // 플로팅 창 모드: 전체 창은 숨겨져 있고 재생은 계속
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
        onError: () => { toast('이 영상은 다른 사이트에서 재생할 수 없어요. 다음 곡으로 넘어갈게요.'); setTimeout(next, 800); }
      }
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(s);
}

function ytPlay(item) {
  if (!R.ytReady) { R.pendingVideo = item; return; }
  if (isList(item)) R.yt.loadPlaylist({ list: item.listId, listType: 'playlist', index: 0 });
  else R.yt.loadVideoById(item.videoId);
}

// ---------- 스포티파이 ----------
async function sp(method, path, body, query) {
  if (!bridge) { toast('Spotify 연동은 데스크탑 앱에서만 동작해요.'); return { status: 0 }; }
  const res = await bridge.spotify({ method, path, body, query });
  if (res.error === 'not_connected') toast('환경설정에서 Spotify를 먼저 연결해 주세요.');
  return res;
}

const spApi = () => R.sp.connected;
const toUri = (u) => { const m = String(u || '').match(/(track|playlist|album)[/:]([A-Za-z0-9]{22})/); return m ? `spotify:${m[1]}:${m[2]}` : null; };

async function spLocal(cmd, uri) {
  if (!bridge) { toast('Spotify 연동은 데스크탑 앱에서만 동작해요.'); return false; }
  if (!R.spl.running && cmd !== 'pause') { toast('Spotify 앱을 먼저 켜 주세요. 켜 두면 자동으로 연결돼요.'); return false; }
  if (cmd === 'play' && uri && bridge.platform !== 'darwin') { window.open(uri); return true; } // 윈도우: Spotify 앱에서 해당 곡 열기
  return bridge.splCmd(cmd, uri);
}

async function spPlayItem(ch, item) {
  if (!spApi()) { const ok = await spLocal('play', item.uri); if (ok) R.sp.playing = true; return ok; }
  const tracks = ch.items.filter((i) => i.kind === 'sp' && !i.isContext);
  const body = item.isContext
    ? { context_uri: item.uri }
    : { uris: tracks.map((t) => t.uri), offset: { position: Math.max(0, tracks.indexOf(item)) } };
  let res = await sp('PUT', '/me/player/play', body);
  if (res.status === 404) {
    const dev = await sp('GET', '/me/player/devices');
    const d = dev.data?.devices?.[0];
    if (!d) { addEphemeral(ch.id, { title: '재생할 기기가 없어요. Spotify 앱(데스크탑·웹·휴대폰)을 한 번 열어 둔 뒤 다시 눌러 주세요.', rows: [] }); return false; }
    res = await sp('PUT', '/me/player/play', body, { device_id: d.id });
  }
  if (res.status === 403) { addEphemeral(ch.id, { title: '재생 제어는 Spotify Premium 계정에서만 가능해요.', rows: [] }); return false; }
  if (res.status >= 400 || res.status === 0) { if (res.status) toast(`Spotify 오류 (${res.status})`); return false; }
  R.sp.playing = true;
  startSpPoll();
  sp('PUT', '/me/player/volume', null, { volume_percent: String(S.volume) });
  return true;
}

function startSpPoll() {
  clearInterval(R.sp.poll);
  const tick = async () => {
    if (R.source !== 'sp') return clearInterval(R.sp.poll);
    const res = await sp('GET', '/me/player');
    if (res.status !== 200 || !res.data) return;
    const p = res.data;
    R.sp.playing = p.is_playing;
    R.sp.progress = p.progress_ms || 0;
    if (p.item) {
      R.sp.duration = p.item.duration_ms;
      R.sp.track = { name: p.item.name, artists: (p.item.artists || []).map((a) => a.name).join(', '), art: p.item.album?.images?.[1]?.url || p.item.album?.images?.[0]?.url, uri: p.item.uri };
      const ch = chById(R.now?.chId);
      const match = ch?.items.find((i) => i.uri === p.item.uri);
      if (match && match.id !== R.now.itemId) { R.now.itemId = match.id; renderChannel(); renderThread(); }
    }
    if (!$('#spCardThread').classList.contains('hidden')) $('#spCardThread').innerHTML = spCardHTML();
    renderHuddle(); updateToggleLabels();
  };
  tick();
  R.sp.poll = setInterval(tick, 3000);
}

function startSpotifyLocal() {
  if (!bridge || bridge.platform === 'linux') return;
  const tick = async () => {
    if (spApi() && R.source === 'sp') return; // 계정 연결 모드는 Web API로 추적
    let st;
    try { st = await bridge.splState(); } catch { return; }
    R.spl.running = !!st.running;
    if (!st.running) { if (R.source === 'sp') { R.sp.playing = false; renderHuddle(); updateToggleLabels(); } R.spl.wasPlaying = false; return; }
    const started = st.playing && !R.spl.wasPlaying;
    R.spl.wasPlaying = !!st.playing;
    if (st.name) {
      const key = st.uri || `${st.name}|${st.artist}`;
      let ch = (R.now && chById(R.now.chId)?.type === 'spotify' && chById(R.now.chId)) || S.channels.find((c) => c.type === 'spotify');
      if (!ch) { ch = { id: uid(), name: 'data-pipeline', type: 'spotify', items: [] }; S.channels.push(ch); }
      let item = ch.items.find((i) => i.kind === 'sp' && (i.uri ? i.uri === st.uri : `${i.title}|${i.artist}` === key));
      if (!item && st.uri) item = ch.items.find((i) => i.kind === 'sp' && i.uri === st.uri);
      if (!item && st.playing) { item = { id: uid(), kind: 'sp', uri: st.uri || null, title: st.name, artist: st.artist, art: st.art || null, ts: Date.now() }; ch.items.push(item); save(); }
      else if (item && !item.title) { item.title = st.name; item.artist = st.artist; item.art = st.art || null; save(); }
      R.sp.track = { name: st.name, artists: st.artist, art: st.art || null };
      R.sp.progress = st.progress || 0; R.sp.duration = st.duration || 0;
      if (item && (started || (R.source === 'sp' && key !== R.spl.lastKey))) {
        if (started && R.source === 'yt' && R.yt) R.yt.pauseVideo();
        R.source = 'sp'; R.now = { chId: ch.id, itemId: item.id };
        if (R.mode !== 'mini') R.threadOpen = true;
        R.spl.lastKey = key;
        R.sp.playing = !!st.playing;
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
  tick();
  R.spl.timer = setInterval(tick, 2500);
}

const spTrackItem = (t) => ({ id: uid(), kind: 'sp', uri: t.uri, title: t.name, artist: (t.artists || []).map((a) => a.name).join(', '), art: t.album?.images?.[1]?.url || t.album?.images?.[0]?.url, ts: Date.now() });
const spPlaylistItem = (p) => ({ id: uid(), kind: 'sp', isContext: true, uri: p.uri, title: p.name, artist: `플레이리스트 · ${p.tracks?.total ?? ''}곡`, art: p.images?.[0]?.url, ts: Date.now() });

// ---------- 재생 제어 ----------
async function playItem(chId, itemId) {
  const ch = chById(chId); const item = findItem(chId, itemId);
  if (!item || item.kind === 'text') return;
  if (item.kind === 'yt') {
    if (R.source === 'sp') { spApi() ? sp('PUT', '/me/player/pause') : spLocal('pause'); clearInterval(R.sp.poll); }
    R.now = { chId, itemId }; R.source = 'yt'; R.threadOpen = true;
    renderAll();                       // 먼저 플레이어를 보이게 한 뒤
    ytPlay(item);              // 재생 시작
  } else {
    if (R.source === 'yt' && R.yt) R.yt.pauseVideo();
    R.now = { chId, itemId }; R.source = 'sp'; R.threadOpen = true;
    renderAll();
    const ok = await spPlayItem(ch, item);
    if (!ok) { R.source = null; renderAll(); }
  }
}

function playable(ch) { return ch.items.filter((i) => i.kind === 'yt' || i.kind === 'sp'); }

function next() {
  if (!R.now) return;
  if (R.source === 'yt' && isList(nowItem()) && R.yt) {
    const pl = R.yt.getPlaylist?.();
    if (pl && R.yt.getPlaylistIndex() < pl.length - 1) return R.yt.nextVideo();
  }
  nextItem();
}
function nextItem() {
  if (!R.now) return;
  if (R.source === 'sp') { spApi() ? sp('POST', '/me/player/next') : spLocal('next'); return; }
  const ch = chById(R.now.chId); const list = playable(ch);
  const i = list.findIndex((x) => x.id === R.now.itemId);
  const n = list[i + 1];
  if (n) playItem(ch.id, n.id);
  else { R.ytPlaying = false; updateToggleLabels(); }
}
function prev() {
  if (!R.now) return;
  if (R.source === 'yt' && isList(nowItem()) && R.yt && R.yt.getPlaylistIndex() > 0) return R.yt.previousVideo();
  if (R.source === 'sp') { spApi() ? sp('POST', '/me/player/previous') : spLocal('prev'); return; }
  const ch = chById(R.now.chId); const list = playable(ch);
  const i = list.findIndex((x) => x.id === R.now.itemId);
  if (i > 0) playItem(ch.id, list[i - 1].id);
  else if (R.yt) R.yt.seekTo(0, true);
}
function pause() {
  if (R.source === 'yt' && R.yt) R.yt.pauseVideo();
  if (R.source === 'sp') { spApi() ? sp('PUT', '/me/player/pause') : spLocal('pause'); R.sp.playing = false; updateToggleLabels(); }
}
function resume() {
  if (R.source === 'yt' && R.yt) { if (R.mode === 'full' && !R.threadOpen) { R.threadOpen = true; renderThread(); } R.yt.playVideo(); }
  else if (R.source === 'sp') { spApi() ? sp('PUT', '/me/player/play') : spLocal('play'); R.sp.playing = true; updateToggleLabels(); }
  else {
    const first = playable(activeCh())[0];
    if (first) playItem(activeCh().id, first.id);
  }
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

// ---------- 메시지 추가 ----------
// 유튜브·유튜브 뮤직 링크 해석: 영상(v=, youtu.be, shorts) 또는 재생목록(list=)
function parseYt(text) {
  const refs = [];
  for (const raw of String(text).match(/https?:\/\/\S+|(?:www\.|m\.|music\.)?youtu(?:be\.com|\.be)\/\S+/g) || []) {
    let u;
    try { u = new URL(raw.startsWith('http') ? raw : 'https://' + raw); } catch { continue; }
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    if (host !== 'youtube.com' && host !== 'youtu.be' && host !== 'youtube-nocookie.com') continue;
    let videoId = null;
    if (host === 'youtu.be') videoId = u.pathname.slice(1, 12);
    else if (u.searchParams.get('v')) videoId = u.searchParams.get('v');
    else { const m = u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/); if (m) videoId = m[1]; }
    const listId = u.searchParams.get('list');
    if (videoId && /^[\w-]{11}$/.test(videoId)) refs.push({ videoId, listId: null });
    else if (listId) refs.push({ videoId: null, listId });
  }
  return refs;
}
const isList = (item) => item?.kind === 'yt' && item.listId && !item.videoId;

const YT_RE = /(?:youtube\.com\/(?:watch\?[^\s]*?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/g;
const SP_TRACK_RE = /(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/|spotify:track:)([A-Za-z0-9]{22})/;
const SP_LIST_RE = /(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album)\/|spotify:(playlist|album):)([A-Za-z0-9]{22})/;

async function fillYtTitle(chId, item) {
  let meta = null;
  const url = isList(item) ? `https://www.youtube.com/playlist?list=${item.listId}` : `https://www.youtube.com/watch?v=${item.videoId}`;
  if (bridge) meta = await bridge.oembed(url);
  else { try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url)); if (r.ok) { const j = await r.json(); meta = { title: j.title, author: j.author_name }; } } catch { /* 무시 */ } }
  if (!meta && isList(item)) meta = { title: 'YouTube 재생목록', author: '' };
  if (meta) { item.title = meta.title; item.author = meta.author; save(); renderChannel(); if (R.now?.itemId === item.id) renderThread(); }
}

function addYt(ch, ref, extra = {}) {
  const r = typeof ref === 'string' ? { videoId: ref, listId: null } : ref;
  const item = { id: uid(), kind: 'yt', videoId: r.videoId, listId: r.listId, title: extra.title || '', author: extra.author || '', ts: Date.now(), mine: !!extra.mine, text: extra.text };
  ch.items.push(item); save();
  if (!item.title) fillYtTitle(ch.id, item);
  return item;
}

function addEphemeral(chId, e) {
  e.id = uid();
  (R.ephemeral[chId] ||= []).push(e);
  if (chId === S.active) renderChannel();
}

async function ytSearch(q) {
  if (!R.cfg.hasYoutubeKey) { toast('검색어 대신 유튜브 링크를 붙여 넣어 주세요.'); return null; }
  try { return await bridge.ytSearch(q); } catch (e) { toast('유튜브 검색 실패'); return null; }
}

async function spSearch(q) {
  const res = await sp('GET', '/search', null, { q, type: 'track', limit: '5' });
  return res.status === 200 ? res.data.tracks.items : null;
}

async function handleCommand(ch, cmd, arg) {
  switch (cmd) {
    case 'play': {
      if (!arg) return resume();
      const ytIds = parseYt(arg);
      if (ch.type === 'youtube') {
        if (ytIds.length) { const it = addYt(ch, ytIds[0], { mine: true }); renderChannel(); return playItem(ch.id, it.id); }
        const res = await ytSearch(arg); if (!res?.length) return res && toast('검색 결과가 없어요.');
        const it = addYt(ch, res[0].id, res[0]); renderChannel(); return playItem(ch.id, it.id);
      }
      if (!spApi()) return toast('Spotify 앱에서 곡을 틀면 이 채널에 자동으로 올라와요.');
      const res = await spSearch(arg); if (!res?.length) return res && toast('검색 결과가 없어요.');
      const it = spTrackItem(res[0]); ch.items.push(it); save(); renderChannel(); return playItem(ch.id, it.id);
    }
    case 'search': {
      if (!arg) return toast('/search 다음에 검색어를 적어 주세요.');
      if (ch.type === 'youtube') {
        const res = await ytSearch(arg); if (!res) return;
        return addEphemeral(ch.id, { title: `"${arg}" 검색 결과`, kind: 'yt', rows: res.map((r) => ({ label: `${r.title} · ${r.author}`, data: r })) });
      }
      if (!spApi()) return toast('검색은 환경설정에서 Spotify 계정을 연결하면 쓸 수 있어요.');
      const res = await spSearch(arg); if (!res) return;
      return addEphemeral(ch.id, { title: `"${arg}" 검색 결과`, kind: 'sp', rows: res.map((t) => ({ label: `${t.name} · ${(t.artists || []).map((a) => a.name).join(', ')}`, data: t })) });
    }
    case 'playlists': {
      if (ch.type !== 'spotify') return toast('Spotify 채널에서 쓸 수 있어요.');
      if (!spApi()) return toast('플레이리스트는 환경설정에서 Spotify 계정을 연결하면 불러올 수 있어요.');
      const res = await sp('GET', '/me/playlists', null, { limit: '20' });
      if (res.status !== 200) return;
      return addEphemeral(ch.id, { title: '내 플레이리스트', kind: 'sp-list', rows: res.data.items.filter(Boolean).map((p) => ({ label: `${p.name} · ${p.tracks?.total ?? ''}곡`, data: p })) });
    }
    case 'skip': case 'next': return next();
    case 'prev': return prev();
    case 'pause': return pause();
    case 'resume': return resume();
    case 'vol': case 'volume': { const v = parseInt(arg, 10); if (Number.isNaN(v)) return toast(`현재 볼륨 ${S.volume}`); return setVolume(v); }
    case 'mini': case 'float': return setMode('mini');
    case 'disguise': S.disguise = !S.disguise; save(); renderAll(); return toast(S.disguise ? '위장 모드 켜짐' : '위장 모드 꺼짐');
    default: toast(`/${cmd} 명령어를 찾을 수 없어요.`);
  }
}

async function send() {
  const input = $('#input');
  const text = input.value.trim();
  if (!text) return;
  input.value = ''; autoGrow(); $('#btnSend').classList.remove('ready');
  const ch = activeCh();

  if (text.startsWith('/')) {
    const [, cmd, arg] = text.match(/^\/(\S+)\s*([\s\S]*)$/) || [];
    return handleCommand(ch, (cmd || '').toLowerCase(), (arg || '').trim());
  }

  if (ch.type === 'youtube') {
    const ids = parseYt(text);
    if (ids.length) {
      const added = ids.map((id, k) => addYt(ch, id, { mine: true, text: k === 0 ? text : '' }));
      renderAll();
      if (!R.source) playItem(ch.id, added[0].id);
      return;
    }
  } else {
    const t = text.match(SP_TRACK_RE);
    const l = text.match(SP_LIST_RE);
    if ((t || l) && !spApi()) {
      const it = { id: uid(), kind: 'sp', uri: toUri(text), title: '', artist: '', mine: true, ts: Date.now() };
      ch.items.push(it); save(); renderAll(); playItem(ch.id, it.id);
      return;
    }
    if (t) {
      const res = await sp('GET', `/tracks/${t[1]}`);
      if (res.status === 200) { const it = { ...spTrackItem(res.data), mine: true }; ch.items.push(it); save(); renderAll(); if (!R.source) playItem(ch.id, it.id); }
      return;
    }
    if (l) {
      const kind = l[1] || l[2];
      const res = await sp('GET', `/${kind}s/${l[3]}`);
      if (res.status === 200) { const it = { ...spPlaylistItem({ ...res.data, tracks: { total: res.data.tracks?.total } }), mine: true }; ch.items.push(it); save(); renderAll(); if (!R.source) playItem(ch.id, it.id); }
      return;
    }
  }
  if (ch.type === 'youtube' && /https?:\/\//.test(text)) toast('재생할 수 있는 유튜브 링크를 찾지 못해서 일반 메시지로 보냈어요.');
  // 일반 메시지 (위장용 대화)
  ch.items.push({ id: uid(), kind: 'text', text, mine: true, ts: Date.now() });
  save(); renderChannel();
}

// ---------- 모드 ----------
function applyMode(m) {
  R.mode = m;
  hidePops();
  if (m === 'mini' && R.source === 'yt') R.threadOpen = true; // 플레이어가 계속 마운트되도록
  requestAnimationFrame(() => { renderThread(); pushNow(); });
}
function setMode(m) {
  if (bridge) bridge.setMode(m);  // 메인 프로세스가 창 크기를 바꾼 뒤 'mode' 이벤트로 돌려줌
  else applyMode(m);
}

// ---------- 팝오버 / 모달 ----------
function hidePops() { $('#huddlePop').classList.add('hidden'); $('#chMenu').classList.add('hidden'); R.leaveArmed = false; $('#miLeave').textContent = '채널 나가기'; }
function showPop(pop, anchor) {
  hidePops();
  const r = anchor.getBoundingClientRect();
  pop.classList.remove('hidden');
  pop.style.top = r.bottom + 6 + 'px';
  pop.style.left = Math.max(8, r.right - pop.offsetWidth) + 'px';
}
function openModal(id) {
  $('#modalBack').classList.remove('hidden');
  document.querySelectorAll('.modal').forEach((m) => m.classList.toggle('open', m.id === id));
  if (R.mode === 'full' && R.source === 'yt') layoutPlayer();
}
function closeModal() { $('#modalBack').classList.add('hidden'); document.querySelectorAll('.modal').forEach((m) => m.classList.remove('open')); }

function openSettings() {
  $('#setWs').value = S.workspace; $('#setMe').value = S.me; $('#setDisguise').checked = S.disguise;
  $('#setFloatTheme').value = S.floatTheme || 'auto';
  $('#spAccountRow').classList.toggle('hidden', !R.cfg.hasSpotifyClient);
  $('#spStatus').textContent = R.sp.connected ? '계정 연결됨 (검색·플레이리스트 사용 가능)' : '계정 연결 (선택): 검색·플레이리스트 불러오기';
  openModal('modalSettings');
}

function openGuide() {
  const mod = bridge?.platform === 'darwin' ? '⌘' : 'Ctrl';
  document.querySelectorAll('[data-mod]').forEach((el) => { el.textContent = mod; });
  const spCh = S.channels.find((c) => c.type === 'spotify');
  $('#guideSpCh').textContent = spCh ? `#${spCh.name}` : 'Spotify 채널';
  openModal('modalGuide');
}

function autoGrow() { const t = $('#input'); t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight) + 'px'; }

// ---------- 이벤트 ----------
function bind() {
  if (bridge) {
    document.body.classList.add(bridge.platform === 'darwin' ? 'mac' : 'winframe');
    bridge.onMode(applyMode);
    bridge.onHotkey((k) => { if (k === 'toggle-play') togglePlay(); if (k === 'panic') pause(); if (k === 'next') next(); if (k === 'prev') prev(); });
    document.querySelectorAll('[data-win]').forEach((b) => b.addEventListener('click', () => bridge.win(b.dataset.win)));
  }

  $('#channelList').addEventListener('click', (e) => {
    const el = e.target.closest('[data-ch]'); if (!el) return;
    S.active = el.dataset.ch; save(); renderSidebar(); renderChannel();
  });

  $('#messages').addEventListener('click', (e) => {
    const play = e.target.closest('[data-play]');
    const del = e.target.closest('[data-del]');
    const eph = e.target.closest('[data-eph]');
    const dis = e.target.closest('[data-dismiss]');
    const ch = activeCh();
    if (play) {
      if (R.now?.itemId === play.dataset.play && R.source) { R.threadOpen = true; renderThread(); return; }
      return playItem(ch.id, play.dataset.play);
    }
    if (del) {
      if (R.now?.itemId === del.dataset.del) { pause(); R.now = null; R.source = null; R.threadOpen = false; }
      ch.items = ch.items.filter((i) => i.id !== del.dataset.del); save(); renderAll(); return;
    }
    if (dis) { e.preventDefault(); R.ephemeral[ch.id] = (R.ephemeral[ch.id] || []).filter((x) => x.id !== dis.dataset.dismiss); return renderChannel(); }
    if (eph) {
      const ep = (R.ephemeral[ch.id] || []).find((x) => x.id === eph.dataset.eph);
      const row = ep?.rows[+eph.dataset.row]; if (!row) return;
      let it;
      if (ep.kind === 'yt') it = addYt(ch, row.data.id, row.data);
      else if (ep.kind === 'sp') { it = spTrackItem(row.data); ch.items.push(it); }
      else { it = spPlaylistItem(row.data); ch.items.push(it); }
      eph.textContent = '추가됨'; eph.disabled = true;
      save(); renderChannel();
      if (!R.source) playItem(ch.id, it.id);
    }
  });

  const input = $('#input');
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  input.addEventListener('input', () => { autoGrow(); $('#btnSend').classList.toggle('ready', !!input.value.trim()); });
  $('#btnSend').addEventListener('click', send);

  $('#btnCloseThread').addEventListener('click', () => { R.threadOpen = false; if (R.source === 'yt') pause(); renderThread(); });

  // 미니 창
  $('#btnMini').addEventListener('click', () => setMode('mini'));
  // 허들
  $('#btnHuddle').addEventListener('click', (e) => { e.stopPropagation(); showPop($('#huddlePop'), $('#btnHuddle')); });
  $('#hpPrev').addEventListener('click', prev);
  $('#hpNext').addEventListener('click', next);
  $('#hpToggle').addEventListener('click', togglePlay);
  $('#hpVol').addEventListener('input', (e) => setVolume(+e.target.value));
  $('#hbPrev').addEventListener('click', prev);
  $('#hbNext').addEventListener('click', next);
  $('#hbToggle').addEventListener('click', togglePlay);
  $('#hbLeave').addEventListener('click', () => { pause(); R.source = null; R.now = null; R.threadOpen = false; clearInterval(R.sp.poll); renderAll(); });

  // 채널 메뉴
  $('#btnChMenu').addEventListener('click', (e) => { e.stopPropagation(); showPop($('#chMenu'), $('#btnChMenu')); });
  $('#chTitle').addEventListener('click', (e) => { e.stopPropagation(); showPop($('#chMenu'), $('#btnChMenu')); });
  $('#miRename').addEventListener('click', () => {
    hidePops(); R.renameMode = true;
    $('#modalChannel .md-head b').textContent = '채널 이름 바꾸기';
    $('#newChName').value = activeCh().name; $('#newChType').parentElement.classList.add('hidden');
    $('#btnCreateChannel').textContent = '저장'; openModal('modalChannel');
  });
  $('#miLeave').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!R.leaveArmed) { R.leaveArmed = true; e.target.textContent = '한 번 더 누르면 나가요 (재생목록 삭제)'; return; }
    const ch = activeCh();
    if (S.channels.length <= 1) { hidePops(); return toast('마지막 채널은 나갈 수 없어요.'); }
    if (R.now?.chId === ch.id) { pause(); R.now = null; R.source = null; R.threadOpen = false; }
    S.channels = S.channels.filter((c) => c.id !== ch.id); S.active = S.channels[0].id;
    hidePops(); save(); renderAll();
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.pop')) hidePops(); });

  // 채널 만들기
  $('#btnAddChannel').addEventListener('click', () => {
    R.renameMode = false;
    $('#modalChannel .md-head b').textContent = '채널 만들기';
    $('#newChName').value = ''; $('#newChType').parentElement.classList.remove('hidden');
    $('#btnCreateChannel').textContent = '만들기'; openModal('modalChannel');
    setTimeout(() => $('#newChName').focus(), 50);
  });
  $('#btnCreateChannel').addEventListener('click', () => {
    const name = $('#newChName').value.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9가-힣_-]/g, '');
    if (!name) return toast('채널 이름을 입력해 주세요.');
    if (R.renameMode) activeCh().name = name;
    else { const c = { id: uid(), name, type: $('#newChType').value, items: [] }; S.channels.push(c); S.active = c.id; }
    closeModal(); save(); renderAll();
  });

  // 설정
  $('#btnWorkspace').addEventListener('click', openSettings);
  $('#btnHelp').addEventListener('click', openGuide);
  $('#btnGuideStart').addEventListener('click', () => { S.onboarded = true; save(); closeModal(); layoutPlayer(); setTimeout(() => $('#input').focus(), 50); });
  $('#btnGuideSettings').addEventListener('click', () => { S.onboarded = true; save(); openSettings(); });
  $('#modalBack').addEventListener('click', (e) => { if (e.target.id === 'modalBack' || e.target.closest('[data-close]')) { closeModal(); layoutPlayer(); } });
  $('#btnSaveSettings').addEventListener('click', () => {
    S.workspace = $('#setWs').value.trim() || 'Acme Corp';
    S.me = $('#setMe').value.trim() || '나';
    S.disguise = $('#setDisguise').checked;
    S.floatTheme = $('#setFloatTheme').value;
    save(); closeModal(); renderAll(); pushNow(); toast('저장했어요.');
  });
  $('#btnSpConnect').addEventListener('click', async () => {
    if (!bridge) return toast('데스크탑 앱에서 연결할 수 있어요.');
    try { await bridge.spotifyLogin(); R.sp.connected = true; $('#spStatus').textContent = '계정 연결됨 (검색·플레이리스트 사용 가능)'; toast('Spotify 계정 연결 완료'); }
    catch (e) { toast('연결하지 못했어요. 이 계정이 앱 사용자 목록에 등록돼 있는지 배포한 사람에게 확인해 주세요.'); }
  });
  $('#btnSpDisconnect').addEventListener('click', async () => {
    if (bridge) await bridge.spotifyLogout();
    R.sp.connected = false; $('#spStatus').textContent = '계정 연결 (선택): 검색·플레이리스트 불러오기';
  });

  // 레이아웃이 바뀌면 플레이어 위치 다시 맞추기
  window.addEventListener('resize', layoutPlayer);
  new ResizeObserver(layoutPlayer).observe($('#slotThread'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { hidePops(); closeModal(); layoutPlayer(); } });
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
})();
