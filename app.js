const main = document.querySelector('main');
const globalSearch = document.querySelector('#global-search');
const byId = new Map(lessons.map(lesson => [lesson.id, lesson]));
const totalSlidePages = Object.values(sources.slides).reduce((sum, slide) => sum + slide.pages.length, 0);
const storageKey = 'circuit-principles-study-v1';
let study = {done: [], attempts: {}};
let activePlot;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved?.done) && saved?.attempts) study = saved;
} catch {
  // The site also works when browser storage is unavailable.
}

function saveStudy() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(study));
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function renderMathText(text, displayMode = false) {
  return String(text ?? '').split(/\$([^$\r\n]+)\$/g).map((part, index) => {
    if (index % 2 === 0) return escapeHtml(part);
    return globalThis.katex?.renderToString(part, {displayMode, throwOnError: false, trust: false}) ?? escapeHtml(part);
  }).join('');
}

function mathIndexText(text) {
  return String(text ?? '').replace(/\$([^$\r\n]+)\$/g, (_, tex) => tex
    .replace(/\\(?:mathrm|operatorname|text)\{/g, '{')
    .replace(/\\(?:left|right)\b|\\[,!]/g, '')
    .replace(/\\([a-zA-Z]+)\b/g, ' $1 ')
    .replace(/[{}_^]/g, ''));
}

function fileUrl(path, page) {
  return encodeURI(path) + (page ? '#page=' + page : '');
}

function fileLink(path, title, page, classes = 'button') {
  return '<a class="' + classes + '" href="' + escapeHtml(fileUrl(path, page)) +
    '" target="_blank" rel="noopener">' + escapeHtml(title) + ' ↗</a>';
}

function chapterNumber(id) {
  return String(id).padStart(2, '0');
}

function lessonLink(id, number = true) {
  const lesson = byId.get(id);
  return '<a href="#chapter/' + id + '">' +
    (number ? '<span class="num">' + chapterNumber(id) + '</span> ' : '') + escapeHtml(lesson.zh) + '</a>';
}

function sectionTitle(title, action = '') {
  return '<div class="section-head"><h2>' + title + '</h2>' + action + '</div>';
}

function pageHeading(title, english, detail = '') {
  return `<header class="page-head"><h1>${escapeHtml(title)}</h1><span class="en" lang="en">${escapeHtml(english)}</span>
    ${detail ? '<p class="description">' + escapeHtml(detail) + '</p>' : ''}</header>`;
}

function rowLink(href, title, subtitle, meta = '') {
  return `<a href="${escapeHtml(href)}" class="row"><div><strong>${escapeHtml(title)}</strong>
    ${subtitle ? '<p>' + escapeHtml(subtitle) + '</p>' : ''}</div><span class="meta">${escapeHtml(meta)} →</span></a>`;
}

document.querySelector('#course-nav').innerHTML = modules.map(module => `
  <p class="side-group">${escapeHtml(module.name)}</p>
  ${module.chapters.map(id => `<a class="side-link" href="#chapter/${id}" data-chapter="${id}">
    <span class="num">${chapterNumber(id)}</span><span>${escapeHtml(byId.get(id).zh)}</span></a>`).join('')}
`).join('');

function renderHome() {
  const nextLesson = lessons.find(lesson => lesson.id > 0 && !study.done.includes(lesson.id));
  const correct = questions.filter(question => study.attempts[question.id]?.correct).length;
  const done = lessons.filter(lesson => study.done.includes(lesson.id)).length;
  main.innerHTML = `
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow" lang="en">Circuit Principles</div>
        <h1>电路原理学习站</h1>
        <p>用中文理解电路，用英文读题和计算。从欧姆定律到二极管，按章节学，也可以沿知识路线复习。</p>
        <div class="actions">
          <a class="button mint" href="${nextLesson ? '#chapter/' + nextLesson.id : '#map'}">${nextLesson ? '学习第 ' + nextLesson.id + ' 章' : '复习知识路线'} →</a>
          <a class="button outline" href="#exercises">英语原题</a>
        </div>
      </div>
      <div class="hero-art">
        <canvas id="hero-plot" role="img" aria-label="电容充电曲线在一个时间常数后达到最终电压的 63.2%"></canvas>
        <a href="#lab" class="hero-caption"><span>RC 充电 · RC Step Response</span><span aria-hidden="true">探索曲线 ↗</span></a>
      </div>
    </section>
    <div class="progress-line"><span>已学章节 <strong>${done} / ${lessons.length}</strong></span>
      <progress value="${done}" max="${lessons.length}" aria-label="已学章节"></progress>
      <span>章节自测答对 <strong>${correct} / ${questions.length}</strong> 题</span>
    </div>
    <section class="section">${sectionTitle('课程模块', '<a href="#map">查看知识地图 →</a>')}
      <div class="cards">
        ${modules.map(module => `<article class="panel module">
          <h3>${escapeHtml(module.name)}<span class="en" lang="en">${escapeHtml(module.en)}</span></h3>
          <div class="module-lesson">${module.chapters.map(id => lessonLink(id)).join('')}</div>
        </article>`).join('')}
      </div>
    </section>
    <section class="section">${sectionTitle('按知识路线复习')}<div class="path-grid">${paths.slice(0, 2).map(pathCard).join('')}</div></section>
  `;
  const plot = document.querySelector('#hero-plot');
  activePlot = () => drawPlot(plot, 100, 'charge', true);
  activePlot();
}

function renderChapter(id, sectionNumber) {
  const lesson = byId.get(id);
  const source = sources.slides[id];
  const question = questions.find(item => item.chapter === id);
  const groups = new Set(lesson.sets);
  const terms = sources.terms.map(([en, zh, group], i) => ({en, zh, group, i}))
    .filter(term => groups.has(term.group) && normalize([lesson.en, lesson.english, lesson.formula, lesson.zh, lesson.summary].join(' ')).includes(normalize(term.en)));
  const previous = lessons[lessons.indexOf(lesson) - 1];
  const next = lessons[lessons.indexOf(lesson) + 1];
  main.innerHTML = `
    <div class="eyebrow">Lecture ${chapterNumber(id)} · <a href="#map">知识地图</a></div>
    ${pageHeading(lesson.zh, lesson.en)}
    <div class="panel explanation">
      <p>${renderMathText(lesson.summary)}</p>
      <p lang="en" class="english">${renderMathText(lesson.english)}</p>
      <div class="actions">
        <a class="button primary" href="#slide/${id}/1">站内放映课件 →</a>
        ${question ? '<a class="button" href="#practice/c' + id + '/' + question.id + '">本章自测</a>' : ''}
        <button class="button" id="mark-done" type="button" aria-pressed="${study.done.includes(id)}">${study.done.includes(id) ? '✓ 已学 · 取消' : '标为已学'}</button>
      </div>
    </div>
    <section class="section">${sectionTitle('知识讲解')}
      <nav class="flow concept-nav" aria-label="本章知识点">${teaching[id].map(([, zh], index) =>
        '<a href="#chapter/' + id + '/' + (index + 1) + '">' + escapeHtml(zh) + '</a>').join('')}</nav>
      <div class="teaching-list">${teaching[id].map(
      ([pages, zh, en, summary, formulas, example, exercise], index, sections) => {
        const originalFigure = (pages.includes(lesson.figure) && sections.findIndex(([refs]) => refs.includes(lesson.figure)) === index ||
          index === 0 && sections.every(([refs]) => !refs.includes(lesson.figure))) ? [lesson.figure, lesson.caption] : null;
        const [figurePage, caption] = teachingFigures[id + '/' + (index + 1)] ?? originalFigure ?? [];
        const exercises = exerciseKeys(exercise);
        return `
        <article class="panel explanation" id="concept-${index + 1}">
          <h3>${escapeHtml(zh)}<span class="en" lang="en">${escapeHtml(en)}</span></h3>
          <div class="concept-prose">${summary.map(paragraph => '<p>' + renderMathText(paragraph) + '</p>').join('')}</div>
          ${renderFormulas(formulas)}
          ${figurePage ?
            '<figure class="teaching-figure"><a href="#slide/' + id + '/' + figurePage + '"><img src="assets/lecture-pages/' +
            id + '/' + figurePage + '.jpg" alt="' + escapeHtml(caption) + '" loading="lazy"></a><figcaption>' +
            escapeHtml(caption) + ' · <a class="text-link" href="#slide/' + id + '/' + figurePage + '">原课件第 ' + figurePage + ' 页</a></figcaption></figure>' : ''}
          ${example ? '<div class="worked concept-example"><h4>跟着例题算 <span lang="en">Worked example</span></h4><p>' +
            renderMathText(example[0]) + '</p><ol>' + example.slice(1).map(step => '<li>' + renderMathText(step) + '</li>').join('') + '</ol></div>' : ''}
          <div class="flow teaching-links">
            ${pages.slice(0, 4).map(page => '<a href="#slide/' + id + '/' + page + '">课件 ' + page + ' 页</a>').join('')}
            ${exercises.slice(0, 4).map(key =>
              '<a class="related-exercise" href="#exercise/' + key + '">做原题 ' + key.replace('/', ' · Q') + ' →</a>').join('')}
          </div>
          ${pages.length > 4 || exercises.length > 4 ? '<details class="source-index"><summary>更多课件页与原题</summary><div class="flow">' +
            pages.slice(4).map(page => '<a href="#slide/' + id + '/' + page + '">课件 ' + page + ' 页</a>').join('') +
            exercises.slice(4).map(key => '<a href="#exercise/' + key + '">做原题 ' + key.replace('/', ' · Q') + ' →</a>').join('') +
            '</div></details>' : ''}
        </article>`;
      }).join('')}</div></section>
    <section class="section">${sectionTitle('与其他章节的关系')}<div class="list">
      ${lesson.related.map(([relatedId, reason]) => rowLink('#chapter/' + relatedId, byId.get(relatedId).zh, reason, '第 ' + relatedId + ' 章')).join('')}
    </div></section>
    <section class="section">${sectionTitle('原题与术语')}
      <div class="panel">
        <div class="flow">
          ${[...groups].map(group => '<a href="#exercise/' + group + '/' + originalExercises[group][0].number + '">作答 Exercises ' + group + '</a>').join('')}
          ${fileLink(source.url, '完整课件 PDF', 0, 'chip')}
          ${[10,13,14,15].includes(id) ? '<a href="#lab">RC 充电与频响实验</a>' : ''}
        </div>
        ${terms.length ? '<div class="flow">' + terms.map(term => '<a href="#glossary/' + term.i + '">' + escapeHtml(term.en + ' · ' + term.zh) + '</a>').join('') + '</div>' : ''}
      </div>
    </section>
    <div class="actions section">${previous ? lessonLink(previous.id) : ''}${next ? '<span aria-hidden="true">→</span> ' + lessonLink(next.id) : ''}</div>
  `;
  document.querySelector('#mark-done').addEventListener('click', event => {
    const button = event.currentTarget;
    const wasDone = study.done.includes(id);
    study.done = wasDone ? study.done.filter(item => item !== id) : [...study.done, id];
    const persisted = saveStudy();
    button.textContent = !persisted ? (wasDone ? '已取消 · 仅本次' : '✓ 已学 · 仅本次') : (wasDone ? '标为已学' : '✓ 已学 · 取消');
    button.setAttribute('aria-pressed', String(!wasDone));
  });
  if (Number.isInteger(sectionNumber) && sectionNumber > 0) {
    requestAnimationFrame(() => document.getElementById('concept-' + sectionNumber)?.scrollIntoView({block: 'start'}));
  }
}

function renderFormulas(formulas) {
  return formulas.length ? '<div class="formula-list">' + formulas.map(formula =>
    '<div class="formula">' + renderMathText(formula, true) + '</div>').join('') + '</div>' : '';
}

function pathCard([zh, en, description, chapters]) {
  return `<article class="panel"><h3>${escapeHtml(zh)}<span class="en" lang="en">${escapeHtml(en)}</span></h3>
    <p>${escapeHtml(description)}</p><div class="flow">${chapters.map(id => lessonLink(id, false)).join('<span aria-hidden="true">→</span>')}</div></article>`;
}

function renderMap() {
  main.innerHTML = `${pageHeading('知识地图', 'Concept Map', '沿每条路线复习，或打开章节查看它和其他概念的关系。')}
    <div class="path-grid">${paths.map(pathCard).join('')}</div>
    <section class="section">${sectionTitle('所有章节')}<div class="list">
      ${lessons.map(lesson => rowLink('#chapter/' + lesson.id, lesson.zh, lesson.en, '第 ' + lesson.id + ' 章')).join('')}
    </div></section>`;
}

function chapterOptions(current) {
  return lessons.map(lesson => `<option value="${lesson.id}" ${String(lesson.id) === String(current) ? 'selected' : ''}>
    ${chapterNumber(lesson.id)} · ${escapeHtml(lesson.zh)}</option>`).join('');
}

function pageSelector(count, current) {
  return Array.from({length: count}, (_, i) => `<option value="${i + 1}" ${i + 1 === current ? 'selected' : ''}>第 ${i + 1} 页</option>`).join('');
}

function renderSlide(id, page) {
  const lesson = byId.get(id);
  const source = sources.slides[id];
  const [title, content] = source.pages[page - 1];
  const previous = (page > 1) ? '#slide/' + id + '/' + (page - 1) : '';
  const next = (page < source.pages.length) ? '#slide/' + id + '/' + (page + 1) : '';
  const relevant = teaching[id].map((section, i) => ({section, number: i + 1}))
    .filter(({section: [pages]}) => pages.includes(page));
  main.innerHTML = `<section class="player" aria-label="原课件放映">
    ${pageHeading(lesson.zh, lesson.en)}
    <div class="selector player-controls">
      <label class="field">课件<select id="page-chapter">${chapterOptions(id)}</select></label>
      <label class="field">页码<select id="page-select">${pageSelector(source.pages.length, page)}</select></label>
      ${previous ? '<a class="button" data-slide-step="prev" href="' + previous + '">← 上一页</a>' : ''}
      ${next ? '<a class="button" data-slide-step="next" href="' + next + '">下一页 →</a>' : ''}
      <button class="button primary" type="button" id="slide-fullscreen">${document.fullscreenElement === main ? '退出全屏' : '全屏放映'}</button>
      <span class="muted slide-count">${page} / ${source.pages.length}</span>
    </div>
    <figure class="slide-stage">
      <img src="assets/lecture-pages/${id}/${page}.jpg" alt="${escapeHtml('第 ' + id + ' 章第 ' + page + ' 页 · ' + title)}">
    </figure>
    <div class="player-extra">
      <div class="actions"><a class="button" href="#chapter/${id}">返回讲解</a>
        ${fileLink(source.url, '原课件 PDF', page)}
        ${relevant.map(({section: [, concept, , , , , exercise], number}) =>
          '<a class="button" href="#chapter/' + id + '/' + number + '">' + escapeHtml(concept) + '</a>' +
          (typeof exercise === 'string' ? '<a class="button" href="#exercise/' + exercise + '">关联原题 ' + exercise.replace('/', ' · Q') + '</a>' : '')).join('')}
      </div>
      <details class="source-index"><summary>课件页文字索引</summary><p lang="en">${escapeHtml(content)}</p></details>
    </div></section>`;
  document.querySelector('#page-chapter').onchange = event => navigate('slide/' + event.target.value + '/1');
  document.querySelector('#page-select').onchange = event => navigate('slide/' + id + '/' + event.target.value);
  document.querySelector('#slide-fullscreen').onclick = async event => {
    const button = event.currentTarget;
    try {
      if (document.fullscreenElement === main) await document.exitFullscreen();
      else await main.requestFullscreen();
    } catch {
      button.textContent = '全屏不可用';
    }
  };
}

function renderLibrary() {
  main.innerHTML = `${pageHeading('原始资料', 'Source Library', '课件沿用原编号。练习 PDF 保留原题中的电路图和公式。')}
    <section>${sectionTitle('练习 A–K')}<div class="worksheet-grid">
      ${Object.entries(sources.worksheets).sort(([a], [b]) => a.localeCompare(b)).map(([key, sheet]) => `<article class="panel worksheet-card">
        <h3><a href="#exercise/${key}/${originalExercises[key][0].number}">Exercises ${key} →</a></h3>
        <a href="#worksheet/${key}/1"><img src="assets/figures/worksheet-${key}.jpg" alt="Exercises ${key} 首页" loading="lazy"></a>
        <div class="actions"><a class="button primary" href="#exercise/${key}/${originalExercises[key][0].number}">逐题作答</a>${fileLink(sheet.url, '原题 PDF')}${sheet.solution ? fileLink(sheet.solution, '配套解答') : '<span class="muted">资料中未附解答</span>'}</div>
      </article>`).join('')}
    </div></section>
    <section class="section">${sectionTitle('教学课件 · ' + totalSlidePages + ' 页')}<div class="list">
      ${lessons.map(lesson => rowLink('#slide/' + lesson.id + '/1', '第 ' + lesson.id + ' 章 · ' + lesson.zh, lesson.en, sources.slides[lesson.id].pages.length + ' 页')).join('')}
    </div><p class="description">原资料中缺少第 7 章课件。</p></section>
    <section class="section">${sectionTitle('原始词汇表')}<div class="flow">
      ${[...new Map(sources.terms.map(([, , group, url]) => [group, url]))].map(([group, url]) => fileLink(url, 'New words ' + group, 0, 'chip')).join('')}
    </div></section>`;
}

function renderWorksheet(group, page) {
  const sheet = sources.worksheets[group];
  main.innerHTML = `${pageHeading('练习 ' + group, 'Exercises ' + group)}
    <div class="selector">
      <label class="field">题单<select id="sheet-choice">${Object.keys(sources.worksheets).sort().map(id =>
        '<option ' + (id === group ? 'selected' : '') + '>' + id + '</option>').join('')}</select></label>
      <label class="field">页码<select id="page-select">${pageSelector(sheet.pages.length, page)}</select></label>
      ${fileLink(sheet.url, '打开原题第 ' + page + ' 页', page, 'button primary')}
      <a class="button" href="#library">全部题单</a>
    </div>
    <div class="split">
      <article class="panel">
        <h2>第 ${page} 页 · 题干索引</h2>
        <p class="preview-text" lang="en">${escapeHtml(sheet.pages[page - 1][1])}</p>
        <p class="description">完整电路图与公式请在原题 PDF 中查看。</p>
        ${sheet.solution ? '<details class="section"><summary>查看配套解答</summary><div class="actions">' + fileLink(sheet.solution, '打开解答 PDF') + '</div></details>'
          : '<p class="description">资料中未附本组解答。</p>'}
      </article>
      <aside class="panel"><h2>关联章节</h2><div class="flow">
        ${lessons.filter(lesson => lesson.sets.includes(group)).map(lesson => lessonLink(lesson.id)).join('')}
      </div><div class="flow">${originalExercises[group].filter(item => item.page === page).map(item =>
        '<a href="' + originalRoute(group, item.number) + '">作答 Q' + item.number + '</a>').join('')}</div></aside>
    </div>`;
  document.querySelector('#sheet-choice').onchange = event => navigate('worksheet/' + event.target.value + '/1');
  document.querySelector('#page-select').onchange = event => navigate('worksheet/' + group + '/' + event.target.value);
}

function normalize(text) {
  return String(text).normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/[’']/g, '').replace(/[–—−-]|\//g, ' ').replace(/\s+/g, ' ')
    .replace(/\b(cut) ?(off)\b/g, '$1$2').replace(/\b(low|high|band) ?(pass|stop)\b/g, '$1$2').trim();
}

function renderGlossary(termIndex) {
  const selected = sources.terms[termIndex];
  main.innerHTML = `${pageHeading('双语词汇', 'Bilingual Glossary', '按中文或英文筛选。用自测模式遮住中文，点击单个词可核对意思。')}
    <div class="selector">
      <label class="field">筛选术语<input id="term-query" type="search" placeholder="例：截止频率、cut-off"></label>
      <label class="field">词表<select id="term-group"><option value="">全部</option>
        ${[...new Set(sources.terms.map(term => term[2]))].map(group => '<option>' + group + '</option>').join('')}</select></label>
      <label class="button"><input type="checkbox" id="hide-zh">遮住中文</label>
    </div>
    <p id="term-count" class="muted" aria-live="polite"></p>
    <div class="table-wrap"><table><thead><tr>
      <th scope="col">English</th><th scope="col">中文</th><th scope="col">出处</th>
    </tr></thead><tbody id="term-table"></tbody></table></div>`;
  const query = document.querySelector('#term-query');
  const group = document.querySelector('#term-group');
  const hidden = document.querySelector('#hide-zh');
  const tbody = document.querySelector('#term-table');
  if (selected) group.value = selected[2];
  const refresh = () => {
    const tokens = normalize(query.value).split(' ').filter(Boolean);
    const matches = sources.terms.map((term, i) => ({term, i})).filter(({term: [en, zh, set]}) =>
      (!group.value || group.value === set) && tokens.every(token => normalize(en + ' ' + zh).includes(token)));
    document.querySelector('#term-count').textContent = '共 ' + matches.length + ' 条';
    tbody.innerHTML = matches.map(({term: [en, zh, set, url], i}) => `
      <tr id="term-${i}" ${i === termIndex ? 'class="highlight"' : ''}>
        <td lang="en"><strong>${escapeHtml(en)}</strong></td>
        <td>${hidden.checked ? '<details><summary>显示</summary>' + escapeHtml(zh) + '</details>' : escapeHtml(zh)}</td>
        <td>${fileLink(url, 'New words ' + set, 0, 'text-link')}</td></tr>`).join('');
  };
  query.addEventListener('input', refresh);
  group.addEventListener('change', refresh);
  hidden.addEventListener('change', refresh);
  refresh();
  if (selected) requestAnimationFrame(() => document.getElementById('term-' + termIndex)?.scrollIntoView({block: 'center'}));
}


const searchTypes = {all: '全部', chapter: '章节', slide: '课件页', term: '词汇', exercise: '原题', practice: '章节自测', worksheet: '题单页', solution: '解答页'};

function indexItem(type, title, description, href, body = '') {
  if (type === 'chapter') body = mathIndexText(body);
  if (type === 'practice') {
    title = mathIndexText(title);
    description = mathIndexText(description);
  }
  return {
    type, title, description, href, body,
    nameKey: normalize(title), detailKey: normalize(description), bodyKey: normalize(body)
  };
}

const searchIndex = [
  ...lessons.map(lesson => indexItem('chapter', lesson.zh, lesson.en, '#chapter/' + lesson.id,
    [lesson.summary, lesson.english].join(' '))),
  ...lessons.flatMap(lesson => teaching[lesson.id].map(([, zh, en, summary, formulas, example], i) =>
    indexItem('chapter', zh, '第 ' + lesson.id + ' 章 · ' + en, '#chapter/' + lesson.id + '/' + (i + 1),
      [...summary, ...formulas, ...(example ?? [])].join(' ')))),
  ...lessons.flatMap(lesson => sources.slides[lesson.id].pages.map(([heading, body], i) =>
    indexItem('slide', heading, '第 ' + lesson.id + ' 章 · ' + lesson.en + ' · 第 ' + (i + 1) + ' 页', '#slide/' + lesson.id + '/' + (i + 1), body))),
  ...sources.terms.map(([en, zh, group], i) => indexItem('term', en + ' · ' + zh, 'New words ' + group, '#glossary/' + i)),
  ...questions.map(question => indexItem('practice', question.en, question.zh, '#practice/all/' + question.id)),
  ...Object.entries(originalExercises).flatMap(([group, items]) => items.map(item =>
    indexItem('exercise', 'Exercises ' + group + ' · Q' + item.number, '', originalRoute(group, item.number), item.text))),
  ...Object.entries(sources.worksheets).flatMap(([group, sheet]) => [
    ...sheet.pages.map(([, body], i) => indexItem('worksheet', 'Exercises ' + group + ' · 第 ' + (i + 1) + ' 页', '', '#worksheet/' + group + '/' + (i + 1), body)),
    ...(sheet.solutions ?? []).map(([, body], i) => indexItem('solution', 'Exercises ' + group + ' Solutions · 第 ' + (i + 1) + ' 页', '', fileUrl(sheet.solution, i + 1), body))
  ])
];

function snippet(body, tokens) {
  if (!body) return '';
  const index = tokens.map(token => body.toLowerCase().indexOf(token)).find(position => position >= 0) ?? 0;
  const start = Math.max(0, index - 32);
  return (start ? '…' : '') + body.slice(start, start + 145) + (body.length > start + 145 ? '…' : '');
}

function renderSearch(query) {
  const phrase = normalize(query);
  const tokens = phrase.split(' ').filter(Boolean);
  const results = tokens.length ? searchIndex.map(item => {
    const matches = tokens.map(token => item.nameKey.includes(token) ? 8 : item.detailKey.includes(token) ? 4 : item.bodyKey.includes(token) ? 1 : 0);
    const score = matches.every(Boolean) ? matches.reduce((sum, value) => sum + value, 0) + (item.nameKey.includes(phrase) ? 12 : 0) : 0;
    return {item, score};
  }).filter(result => result.score > 0).sort((a, b) => b.score - a.score).map(result => result.item) : [];
  main.innerHTML = `${pageHeading('搜索结果', 'Search', query ? '检索词「' + query + '」' : '在顶部搜索框输入中文概念、英文术语或题干关键词。')}
    <div class="flow search-tabs" id="search-types" aria-label="结果类型">
      ${Object.entries(searchTypes).map(([type, label]) => '<button type="button" class="chip" data-type="' + type + '">' + label + '</button>').join('')}
    </div><p class="muted" id="search-count" aria-live="polite"></p>
    <div class="list" id="search-results"></div>
    <div class="actions"><button type="button" class="button" id="search-more">显示更多</button></div>`;
  let type = 'all';
  let limit = 25;
  const filters = [...document.querySelectorAll('#search-types button')];
  const more = document.querySelector('#search-more');
  function refresh() {
    const matches = type === 'all' ? results : results.filter(item => item.type === type);
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.type === type));
    document.querySelector('#search-count').textContent = matches.length ?
      '显示 ' + Math.min(limit, matches.length) + ' / ' + matches.length + ' 条' : '未找到匹配结果';
    document.querySelector('#search-results').innerHTML = matches.slice(0, limit).map(item => {
      const detail = [item.description, snippet(item.body, tokens)].filter(Boolean).join(' · ');
      const row = rowLink(item.href, item.title, detail, searchTypes[item.type]);
      return item.type === 'solution' ? row.replace('<a href=', '<a target="_blank" rel="noopener" href=') : row;
    }).join('');
    more.hidden = limit >= matches.length;
  }
  for (const button of filters) button.addEventListener('click', () => { type = button.dataset.type; limit = 25; refresh(); });
  more.addEventListener('click', () => { limit += 25; refresh(); });
  refresh();
}

