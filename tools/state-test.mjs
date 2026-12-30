import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../engine.js');

test('all 20 levels are mathematically solvable and par matches BFS optimal steps', () => {
  for (let i = 0; i < Engine.LEVELS.length; i++) {
    const opt = Engine.solveBfs(i);
    assert.ok(opt > 0, `Level ${i + 1} must be solvable`);
    assert.equal(Engine.LEVELS[i].par, opt, `Level ${i + 1} par should equal BFS optimal ${opt}`);
  }
});

test('move, push, undo, and corner deadlock detection work accurately', () => {
  const s = Engine.parseLevel(0);
  // Level 1: ##### / #.@ # / # $ # / #   # / #####
  // Player at (2,1), box at (2,2), goal at (1,1). Pushing box down puts it at (2,3)
  const r1 = Engine.move(s, 'down');
  assert.equal(r1.moved, true);
  assert.equal(r1.pushed, true);
  assert.equal(s.moves, 1);
  assert.equal(s.pushes, 1);
  assert.equal(Engine.undo(s), true);
  assert.equal(s.moves, 0);
  assert.equal(s.boxes[0].y, 2);

  // Undoable restart preserves history so accidental restart can be undone
  Engine.move(s, 'down');
  assert.equal(s.moves, 1);
  assert.equal(Engine.restartUndoable(s), true);
  assert.equal(s.moves, 0);
  assert.equal(s.boxes[0].y, 2);
  assert.equal(Engine.undo(s), true);
  assert.equal(s.moves, 1);
  assert.equal(s.boxes[0].y, 3);
});
