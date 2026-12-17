'use strict';

const $ = id => document.getElementById(id);
const categoryNotes = {
  '実戦入門': '文字探しからピンの位置合わせまで',
  '電力会社': '送配電エリアと県境の例外',
  '電柱': '番号札の文字・向き・位置',
  'マンホール': '自治体ごとの図柄と由来',
  '市外局番': '看板の電話番号と都市',
  '道路': '路線番号・標識・雪道の設備',
  '風景・建築': '家並み・屋根・水辺の暮らし',
  '地理・地名': '47都道府県の市名と読み方'
};
const media = {
  ine: { file: 'ine.webp', alt: '山に囲まれた湾の岸に、細長く家並みが続く。', credit: '撮影 FITM（パブリックドメイン）' },
  gassho: { file: 'gassho.webp', alt: '田の向こうに、急勾配の茅葺き屋根と三角の妻面をもつ木造家屋。', credit: '撮影 Takahashi J（CC BY-SA 3.0）' },
  plate: { alt: '上段に横書きで318、その下にニ・7・6・2が縦一列に並ぶ番号札', number: '318' },
  hex: { alt: '数字の42を囲む青い六角形', number: '42' },
  triangle: { alt: '数字の4を囲む青い逆三角形', number: '4' }
};
const key = 'japan-meta-v1';
const ids = new Set(questions.map(q => q.id));
let records = {};
let queue = [];
let mode = '';
let pos = 0;
let score = 0;
let locked = false;
let finished = false;

function readRecords() {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '{}');
    const valid = {};
    for (const [id, r] of Object.entries(raw || {})) {
      if (ids.has(id) && Number.isSafeInteger(r?.total) && Number.isSafeInteger(r.good)
          && r.good >= 0 && r.good <= r.total) {
        valid[id] = { total: r.total, good: r.good, wrong: r.wrong === true };
      }
    }
    return valid;
  } catch {
    return {};
  }
}
records = readRecords();

function shuffled(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function el(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}
function link(label, url) {
  const a = el('a', label);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function addSources(parent, q) {
  for (const id of [q.source, q.also, ...(q.extraSources || [])].filter(Boolean)) {
    const {label, url} = sources[id];
    const line = el('div');
    line.append(link(label + ' ↗', url));
    parent.append(line);
  }
}
function practiceFigure(q, interactive = false) {
  if (q.media) return figure(q.media);
  const box = el('figure');
  box.className = 'study-figure practice';
  if (q.shield) {
    const field = el('div');
    field.className = 'sign-field';
    const sign = el('span', q.number);
    const national = q.shield === 'national';
    sign.className = 'sign ' + (national ? 'triangle' : 'hex');
    field.setAttribute('role', 'img');
    field.setAttribute('aria-label', (national ? '逆三角形' : '六角形') + 'の中に' + q.number);
    field.append(sign);
    box.append(field);
  } else if (q.plan) {
    const plan = el('div');
    plan.className = 'plan';
    plan.setAttribute('role', interactive ? 'group' : 'img');
    plan.setAttribute('aria-label', '中央に' + q.plan + '。北がA、東がB、南がC、西がD。各1区画。');
    plan.append(el('span', '↑ 北'));
    for (const letter of ['A', 'B', 'C', 'D']) {
      const marker = el(interactive ? 'button' : 'span', letter);
      if (interactive) marker.onclick = () => answer(letter);
      plan.append(marker);
    }
    plan.append(el('span', q.plan));
    box.append(plan);
    if (interactive) box.append(el('small', '地図のA〜Dを押して回答してください。'));
  } else if (q.clues) {
    const board = el('div');
    board.className = 'clues';
    for (const [label, value] of q.clues) {
      const row = el('div');
      row.append(el('span', label), el('b', value));
      board.append(row);
    }
    box.append(board);
  } else return document.createDocumentFragment();
  box.append(el('figcaption', q.plan ? '練習用の地図・交差点の間隔は1区画' : '練習用の表示例'));
  return box;
}

function figure(id) {
  const info = media[id];
  const box = el('figure');
  box.className = 'study-figure';
  const caption = el('figcaption');
  if (info.file) {
    const img = el('img');
    img.src = './assets/' + info.file;
    img.alt = info.alt;
    box.append(img);
    caption.append(info.credit + ' · ', link('画像の出典・利用条件', '#credits'));
  } else {
    const field = el('div');
    field.className = 'sign-field' + (id === 'plate' ? ' plate-field' : '');
    field.setAttribute('role', 'img');
    field.setAttribute('aria-label', info.alt);
    const sign = el('span', info.number);
    sign.className = 'sign ' + id;
    if (id === 'plate') sign.append(el('span', 'ニ７６２'));
    field.append(sign);
    box.append(field);
    caption.textContent = id === 'plate' ? '読み方を示す模式図（番号は架空）' : '路線番号標識の形を示した模式図';
  }
  box.append(caption);
  return box;
}

function refreshHome() {
  const values = Object.values(records);
  const total = values.reduce((sum, r) => sum + r.total, 0);
  const good = values.reduce((sum, r) => sum + r.good, 0);
  const wrong = values.filter(r => r.wrong).length;
  $('rate').textContent = total ? Math.round(100 * good / total) + '%' : '—';
  $('count').textContent = wrong + '問';
  $('review').disabled = !wrong;
  $('review-note').textContent = wrong ? wrong + '問が復習対象・通常の出題にも再登場' : '間違えた問題がここに集まります';
  $('retry').hidden = !wrong;
}

function navigate(screen) {
  if (location.hash !== '#' + screen) window.history.pushState(null, '', '#' + screen);
  display();
}
function display() {
  let screen = location.hash.slice(1);
  const reference = screen === 'reference';
  if (reference) screen = 'basics';
  if (!['home','guide','credits','quiz','result','basics'].includes(screen)) screen = 'home';
  if (screen === 'quiz' && (!queue.length || finished)) screen = 'home';
  if (screen === 'result' && !finished) screen = 'home';
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== screen);
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + screen) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (screen === 'home' || screen === 'result') refreshHome();
  if (screen === 'guide') filterGuide();
  if (screen === 'basics') updateLessons();
  window.scrollTo(0, 0);
  const heading = $(screen).querySelector('h1');
  heading.setAttribute('tabindex', '-1');
  heading.focus({preventScroll:true});
  if (reference) {
    $('reference').scrollIntoView();
    $('reference').focus({preventScroll:true});
  }
}
window.addEventListener('hashchange', display);
window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) {
    records = readRecords();
    refreshHome();
    updateLessons();
  }
});