function unitScale(unit) {
  const value = unit.replace(/μ/g, 'µ').replace(/ohms?/gi, 'Ω');
  if (['rad', 'dB', 'dB/dec'].includes(value)) return [value, 1];
  if (value === 'h') return ['s', 3600];
  if (value === 'min') return ['s', 60];
  if (value === 'cm') return ['m', 0.01];
  const match = value.match(/^([pnumµkKMGT]?)(A|V|C|F|H|Ω|s|Hz|W|m)$/);
  if (!match) return null;
  const scale = {'': 1, p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12};
  return [match[2], scale[match[1]]];
}

function readNumber(input, expectedUnit) {
  const text = input.normalize('NFKC').replace(/−/g, '-').trim();
  const match = text.match(/^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?)\s*(.*?)$/);
  if (!match) return null;
  const value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value)) return null;
  if (!match[2]) return value;
  const inputUnit = unitScale(match[2]);
  const targetUnit = unitScale(expectedUnit);
  if (inputUnit && targetUnit && inputUnit[0] === targetUnit[0]) return value * inputUnit[1] / targetUnit[1];
  return null;
}

function renderPractice(rawScope = 'all', target) {
  const scope = rawScope === 'wrong' || /^c\d+$/.test(rawScope) && byId.has(Number(rawScope.slice(1))) ? rawScope : 'all';
  const inScope = questions.filter(question => scope === 'all' || (scope === 'wrong' ?
    study.attempts[question.id]?.correct === false : question.chapter === Number(scope.slice(1))));
  const question = inScope.find(item => item.id === target) || (scope === 'wrong' ? null :
    inScope.find(item => !study.attempts[item.id]?.correct)) || inScope[0];
  const pos = inScope.indexOf(question);
  const previous = inScope[pos - 1];
  const next = inScope[pos + 1];
  const wrongCount = questions.filter(item => study.attempts[item.id]?.correct === false).length;
  const scopeOptions = ['<option value="all">全部题目</option>', '<option value="wrong">错题重练（' + wrongCount + '）</option>',
    ...lessons.filter(lesson => questions.some(item => item.chapter === lesson.id)).map(lesson =>
      '<option value="c' + lesson.id + '">' + chapterNumber(lesson.id) + ' · ' + escapeHtml(lesson.zh) + '</option>')].join('');
  main.innerHTML = `${pageHeading('练习与错题', 'Practice & Review', '先用英文做题。提交后即时判分，并查看中文解题步骤。')}
    <div class="selector"><label class="field">练习范围<select id="practice-scope">${scopeOptions}</select></label>
      ${question ? '<label class="field">跳到题目<select id="question-select">' + inScope.map((item, index) =>
        '<option value="' + item.id + '">' + (index + 1) + ' / ' + inScope.length + ' · ' + escapeHtml(byId.get(item.chapter).zh) + '</option>').join('') + '</select></label>' : ''}
      <a class="button" href="#library">查看原始题单</a>
    </div>
    ${question ? practiceCard(question, scope, previous, next) : '<p class="panel">当前范围没有待重练的错题。</p>'}`;
  const select = document.querySelector('#practice-scope');
  select.value = scope;
  select.onchange = event => navigate('practice/' + event.target.value);
  if (!question) return;
  const questionSelect = document.querySelector('#question-select');
  questionSelect.value = question.id;
  questionSelect.onchange = event => navigate('practice/' + scope + '/' + event.target.value);
  document.querySelector('#answer-form').addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const raw = data.get('answer')?.trim();
    const previousAttempt = study.attempts[question.id];
    const expected = question.answer;
    const isChoice = Array.isArray(expected);
    const response = raw ? (isChoice ? Number(raw) : readNumber(raw, question.unit)) : null;
    const feedback = document.querySelector('#feedback');
    if (response === null) {
      feedback.dataset.kind = 'wrong';
      feedback.textContent = isChoice ? '请先选择一个选项。' : '请输入数字，可加对应单位，例如 2.5 mA。';
      return;
    }
    const correct = isChoice ? response === question.unit :
      Math.abs(response - expected) <= (question.exact ? 0 : Math.max(1e-10, Math.abs(expected) * 0.01));
    study.attempts[question.id] = {correct, tries: (previousAttempt?.tries ?? 0) + 1};
    const persisted = saveStudy();
    const count = questions.filter(item => study.attempts[item.id]?.correct === false).length;
    select.querySelector('option[value="wrong"]').textContent = '错题重练（' + count + '）';
    feedback.dataset.kind = correct ? 'correct' : 'wrong';
    const status = correct ? '✓ 正确' : '再核对一下';
    const finalAnswer = isChoice ? expected[question.unit] : Number(expected.toPrecision(4)) + (question.unit ? ' ' + question.unit : '');
    feedback.innerHTML = '<strong>' + status + '</strong><p>答案 · ' + escapeHtml(finalAnswer) + '</p><p>' +
      renderMathText(question.explanation) + '</p>' + (persisted ? '' : '<p>本次记录仅保存在当前页面会话中。</p>');
    if (scope === 'wrong' && correct && !next) {
      document.querySelector('#review-rest').hidden = false;
    }
  });
}

