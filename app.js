'use strict';

(() => {
  const Engine = globalThis.MiniSokobanEngine;
  const AudioFx = globalThis.MiniSokobanAudio;
  const el = id => document.getElementById(id);

  const STORAGE = {
    lang: 'mini-sokoban.language',
    theme: 'mini-sokoban.theme',
    muted: 'mini-sokoban.muted',
    progress: 'mini-sokoban.progress',
    lastLevel: 'mini-sokoban.lastLevel'
  };

  const language = el('language');
  const dialog = document.querySelector('dialog');
  const toast = el('toast');
  let toastTimer = 0;

  function showToast(message, durationMs = 1800) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(STORAGE.lang)); } catch {}
  el('version').textContent = RELEASE;
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    language.add(new Option(text.name, code));
  }

  function currentT() {
    const code = choice || detectLanguage(navigator.languages, navigator.language);
    return { code, t: messages[code] || messages.en };
  }
  function readStore(key, fallback = '') {
    try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; }
  }
  function writeStore(key, val) { try { localStorage.setItem(key, String(val)); } catch {} }

  let theme = readStore(STORAGE.theme, 'geo') === 'lcd' ? 'lcd' : 'geo';
  let muted = readStore(STORAGE.muted, '0') === '1';
  AudioFx.setMuted(muted);

  function loadProgress() {
    try {
      const obj = JSON.parse(readStore(STORAGE.progress, '{}'));
      return obj && typeof obj === 'object' ? obj : {};
    } catch { return {}; }
  }
  function saveStageBest(levelIdx, moves) {
    const prog = loadProgress();
    const prev = prog[levelIdx];
    if (!prev || moves < prev) {
      prog[levelIdx] = moves;
      try { localStorage.setItem(STORAGE.progress, JSON.stringify(prog)); } catch {}
    }
  }

  const urlParams = new URLSearchParams(location.search);
  const paramLevel = parseInt(urlParams.get('level') || '', 10);
  const savedLevel = parseInt(readStore(STORAGE.lastLevel, '0'), 10) || 0;
  const startIdx = Number.isInteger(paramLevel) && paramLevel >= 1 && paramLevel <= Engine.LEVELS.length
    ? paramLevel - 1
    : Math.max(0, Math.min(Engine.LEVELS.length - 1, savedLevel));

  let state = Engine.parseLevel(startIdx);
  let hasDeadlock = false;

  globalThis.webAppCanReload = () => state.moves === 0 || state.status === 'cleared';

  function applyTheme() {
    document.body.dataset.theme = theme;
    el('themeToggle').textContent = theme === 'lcd' ? 'LCD' : 'GEO';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'lcd' ? '#d9dfc9' : '#f5f3ec');
  }
  function applyMuteUI() {
    el('muteBtn').setAttribute('aria-pressed', String(muted));
    el('iconSoundOn').hidden = muted;
    el('iconSoundOff').hidden = !muted;
  }

  function renderStageGrid() {
    const prog = loadProgress();
    const gridEl = el('stageGrid');
    gridEl.textContent = '';
    for (let i = 0; i < Engine.LEVELS.length; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stage-dot num' + (prog[i] ? ' solved' : '') + (i === state.levelIndex ? ' current' : '');
      btn.textContent = String(i + 1);
      btn.onclick = () => loadLevel(i);
      gridEl.append(btn);
    }
  }

  const canvas = el('board');
  const ctx = canvas.getContext('2d');

  function getPalette() {
    if (theme === 'lcd') {
      return { bg: '#b4c096', wall: '#1e271b', floor: '#b4c096', goal: '#43503d', box: '#1e271b', boxGoal: '#1e271b', boxInner: '#b4c096', stuck: '#1e271b', player: '#1e271b' };
    }
    return { bg: '#1c2023', wall: '#3c4440', floor: '#1c2023', goal: '#49a078', box: '#d99b26', boxGoal: '#49a078', boxInner: '#1c2023', stuck: '#d9534f', player: '#f5f3ec' };
  }

  function renderBoard() {
    const w = canvas.width;
    const h = canvas.height;
    const pal = getPalette();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    const sz = Math.floor(Math.min((w - 20) / state.cols, (h - 20) / state.rows));
    const ox = Math.floor((w - sz * state.cols) / 2);
    const oy = Math.floor((h - sz * state.rows) / 2);

    // Walls & goals
    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        const px = ox + x * sz;
        const py = oy + y * sz;
        if (Engine.isWall(state, x, y)) {
          ctx.fillStyle = pal.wall;
          ctx.fillRect(px + 1, py + 1, sz - 2, sz - 2);
        } else if (Engine.isGoal(state, x, y)) {
          ctx.fillStyle = pal.goal;
          ctx.beginPath();
          ctx.arc(px + sz / 2, py + sz / 2, sz * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Boxes
    for (const b of state.boxes) {
      const px = ox + b.x * sz;
      const py = oy + b.y * sz;
      const onGoal = Engine.isGoal(state, b.x, b.y);
      const stuck = !onGoal && Engine.isCornerDeadlock(state, b);
      ctx.fillStyle = onGoal ? pal.boxGoal : (stuck ? pal.stuck : pal.box);
      ctx.fillRect(px + 4, py + 4, sz - 8, sz - 8);
      ctx.strokeStyle = pal.boxInner;
      ctx.lineWidth = 2;
      if (onGoal) {
        ctx.strokeRect(px + 9, py + 9, sz - 18, sz - 18);
      } else if (stuck) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(px + 7, py + 7, sz - 14, sz - 14);
        ctx.restore();
        ctx.fillStyle = pal.boxInner;
        ctx.fillRect(px + sz / 2 - 2, py + 11, 4, Math.max(6, sz - 28));
        ctx.fillRect(px + sz / 2 - 2, py + sz - 14, 4, 4);
      } else {
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 8); ctx.lineTo(px + sz - 8, py + sz - 8);
        ctx.moveTo(px + sz - 8, py + 8); ctx.lineTo(px + 8, py + sz - 8);
        ctx.stroke();
      }
    }

    // Player
    const pcx = ox + (state.player.x + 0.5) * sz;
    const pcy = oy + (state.player.y + 0.5) * sz;
    const playerOnGoal = Engine.isGoal(state, state.player.x, state.player.y);
    ctx.fillStyle = pal.player;
    ctx.beginPath();
    ctx.arc(pcx, pcy, sz * 0.30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = playerOnGoal ? pal.goal : pal.boxInner;
    ctx.beginPath();
    ctx.arc(pcx, pcy, sz * (playerOnGoal ? 0.14 : 0.10), 0, Math.PI * 2);
    ctx.fill();
    if (playerOnGoal && theme === 'lcd') {
      ctx.strokeStyle = pal.boxInner;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pcx, pcy, sz * 0.16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function syncUI() {
    const prog = loadProgress();
    const solvedCount = Object.keys(prog).length;
    const levelLabel = `${state.levelIndex + 1} / ${state.totalLevels}`;
    const best = prog[state.levelIndex];

    el('levelTitle').textContent = levelLabel;
    el('movesVal').textContent = String(state.moves);
    el('parVal').textContent = String(state.par);
    el('bestVal').textContent = best ? String(best) : '—';
    el('solvedVal').textContent = `${solvedCount} / ${state.totalLevels}`;

    el('mLevelVal').textContent = levelLabel;
    el('mMovesVal').textContent = String(state.moves);
    el('mParVal').textContent = String(state.par);

    const noUndo = state.history.length === 0;
    el('undoBtn').disabled = noUndo;
    el('mUndoBtn').disabled = noUndo;
    el('deadlockHint').hidden = !hasDeadlock || state.status === 'cleared';

    el('stageOverlay').hidden = state.status !== 'cleared';
    if (state.status === 'cleared') {
      el('parBadge').hidden = state.moves > state.par;
      el('finalMovesVal').textContent = String(state.moves);
      el('finalParVal').textContent = String(state.par);
      el('finalPushesVal').textContent = String(state.pushes);
      el('finalSolvedVal').textContent = `${solvedCount}/${state.totalLevels}`;
    }

    renderStageGrid();
    renderBoard();
  }

  function translate() {
    const { code, t } = currentT();
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle || 'Mini Sokoban';
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) {
      if (el(id) && t[id]) el(id).setAttribute('aria-label', t[id]);
    }
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key] !== undefined) node.textContent = t[key];
    }
    const moreApps = el('moreApps');
    if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'mini-sokoban', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    syncUI();
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(STORAGE.lang, choice);
      else localStorage.removeItem(STORAGE.lang);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  function loadLevel(idx) {
    state = Engine.parseLevel(idx);
    hasDeadlock = false;
    writeStore(STORAGE.lastLevel, state.levelIndex);
    syncUI();
  }

  function handleMove(dir) {
    const res = Engine.move(state, dir);
    if (!res.moved) return;
    hasDeadlock = Boolean(res.deadlock);
    if (res.cleared) {
      saveStageBest(state.levelIndex, state.moves);
      AudioFx.clear();
    } else if (res.landedOnGoal) {
      AudioFx.goal();
    } else if (res.pushed) {
      AudioFx.push();
    } else {
      AudioFx.step();
    }
    syncUI();
  }

  function handleUndo() {
    if (!Engine.undo(state)) return;
    hasDeadlock = state.boxes.some(b => Engine.isCornerDeadlock(state, b));
    AudioFx.undo();
    syncUI();
  }

  function handleRestart() {
    if (!Engine.restartUndoable(state)) return;
    hasDeadlock = false;
    AudioFx.undo();
    syncUI();
    const { t } = currentT();
    showToast(`${t.restart} · ${t.undo} (Z)`);
  }

  async function handleShare() {
    const { t } = currentT();
    const prog = loadProgress();
    const solvedCount = Object.keys(prog).length;
    let url = '';
    if (/^https?:$/.test(location.protocol)) {
      const u = new URL(location.origin + location.pathname);
      u.searchParams.set('level', String(state.levelIndex + 1));
      url = u.toString();
    }
    const title = t.appTitle || 'Mini Sokoban';
    const text = `${title} — ${t.level} ${state.levelIndex + 1} (${t.solved}: ${solvedCount}/${state.totalLevels})`;
    const summary = url ? `${text}\n${url}` : text;
    if (typeof navigator.share === 'function') {
      try { await navigator.share(url ? { title, text, url } : { title, text }); return; } catch (err) { if (err?.name === 'AbortError') return; }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(summary); showToast(t.shareCopied); return; } catch {}
    }
    try {
      const area = document.createElement('textarea');
      area.value = summary;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch { showToast(t.shareFailed); }
  }

  el('help').onclick = () => dialog.showModal();
  el('themeToggle').onclick = () => { theme = theme === 'geo' ? 'lcd' : 'geo'; writeStore(STORAGE.theme, theme); applyTheme(); renderBoard(); };
  el('muteBtn').onclick = () => { muted = !muted; AudioFx.setMuted(muted); writeStore(STORAGE.muted, muted ? '1' : '0'); applyMuteUI(); };
  el('prevLevelBtn').onclick = () => loadLevel(state.levelIndex - 1);
  el('nextNavBtn').onclick = () => loadLevel(state.levelIndex + 1);
  el('nextLevelBtn').onclick = () => loadLevel(state.levelIndex + 1);
  el('undoBtn').onclick = () => handleUndo();
  el('mUndoBtn').onclick = () => handleUndo();
  el('restartBtn').onclick = () => handleRestart();
  el('share').onclick = () => handleShare();
  el('overlayShareBtn').onclick = () => handleShare();

  el('btnLeft').onclick = () => handleMove('left');
  el('btnRight').onclick = () => handleMove('right');
  el('btnUp').onclick = () => handleMove('up');
  el('btnDown').onclick = () => handleMove('down');

  let pStartX = null, pStartY = null;
  canvas.addEventListener('pointerdown', e => { pStartX = e.clientX; pStartY = e.clientY; });
  canvas.addEventListener('pointerup', e => {
    if (pStartX === null || pStartY === null) return;
    const dx = e.clientX - pStartX;
    const dy = e.clientY - pStartY;
    pStartX = null; pStartY = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'right' : 'left');
    else handleMove(dy > 0 ? 'down' : 'up');
  });

  window.addEventListener('keydown', e => {
    if (dialog.open) return;
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); handleMove('left'); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); handleMove('right'); }
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); handleMove('up'); }
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); handleMove('down'); }
    else if ((e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); handleUndo(); }
    else if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); handleRestart(); }
    else if (e.key === 'Enter' && state.status === 'cleared') { e.preventDefault(); loadLevel(state.levelIndex + 1); }
    else if (e.key === 'm' || e.key === 'M') { el('muteBtn').click(); }
  });

  applyTheme();
  applyMuteUI();
  translate();
})();

