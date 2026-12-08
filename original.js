function originalRoute(group, number) {
  return '#exercise/' + group + '/' + number;
}

function sourceFigure(part, alt) {
  return `<a class="source-image-link" href="${fileUrl(part)}" target="_blank" rel="noopener" aria-label="${escapeHtml(alt)} · 查看大图">
    <img class="source-image" src="${fileUrl(part)}" alt="${escapeHtml(alt)}"></a>`;
}

function renderOriginalSets() {
  const entries = Object.entries(originalExercises);
  const review = Object.entries(study.original ?? {}).filter(([, record]) => record.result === 'review');
  main.innerHTML = `${pageHeading('原题作答', 'Original Exercises', '直接在原题下填写计算结果、写推导或画图。作答记录保存在当前浏览器。')}
    <div class="cards">${entries.map(([group, items]) => {
      const done = items.filter(item => study.original?.[group + '/' + item.number]?.result === 'done').length;
      return `<article class="panel module"><h3 lang="en">Exercises ${group}</h3><p>已掌握 ${done} / ${items.length} 题</p>
        <div class="flow">${lessons.filter(lesson => lesson.sets.includes(group)).map(lesson => lessonLink(lesson.id, false)).join('')}</div>
        <a class="button" href="${originalRoute(group, items[0].number)}">选择原题 →</a></article>`;
    }).join('')}</div>
    ${review.length ? '<section class="section">' + sectionTitle('待复习') + '<div class="flow">' + review.map(([key]) =>
      '<a href="#exercise/' + escapeHtml(key) + '">Exercises ' + escapeHtml(key.replace('/', ' · Q')) + '</a>').join('') + '</div></section>' : ''}
    <div class="actions"><a class="button" href="#practice">章节自测题</a><a class="button" href="#library">完整原始资料</a></div>`;
}