function practiceCard(question, scope, previous, next) {
  const options = question.answer;
  const worksheet = question.source && sources.worksheets[question.source];
  return `<article class="panel question">
    <span class="eyebrow">Question ${String(question.id).padStart(2, '0')} · ${lessonLink(question.chapter, false)}</span>
    <p class="question-text" lang="en" id="question-text">${renderMathText(question.en)}</p>
    <details><summary>中文题意</summary><p>${renderMathText(question.zh)}</p></details>
    <form id="answer-form" aria-labelledby="question-text">
      ${Array.isArray(options) ? options.map((option, index) =>
        '<label class="choice"><input type="radio" name="answer" value="' + index + '"><span lang="en">' + escapeHtml(option) + '</span></label>').join('') :
        '<label class="field">数值答案' + (question.unit ? '（默认单位 ' + escapeHtml(question.unit) + '）' : '') +
        '<input class="answer-input" name="answer" autocomplete="off" spellcheck="false" placeholder="支持小数和科学计数法"></label>'}
      <div class="actions"><button class="button primary" type="submit">提交并判分</button>
        ${previous ? '<a class="button" href="#practice/' + scope + '/' + previous.id + '">← 上一题</a>' : ''}
        ${next ? '<a class="button" href="#practice/' + scope + '/' + next.id + '">下一题 →</a>' : ''}
        ${scope === 'wrong' ? '<a hidden id="review-rest" class="button" href="#practice/wrong">查看剩余错题</a>' : ''}
      </div>
    </form>
    <div id="feedback" class="feedback" aria-live="polite"></div>
    <div class="actions">${worksheet ? '<a class="chip" href="#worksheet/' + question.source + '/' + question.page + '">对应原题 · Exercises ' + question.source + ' →</a>' :
      '<span class="muted">章节自测题</span>'}
      <a href="#chapter/${question.chapter}" class="text-link">复习本章 →</a>
    </div>
  </article>`;
}


