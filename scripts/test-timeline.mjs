import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { furnishTimeline, rooms } from '../src/timeline/looks.js';
import { periods } from '../src/periods.js';

const catalog = JSON.parse(await readFile(new URL('../src/catalog.json', import.meta.url)));

test('The timeline shows every catalog exhibit once, in chronological order', () => {
    const timeline = furnishTimeline(catalog);
    assert.deepEqual(timeline.map(({ id }) => id).sort(), catalog.map(({ id }) => id).sort());
    const releases = timeline.filter(({ look }) => look.released)
        .map(({ year, look: { released: [month, day] } }) => Date.UTC(year, month - 1, day));
    assert.deepEqual(releases, releases.toSorted((a, b) => a - b));
    assert.deepEqual(timeline.map(({ year }) => year), catalog.map(({ year }) => year));
    assert.equal(timeline[0].year, 1981);
    assert.equal(timeline.at(-1).year, 2000);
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
