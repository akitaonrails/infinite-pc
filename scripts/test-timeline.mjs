import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { furnishTimeline, rooms } from '../src/timeline/looks.js';
import { periods } from '../src/periods.js';

const catalog = JSON.parse(await readFile(new URL('../src/catalog.json', import.meta.url)));

test('The timeline shows every catalog exhibit once, in chronological order', () => {
    const timeline = furnishTimeline(catalog);
    assert.deepEqual(timeline.map(({ id }) => id).sort(), catalog.map(({ id }) => id).sort());
    assert.ok(timeline.every(({ year }, index) => !index || year >= timeline[index - 1].year));
});

test('Every exhibit has a room for its era and a case for its desk', () => {
    assert.equal(rooms.length, periods.length);
    for (const { id, era, look } of furnishTimeline(catalog)) {
        assert.ok(rooms[era], id);
        assert.ok(look.build && look.outside && look.poster && look.options, id);
    }
});

test('An exhibit added to the catalog without a look gets the default furniture', () => {
    const [exhibit] = furnishTimeline([{ id: 'new-exhibit', year: 1998 }]);
    assert.equal(exhibit.look.build, 'desktop386');
    assert.equal(periods[exhibit.era].id, 'late-90s');
});