function drawPlot(canvas, tauMs, mode, dark = false) {
  const {width, height} = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  context.scale(scale, scale);
  const color = dark ? '#aee2bb' : '#17634d';
  const grid = dark ? '#547d6e' : '#dbe8df';
  const label = dark ? '#e0f1e5' : '#334e42';
  const bode = mode === 'frequency';
  const left = width < 320 ? 36 : 45;
  const right = width - 16;
  const top = 27;
  const bottom = height - 36;
  const plotWidth = right - left;
  const plotHeight = bottom - top;
  const x = fraction => left + fraction * plotWidth;
  const y = fraction => bottom - fraction * plotHeight;
  const cutoff = 1000 / (2 * Math.PI * tauMs);
  const limitMs = 500;
  const response = fraction => {
    if (bode) {
      const frequency = 10 ** (fraction * 5 - 1);
      return 1 - 10 * Math.log10(1 + (frequency / cutoff) ** 2) / 100;
    }
    const exponential = Math.exp(-fraction * limitMs / tauMs);
    return mode === 'charge' ? 1 - exponential : exponential;
  };
  const stroke = (x1, y1, x2, y2) => {
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  };
  context.font = '11px Consolas, monospace';
  context.lineWidth = 1;
  context.strokeStyle = grid;
  context.fillStyle = label;
  context.textAlign = 'right';
  context.textBaseline = 'middle';
  for (let tick = 0; tick <= 5; tick++) {
    const fraction = tick / 5;
    stroke(left, y(fraction), right, y(fraction));
    context.fillText(bode ? String(tick * 20 - 100) : String(tick * 2), left - 7, y(fraction));
  }
  context.textAlign = 'center';
  for (let tick = 0; tick <= 5; tick++) {
    const fraction = tick / 5;
    stroke(x(fraction), top, x(fraction), bottom);
    context.fillText(bode ? ['0.1', '1', '10', '100', '1k', '10k'][tick] : String(tick * 100), x(fraction), bottom + 12);
  }
  context.textAlign = 'left';
  context.fillText(bode ? '|H| (dB)' : 'vC (V)', left, top - 13);
  context.textAlign = 'right';
  context.fillText(bode ? 'f (Hz)' : 't (ms)', right, height - 5);

  context.beginPath();
  context.moveTo(left, bottom);
  const steps = 180;
  for (let i = 0; i <= steps; i++) context.lineTo(x(i / steps), y(response(i / steps)));
  context.lineTo(right, bottom);
  context.closePath();
  const gradient = context.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, dark ? '#aee2bb45' : '#69ac893d');
  gradient.addColorStop(1, dark ? '#aee2bb05' : '#69ac8908');
  context.fillStyle = gradient;
  context.fill();
  context.beginPath();
  for (let i = 0; i <= steps; i++) {
    const xx = x(i / steps);
    const yy = y(response(i / steps));
    if (i === 0) context.moveTo(xx, yy);
    else context.lineTo(xx, yy);
  }
  context.lineWidth = 2.8;
  context.strokeStyle = color;
  context.stroke();

  const landmark = bode ? (Math.log10(cutoff) + 1) / 5 : tauMs / limitMs;
  if (landmark >= 0 && landmark <= 1) {
    const xx = x(landmark);
    const yy = y(response(landmark));
    context.lineWidth = 1.25;
    context.setLineDash([4, 4]);
    stroke(xx, yy, xx, bottom);
    stroke(left, yy, xx, yy);
    context.setLineDash([]);
    context.beginPath();
    context.arc(xx, yy, 4, 0, 2 * Math.PI);
    context.fillStyle = color;
    context.fill();
    context.font = 'bold 12px Consolas, monospace';
    const text = bode ? 'fc · −3 dB' : mode === 'charge' ? 'τ · 63.2%' : 'τ · 36.8%';
    context.textAlign = landmark > 0.60 ? 'right' : 'left';
    context.fillText(text, xx + (landmark > 0.60 ? -8 : 8), yy + (yy < top + 17 ? 15 : -12));
  }
}

