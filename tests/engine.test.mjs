// Engine tests. Run with:  node --test tests/
// The engine lives inside index.html (<script id="engine">), so the test pulls it out of the built page:
// what is tested is exactly what players get.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const m = html.match(/<script id="engine">([\s\S]*?)<\/script>/);
if (!m) throw new Error('engine script not found in index.html');
const Engine = new Function(m[1] + ';return Engine')();

// small seeded RNG so random tests are repeatable
const rng = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`);
// grid helper: rows given top to bottom as strings, e.g. ['CCCCC','LLLLL',...]; '.' = plum filler that never lines up
const grid = rows => [0, 1, 2, 3, 4].map(c => rows.map(r => ({ s: r[c] === '.' ? 'Z' : r[c] })));
const FILL = ['.....', '.....', '.....', '.....'];

test('40 distinct paylines, 5 positions each, rows 0-3', () => {
  assert.equal(Engine.LINES.length, 40);
  const seen = new Set();
  for (const l of Engine.LINES) {
    assert.equal(l.length, 5);
    l.forEach(r => assert.ok(r >= 0 && r <= 3));
    seen.add(l.join());
  }
  assert.equal(seen.size, 40, 'duplicate payline');
});

test('wild only lands on reels 2-4', () => {
  assert.deepEqual(Engine.W.W, [0, 4, 4, 4, 0]);
  const r = rng(1);
  for (let i = 0; i < 3000; i++) {
    const g = Engine.spinGrid(r);
    g[0].forEach(x => assert.notEqual(x.s, 'W'));
    g[4].forEach(x => assert.notEqual(x.s, 'W'));
  }
});

test('spinGrid gives 5 reels x 4 rows; every bell has a value or a jackpot', () => {
  const r = rng(2);
  for (let i = 0; i < 2000; i++) {
    const g = Engine.spinGrid(r);
    assert.equal(g.length, 5);
    g.forEach(col => {
      assert.equal(col.length, 4);
      col.forEach(x => {
        if (x.s === 'B') assert.ok(typeof x.v === 'number' || x.jp in Engine.JP, JSON.stringify(x));
      });
    });
  }
});

test('5 sevens on the top line pay 1000 x line bet', () => {
  const g = grid(['SSSSS', '.....', '.....', '.....']);
  const res = Engine.evaluate(g, 40);
  const top = res.wins.find(w => w.line === 0);
  assert.ok(top, 'top line should win');
  assert.equal(top.n, 5);
  near(top.pay, 1000, 'pay');
  assert.deepEqual(top.cells, [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]);
});

test('3 of a kind pays, 2 of a kind does not', () => {
  near(Engine.evaluate(grid(['CCC..', ...FILL.slice(1)]), 40).wins.find(w => w.line === 0).pay, 10, '3 cherries');
  assert.equal(Engine.evaluate(grid(['CC...', ...FILL.slice(1)]), 40).total, 0);
});

test('a line must start on reel 1 (no gaps)', () => {
  assert.equal(Engine.evaluate(grid(['.CCCC', ...FILL.slice(1)]), 40).total, 0);
});

test('wild substitutes in the middle of a line', () => {
  const res = Engine.evaluate(grid(['CWCC.', ...FILL.slice(1)]), 40);
  const w = res.wins.find(w => w.line === 0);
  assert.equal(w.n, 4);
  assert.equal(w.sym, 'C');
});

test('bells and scatters never pay on lines', () => {
  const g = grid(['BBBBB', '.....', '.....', '.....']);
  g.forEach(col => (col[0] = { s: 'B', v: 5 }));
  assert.equal(Engine.evaluate(g, 40).wins.length, 0);
  assert.equal(Engine.evaluate(grid(['DD...', '.....', '.....', '.....']), 40).total, 0);
});

test('scatter pays on total bet, anywhere, capped at the 5-scatter prize', () => {
  near(Engine.evaluate(grid(['D....', '..D..', '....D', '.....']), 10).total, 30, '3 scatters');
  near(Engine.evaluate(grid(['DD...', 'DD...', 'DD...', '.....']), 10).total, 400, '6 scatters = 5-scatter prize');
});

test('total equals the sum of line wins plus scatter', () => {
  const r = rng(3);
  for (let i = 0; i < 5000; i++) {
    const res = Engine.evaluate(Engine.spinGrid(r), 20);
    const sum = res.wins.reduce((a, w) => a + w.pay, 0) + (res.scatter ? res.scatter.pay : 0);
    near(res.total, sum, 'total');
    res.wins.forEach(w => assert.ok(w.n >= 3 && w.cells.length === w.n));
  }
});

test('Bell Rush start keeps bells and blanks everything else', () => {
  const g = grid(['B....', '.B...', '..B..', '...BC']);
  g[0][0] = { s: 'B', v: 3 };
  const f = Engine.featureStart(g);
  assert.deepEqual(f[0][0], { s: 'B', v: 3 });
  assert.notEqual(f[0][0], g[0][0], 'must copy, not share, the bell object');
  assert.equal(f.flat().filter(x => x.s === 'X').length, 16);
});

test('Bell Rush always ends, and never has more than 20 bells', () => {
  const r = rng(4);
  for (let i = 0; i < 3000; i++) {
    const g = Engine.spinGrid(r);
    const cells = Engine.featureRun(g, r);
    const n = Engine.bellCount(cells);
    assert.ok(n >= Engine.bellCount(g) && n <= 20);
  }
});

test('respins only fill empty spots and never move locked bells', () => {
  const g = grid(['B....', '.....', '.....', '.....']);
  g[0][0] = { s: 'B', v: 7 };
  const cells = Engine.featureStart(g);
  const added = Engine.respinStep(cells, () => 0); // rng 0 => every empty spot gets a bell
  assert.equal(added.length, 19);
  assert.deepEqual(cells[0][0], { s: 'B', v: 7 });
});

test('jackpot needs: Grand 3 coloured bells, Major 2, Minor 1, Mini 1', () => {
  const blank = () => [0, 1, 2, 3, 4].map(() => [0, 1, 2, 3].map(() => ({ s: 'X' })));
  const put = (cells, list) => list.forEach(([c, r, x]) => (cells[c][r] = { s: 'B', ...x }));

  let c = blank();
  put(c, [[0, 0, { jp: 'GRAND' }], [1, 0, { jp: 'GRAND' }], [2, 0, { v: 2 }]]);
  let t = Engine.featureTotal(c, 10);
  assert.deepEqual(t.won, [], '2 Grand bells are not enough');
  near(t.total, 20, 'only the value bell pays');

  put(c, [[3, 0, { jp: 'GRAND' }]]);
  t = Engine.featureTotal(c, 10);
  assert.deepEqual(t.won, ['GRAND']);
  near(t.total, 20 + Engine.JP.GRAND * 10, 'grand + value bell');

  c = blank();
  put(c, [[0, 0, { jp: 'MAJOR' }]]);
  assert.deepEqual(Engine.featureTotal(c, 10).won, [], '1 Major bell is not enough');
  put(c, [[0, 1, { jp: 'MAJOR' }], [0, 2, { jp: 'MINOR' }], [0, 3, { jp: 'MINI' }]]);
  assert.deepEqual(Engine.featureTotal(c, 10).won.sort(), ['MAJOR', 'MINI', 'MINOR']);
});

test('a full screen of 20 bells always wins the Grand', () => {
  const cells = [0, 1, 2, 3, 4].map(() => [0, 1, 2, 3].map(() => ({ s: 'B', v: 1 })));
  const t = Engine.featureTotal(cells, 10);
  assert.ok(t.full);
  assert.deepEqual(t.won, ['GRAND']);
  near(t.total, 200 + 20000, 'total');
});

test('progressive extra is added to the jackpot value', () => {
  near(Engine.jpValue('MAJOR', 10, { MAJOR: 4.52 }), 1004.52, 'major');
  near(Engine.jpValue('MINI', 10), 100, 'mini without extra');
});

test('estimated return to player stays in a sane range (simulation, not exact)', () => {
  // Estimate only: 300k seeded spins at bet 40, base game + Bell Rush, jackpots at base value.
  const r = rng(5), bet = 40, N = 300000;
  let paid = 0, rushes = 0;
  for (let i = 0; i < N; i++) {
    const g = Engine.spinGrid(r);
    paid += Engine.evaluate(g, bet).total;
    if (Engine.bellCount(g) >= Engine.TRIGGER) {
      rushes++;
      paid += Engine.featureTotal(Engine.featureRun(g, r), bet).total;
    }
  }
  const rtp = paid / (N * bet);
  console.log(`  estimated RTP ${(rtp * 100).toFixed(1)}% over ${N} spins, Bell Rush 1 in ${Math.round(N / rushes)} spins`);
  assert.ok(rtp > 0.6 && rtp < 1.3, `RTP ${rtp}`);
  assert.ok(rushes > 0);
});