;(function () {
  const fsBtn = document.getElementById('fullscreenBtn');
  const fsExitBtn = document.getElementById('fsExitBtn');
  const fsTarget = document.querySelector('.play-col, .stage-col, main');
  if (!fsBtn || !fsTarget) return;
  if (!document.fullscreenEnabled) {
    fsBtn.hidden = true;
    return;
  }
  function toggleFs() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(function () {});
    } else {
      fsTarget.requestFullscreen().catch(function () {});
    }
  }
  function syncFs() {
    const isFs = !!document.fullscreenElement;
    if (fsExitBtn) fsExitBtn.hidden = !isFs;
  }
  fsBtn.addEventListener('click', toggleFs);
  if (fsExitBtn) fsExitBtn.addEventListener('click', toggleFs);
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.key && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFs();
    }
  });
})();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { const ta = document.createElement('textarea'); ta.value = u; ta.setAttribute('readonly',''); ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch {} document.body.removeChild(ta); }
  });
})();

/* Retro Encyclopedia Fullscreen Max-Fill Fit v2 */
;(function () {
  function fitFsCanvas() {
    const fsEl = document.fullscreenElement;
    const all = document.querySelectorAll('canvas:not(#contactSheet)');
    if (!fsEl) {
      all.forEach(function (cv) {
        cv.style.removeProperty('width');
        cv.style.removeProperty('height');
      });
      return;
    }
    const cv = fsEl.querySelector('canvas:not(#contactSheet)');
    if (!cv) return;
    const wrap = cv.parentElement || fsEl;
    const availW = Math.max(100, wrap.clientWidth);
    const availH = Math.max(100, wrap.clientHeight);
    const cw = cv.width || 480;
    const ch = cv.height || 320;
    const scale = Math.min(availW / cw, availH / ch);
    cv.style.setProperty('width', Math.floor(cw * scale) + 'px', 'important');
    cv.style.setProperty('height', Math.floor(ch * scale) + 'px', 'important');
  }
  function scheduleFit() {
    fitFsCanvas();
    requestAnimationFrame(fitFsCanvas);
    setTimeout(fitFsCanvas, 120);
  }
  document.addEventListener('fullscreenchange', scheduleFit);
  window.addEventListener('resize', function () {
    if (document.fullscreenElement) fitFsCanvas();
  });
})();