function renderLab() {
  main.innerHTML = `${pageHeading('RC 实验', 'RC Step Response & Frequency Response', '调节电阻和电容，观察同一个串联 RC 电路取电容两端为输出时，时间常数和截止频率怎样联动。')}
    <div class="split">
      <article class="panel">
        <canvas class="lab-plot" role="img" id="lab-plot"></canvas>
      </article>
      <article class="panel lab-controls">
        <h2>参数与读数</h2>
        <label class="field">曲线<select id="plot-mode"><option value="charge">充电 · Charging</option>
          <option value="discharge">放电 · Discharging</option><option value="frequency">低通频响 · Low-pass Bode</option></select></label>
        <label class="field">电阻 R <output id="r-value" for="lab-r"></output>
          <input id="lab-r" type="range" min="1" max="25" value="10" step="1"></label>
        <label class="field">电容 C <output id="c-value" for="lab-c"></output>
          <input id="lab-c" type="range" min="1" max="20" value="10" step="1"></label>
        <div class="formula-list"><div class="formula" id="lab-tau"></div><div class="formula" id="lab-cutoff"></div></div>
        <p id="lab-detail"></p>
      </article>
    </div>
    <section class="section">${sectionTitle('从时域到频域')}
      <figure class="panel picture"><a href="#slide/10/25"><img src="assets/figures/lecture-10.jpg" loading="lazy" alt="课件中的 RC 低通和高通电路与频率响应"></a>
        <figcaption><a class="text-link" href="#chapter/10">电容充放电</a><a class="text-link" href="#chapter/14">滤波器 I</a></figcaption></figure>
    </section>`;
  const canvas = document.querySelector('#lab-plot');
  const resistance = document.querySelector('#lab-r');
  const capacitance = document.querySelector('#lab-c');
  const mode = document.querySelector('#plot-mode');
  activePlot = () => {
    const tauMs = Number(resistance.value) * Number(capacitance.value);
    const cutoff = 1000 / (2 * Math.PI * tauMs);
    document.querySelector('#r-value').value = resistance.value + ' kΩ';
    document.querySelector('#c-value').value = capacitance.value + ' µF';
    document.querySelector('#lab-tau').innerHTML = renderMathText('$\\tau = ' + tauMs + '\\,\\mathrm{ms}$', true);
    document.querySelector('#lab-cutoff').innerHTML = renderMathText('$f_c = ' + Number(cutoff.toPrecision(4)) + '\\,\\mathrm{Hz}$', true);
    const detail = {
      charge: '从 0 V 向 10 V 充电。经过一个 τ，电容电压约为 6.32 V。',
      discharge: '从 10 V 向 0 V 放电。经过一个 τ，电容电压约为 3.68 V。',
      frequency: '横轴是对数频率。到达 fc 时，输出幅值相对于低频通带下降约 3.01 dB。'
    }[mode.value];
    document.querySelector('#lab-detail').textContent = detail;
    canvas.setAttribute('aria-label', detail + ' 当前时间常数 ' + tauMs + ' 毫秒。');
    drawPlot(canvas, tauMs, mode.value);
  };
  for (const control of [resistance, capacitance, mode]) control.addEventListener('input', activePlot);
  activePlot();
}

