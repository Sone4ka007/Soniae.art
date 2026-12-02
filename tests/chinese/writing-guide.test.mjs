import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL('../../chinese/' + path, import.meta.url), 'utf8');
const readData = name => JSON.parse(read('data/' + name));
const context = {window: {}};
runInNewContext(read('js/writing-guide-ru.js'), context);
const guide = context.window.ChineseLabWritingGuideRU;
const lessons = readData('manifest.json').lessons.map(readData);
const {characters} = readData('character-components.json');

test('each character in the course vocabulary has readings, a stroke count and a writing cue', () => {
  const checked = new Set();
  for (const lesson of lessons) {
    for (const {hanzi} of lesson.words) {
      for (const char of hanzi.match(/[\u3400-\u9fff]/gu) || []) {
        if (checked.has(char)) continue;
        checked.add(char);
        const info = characters[char];
        assert(info?.pinyin.length, char + ' must have a reading');
        assert(info.strokeCount > 0, char + ' must have a stroke count');
        const html = guide.render(char, info, {lessons, lessonId:lesson.id});
        assert.match(html, /Как это запомнить/);
        assert.match(html, new RegExp('Число черт: ' + info.strokeCount + '</small>'));
        assert.match(html, /Примеры из твоих уроков/);
      }
    }
  }
  assert.equal(checked.size, 777);
});

test('partial decomposition shows identified components and omits uncertain shapes', () => {
  const info = characters['习'];
  const structure = guide.structure(info);
  assert(structure.partial);
  assert.equal(structure.pieces[0].glyph, '冫');
  assert(!guide.render('习', info).includes('？'));
  assert.match(guide.render('二', characters['二']), /верхняя короче нижней/);
});

test('the published glossary is included in the offline cache', () => {
  const href = read('js/writing.js').match(/character-components\.json\?v=[\d-]+/u)?.[0];
  assert(href);
  assert(read('sw.js').includes('/chinese/data/' + href));
});
