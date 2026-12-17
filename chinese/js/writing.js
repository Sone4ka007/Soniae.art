/* Chinese Lab — one vocabulary word, 10 progressive handwriting repetitions. */
(function (global) {
  'use strict';
const tr=(key,params)=>global.ChineseLabI18n.t(key,params);
  const VERSION = 2;
  const HAN = /[\u3400-\u9fff]/u;
  const LIBRARY = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.3/dist/hanzi-writer.min.js';
  let ctx = null, writer = null, renderToken = 0, libraryPromise = null;
  let characterData = null, dataPromise = null;
  const strokeData = new Map();
  const byId = id => document.getElementById(id);
  const safe = value => ctx.esc(value ?? '');
  const integer = (v, fallback) => Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : fallback;
  const hanziChars = value => Array.from(String(value || '')).filter(c => HAN.test(c));

  function settings() {
    const p = ctx.state.progress;
    if (!p.writing || typeof p.writing !== 'object' || Array.isArray(p.writing)) p.writing = {};
    const w = p.writing;
    if (!w.srs || typeof w.srs !== 'object' || Array.isArray(w.srs)) w.srs = {};
    if (!w.history || typeof w.history !== 'object' || Array.isArray(w.history)) w.history = {};
    if (!Array.isArray(w.lessonIds)) w.lessonIds = [ctx.state.lessonId];
    w.lessonIds = [...new Set(w.lessonIds.map(Number).filter(id => ctx.state.lessons.some(l => l.id === id)))];
    if (!w.lessonIds.length) w.lessonIds = [ctx.state.lessonId];
    w.repetitions = [5, 10].includes(Number(w.repetitions)) ? Number(w.repetitions) : 10;
    if (!['auto', 'manual'].includes(w.prefillMode)) w.prefillMode = 'auto';
    w.prefillCount = Math.max(0, integer(w.prefillCount, 0));
    if (typeof w.autoSound !== 'boolean') w.autoSound = true;
    w.completedWords = Math.max(0, integer(w.completedWords, 0));
    // Keep historic writing.srs and writing.completed (old per-character counts) intact.
    return w;
  }
  function wordPool() {
    const w = settings();
    const unique = new Map();
    ctx.state.lessons.filter(l => w.lessonIds.includes(l.id)).forEach(l => (l.words || []).forEach(entry => {
      const hanzi = String(entry.hanzi || '').trim();
      const chars = hanziChars(hanzi);
      if (!hanzi || chars.length !== Array.from(hanzi).length || unique.has(hanzi)) return;
      unique.set(hanzi, { hanzi, chars, pinyin: entry.pinyin || '',
        ru: entry.ru || '', lesson: l.id });
    }));
    const values = [...unique.values()];
    const now = Date.now();
    return values.sort((a, b) => {
      const rank = word => {
        const records = word.chars.map(char => w.srs[char]).filter(Boolean);
        if (!records.length) return 1e13 + word.lesson * 1000;
        const next = Math.min(...records.map(rec => Number(rec.due) || 0));
        return next <= now ? next : 2e13 + next;
      };
      return rank(a) - rank(b);
    });
  }
  function chosenWord(pool = wordPool()) {
    const selected = settings().selectedWord;
    return pool.find(w => w.hanzi === selected) || pool[0] || null;
  }
  function persist() { ctx.save(); }

  function current() {
    const p = ctx.state.progress;
    let s = p.writingSession;
    if (s?.version === 1 && Array.isArray(s.queue) && s.queue.length) {
      const oldWord = s.queue[Math.max(0, Math.min(s.index || 0, s.queue.length - 1))];
      const candidate = wordPool().find(w => w.hanzi === oldWord?.word);
      const oldHanzi = String(oldWord?.word || oldWord?.char || '');
      const chars = hanziChars(oldHanzi);
      if (!chars.length) { delete p.writingSession; persist(); return null; }
      const word = candidate || { hanzi: oldHanzi, chars, pinyin: oldWord.pinyin || '',
        ru: oldWord.ru || '', lesson: oldWord.lesson || ctx.state.lessonId };
      // Preserve review history. A partially drawn old quiz cannot resume exact pointer strokes.
      s = {version: VERSION, word, attempt: 0, charIndex: 0, rounds: 10,
        stage: 'study', startedAt: Date.now(), completedRounds: 0, cleanRounds: 0,
        mistakes: 0, skipped: 0, roundMistakes: 0, roundHelp: false, roundPrefilled: 0,
        recent: [], showStructure: false, showAnswer: false};
      p.writingSession = s; persist();
    }
    if (!s || s.version !== VERSION || !s.word || !Array.isArray(s.word.chars) ||
      !s.word.chars.length || !Number.isInteger(s.attempt) ||
      s.attempt < 0 || s.attempt >= s.rounds ||
      !Number.isInteger(s.charIndex) || s.charIndex < 0 ||
      s.charIndex >= s.word.chars.length) return null;
    return s;
  }

  // Russian learning cues for selected common characters. These are NOT historical proof.
  const memoryCues = {
    '签':tr('writing.1'),
    '证':tr('writing.2'),
    '入':tr('writing.3'),
    '学':tr('writing.4'),
    '好':tr('writing.5'),
    '妈':tr('writing.6'),
    '休':tr('writing.7'),
    '明':tr('writing.8'),
    '林':tr('writing.9'),
    '感':tr('writing.10'),
    '未':tr('writing.11'),
    '末':tr('writing.12'),
    '材':tr('writing.13'),
    '校':tr('writing.14'),
    '料':tr('writing.15'),
    '减':tr('writing.16'),
    '轻':tr('writing.17'),
    '通':tr('writing.18'),
    '识':tr('writing.19'),
    '奖':tr('writing.20'),
    '知':tr('writing.21'),
    '言':tr('writing.22'),
    '口':tr('writing.23'),
    '日':tr('writing.24'),
    '月':tr('writing.25'),
    '木':tr('writing.26'),
    '山':tr('writing.27'),
    '人':tr('writing.28'),
    '女':tr('writing.29'),
    '子':tr('writing.30'),
    '上':tr('writing.31'),
    '下':tr('writing.32')
  };
  const componentNames = {
    '⺮':tr('writing.33'),'竹':tr('writing.34'),'讠':tr('writing.35'),'言':tr('writing.36'),'辶':tr('writing.37'),
    '忄':tr('writing.38'),'心':tr('writing.39'),'扌':tr('writing.40'),'手':tr('writing.41'),'木':tr('writing.42'),
    '氵':tr('writing.43'),'水':tr('writing.44'),'灬':tr('writing.45'),'火':tr('writing.46'),'艹':tr('writing.47'),
    '亻':tr('writing.48'),'人':tr('writing.49'),'女':tr('writing.50'),'子':tr('writing.51'),
    '口':tr('writing.52'),'贝':tr('writing.53'),'车':tr('writing.54'),'日':tr('writing.55'),
    '月':tr('writing.56'),'纟':tr('writing.57'),'冫':tr('writing.58'),'土':tr('writing.59'),
    '石':tr('writing.60'),'米':tr('writing.61'),'力':tr('writing.62'),'山':tr('writing.63'),'刂':tr('writing.64'),
    '目':tr('writing.65'),'金':tr('writing.66'),'钅':tr('writing.67'),'雨':tr('writing.68'),'足':tr('writing.69'),
    '⺍':tr('writing.70'),'冖':tr('writing.71'),'田':tr('writing.72'),'刀':tr('writing.73')
  };
  const compositionNames = {
    '⿰':tr('writing.74'),'⿱':tr('writing.75'),'⿲':tr('writing.76'),
    '⿳':tr('writing.77'),'⿴':tr('writing.78'),'⿵':tr('writing.79'),
    '⿶':tr('writing.80'),'⿷':tr('writing.81'),'⿸':tr('writing.82'),
    '⿹':tr('writing.83'),'⿺':tr('writing.84'),'⿻':tr('writing.85')
  };

  function loadCharacterData() {
    if (characterData) return Promise.resolve(characterData);
    if (!dataPromise) {
      dataPromise = fetch('./data/character-components.json?v=20261202-4')
        .then(response => { if (!response.ok) throw new Error(tr('writing.86')); return response.json(); })
        .then(data => { characterData = data.characters || {}; return characterData; })
        .catch(error => {
          console.warn('Chinese Lab character etymology unavailable', error);
          // Retry on a future mode switch if network failure was temporary.
          dataPromise = null;
          return null;
        });
    }
    return dataPromise;
  }

  function characterGuide(u) {
    const info = characterData?.[u.char];
    if (!global.ChineseLabWritingGuideRU) return '<p class="writing-guide-note">'+tr('writing.87')+'</p>';
    const currentWord = current()?.word;
    return global.ChineseLabWritingGuideRU.render(u.char, info || null, {
      lessons: ctx.state.lessons, lessonId: currentWord?.lesson || ctx.state.lessonId
    });
  }

  function loadLibrary() {
    if (global.HanziWriter) return Promise.resolve(global.HanziWriter);
    if (libraryPromise) return libraryPromise;
    libraryPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = LIBRARY;
      script.async = true;
      script.onload = () => global.HanziWriter ? resolve(global.HanziWriter) : reject(new Error(tr('writing.88')));
      script.onerror = () => reject(new Error(tr('writing.89')));
      document.head.appendChild(script);
    }).catch(error => { libraryPromise = null; throw error; });
    return libraryPromise;
  }
  function loadStrokes(library, char) {
    if (strokeData.has(char)) return Promise.resolve(strokeData.get(char));
    if (typeof library.loadCharacterData !== 'function') return Promise.reject(new Error(tr('writing.90')));
    return library.loadCharacterData(char).then(data => {
      if (!data || !Array.isArray(data.strokes) || !data.strokes.length) throw new Error(tr('writing.91') + char);
      strokeData.set(char, data);
      return data;
    });
  }
  function clearWriter() {
    if (writer) { try { writer.cancelQuiz(); } catch (_) {} }
    writer = null;
  }
  function speakWord() {
    if (!current() || typeof ctx?.speech !== 'function') return;
    ctx.speech(current().word.hanzi);
  }
  function autoSound() {
    if (settings().autoSound) speakWord();
  }
  function choice(label, action, value, selected) {
    return '<button type="button" class="writing-choice' + (selected ? ' is-on' : '') +
      '" data-action="' + action + '" data-value="' + safe(value) +
      '" aria-pressed="' + String(!!selected) + '">' + safe(label) + '</button>';
  }
  function render() {
    if (!ctx || ctx.state.mode !== 'writing') return;
    ++renderToken;
    clearWriter();
    if (global.ChineseLabWritingMemory && global.ChineseLabWritingMemory.mode(ctx) !== 'copy') return global.ChineseLabWritingMemory.mount(ctx, characterData);
    const s = current();
    if (!s) { drawSettings(); if(global.ChineseLabWritingMemory) byId('game-panel').querySelector('.writing-root').insertAdjacentHTML('afterbegin',global.ChineseLabWritingMemory.tabs(ctx)); return; }
    if (s.stage === 'study') return drawStudy(s);
    if (s.stage === 'roundEnd') return drawRoundEnd(s);
    drawPractice(s);
  }
  function drawSettings() {
    const w = settings();
    const pool = wordPool();
    const chosen = chosenWord(pool);
    const due = pool.filter(word => word.chars.some(ch => w.srs[ch] && Number(w.srs[ch].due) <= Date.now())).length;
    byId('game-panel').innerHTML = '<div class="writing-root">' +
      '<div class="panel-head"><div><div class="eyebrow">写汉字 / '+tr('writing.92')+'</div><h3>'+tr('writing.93')+'</h3>' +
      '<p class="panel-desc">'+tr('writing.94')+'' +
      ''+tr('writing.95')+'</p></div></div>' +
      '<div class="writing-stats"><span>'+tr('writing.96')+'<b>' + pool.length + '</b></span>' +
      '<span>'+tr('writing.97')+'<b>' + due + '</b></span>' +
      '<span>'+tr('writing.98')+'<b>' + w.completedWords + '</b></span></div>' +
      '<div class="writing-setting"><h4>01 / '+tr('writing.99')+'</h4><div class="writing-lessons">' +
      ctx.state.lessons.map(l => choice(tr('writing.100') + String(l.id).padStart(2, '0'),
        'writing-lesson', l.id, w.lessonIds.includes(l.id))).join('') + '</div></div>' +
      '<div class="writing-setting"><h4>02 / '+tr('writing.101')+'</h4>' +
      '<label class="writing-label" for="writing-word-select">'+tr('writing.102')+'</label>' +
      '<select id="writing-word-select" class="writing-select">' +
      '<option value="">'+tr('writing.103')+'' + (pool.length ? ': ' + safe(pool[0].hanzi) : '') + '</option>' +
      pool.map(item => '<option value="' + safe(item.hanzi) + '"' +
        (w.selectedWord === item.hanzi ? ' selected' : '') + '>' +
        safe(item.hanzi + ' · ' + item.pinyin + ' · ' + item.ru) + '</option>').join('') +
      '</select><p class="writing-note">'+tr('writing.104')+'</p></div>' +
      '<div class="writing-setting"><h4>03 / '+tr('writing.105')+'</h4><div class="writing-choices">' +
      choice(tr('writing.106'), 'writing-repetitions', 5, w.repetitions === 5) +
      choice(tr('writing.107'), 'writing-repetitions', 10, w.repetitions === 10) + '</div></div>' +
      '<div class="writing-setting"><h4>04 / '+tr('writing.108')+'</h4><div class="writing-choices">' +
      choice(tr('writing.109'), 'writing-prefill-auto', 'auto', w.prefillMode === 'auto') +
      choice(tr('writing.110'), 'writing-prefill-manual', 'manual', w.prefillMode === 'manual') +
      '</div><div class="writing-choices writing-sound-row">' +
      choice(tr('writing.111') + (w.autoSound ? tr('writing.112') : tr('writing.113')),
        'writing-sound-toggle', 'sound', w.autoSound) + '</div></div>' +
      '<button type="button" data-action="writing-start" class="writing-primary" ' +
      (!chosen ? 'disabled' : '') + '>'+tr('writing.114')+'</button>' +
      '<p class="writing-note">'+tr('writing.115')+'' +
      ''+tr('writing.116')+'</p>' +
      (ctx.state.progress.writingLastResult ? '<p class="writing-note">'+tr('writing.117')+'' +
       safe(ctx.state.progress.writingLastResult.word || '') + ', ' +
       safe(ctx.state.progress.writingLastResult.done) + ' '+tr('writing.118')+'</p>' : '') + '</div>';
  }
  function wordHeader(s, heading) {
    return '<div class="writing-progress-head"><b>'+tr('writing.119')+'' + safe(heading) + '</b>' +
      '<span>' + (s.stage === 'study' ? tr('writing.120') : (s.attempt + 1) + ' / ' + s.rounds) + '</span></div>' +
      '<div class="writing-progress-track"><span style="width:' +
      Math.round(100 * s.completedRounds / s.rounds) + '%"></span></div>';
  }
  function drawStudy(s) {
    const w = s.word;
    const chars = w.chars;
    byId('game-panel').innerHTML = '<div class="writing-root">' + wordHeader(s, tr('writing.121')) +
      '<div class="writing-prompt"><div class="writing-large-word" lang="zh-CN">' + safe(w.hanzi) + '</div>' +
      '<div class="writing-meaning">' + safe(w.ru) + '</div>' +
      '<div class="writing-pronunciation">' + safe(w.pinyin) + tr('writing.122') + safe(w.lesson) + '</div>' +
      '<p>'+tr('writing.123')+'' +
      s.rounds + ' '+tr('writing.124')+'</p></div>' +
      '<div class="writing-actions"><button type="button" class="writing-secondary" data-action="writing-speak">◖)) '+tr('writing.125')+'</button>' +
      '<button type="button" class="writing-primary" data-action="writing-begin">'+tr('writing.126')+'</button></div>' +
      (global.ChineseLabWordContext?.render(w.hanzi, safe) || '') +
      '<div class="writing-breakdowns">' + chars.map((ch, i) => '<section class="writing-breakdown">' +
        '<h3 class="writing-breakdown-char" lang="zh-CN">' + safe(ch) + ' <small>' + (i + 1) +
        '/' + chars.length + '</small></h3>' + characterGuide({char: ch}) +
        '<button type="button" class="writing-secondary writing-demo-btn" data-action="writing-demo" data-value="' +
        i + '">▶ '+tr('writing.127')+'</button><div class="writing-demo-canvas" id="writing-demo-' + i + '"></div></section>').join('') + '</div>' +
      '<button type="button" class="writing-stop" data-action="writing-stop">'+tr('writing.128')+'</button></div>';
  }
  async function demoStrokes(s, index) {
    if (s.stage !== 'study' || !Number.isInteger(index) || index < 0 || index >= s.word.chars.length) return;
    const token = renderToken, char = s.word.chars[index];
    try {
      const lib = await loadLibrary();
      const data = await loadStrokes(lib, char);
      if (token !== renderToken || current() !== s || ctx?.state.mode !== 'writing') return;
      const el = byId('writing-demo-' + index);
      if (!el) return;
      clearWriter();
      el.innerHTML = '';
      writer = lib.create(el, char, {width: 180, height: 180, padding: 10,
        showCharacter: false, showOutline: true, strokeAnimationSpeed: 1.5,
        strokeColor: '#111511', outlineColor: '#d0d4c7',
        charDataLoader: (_char, complete) => complete(data)});
      writer.animateCharacter();
    } catch (error) {
      const el = byId('writing-demo-' + index);
      if (el && token === renderToken) el.textContent = tr('writing.129');
    }
  }
  function prefillCount(s, strokes) {
    const max = Math.max(0, strokes - 1); // always require at least one drawn stroke
    const w = settings();
    if (w.prefillMode === 'manual') return Math.min(w.prefillCount, max);
    return Math.max(0, Math.min(max, Math.round(max * (1 - Math.min(1, s.attempt / Math.max(1, s.rounds - 2))))));
  }
  function drawPractice(s) {
    const char = s.word.chars[s.charIndex];
    byId('game-panel').innerHTML = '<div class="writing-root">' + wordHeader(s, tr('writing.130')) +
      '<div class="writing-prompt"><div class="writing-meaning">' + safe(s.word.ru) + '</div>' +
      '<div class="writing-pronunciation">' + safe(s.word.pinyin) +
      tr('writing.131') + (s.charIndex + 1) + tr('writing.132') + s.word.chars.length + '</div>' +
      '<p>'+tr('writing.133')+'</p></div>' +
      '<div class="writing-paper"><div class="writing-grid"><div id="writing-canvas" class="writing-canvas" ' +
      'role="img" aria-label="Напиши черты иероглифа пальцем или мышью"></div></div></div>' +
      '<div id="writing-prefill-controls" class="writing-prefill-controls" aria-live="polite">' +
      ''+tr('writing.134')+'</div>' +
      '<div class="writing-actions"><button type="button" class="writing-secondary" data-action="writing-speak">◖)) '+tr('writing.135')+'</button>' +
      '<button type="button" class="writing-secondary" data-action="writing-structure">'+tr('writing.136')+'</button>' +
      '<button type="button" class="writing-secondary" data-action="writing-hint">'+tr('writing.137')+'</button>' +
      '<button type="button" class="writing-minor" data-action="writing-restart">'+tr('writing.138')+'</button>' +
      '<button type="button" class="writing-minor" data-action="writing-reveal">'+tr('writing.139')+'</button>' +
      '<button type="button" class="writing-minor" data-action="writing-skip">'+tr('writing.140')+'</button></div>' +
      '<section id="writing-breakdown" class="writing-breakdown"' + (s.showStructure ? '' : ' hidden') + '>' +
      (s.showAnswer ? '<div class="writing-large-word" lang="zh-CN">' + safe(char) + '</div>' : '') +
      characterGuide({char}) + '</section>' +
      '<div id="writing-status" class="writing-note" aria-live="polite"></div>' +
      '<button type="button" class="writing-stop" data-action="writing-stop">'+tr('writing.141')+'</button></div>';
    initCanvas(s, char, renderToken);
  }
  function setPrefillControls(s, total, count) {
    const el = byId('writing-prefill-controls');
    if (!el) return;
    const w = settings();
    const max = Math.max(0, total - 1);
    el.innerHTML = '<div class="writing-prefill-label"><strong>'+tr('writing.142')+'' +
      count + tr('writing.143') + total + ' '+tr('writing.144')+'</strong>' +
      '<span>'+tr('writing.145')+'' + (total - count) + '</span></div>' +
      '<div class="writing-prefill-input">' +
      '<button type="button" class="writing-choice' + (w.prefillMode === 'auto' ? ' is-on' : '') +
      '" data-action="writing-prefill-auto" aria-pressed="' + (w.prefillMode === 'auto') +
      '">'+tr('writing.146')+'</button>' +
      '<label for="writing-prefill-range">'+tr('writing.147')+'</label>' +
      '<input type="range" id="writing-prefill-range" min="0" max="' + max +
      '" value="' + count + '" step="1" aria-label="Сколько первых черт показать заранее">' +
      '<output>' + count + '</output></div>' +
      '<p class="writing-note">0 — '+tr('writing.148')+'' + max +
      ' — '+tr('writing.149')+'</p>';
  }
  async function initCanvas(s, char, token) {
    const el = byId('writing-status');
    if (el) el.textContent = tr('writing.150');
    try {
      const library = await loadLibrary();
      const data = await loadStrokes(library, char);
      if (token !== renderToken || ctx.state.mode !== 'writing' || current() !== s ||
        s.stage !== 'practice' || s.word.chars[s.charIndex] !== char) return;
      const canvas = byId('writing-canvas');
      if (!canvas) return;
      const count = prefillCount(s, data.strokes.length);
      setPrefillControls(s, data.strokes.length, count);
      const width = Math.min(284, Math.max(220, canvas.clientWidth || 284));
      writer = library.create(canvas, char, {
        width, height: width, padding: 15, showCharacter: false, showOutline: false,
        strokeColor: '#111511', outlineColor: '#d0d4c7', drawingColor: '#252b1d',
        highlightColor: '#a9d600', showHintAfterMisses: 3,
        charDataLoader: (_character, onLoad) => onLoad(data),
        onLoadCharDataSuccess: () => { if (token === renderToken && byId('writing-status')) byId('writing-status').textContent = ''; },
        onLoadCharDataError: () => showError(token, tr('writing.151'))
      });
      writer.quiz({
        quizStartStrokeNum: count,
        showHintAfterMisses: 3,
        onMistake: details => {
          if (token === renderToken && byId('writing-status')) byId('writing-status').textContent =
            tr('writing.152') + (details.totalMistakes || 0);
        },
        onComplete: details => {
          if (token !== renderToken || ctx.state.mode !== 'writing' || current() !== s ||
            s.stage !== 'practice') return;
          completeCharacter(s, Math.max(0, integer(details.totalMistakes, 0)), count, false);
        }
      });
    } catch (error) { showError(token, tr('writing.153')); }
  }
  function showError(token, message) {
    if (token !== renderToken) return;
    const el = byId('writing-status');
    if (el) el.textContent = message;
  }
  function completeCharacter(s, mistakes, prefilled, skipped) {
    if (current() !== s || s.stage !== 'practice') return;
    s.roundMistakes += mistakes;
    s.roundPrefilled += prefilled;
    if (skipped) { s.skipped++; s.roundHelp = true; }
    if (s.charIndex + 1 < s.word.chars.length) {
      s.charIndex++;
      s.showStructure = false; s.showAnswer = false;
      persist(); render();
    } else {
      s.completedRounds++;
      s.mistakes += s.roundMistakes;
      if (s.roundMistakes === 0 && s.roundPrefilled === 0 && !s.roundHelp) s.cleanRounds++;
      s.recent.push({mistakes: s.roundMistakes, prefilled: s.roundPrefilled,
        helped: s.roundHelp, skipped});
      s.stage = 'roundEnd';
      persist(); render();
    }
  }
  function drawRoundEnd(s) {
    const finished = s.completedRounds >= s.rounds;
    const last = s.recent[s.recent.length - 1] || {};
    byId('game-panel').innerHTML = '<div class="writing-root">' + wordHeader(s, tr('writing.154')) +
      '<div class="writing-prompt"><div class="writing-large-word" lang="zh-CN">' + safe(s.word.hanzi) + '</div>' +
      '<div class="writing-meaning">' + safe(s.word.ru) + '</div>' +
      '<div class="writing-pronunciation">' + safe(s.word.pinyin) + '</div></div>' +
      '<div class="writing-feedback">' + s.completedRounds + tr('writing.155') + s.rounds + tr('writing.156') +
      (last.mistakes || 0) + tr('writing.157') + (last.prefilled || 0) + ' '+tr('writing.158')+'</div>' +
      '<div class="writing-actions">' +
      '<button type="button" class="writing-secondary" data-action="writing-speak">◖)) '+tr('writing.159')+'</button>' +
      '<button type="button" class="writing-primary" data-action="' +
      (finished ? 'writing-finish' : 'writing-next-round') + '">' +
      (finished ? tr('writing.160') : tr('writing.161')) + '</button>' +
      '</div><button type="button" class="writing-stop" data-action="writing-stop">'+tr('writing.162')+'</button></div>';
  }
  function startPractice(s) {
    if (!s) return;
    s.stage = 'practice';
    s.charIndex = 0;
    s.roundMistakes = 0; s.roundPrefilled = 0; s.roundHelp = false;
    s.showStructure = false; s.showAnswer = false;
    persist(); render();
    autoSound();
  }
  function finalize(s, completed) {
    const w = settings();
    const recent = (s.recent || []).slice(-Math.min(3, s.rounds));
    const fullyIndependent = recent.length >= 2 && recent.every(r =>
      !r.helped && !r.skipped && r.mistakes === 0 && r.prefilled === 0);
    const anyMissed = s.skipped > 0;
    const grade = !completed || anyMissed ? 1 :
      fullyIndependent ? 4 : recent.some(r => r.mistakes >= 3 || r.helped) ? 2 : 3;
    if (completed) {
      const now = Date.now();
      // One spaced-repetition rating per character and session, not ten artificial reviews.
      for (const ch of new Set(s.word.chars)) {
        if (global.ChineseLabFSRS6?.next) w.srs[ch] = global.ChineseLabFSRS6.next(w.srs[ch] || null, grade, now);
        else w.srs[ch] = {last: now, due: now + (grade <= 2 ? 86400000 : 3 * 86400000),
          interval: grade <= 2 ? 1 : 3};
      }
      w.completedWords++;
      w.history[s.word.hanzi] = {last: now, rounds: s.completedRounds,
        clean: s.cleanRounds, grade, mistakes: s.mistakes};
      if (grade >= 3) ctx.award(5, tr('writing.163'));
    }
    ctx.state.progress.writingLastResult = {word: s.word.hanzi,
      done: s.completedRounds, clean: s.cleanRounds, endedAt: Date.now()};
    delete ctx.state.progress.writingSession;
    persist(); render();
  }
  function startSession() {
    const pool = wordPool(), w = settings(), word = chosenWord(pool);
    if (!word) return;
    ctx.state.progress.writingSession = {version: VERSION, word, attempt: 0, charIndex: 0,
      rounds: w.repetitions, stage: 'study', startedAt: Date.now(),
      completedRounds: 0, cleanRounds: 0, mistakes: 0, skipped: 0,
      roundMistakes: 0, roundHelp: false, roundPrefilled: 0,
      recent: [], showStructure: false, showAnswer: false};
    persist(); render();
    autoSound();
  }
  function act(action, button) {
    if (!ctx || ctx.state.mode !== 'writing') return false;
    if (action.startsWith('writing-memory-') && global.ChineseLabWritingMemory) { global.ChineseLabWritingMemory.action(action.slice('writing-memory-'.length),button); if(action==='writing-memory-mode') render(); return true; }
    const w = settings(), s = current(), value = button.dataset.value;
    if (action === 'writing-lesson') {
      const id = Number(value);
      if (w.lessonIds.includes(id) && w.lessonIds.length > 1) w.lessonIds = w.lessonIds.filter(n => n !== id);
      else if (!w.lessonIds.includes(id) && ctx.state.lessons.some(l => l.id === id)) w.lessonIds.push(id);
      if (!wordPool().some(item => item.hanzi === w.selectedWord)) w.selectedWord = '';
      persist(); render();
    } else if (action === 'writing-repetitions') {
      if ([5, 10].includes(Number(value))) w.repetitions = Number(value);
      persist(); render();
    } else if (action === 'writing-sound-toggle') {
      w.autoSound = !w.autoSound; persist(); render();
    } else if (action === 'writing-prefill-auto') {
      w.prefillMode = 'auto'; persist(); render();
    } else if (action === 'writing-prefill-manual') {
      w.prefillMode = 'manual'; persist(); render();
    } else if (action === 'writing-start') startSession();
    else if (action === 'writing-begin' && s) startPractice(s);
    else if (action === 'writing-demo' && s && s.stage === 'study') demoStrokes(s, Number(value));
    else if (action === 'writing-next-round' && s && s.stage === 'roundEnd') {
      s.attempt++; startPractice(s);
    } else if (action === 'writing-finish' && s && s.stage === 'roundEnd') finalize(s, true);
    else if (action === 'writing-stop' && s) finalize(s, false);
    else if (action === 'writing-speak') speakWord();
    else if (action === 'writing-structure' && s && s.stage === 'practice') {
      s.roundHelp = true; s.showStructure = !s.showStructure;
      const el = byId('writing-breakdown'); if (el) el.hidden = !s.showStructure;
      persist();
    } else if (action === 'writing-hint' && s && s.stage === 'practice' && writer) {
      s.roundHelp = true; writer.showOutline(); persist();
    } else if (action === 'writing-restart' && s && s.stage === 'practice') {
      s.roundHelp = true; persist(); render();
    } else if (action === 'writing-reveal' && s && s.stage === 'practice') {
      s.roundHelp = true; s.showStructure = true; s.showAnswer = true; persist(); render();
    } else if (action === 'writing-skip' && s && s.stage === 'practice') {
      completeCharacter(s, 3, 0, true);
    }
    return true;
  }
  function change(event) {
    if (!ctx || ctx.state.mode !== 'writing') return;
    const target = event.target;
    if (target?.id === 'writing-word-select' && !current()) {
      settings().selectedWord = target.value;
      persist(); render();
    } else if (target?.id === 'writing-prefill-range' && current()?.stage === 'practice') {
      const w = settings();
      const max = Math.max(0, (strokeData.get(current().word.chars[current().charIndex])?.strokes?.length || 1) - 1);
      w.prefillMode = 'manual';
      w.prefillCount = Math.max(0, Math.min(max, integer(target.value, 0)));
      current().roundHelp = true; // user explicitly requested extra guidance
      persist(); render();
    }
  }
  document.addEventListener('change', change);
  function mount(context) {
    ctx = context;
    render();
    if (!characterData) loadCharacterData().then(data => {
      if (!data || ctx?.state.mode !== 'writing') return;
      if(global.ChineseLabWritingMemory && global.ChineseLabWritingMemory.mode(ctx)!=='copy'){render();return;}
      const active = current();
      // Never erase a partly written character when the background glossary finishes loading.
      if (!active || active.stage === 'study' || active.stage === 'roundEnd') render();
      else {
        const guide = byId('writing-breakdown');
        if (guide) guide.innerHTML = (active.showAnswer
          ? '<div class="writing-large-word" lang="zh-CN">' +
            safe(active.word.chars[active.charIndex]) + '</div>' : '') +
          characterGuide({char: active.word.chars[active.charIndex]});
      }
    });
  }
  global.ChineseLabWriting = Object.freeze({mount, action: act, render});
})(window);
