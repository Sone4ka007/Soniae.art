/* Chinese Lab — short, verbatim excerpts and original Russian translations. */
(function (global) {
  'use strict';
  const sources = {
    pku: ['Пекинский университет · памятка о визах', 'https://isd.pku.edu.cn/cn/procedures/detail.php?id=75'],
    fafu: ['Фуцзяньский университет · памятка о регистрации', 'https://english.fafu.edu.cn/gjxyen/GuideforRegistration/list.htm'],
    szu: ['Шэньчжэньский университет · встреча со студентами', 'https://lxs.szu.edu.cn/info/1002/8717.htm'],
    jstc: ['Туристический колледж Цзянсу · заметка о празднике', 'https://www.jstc.edu.cn/international/info/1024/4541.htm'],
    renting: ['Портал Пекина · путеводитель по аренде для выпускников', 'https://www.beijing.gov.cn/fuwu/bmfw/sy/jrts/202506/t20250605_4107248.html'],
    news: ['Beijing Daily · статья об аренде для выпускников', 'https://www.beijing.gov.cn/fuwu/bmfw/sy/jrts/202407/t20240703_3736080.html'],
    samr: ['Госуправление по регулированию рынка · образец договора аренды', 'https://htsfwb.samr.gov.cn/View?id=b4a90ca6-6338-4da5-8eea-23c10bccf72a'],
    rooms: ['Портал Пекина · памятка о совместной аренде', 'https://www.beijing.gov.cn/fwcj/calendar/qthd/6845991bd6082711cbaaefa3.html']
  };
  const examples = [
    {source:'pku', words:['申请','签证','材料'], zh:'申请签证时须按要求向中国使领馆提交相关材料', ru:'При подаче заявления на визу нужно предоставить необходимые документы в посольство или консульство Китая.'},
    {source:'pku', words:['通知'], zh:'录取通知书', ru:'Уведомление о зачислении.'},
    {source:'fafu', words:['入学','证件'], zh:'基础入学证件', ru:'Основные документы для поступления.'},
    {source:'jstc', words:['食堂'], zh:'食堂专业大厨现场示范包粽步骤', ru:'Повар столовой на месте показал, как заворачивать цзунцзы.'},
    {source:'jstc', words:['活动','交流'], zh:'开展中外青年文化交流活动', ru:'Проводить мероприятия по культурному обмену между китайской и иностранной молодёжью.'},
    {source:'szu', words:['课程','适应','方面','建议'], zh:'围绕课程学习、语言适应、住宿饮食、校园设施、文化交流等方面提出意见和建议', ru:'Высказывать мнения и предложения об учёбе, адаптации к языку, жилье и питании, инфраструктуре кампуса и культурном обмене.'},
    {source:'renting', words:['查看','信息'], zh:'查看房源信息时，各类信息要看全、看细', ru:'Просматривая объявление об аренде, изучи всю информацию и обрати внимание на детали.'},
    {source:'renting', words:['价格'], zh:'明显低于市场价格', ru:'Заметно ниже рыночной цены.'},
    {source:'renting', words:['查找'], zh:'“惠民租房供需对接平台”查找', ru:'Искать на «платформе доступной аренды».'},
    {source:'news', words:['房东','租'], zh:'房东直租', ru:'Аренда напрямую у собственника.'},
    {source:'news', words:['房租'], zh:'二房东收取房租后消失', ru:'Субарендодатель исчез после получения арендной платы.'},
    {source:'news', words:['毕业'], zh:'大量应届毕业生都要租房子', ru:'Многим недавним выпускникам нужно снимать жильё.'},
    {source:'samr', words:['厨房','出租'], zh:'厨房、卫生间、阳台、储藏室以及其他非居住空间不得出租用于居住', ru:'Кухню, санузел, балкон, кладовую и другие нежилые помещения нельзя сдавать для проживания.'},
    {source:'rooms', words:['客厅'], zh:'人们通常所说的客厅', ru:'То, что обычно называют гостиной.'}
  ];

  function render(word, esc) {
    const matches = examples.filter(example => example.words.includes(word));
    if (!matches.length) return '';
    return '<details class="word-context"><summary>В китайских текстах</summary>' +
      matches.map(({source, zh, ru}) => {
        const [title, url] = sources[source];
        const highlighted = zh.split(word).map(esc).join('<mark>' + esc(word) + '</mark>');
        return '<article class="word-context-example"><p lang="zh-CN">' + highlighted + '</p>' +
          '<button type="button" class="speak-inline" data-speak="' + esc(zh) + '" aria-label="Озвучить пример">◖))</button>' +
          '<p>' + esc(ru) + '</p><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
          esc(title) + '</a></article>';
      }).join('') + '</details>';
  }

  global.ChineseLabWordContext = Object.freeze({render});
})(window);
