/* Chinese Lab — reader-friendly Russian Hanzi analysis.
 * Source of formation and IDC data: Make Me a Hanzi (LGPL v3+).
 * Explanations below are original short pedagogical notes; memory images are NOT historic etymology.
 */
(function (global) {
  'use strict';
  const tr=(key,params)=>global.ChineseLabI18n.t(key,params);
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
      'role="img" aria-label="'+escapeHtml(tr('writingGuide.1'))+'" xmlns="http://www.w3.org/2000/svg">' +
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
      glyph:glyph(n), position:positions[i] || tr('writingGuide.2') + (i + 1),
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
          ? tr('writingGuide.3')
          : tr('writingGuide.4');
        return tr('writingGuide.5') + semantic + (semanticName
          ? ' («' + escapeHtml(semanticName) + '»)' : '') +
          tr('writingGuide.6') + phonetic +
          tr('writingGuide.7') + soundName;
      }
      if (phonetic) return tr('writingGuide.8') + phonetic +
        tr('writingGuide.9');
    }
    if (e.type === 'pictographic') return tr('writingGuide.10');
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
      return (structure.partial ? tr('writingGuide.11') : tr('writingGuide.12')) + landmarks + '.';
    }
    if (strokeCount) return tr('writingGuide.13');
    return tr('writingGuide.14');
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
      (related.length ? '<div class="writing-guide-meaning">'+tr('writingGuide.15')+'' +
        escapeHtml(related[0].hanzi) + ' — «' + escapeHtml(related[0].ru) + '»</div>' : '');
    const graphic = pieces ?
      '<div class="writing-ru-parts">' + pieces.pieces.map(p => {
        const etym = info?.etymology || {};
        const role = etym.semantic === p.glyph ? tr('writingGuide.16') :
          etym.phonetic === p.glyph ? tr('writingGuide.17') : '';
        return '<div class="writing-ru-part"><span class="writing-ru-part-place">' +
          escapeHtml(p.position) + '</span><b class="writing-ru-part-glyph">' +
          glyphHtml(p.glyph) + '</b>' +
          '<span class="writing-ru-part-meaning">' +
          escapeHtml(p.meaning || (p.nested ? tr('writingGuide.18') : tr('writingGuide.19'))) +
          '</span>' + (role ? '<small class="writing-ru-role">' + role + '</small>' : '') +
          '</div>';
      }).join('') + '</div>' + (pieces.partial
        ? '<p class="writing-guide-note">'+tr('writingGuide.20')+'</p>' : '') : '';
    const formation = origin || roleLine(info, c, related);
    const contextual = sense || (meaning ?
      tr('writingGuide.21') + c + tr('writingGuide.22') + meaning +
        tr('writingGuide.23') :
      tr('writingGuide.24') +
        tr('writingGuide.25'));
    const wiktionary = 'https://ru.wiktionary.org/wiki/' + encodeURIComponent(c);
    const extraReference = c === '置'
      ? ' <a href="https://dict.variants.moe.edu.tw/dictView.jsp?ID=34344&la=1" ' +
        'target="_blank" rel="noopener noreferrer">'+tr('writingGuide.26')+'</a>.'
      : '';
    return '<div class="writing-ru-guide">' +
      '<div class="writing-guide-heading"><span class="writing-guide-tag">'+tr('writingGuide.27')+'</span>' +
      title + (pinyin ? '<small>' + escapeHtml(pinyin) + '</small>' : '') +
      (strokeCount ? '<small>'+tr('writingGuide.28')+'' + strokeCount + '</small>' : '') + '</div>' +
      '<div class="writing-ru-sense">' + escapeHtml(contextual) + '</div>' +
      '<h4>'+tr('writingGuide.29')+'</h4><p class="writing-ru-memory">' +
        escapeHtml(hint) + '</p>' +
      (graphic ? '<h4>'+tr('writingGuide.30')+'</h4>' + graphic : '') +
      (info?.radical ? '<p class="writing-ru-key">'+tr('writingGuide.31')+'<b class="writing-ru-inline-glyph">' +
        glyphHtml(info.radical) + '</b> — ' +
        escapeHtml(componentName(info.radical) || tr('writingGuide.32')) + '.</p>' : '') +
      (formation ? '<details class="writing-ru-history"><summary>'+tr('writingGuide.33')+'</summary>' +
        '<p>' + (origin ? escapeHtml(origin) : formation) +
        '</p></details>' : '') +
      (related.length ? '<h4>'+tr('writingGuide.34')+'</h4><div class="writing-ru-examples">' +
        related.map(w => '<div class="writing-ru-example"><b lang="zh-CN">' +
          escapeHtml(w.hanzi) + '</b><span>' + escapeHtml(w.pinyin) +
          '</span><span>' + escapeHtml(w.ru) + '</span></div>').join('') + '</div>' : '') +
      '<div class="writing-ru-sources">'+tr('writingGuide.35')+'<a href="https://github.com/skishore/makemeahanzi" target="_blank" rel="noopener noreferrer">Make Me a Hanzi</a>. ' +
        ''+tr('writingGuide.36')+'<a href="' + escapeHtml(wiktionary) + '" target="_blank" rel="noopener noreferrer">'+tr('writingGuide.37')+'</a>.' +
        extraReference + ' '+tr('writingGuide.38')+'</div></div>';
  }
  global.ChineseLabWritingGuideRU = Object.freeze({render,parseIDS,structure,examples,componentName});
})(window);
