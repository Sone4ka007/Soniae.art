/* Chinese Lab — reader-friendly Russian Hanzi analysis.
 * Source of formation and IDC data: Make Me a Hanzi (LGPL v3+).
 * Explanations below are original short pedagogical notes; memory images are NOT historic etymology.
 */
(function (global) {
  'use strict';
  const IDS_ARITY = Object.freeze({'⿰':2,'⿱':2,'⿲':3,'⿳':3,'⿴':2,'⿵':2,'⿶':2,'⿷':2,'⿸':2,'⿹':2,'⿺':2,'⿻':2});
  const POSITION = global.ChineseLabWritingGuideDataRU.POSITION;
  const MEANINGS = global.ChineseLabWritingGuideDataRU.MEANINGS;
  const SINGLE = global.ChineseLabWritingGuideDataRU.SINGLE;
  // Concise study aids. The "memory" field is deliberately a mnemonic,
  // not a claim about ancient graphic origins.
  const EXPLAINED = global.ChineseLabWritingGuideDataRU.EXPLAINED;

  // Names of all otherwise unnamed dictionary keys used in the current 473-character syllabus.
  // These are readable component/radical labels, not assertions of original etymology.
  const RADICAL_NAMES = global.ChineseLabWritingGuideDataRU.RADICAL_NAMES;
  const COMPONENT_NAMES = global.ChineseLabWritingGuideDataRU.COMPONENT_NAMES;

  // Teach the modern meaning first, then distinguish it from visual parts and
  // historical analysis. These are purpose-written learning explanations.
  const MEANING_BRIDGES = global.ChineseLabWritingGuideDataRU.MEANING_BRIDGES;
  const EXTRA_ORIGINS = global.ChineseLabWritingGuideDataRU.EXTRA_ORIGINS;

  function componentName(part) {
    return MEANINGS[part] || RADICAL_NAMES[part] ||
      COMPONENT_NAMES[part] || SINGLE[part] || '';
  }
  function glyphHtml(char) {
    // Some Android system fonts render the variant radical 罒 as missing-glyph squares.
    // Use a small vector for the *same* component, not a visually different surrogate 四.
    if (char === '罒') return '<svg class="writing-net-radical" viewBox="0 0 48 34" ' +
      'role="img" aria-label="罒, сетка" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M3 4H45V30H3Z M17 4V30 M31 4V30" fill="none" ' +
      'stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>';
    return '<span lang="zh-CN">' + escapeHtml(char) + '</span>';
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function parseIDS(input) {
    const chars = Array.from(String(input || ''));
    let i = 0;
    function read() {
      if (i >= chars.length) return null;
      const c = chars[i++];
      const arity = IDS_ARITY[c];
      if (!arity) return {op:null, text:c, children:[], uncertain:c === '？'};
      const children = [];
      for (let j=0;j<arity;j++) {
        const child = read();
        if (!child) return null;
        children.push(child);
      }
      return {op:c, children, text:null, uncertain:children.some(x=>x.uncertain)};
    }
    const root = read();
    if (!root || i !== chars.length) return null;
    return root;
  }
  function glyph(node) {
    if (!node) return '';
    if (!node.op) return node.text === '？' ? '…' : node.text;
    return node.children.map(glyph).join('');
  }
  function humanMeaning(part) {
    const full = componentName(part);
    if (full) return full;
    const ch = Array.from(part);
    if (ch.length > 1 && ch.length <= 3 && ch.every(c => componentName(c)))
      return ch.map(c => componentName(c)).join(' + ');
    return '';
  }
  function structure(info) {
    const tree = parseIDS(info?.decomposition);
    if (!tree?.op) return null;
    const positions = POSITION[tree.op] || [];
    const pieces = tree.children.map((n,i)=>n.uncertain ? null : ({
      glyph:glyph(n), position:positions[i] || 'часть ' + (i + 1),
      meaning:humanMeaning(glyph(n)), nested:!!n.op
    })).filter(Boolean);
    return pieces.length ? {pieces, partial:tree.uncertain} : null;
  }

  // An explanatory note rather than a glossary of graph-formation terminology.
  function roleLine(info, char, relatedData) {
    const e = info?.etymology;
    if (!e) return '';
    const q = text => '<strong class="writing-ru-inline-glyph">' + glyphHtml(text) + '</strong>';
    if (e.type === 'pictophonetic') {
      const semantic = e.semantic ? q(e.semantic) : '';
      const phonetic = e.phonetic ? q(e.phonetic) : '';
      if (semantic && phonetic) {
        const semanticName = componentName(e.semantic);
        const soundName = e.phonetic === '直' && char === '置'
          ? 'Сегодня 直 читается zhí, а 置 — zhì: они похожи по звучанию.'
          : 'В древнем языке звуковая связь могла быть заметнее, чем сегодня.';
        return 'В традиционном разборе ' + semantic + (semanticName
          ? ' («' + escapeHtml(semanticName) + '»)' : '') +
          ' связан с тематикой значения, а ' + phonetic +
          ' помогает понять историческое звучание. ' + soundName;
      }
      if (phonetic) return 'В словаре отмечена часть ' + phonetic +
        ', связанная с историческим звучанием; это не перевод иероглифа.';
    }
    if (e.type === 'pictographic') return 'Ранние формы были более похожи на рисунок, а современная форма стала условной.';
    return '';
  }
  function examples(character, lessons, currentLesson) {
    const found = [];
    const seen = new Set();
    for (const lesson of lessons || []) {
      // Never preview vocabulary of later lessons in the card.
      if (Number(lesson.id) > Number(currentLesson)) continue;
      for (const w of lesson.words || []) {
        if (!String(w.hanzi || '').includes(character) || seen.has(w.hanzi)) continue;
        seen.add(w.hanzi);
        found.push({hanzi:w.hanzi, pinyin:w.pinyin || '', ru:w.ru || ''});
        if (found.length >= 3) return found;
      }
    }
    return found;
  }

  const SHAPE_CUES = global.ChineseLabWritingGuideDataRU.SHAPE_CUES;

  function memoryHint(c, note, structure, strokeCount) {
    if (note.memory || SHAPE_CUES[c]) return note.memory || SHAPE_CUES[c];
    if (structure) {
      const landmarks = structure.pieces.map(part=>part.position + ' — ' + part.glyph).join('; ');
      return (structure.partial ? 'Зрительные ориентиры: ' : 'Запомни расположение частей: ') + landmarks + '.';
    }
    if (strokeCount) return 'Проследи по анимации все черты. Запомни первую и последнюю, затем напиши знак целиком без образца.';
    return 'Сравни знак с его формой в слове ниже. Запомни, какая черта выходит дальше остальных.';
  }

  function render(character, info, options) {
    const c = String(character || '');
    const note = EXPLAINED[c] || {};
    const pieces = structure(info);
    const related = examples(c, options?.lessons || [], options?.lessonId || 1);
    const pinyin = Array.isArray(info?.pinyin) ? info.pinyin.slice(0, 3).join(', ') : '';
    const meaning = SINGLE[c] || '';
    const origin = EXTRA_ORIGINS[c] || note.origin || '';
    const sense = MEANING_BRIDGES[c] || '';
    const strokeCount = Number.isInteger(info?.strokeCount) && info.strokeCount > 0 ? info.strokeCount : null;
    const hint = memoryHint(c, note, pieces, strokeCount);
    const title = meaning
      ? '<div class="writing-guide-meaning">' + escapeHtml(meaning) + '</div>' :
      (related.length ? '<div class="writing-guide-meaning">В слове ' +
        escapeHtml(related[0].hanzi) + ' — «' + escapeHtml(related[0].ru) + '»</div>' : '');
    const graphic = pieces ?
      '<div class="writing-ru-parts">' + pieces.pieces.map(p => {
        const etym = info?.etymology || {};
        const role = etym.semantic === p.glyph ? 'Связан со значением' :
          etym.phonetic === p.glyph ? 'Историческая подсказка к звучанию' : '';
        return '<div class="writing-ru-part"><span class="writing-ru-part-place">' +
          escapeHtml(p.position) + '</span><b class="writing-ru-part-glyph">' +
          glyphHtml(p.glyph) + '</b>' +
          '<span class="writing-ru-part-meaning">' +
          escapeHtml(p.meaning || (p.nested ? 'составная часть знака' : 'элемент написания')) +
          '</span>' + (role ? '<small class="writing-ru-role">' + role + '</small>' : '') +
          '</div>';
      }).join('') + '</div>' + (pieces.partial
        ? '<p class="writing-guide-note">Показаны части, которые выделяет словарь.</p>' : '') : '';
    const formation = origin || roleLine(info, c, related);
    const contextual = sense || (meaning ?
      'В современном китайском ' + c + ' означает «' + meaning +
        '». Не каждый знак можно перевести простым сложением значений его частей.' :
      'Посмотри на значение слова ниже. Самостоятельный перевод этого компонента ' +
        'по современным частям не всегда возможен.');
    const wiktionary = 'https://ru.wiktionary.org/wiki/' + encodeURIComponent(c);
    const extraReference = c === '置'
      ? ' <a href="https://dict.variants.moe.edu.tw/dictView.jsp?ID=34344&la=1" ' +
        'target="_blank" rel="noopener noreferrer">Словарь Министерства образования Тайваня</a>.'
      : '';
    return '<div class="writing-ru-guide">' +
      '<div class="writing-guide-heading"><span class="writing-guide-tag">ЧТО ЗНАЧИТ ИЕРОГЛИФ</span>' +
      title + (pinyin ? '<small>' + escapeHtml(pinyin) + '</small>' : '') +
      (strokeCount ? '<small>Число черт: ' + strokeCount + '</small>' : '') + '</div>' +
      '<div class="writing-ru-sense">' + escapeHtml(contextual) + '</div>' +
      '<h4>Как это запомнить</h4><p class="writing-ru-memory">' +
        escapeHtml(hint) + '</p>' +
      (graphic ? '<h4>Из каких частей состоит</h4>' + graphic : '') +
      (info?.radical ? '<p class="writing-ru-key">Словарный ключ: <b class="writing-ru-inline-glyph">' +
        glyphHtml(info.radical) + '</b> — ' +
        escapeHtml(componentName(info.radical) || 'значение не уточнено') + '.</p>' : '') +
      (formation ? '<details class="writing-ru-history"><summary>Подробнее о происхождении и звучании</summary>' +
        '<p>' + (origin ? escapeHtml(origin) : formation) +
        '</p></details>' : '') +
      (related.length ? '<h4>Примеры из твоих уроков</h4><div class="writing-ru-examples">' +
        related.map(w => '<div class="writing-ru-example"><b lang="zh-CN">' +
          escapeHtml(w.hanzi) + '</b><span>' + escapeHtml(w.pinyin) +
          '</span><span>' + escapeHtml(w.ru) + '</span></div>').join('') + '</div>' : '') +
      '<div class="writing-ru-sources">Структура: <a href="https://github.com/skishore/makemeahanzi" target="_blank" rel="noopener noreferrer">Make Me a Hanzi</a>. ' +
        'Русский словарь: <a href="' + escapeHtml(wiktionary) + '" target="_blank" rel="noopener noreferrer">Викисловарь</a>.' +
        extraReference + ' Мнемоника — не доказательство происхождения.</div></div>';
  }
  global.ChineseLabWritingGuideRU = Object.freeze({render,parseIDS,structure,examples,componentName});
})(window);