function makeQueue(selectedMode) {
  if (lessons.some(l => l.id === selectedMode)) return basics.filter(q => q.lesson === selectedMode);
  let pool = questions;
  if (selectedMode === 'review') return shuffled(pool.filter(q => records[q.id]?.wrong)).slice(0, 10);
  if (selectedMode === 'map') pool = pool.filter(q => q.map);
  else if (selectedMode === 'image') pool = pool.filter(q => q.media || q.shield || q.plan);
  else if (selectedMode !== 'mixed') pool = pool.filter(q => q.category === selectedMode);
  const weak = shuffled(pool.filter(q => records[q.id]?.wrong)).slice(0, 3);
  const rest = shuffled(pool.filter(q => !weak.includes(q)));
  if (selectedMode === 'mixed') {
    // Give each subject a place in the session, even as some catalogs grow much larger.
    for (const cat of shuffled(Object.keys(categoryNotes))) {
      if (weak.length >= 10) break;
      if (weak.some(q => q.category === cat)) continue;
      const index = rest.findIndex(q => q.category === cat);
      if (index >= 0) weak.push(rest.splice(index, 1)[0]);
    }
  }
  return shuffled([...weak, ...rest.slice(0, 10 - weak.length)]);
}
function start(selectedMode) {
  const nextQueue = makeQueue(selectedMode);
  if (!nextQueue.length) return;
  mode = selectedMode;
  queue = nextQueue;
  pos = 0;
  score = 0;
  finished = false;
  render();
  navigate('quiz');
}
function render() {
  locked = false;
  const q = queue[pos];
  $('progress').textContent = (pos + 1) + ' / ' + queue.length;
  $('bar').max = queue.length;
  $('bar').value = pos + 1;
  const lesson = lessons.find(l => l.id === q.lesson);
  const inCourse = mode === q.lesson;
  $('back').href = inCourse ? '#basics' : '#home';
  $('back').textContent = inCourse ? '← 入門一覧' : '← ホーム';
  $('category').textContent = lesson ? lesson.title : q.category + (mode === 'map' ? ' ／ 地図回答' : '');
  $('hint').hidden = !lesson;
  $('hint').open = false;
  $('hint').querySelector('p').textContent = lesson?.tip || '';
  $('question').textContent = q.prompt;
  $('visual').replaceChildren(practiceFigure(q, true));
  $('feedback').hidden = true;
  $('next').hidden = true;
  $('choices').replaceChildren();
  $('choices').hidden = Boolean(q.plan);
  $('map-controls').hidden = mode !== 'map';
  if (mode === 'map') resetMap();
  else if (!q.plan) {
    for (const choice of shuffled([q.answer, ...q.others])) {
      const button = el('button', choice);
      button.onclick = () => answer(choice);
      $('choices').append(button);
    }
  }
  $('question').focus({preventScroll:true});
  window.scrollTo(0, 0);
}
function answer(choice) {
  if (locked || !choice) return;
  locked = true;
  const q = queue[pos];
  const ok = choice === q.answer;
  if (ok) score++;
  // Read any changes made in another tab; retain in-memory progress if storage is unavailable.
  if ($('storage-note').hidden) records = {...records, ...readRecords()};
  const r = records[q.id] || {total:0, good:0, wrong:false};
  records[q.id] = {total:r.total + 1, good:r.good + Number(ok), wrong:!ok};
  try { localStorage.setItem(key, JSON.stringify(records)); }
  catch { $('storage-note').hidden = false; }
  for (const button of document.querySelectorAll('#choices button, #visual .plan button')) {
    button.disabled = true;
    if (button.textContent === q.answer) button.classList.add('correct');
    else if (button.textContent === choice) button.classList.add('wrong');
  }
  if (mode === 'map') {
    for (const path of $('map').querySelectorAll('path')) {
      if (path.dataset.name === q.answer) path.classList.add('correct');
      else if (path.dataset.name === choice) path.classList.add('wrong');
    }
    $('pref').disabled = true;
    $('confirm').disabled = true;
    $('region').value = '全国';
    zoomMap();
  }
  const feedback = $('feedback');
  feedback.replaceChildren(el('strong', ok ? '正解！　' + q.answer : '不正解。正解は「' + q.answer + '」'), el('p', q.note));
  addSources(feedback, q);
  feedback.hidden = false;
  $('next').textContent = pos + 1 === queue.length ? '結果を見る' : '次の問題';
  $('next').hidden = false;
  $('next').focus({preventScroll:true});
  if ($('next').getBoundingClientRect().bottom > innerHeight) feedback.scrollIntoView({block:'center'});
}
$('next').onclick = () => {
  if (!locked || finished) return;
  if (pos + 1 < queue.length) {
    pos++;
    render();
    return;
  }
  finished = true;
  $('score').textContent = score + ' / ' + queue.length + ' 問正解';
  $('summary').textContent = '今回の正答率は ' + Math.round(100 * score / queue.length) + '%。' +
    (score < queue.length ? '間違えた問題は復習に追加されました。' : '全問正解です。');
  const chapter = lessons.findIndex(l => l.id === mode);
  const result = $('lesson-result');
  result.replaceChildren();
  result.hidden = chapter < 0;
  if (chapter >= 0) {
    const next = lessons[chapter + 1];
    if (next) {
      const button = el('button', '次の章へ　' + next.title + ' →');
      button.className = 'primary';
      button.onclick = () => start(next.id);
      result.append(button);
    } else {
      result.append(el('p', '最終章です。入門一覧で各章の正解数と早見表を確認できます。'));
    }
    const back = el('a', '入門一覧へ');
    back.href = '#basics';
    result.append(back);
  }
  navigate('result');
};

