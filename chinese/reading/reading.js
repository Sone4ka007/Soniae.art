'use strict';

// ¦ separates tokens. | separates a word from its contextual translation.
// Bare tokens are punctuation and numbers.
const materials = window.ChineseLabReadingMaterialsRU;
const tr = (key) => window.ChineseLabI18n.t(key);

document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=tr(el.dataset.i18n);});
document.querySelectorAll('[data-i18n-aria]').forEach(el=>{el.setAttribute('aria-label',tr(el.dataset.i18nAria));});
const chooser = document.querySelector('#reading-select');
const article = document.querySelector('#reading-material');
const gloss = document.querySelector('#reading-gloss');
const wordLabel = document.querySelector('#gloss-word');
const meaningLabel = document.querySelector('#gloss-meaning');
let selectedWord;

function hideGloss(restoreFocus = false) {
  if (selectedWord) {
    selectedWord.setAttribute('aria-pressed', 'false');
    if (restoreFocus) selectedWord.focus();
  }
  selectedWord = null;
  gloss.hidden = true;
}

function passage(text) {
  const paragraph = document.createElement('p');
  paragraph.className = 'passage';
  paragraph.lang = 'zh-CN';
  for (const token of text.split('¦')) {
    const [word, meaning] = token.split('|');
    if (!meaning) {
      paragraph.append(word);
      continue;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'word';
    button.textContent = word;
    button.dataset.meaning = meaning;
    button.setAttribute('aria-pressed', 'false');
    paragraph.append(button);
  }
  return paragraph;
}

function renderMaterial() {
  const material = materials[Number(chooser.value)];
  hideGloss();
  const kind = document.createElement('div');
  kind.className = 'kind';
  kind.textContent = material.kind;
  const heading = document.createElement('h2');
  heading.id = 'reading-title';
  heading.textContent = material.title;
  const adapted = document.createElement('p');
  adapted.textContent = tr('reading.adapted');
  const quote = document.createElement('blockquote');
  quote.textContent = tr('reading.quote');
  quote.append(passage(material.quote));
  const translation = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = tr('reading.translation');
  const translated = document.createElement('p');
  translated.textContent = material.translation;
  translation.append(summary, translated);
  const source = document.createElement('a');
  source.className = 'source';
  source.href = material.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = tr('reading.source');
  article.replaceChildren(kind, heading, adapted, ...material.paragraphs.map(passage), quote, translation, source);
}

materials.forEach((material, index) => {
  chooser.add(new Option(material.title, index));
});
chooser.addEventListener('change', renderMaterial);
article.addEventListener('click', event => {
  const button = event.target.closest('button[data-meaning]');
  if (!button) return;
  hideGloss();
  selectedWord = button;
  button.setAttribute('aria-pressed', 'true');
  wordLabel.textContent = button.textContent;
  gloss.hidden = false;
  meaningLabel.textContent = button.dataset.meaning;
  if (gloss.getBoundingClientRect().top >= window.innerHeight) {
    gloss.scrollIntoView({block: 'nearest'});
  }
});
document.querySelector('#close-gloss').addEventListener('click', () => hideGloss(true));
const speak = document.querySelector('#speak-word');
speak.hidden = false;
speak.addEventListener('click', () => {
  if (!selectedWord) return;
  const original=selectedWord;
  ChineseLabSpeech.speak(selectedWord.textContent,{
    onStart:()=>{if(selectedWord===original)speak.textContent=tr('reading.speak');},
    onError:()=>{if(selectedWord===original)speak.textContent=tr('reading.retry');}
  });
});
renderMaterial();
