/* Chinese Lab — resumable exercise sessions (v1).
 * The snapshots are included in the existing progress JSON, so localStorage,
 * backups and authenticated Supabase sync use the same data automatically.
 * Keep them separate per lesson and mode.
 */
(function (global) {
  'use strict';
  const MODES = new Set(['story', 'pairs', 'sceneMatch', 'translate', 'reverse', 'build', 'sentence', 'substitute', 'rogue', 'recall', 'synonyms', 'restoreStory', 'conversation', 'duckPond', 'hanziMatch', 'wordSnake', 'tones']);
  const MAX_SNAPSHOT_LENGTH = 250000;
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const validIndex = (value, count) => Number.isInteger(value) && value >= 0 && value <= count;

  function validGame(mode, game, lesson) {
    if (!MODES.has(mode) || !isObject(game)) return false;
    if(mode==='tones'){
      const known=new Set((lesson?.words||[]).map(w=>w.hanzi));
      return game.toneGame===1&&Array.isArray(game.queue)&&game.queue.every(w=>known.has(w))&&
        validIndex(game.index,game.queue.length)&&(game.done||game.index<game.queue.length)&&
        Array.isArray(game.selected)&&game.selected.every(t=>Number.isInteger(t)&&t>=1&&t<=5)&&
        Array.isArray(game.found)&&game.found.every(w=>known.has(w))&&Array.isArray(game.wrong)&&game.wrong.every(w=>known.has(w))&&
        Number.isFinite(game.points)&&Number.isInteger(game.combo)&&typeof game.done==='boolean'&&
        (game.feedback===null||isObject(game.feedback));
    }
    if(mode==='hanziMatch'||mode==='wordSnake'){
      const known=new Set((lesson?.words||[]).map(w=>w.hanzi));
      if(game.arcade!==1||game.mode!==mode||!Array.isArray(game.queue)||!game.queue.every(w=>known.has(w))||
        !validIndex(game.index,game.queue.length)||(!game.done&&(game.index>=game.queue.length||game.target!==game.queue[game.index]))||
        !Array.isArray(game.found)||!game.found.every(w=>known.has(w))||!Number.isFinite(game.points)||typeof game.done!=='boolean')return false;
      if(mode==='hanziMatch')return Array.isArray(game.board)&&game.board.length===36&&game.board.every(c=>typeof c==='string'&&[...c].length===1)&&
        Array.isArray(game.selected)&&game.selected.every(n=>Number.isInteger(n)&&n>=0&&n<36)&&Array.isArray(game.fall);
      const dirs=['up','down','left','right'];
      return Array.isArray(game.body)&&game.body.length>=3&&game.body.every(n=>Number.isInteger(n)&&n>=0&&n<121)&&
        Array.isArray(game.food)&&game.food.every(f=>Number.isInteger(f.pos)&&f.pos>=0&&f.pos<121&&typeof f.c==='string')&&
        dirs.includes(game.dir)&&dirs.includes(game.pendingDir)&&Number.isInteger(game.part)&&Number.isInteger(game.hearts)&&
        typeof game.paused==='boolean'&&typeof game.slow==='boolean';
    }
    if(mode==='duckPond'){
      const known=new Set((lesson?.words||[]).map(w=>w.hanzi));
      return game.duckGame===1 && Array.isArray(game.queue) && game.queue.every(q=>known.has(q?.id)&&['translate','reverse','audio'].includes(q.type)&&Number.isInteger(q.attempt)) &&
        validIndex(game.index,game.queue.length) && Array.isArray(game.options) && game.options.every(o=>known.has(o?.id)&&typeof o.label==='string') &&
        Array.isArray(game.caught) && game.caught.every(id=>known.has(id)) && Number.isFinite(game.points) && Number.isInteger(game.combo) &&
        typeof game.done==='boolean' && (game.done||game.index<game.queue.length) && typeof game.paused==='boolean' && typeof game.slow==='boolean';
    }
    if (['rogue','recall','synonyms','restoreStory','conversation'].includes(mode)) {
      return game.adventure===1 && game.mode===mode && Array.isArray(game.deck) &&
        validIndex(game.index,game.deck.length) && Number.isInteger(game.turn) &&
        Number.isFinite(game.hp) && Number.isFinite(game.enemyHp) &&
        typeof game.done==='boolean' && isObject(game.mistakes);
    }
    if (mode === 'story') {
      const count = lesson?.quest?.steps?.length || 0;
      return game.isQuest === true &&
        ['intro', 'play', 'complete'].includes(game.status) &&
        validIndex(game.stage, count) &&
        (game.status !== 'play' || game.stage < count) &&
        Array.isArray(game.seen) && Array.isArray(game.items) &&
        Array.isArray(game.tokens) && Array.isArray(game.selected) &&
        Array.isArray(game.choices) && Array.isArray(game.revealed) &&
        isObject(game.flags);
    }
    if (mode === 'pairs') {
      return Array.isArray(game.pairs) && game.pairs.length > 0 &&
        Array.isArray(game.left) && Array.isArray(game.right) &&
        Array.isArray(game.matched);
    }
    if (mode === 'sceneMatch') {
      // Saved rounds must not bypass lesson-specific vocabulary restrictions.
      // Discard outdated generic-room sessions while preserving XP elsewhere.
      const lessonWords = new Set((lesson?.words || []).map(word => word.hanzi));
      if (!lessonWords.size ||
          !Array.isArray(game.pairs) ||
          !game.pairs.every(pair => pair && lessonWords.has(pair.word)) ||
          !Array.isArray(game.order) ||
          !game.order.every(word => lessonWords.has(word))) return false;
      const activeSceneByLesson = {
        8:'lesson8-vocabulary',9:'gallery-studio',
        10:'winter-plan',11:'lesson11-vocabulary',18:'tech-bike'
      };
      const expectedScene = activeSceneByLesson[lesson?.id];
      if (expectedScene && game.scene !== expectedScene) return false;
      // Discard old lesson-one matching rounds after switching to the author's
      // two-scene artwork; XP and all other modes remain unchanged.
      if (lesson?.id === 1 &&
          !(game.sceneIndex === 0 && game.scene === 'sonya-lesson1-documents' ||
            game.sceneIndex === 1 && game.scene === 'sonya-lesson1-campus') ) return false;
      if (lesson?.id === 2 &&
          !(game.sceneIndex === 0 && game.scene === 'sonya-lesson2-apartment' ||
            game.sceneIndex === 1 && game.scene === 'sonya-lesson2-details')) return false;
      return typeof game.scene === 'string' &&
        Array.isArray(game.pairs) && game.pairs.length >= 3 && game.pairs.length <= 6 &&
        game.pairs.every(p => p && typeof p.id === 'string' && typeof p.word === 'string') &&
        Array.isArray(game.order) && game.order.length === game.pairs.length &&
        Array.isArray(game.matched) && game.matched.every(id => game.pairs.some(p => p.id === id)) &&
        (game.chosenSpot === null || game.pairs.some(p => p.id === game.chosenSpot)) &&
        (game.chosenWord === null || game.pairs.some(p => p.word === game.chosenWord));
    }
    if (mode === 'substitute') {
      const groups = lesson?.quest?.vocabMissions || [];
      return Number.isInteger(game.missionStage) &&
        game.missionStage >= 0 &&
        game.missionStage < Math.max(1, groups.length) &&
        typeof game.missionOpen === 'boolean' &&
        typeof game.missionNotice === 'string' &&
        Array.isArray(game.revealed) &&
        (game.missionResult === null || isObject(game.missionResult));
    }
    if (!Array.isArray(game.questions) || !validIndex(game.index, game.questions.length)) return false;
    if (mode === 'translate' || mode === 'reverse') {
      return Array.isArray(game.choices) && typeof game.answered === 'boolean' &&
        Number.isInteger(game.correct);
    }
    if (mode === 'build') {
      return Array.isArray(game.tiles) && Array.isArray(game.selected) &&
        typeof game.verified === 'boolean' && Number.isInteger(game.correct);
    }
    if (mode === 'sentence') {
      return Array.isArray(game.bank) && Array.isArray(game.selected) &&
        typeof game.done === 'boolean' && Number.isInteger(game.correct);
    }
    return false;
  }

  function restore(progress, lessonId, mode, lesson) {
    const item = progress?.sessions?.[String(lessonId)]?.[mode];
    if (!item || item.version !== 1 || !validGame(mode, item.game, lesson)) return null;
    try { return JSON.parse(JSON.stringify(item.game)); }
    catch { return null; }
  }

  function persist(progress, lessonId, mode, game, lesson) {
    if (!isObject(progress) || !Number.isInteger(lessonId) || !validGame(mode, game, lesson)) return false;
    let json;
    try { json = JSON.stringify(game); }
    catch { return false; }
    if (!json || json.length > MAX_SNAPSHOT_LENGTH) return false;
    const key = String(lessonId);
    const existing = progress.sessions?.[key]?.[mode];
    if (existing?.version === 1 && JSON.stringify(existing.game) === json) return false;
    if (!isObject(progress.sessions)) progress.sessions = {};
    if (!isObject(progress.sessions[key])) progress.sessions[key] = {};
    progress.sessions[key][mode] = {
      version: 1,
      updatedAt: Date.now(),
      game: JSON.parse(json)
    };
    return true;
  }

  function clear(progress, lessonId, mode) {
    if (!MODES.has(mode) || !isObject(progress?.sessions?.[String(lessonId)])) return false;
    const sessions = progress.sessions[String(lessonId)];
    if (!Object.prototype.hasOwnProperty.call(sessions, mode)) return false;
    delete sessions[mode];
    if (!Object.keys(sessions).length) delete progress.sessions[String(lessonId)];
    return true;
  }

  global.ChineseLabSessions = Object.freeze({
    modes: MODES, restore, persist, clear
  });
})(window);