const zoomRanges = {
  '全国': [0,0,560,610], '北海道': [300,12,250,205], '東北': [312,155,115,173],
  '関東': [272,303,110,98], '中部': [183,255,165,166], '近畿': [152,358,145,126],
  '中国・四国': [62,351,166,137], '九州': [0,399,130,211], '沖縄（別枠）': [18,56,230,135]
};
const svgNS = 'http://www.w3.org/2000/svg';
function svgElement(tag, attrs) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function zoomMap() {
  $('map').setAttribute('viewBox', zoomRanges[$('region').value].join(' '));
}
function selectPref(name) {
  if (locked) return;
  $('pref').value = name;
  $('confirm').disabled = !name;
  $('map').querySelectorAll('path').forEach(p => p.classList.toggle('selected', p.dataset.name === name));
}
function setupMap() {
  const svg = $('map');
  svg.append(svgElement('rect',{x:18,y:55,width:217,height:125,rx:6,fill:'none',stroke:'#95ada9','stroke-dasharray':'4 4'}));
  const label = svgElement('text',{x:28,y:75,fill:'#51665d','font-size':12});
  label.textContent = '南西諸島（沖縄県）';
  svg.append(label);
  $('pref').add(new Option('選択してください', ''));
  for (const [name, d] of Object.entries(prefecturePaths)) {
    const path = svgElement('path',{d,'data-name':name,'fill-rule':'evenodd'});
    const title = svgElement('title',{});
    title.textContent = name;
    path.append(title);
    path.onclick = () => selectPref(name);
    svg.append(path);
    $('pref').add(new Option(name));
  }
  for (const name of Object.keys(zoomRanges)) $('region').add(new Option(name));
  $('region').onchange = zoomMap;
  $('pref').onchange = () => selectPref($('pref').value);
  $('confirm').onclick = () => answer($('pref').value);
}
function resetMap() {
  $('region').value = '全国';
  zoomMap();
  $('pref').disabled = false;
  $('map').querySelectorAll('path').forEach(p => p.removeAttribute('class'));
  selectPref('');
}
function filterGuide() {
  const keyword = $('search').value.trim().normalize('NFKC').toLowerCase();
  const category = $('filter').value;
  const matches = questions.filter(q => (!category || q.category === category) &&
    [q.category, q.prompt, q.answer, q.note, ...(q.clues || []).flat()].join(' ').normalize('NFKC').toLowerCase().includes(keyword));
  $('found').textContent = matches.length ? matches.length + '件の手がかり' : '一致する手がかりがありません。別の言葉で検索してください。';
  const fragment = document.createDocumentFragment();
  for (const q of matches) {
    const entry = el('details');
    entry.className = 'entry';
    const summary = el('summary');
    summary.append(el('small', q.category), q.prompt);
    entry.append(summary);
    entry.addEventListener('toggle', () => {
      if (!entry.open || entry.childElementCount > 1) return;
      entry.append(practiceFigure(q));
      entry.append(el('b', q.answer), el('p', q.note));
      addSources(entry, q);
    });
    fragment.append(entry);
  }
  $('entries').replaceChildren(fragment);
}

