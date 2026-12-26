import assert from 'node:assert/strict';
import test from 'node:test';
import { coverUrl, isRecreated } from '../src/box-art.js';

test('Only drawn boxes are labelled as recreated', () => {
    const covers = new Map([['game/doom', 'game-doom.webp'], ['game/zzt', 'recreated-game-zzt.webp']]);
    assert.equal(isRecreated(covers, 'game/doom'), false);
    assert.equal(isRecreated(covers, 'game/zzt'), true);
    assert.equal(isRecreated(covers, 'game/unknown'), false);
    assert.equal(coverUrl(covers, 'game/zzt'), '/runtime/boxart/recreated-game-zzt.webp');
});
