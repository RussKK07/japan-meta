const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const files = ['data/questions.js', 'data/basics.js', 'data/sources.js', 'data/prefectures.js'];
const script = files.map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
const { questions, sources, prefecturePaths, basics, lessons, quickTables } = vm.runInNewContext(
  script + '\n;({questions, sources, prefecturePaths, basics, lessons, quickTables})'
);
const ids = new Set(questions.map(q => q.id));

test('問題IDが一意で、旧版の全IDが学習履歴と対応する', () => {
  assert.equal(ids.size, questions.length);
  for (const [prefix, first, last] of [['a',1,5], ['g',1,7], ['r',1,3], ['p',0,10], ['u',1,3], ['m',1,4]]) {
    for (let n = first; n <= last; n++) assert.ok(ids.has(prefix + n), prefix + n);
  }
});
test('各問に異なる4択・解説・有効な出典参照がある', () => {
  for (const q of questions) {
    assert.ok(q.prompt && q.category && q.note && q.id, q.id);
    assert.equal(q.others.length, 3, q.id);
    const options = [q.answer, ...q.others];
    assert.ok(options.every(option => typeof option === 'string' && option.trim()), q.id);
    assert.equal(new Set(options).size, 4, q.id);
    for (const id of [q.source, q.also].filter(id => id !== undefined)) {
      assert.ok(sources[id]?.label, q.id);
      assert.equal(new URL(sources[id].url).protocol, 'https:', q.id);
    }
    assert.ok(q.source, q.id);
  }
});
test('地図と地図回答問題の両方が47都道府県をカバーする', () => {
  const names = Object.keys(prefecturePaths);
  assert.equal(names.length, 47);
  assert.deepEqual(new Set(questions.filter(q => q.map).map(q => q.answer)), new Set(names));
  for (const d of Object.values(prefecturePaths)) assert.match(d, /^M.+Z$/);
});

test('入門の各章は5問で構成し、早見表を含む全資料を参照できる', () => {
  assert.equal(new Set(lessons.map(lesson => lesson.id)).size, lessons.length);
  assert.equal(basics.length, lessons.length * 5);
  for (const lesson of lessons) {
    const items = basics.filter(q => q.lesson === lesson.id);
    assert.equal(items.length, 5, lesson.id);
    assert.ok(items.every(q => ids.has(q.id)));
  }
  for (const item of [...lessons, ...quickTables]) {
    assert.ok(sources[item.source]);
    for (const id of [item.also, ...(item.extraSources || [])].filter(Boolean)) assert.ok(sources[id]);
  }
});