function navigate(route) {
  if (location.hash === '#' + route) render();
  else location.hash = route;
}

function render() {
  activePlot = undefined;
  const [route = 'home', first, second] = (location.hash.slice(1) || 'home').split('/');
  const id = first === undefined ? NaN : Number(first);
  const page = Number(second);
  let nav = route;
  let chapterId;
  if (route === 'chapter' && byId.has(id)) {
    chapterId = id;
    renderChapter(id, page);
  } else if (route === 'slide' && sources.slides[id]?.pages[page - 1]) {
    chapterId = id;
    nav = 'library';
    renderSlide(id, page);
  } else if (route === 'worksheet' && Object.hasOwn(sources.worksheets, first) && sources.worksheets[first].pages[page - 1]) {
    nav = 'library';
    renderWorksheet(first, page);
  } else if (route === 'exercise' && Object.hasOwn(originalExercises, first) &&
      originalExercises[first].some(item => item.number === second)) {
    nav = 'exercises';
    renderOriginalQuestion(first, second);
  } else if (route === 'exercises') {
    renderOriginalSets();
  } else if (route === 'map') renderMap();
  else if (route === 'practice') renderPractice(first, page);
  else if (route === 'glossary') renderGlossary(id);
  else if (route === 'library') renderLibrary();
  else if (route === 'lab') renderLab();
  else if (route === 'search') {
    const encoded = location.hash.slice('#search/'.length);
    let query = '';
    try { query = decodeURIComponent(encoded); } catch { query = encoded; }
    globalSearch.value = query;
    renderSearch(query);
  } else if (route === 'home' || route === 'main') {
    nav = 'home';
    renderHome();
  } else {
    main.innerHTML = pageHeading('找不到此页', 'Page Not Found') + '<a class="button" href="#home">返回首页</a>';
  }
  for (const link of document.querySelectorAll('[data-nav], [data-chapter]')) {
    const selected = link.dataset.nav === nav || (chapterId !== undefined && link.dataset.chapter === String(chapterId));
    if (selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
}

document.querySelector('#search-form').addEventListener('submit', event => {
  event.preventDefault();
  const query = globalSearch.value.trim();
  if (query) navigate('search/' + encodeURIComponent(query));
});
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (['ArrowLeft','ArrowRight'].includes(event.key) && !event.target.closest('input, textarea, select, button, [contenteditable]')) {
    const direction = event.key === 'ArrowLeft' ? 'prev' : 'next';
    const link = document.querySelector('[data-slide-step="' + direction + '"]');
    if (link) {
      event.preventDefault();
      navigate(link.hash.slice(1));
    }
  }
  if (event.key === '/' && !event.target.closest('input, textarea, select, [contenteditable]')) {
    event.preventDefault();
    globalSearch.focus();
  }
});
document.addEventListener('fullscreenchange', () => {
  const control = document.querySelector('#slide-fullscreen');
  if (control) control.textContent = document.fullscreenElement === main ? '退出全屏' : '全屏放映';
});
window.addEventListener('hashchange', () => {
  render();
  main.focus({preventScroll: true});
});
window.addEventListener('resize', () => activePlot?.());
render();
