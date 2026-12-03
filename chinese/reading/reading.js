'use strict';

// Each token is paired with its meaning in context. A bare token is punctuation or a number.
const materials = [
  {
    title: 'Как искать квартиру в Пекине',
    kind: 'Статья · портал Пекина',
    url: 'https://www.beijing.gov.cn/fuwu/bmfw/sy/jrts/202506/t20250605_4107248.html',
    paragraphs: [
      '毕业生|выпускники 可以|могут 在|на 租房平台|платформе аренды 找房|искать жильё 。 先|сначала 想一想|подумайте 想|хотите 住|жить 在|в 哪个|каком 地区|районе ， 每月|ежемесячно 能|можете 付|платить 多少|сколько 房租|арендной платы 。',
      '看房|осматривая жильё 的时候|в то время как ， 也|также 要|стоит 看看|посмотреть 周围|окрестности 。 网上|в интернете 的|показатель определения 照片|фотографии 和|и 文字说明|текстовое описание 应该|должны 一样|соответствовать друг другу 。'
    ],
    quote: '查看|просматривать 房源|предложения жилья 信息|информацию 时|когда ， 各类|всякого рода 信息|сведения 要|нужно 看全|просмотреть полностью 、 看细|изучить подробно',
    translation: 'Выпускники могут искать жильё на платформе аренды. Сначала подумайте, в каком районе хотите жить и сколько можете платить в месяц. При осмотре жилья обратите внимание и на окрестности. Фотографии и описание в интернете должны соответствовать друг другу.'
  },
  {
    title: 'Обед с иностранными студентами',
    kind: 'Новость кампуса · Шэньчжэньский университет',
    url: 'https://lxs.szu.edu.cn/info/1002/9117.htm',
    paragraphs: [
      '11 月|месяц 17 日|число ， 深圳大学|Шэньчжэньский университет 的|показатель принадлежности 老师|преподаватели 和|и 三位|трое 留学生|иностранных студентов 一起|вместе 吃午饭|обедали 。 学生|студенты 来自|родом из 俄罗斯|России 、 泰国|Таиланда 和|и 越南|Вьетнама 。',
      '他们|они 聊了|поговорили 课程|об учебных курсах 和|и 校园生活|жизни в кампусе ， 也|также 提出|высказали 了|показатель завершённости 一些|несколько 建议|предложений 。'
    ],
    quote: '围绕|касаясь 课程学习|учёбы 、 语言提升|улучшения языка 、 校园生活|жизни в кампусе',
    translation: '17 ноября преподаватели Шэньчжэньского университета пообедали с тремя иностранными студентами. Студенты приехали из России, Таиланда и Вьетнама. Они поговорили об учёбе и жизни в кампусе и высказали несколько предложений.'
  },
  {
    title: 'Книжная ярмарка в Шанхае',
    kind: 'Новость · Синьхуа',
    url: 'https://www.news.cn/culture/20260818/964de39475444b52b1d9f41f3c323071/c.html',
    paragraphs: [
      '八月|август ， 上海|Шанхай 举办了|провёл 书展|книжную ярмарку 。 活动|мероприятие 从|с 12 日|числа 到|до 18 日|числа 。',
      '不少|немало 市民|горожан 去|пошли 上海书城|в Шанхайский книжный центр 看书|почитать книги 、 买书|купить книги 。 在|на 书展|книжной ярмарке 还|также 可以|можно 听|слушать 讲座|лекции 。'
    ],
    quote: '选购|выбирать и покупать 、 阅读|читать 书籍|книги ， 聆听|внимательно слушать 作家|писателей 学者|учёных 讲座|лекции',
    translation: 'В августе в Шанхае прошла книжная ярмарка. Она длилась с 12 по 18 августа. Многие горожане пришли в Шанхайский книжный центр почитать и купить книги. На ярмарке также можно было послушать лекции.'
  },
  {
    title: 'Выставка живописи в библиотеке',
    kind: 'Анонс · портал Шанхая',
    url: 'https://www.shanghai.gov.cn/nw17239/20261130/db73343b4df24343add52610fba18735.html',
    paragraphs: [
      '十二月|декабрь ， 上海|Шанхай 静安区|район Цзинъань 的|показатель принадлежности 一家|одна 图书馆|библиотека 有|проводит 一个|одну 绘画展|выставку живописи 。 展览|выставка 从|с 12 月|месяца 12 日|числа 开始|начинается ， 到|до 一月|январь 10 日|числа 结束|заканчивается 。',
      '画|картины 里|в 有|есть 很多|много 花|цветов 。 周一|в понедельник 图书馆|библиотека 不|не 开门|открыта 。'
    ],
    quote: '参与方式|как посетить ： 直接|сразу 前往|приходить',
    translation: 'В декабре в одной из библиотек шанхайского района Цзинъань проходит выставка живописи. Она открывается 12 декабря и заканчивается 10 января. На картинах много цветов. По понедельникам библиотека закрыта.'
  }
];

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
  for (const token of text.split(' ')) {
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
    paragraph.append(button, document.createTextNode('\u200b'));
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
  adapted.textContent = 'Адаптированный текст';
  const quote = document.createElement('blockquote');
  quote.textContent = 'Фрагмент оригинала';
  quote.append(passage(material.quote));
  const translation = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Перевод адаптированного текста';
  const translated = document.createElement('p');
  translated.textContent = material.translation;
  translation.append(summary, translated);
  const source = document.createElement('a');
  source.className = 'source';
  source.href = material.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = 'Открыть источник';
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
speak.hidden = !('speechSynthesis' in window);
speak.addEventListener('click', () => {
  if (!selectedWord) return;
  const utterance = new SpeechSynthesisUtterance(selectedWord.textContent);
  utterance.lang = 'zh-CN';
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
});
renderMaterial();