$('bank-size').textContent = questions.length + '問';
$('mixed').onclick = () => start('mixed');
document.querySelectorAll('[data-mode]').forEach(button => button.onclick = () => start(button.dataset.mode));
$('filter').add(new Option('すべて', ''));
for (const [cat, description] of Object.entries(categoryNotes)) {
  const button = el('button');
  const count = el('span', questions.filter(q => q.category === cat).length + '問');
  count.className = 'topic-count';
  button.append(count, el('b', cat), el('small', description));
  button.onclick = () => start(cat);
  $('modes').append(button);
  $('filter').add(new Option(cat));
}
$('filter').onchange = filterGuide;
$('search').oninput = filterGuide;
function updateLessons() {
  const mastered = q => records[q.id]?.good > 0 && !records[q.id].wrong;
  const done = basics.filter(mastered).length;
  $('learned').textContent = '直近の回答が正解　' + done + ' / ' + basics.length + '問';
  $('course-progress').max = basics.length;
  $('course-progress').value = done;
  $('lessons').replaceChildren();
  for (const [index, lesson] of lessons.entries()) {
    const items = basics.filter(q => q.lesson === lesson.id);
    const count = items.filter(mastered).length;
    const card = el('article');
    const head = el('div');
    head.className = 'topline';
    head.append(el('h2', (index + 1) + '. ' + lesson.title), el('small', count + ' / ' + items.length + '問'));
    const example = el('p', lesson.example);
    example.className = 'example';
    const startButton = el('button', count === items.length ? 'もう一度練習' : items.length + '問を解く →');
    startButton.className = 'primary';
    startButton.onclick = () => start(lesson.id);
    const refs = el('details');
    refs.append(el('summary', '出典'));
    addSources(refs, lesson);
    card.append(head, el('p', lesson.tip), example, startButton, refs);
    $('lessons').append(card);
  }
}

for (const table of quickTables) {
  const details = el('details');
  const list = el('dl');
  for (const [key, value] of table.rows) list.append(el('dt', key), el('dd', value));
  details.append(el('summary', table.title), list);
  if (table.note) details.append(el('p', table.note));
  addSources(details, table);
  $('tables').append(details);
}
setupMap();
display();