function renderOriginalQuestion(group, number) {
  const items = originalExercises[group];
  const index = items.findIndex(item => item.number === number);
  const question = items[index];
  const key = group + '/' + number;
  const record = study.original?.[key] ?? {};
  const checks = originalChecks[key] ?? [];
  const solution = officialSolutions[group]?.[number];
  const guide = originalGuides[key];
  const linkedSections = lessons.flatMap(lesson => teaching[lesson.id].flatMap((section, i) =>
    exerciseKeys(section[6]).includes(key) ? [{id: lesson.id, number: i + 1, title: section[1]}] : []));
  const connections = guide ? [...new Set(guide.slice(0, 2))] : lessons.filter(lesson => lesson.sets.includes(group)).map(lesson => lesson.id);
  const sheet = sources.worksheets[group];
  const questionImages = question.parts.map((part, i) => sourceFigure(part, 'Exercises ' + group + ' · Q' + number + ' · 原题图 ' + (i + 1))).join('');
  main.innerHTML = `${pageHeading('Exercises ' + group + ' · Q' + number, 'Original Worksheet', '原题第 ' + question.page + ' 页')}
    <div class="selector">
      <label class="field">题单<select id="original-group">${Object.keys(originalExercises).map(item =>
        '<option ' + (item === group ? 'selected' : '') + '>' + item + '</option>').join('')}</select></label>
      <label class="field">题号<select id="original-number">${items.map(item => `<option value="${item.number}" ${item.number === number ? 'selected' : ''}>Q${item.number}
          ${study.original?.[group + '/' + item.number]?.result === 'done' ? ' ✓' : ''}</option>`).join('')}</select></label>
      <a class="button" href="#exercises">所有题单 / 待复习</a>
      ${fileLink(sheet.url, '原题 PDF', question.page)}
    </div>
    <div class="original-layout">
      <article class="panel">
        <h2>原题 <span class="en" lang="en">Question</span></h2>
        <div class="source-stack">${questionImages}</div>
        <details class="source-index"><summary>题干文字索引</summary><p lang="en">${escapeHtml(question.text)}</p></details>
        <div class="flow" aria-label="相关知识讲解">${linkedSections.length ?
          linkedSections.map(({id, number, title}) =>
            '<a href="#chapter/' + id + '/' + number + '">第 ' + id + ' 章 · ' + escapeHtml(title) + '</a>').join('') :
          connections.map(id => lessonLink(id)).join('')}</div>
      </article>
      <article class="panel">
        <h2>作答 <span class="en" lang="en">Working and answer</span></h2>
        <form id="original-form">
          <div class="answer-fields">${checks.map(([label, , unit], i) => `
            <label class="field"><span lang="en">${escapeHtml(label)}${unit ? ' (' + escapeHtml(unit) + ')' : ''}</span>
              <input type="text" inputmode="decimal" name="answer-${i}" value="${escapeHtml(record.values?.[i])}" autocomplete="off">
              <span id="check-${i}" aria-live="polite"></span>
            </label>`).join('')}</div>
          <label class="field" for="original-work">推导、说明或最终答案<textarea id="original-work" rows="5" lang="en" placeholder="Write your working in English…">${escapeHtml(record.work)}</textarea></label>
          <details id="sketch-panel">
            <summary>画图 / Sketch</summary>
            <canvas id="original-sketch" width="640" height="400" aria-label="画图区域"></canvas>
            <div class="actions"><button class="button" id="undo-sketch" type="button">撤销一笔</button><button class="button" id="clear-sketch" type="button">清空图纸</button></div>
          </details>
          <div class="actions">
            <button type="submit" class="button primary">${checks.length ? '检查数值并保存' : '保存作答'}</button>
            <button type="button" class="button" id="flag-review" aria-pressed="${record.result === 'review'}">标为待复习</button>
            <button type="button" class="button" id="flag-done" aria-pressed="${record.result === 'done'}">自评掌握</button>
          </div>
          <p id="original-status" role="status">${record.result === 'done' ? '已标为掌握' : record.result === 'review' ? '已列入待复习' : record.result === 'checked' ? '上次提交的数值均正确' : ''}</p>
        </form>
      </article>
    </div>
    <details class="panel section" id="original-solution">
      <summary>${solution ? '核对配套解答' : '查看解题提示'}</summary>
      ${solution ? (guide ? '<p class="worked"><strong>核算说明</strong> ' + renderMathText(guide[2]) + '</p>' : '') +
        '<div class="source-stack">' + solution.parts.map((part, i) => sourceFigure(part, 'Exercises ' + group + ' · Q' + number + ' · 解答 ' + (i + 1))).join('') + '</div>' +
        '<div class="actions">' + fileLink(sheet.solution, '解答 PDF 第 ' + solution.page + ' 页', solution.page) + '</div>' :
        '<p class="description">' + renderMathText(guide?.[2] ?? '先根据图标出已知量、参考方向和要找的量，再核对单位和结果的符号。') + '</p>'}
    </details>
    <div class="actions section">
      ${index > 0 ? '<a class="button" href="' + originalRoute(group, items[index - 1].number) + '">← 上一题</a>' : ''}
      ${index + 1 < items.length ? '<a class="button" href="' + originalRoute(group, items[index + 1].number) + '">下一题 →</a>' : ''}
    </div>`;
  document.querySelector('#original-group').onchange = event => {
    const nextGroup = event.target.value;
    navigate('exercise/' + nextGroup + '/' + originalExercises[nextGroup][0].number);
  };
  document.querySelector('#original-number').onchange = event => navigate('exercise/' + group + '/' + event.target.value);
  const form = document.querySelector('#original-form');
  const work = document.querySelector('#original-work');
  const status = document.querySelector('#original-status');
  const markReview = document.querySelector('#flag-review');
  const markDone = document.querySelector('#flag-done');
  const saveOriginal = result => {
    study.original ??= {};
    const data = new FormData(form);
    study.original[key] = {values: checks.map((_, i) => String(data.get('answer-' + i) ?? '')),
      work: work.value, strokes, result: result ?? study.original[key]?.result};
    return saveStudy();
  };
  const strokes = [...(record.strokes ?? [])];
  setupSketch(strokes, () => saveOriginal());
  work.addEventListener('input', () => saveOriginal());
  form.addEventListener('input', event => {
    if (event.target !== work) saveOriginal();
  });

  function setResult(result, message) {
    const persisted = saveOriginal(result);
    status.textContent = message + (persisted ? '' : '。当前浏览器无法持久保存这次记录。');
    const active = study.original[key].result;
    markReview.setAttribute('aria-pressed', String(active === 'review'));
    markDone.setAttribute('aria-pressed', String(active === 'done'));
    document.querySelector('#original-number').selectedOptions[0].textContent = 'Q' + number + (active === 'done' ? ' ✓' : '');
  }
  markReview.onclick = () => setResult('review', '已列入待复习');
  markDone.onclick = () => setResult('done', '已标为掌握');
  form.onsubmit = event => {
    event.preventDefault();
    if (!checks.length) return setResult(undefined, '作答已保存。可展开下方解答或提示自行核对');
    const data = new FormData(form);
    const results = checks.map(([label, expected, unit, exact], i) => {
      const value = readNumber(String(data.get('answer-' + i) ?? ''), unit);
      const correct = value !== null && Math.abs(value - expected) <= (exact ? 0 : Math.max(1e-10, Math.abs(expected) * 0.01));
      const feedback = document.querySelector('#check-' + i);
      feedback.textContent = correct ? '✓ 正确' : value === null ? '请输入数值和可选单位' : '数值或单位有误';
      feedback.className = correct ? 'text-link' : 'check-error';
      return {correct, valid: value !== null};
    });
    const count = results.filter(item => item.correct).length;
    const result = count === checks.length ? 'checked' : results.some(item => item.valid) ? 'review' : undefined;
    setResult(result, count + ' / ' + checks.length + ' 个数值正确。推导、设计和作图可对照下方材料自评');
  };
}

function setupSketch(strokes, onChange) {
  const panel = document.querySelector('#sketch-panel');
  const canvas = document.querySelector('#original-sketch');
  const context = canvas.getContext('2d');
  let activeStroke;
  function draw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#195945';
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const stroke of strokes) {
      context.beginPath();
      context.moveTo(...stroke[0]);
      context.lineTo(stroke[0][0] + 0.01, stroke[0][1]);
      for (const point of stroke.slice(1)) context.lineTo(...point);
      context.stroke();
    }
  }
  function point(event) {
    const box = canvas.getBoundingClientRect();
    return [
      Math.round((event.clientX - box.left) * canvas.width / box.width),
      Math.round((event.clientY - box.top) * canvas.height / box.height)
    ];
  }
  canvas.onpointerdown = event => {
    if (activeStroke || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    activeStroke = {id: event.pointerId, points: [point(event)]};
    strokes.push(activeStroke.points);
    draw();
  };
  canvas.onpointermove = event => {
    if (activeStroke?.id !== event.pointerId) return;
    activeStroke.points.push(point(event));
    draw();
  };
  function finish(event) {
    if (activeStroke?.id !== event.pointerId) return;
    activeStroke = undefined;
    onChange();
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finish;
  document.querySelector('#undo-sketch').onclick = () => { strokes.pop(); draw(); onChange(); };
  document.querySelector('#clear-sketch').onclick = () => { strokes.length = 0; draw(); onChange(); };
  panel.open = strokes.length > 0;
  draw();
}
