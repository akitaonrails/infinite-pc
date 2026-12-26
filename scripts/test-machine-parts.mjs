import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { machineParts } from '../src/machine-parts.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const catalog = read('../src/catalog.json');
const places = read('../src/machine-parts.json');

test('every exhibit has an exploded view with a name and text for each part', () => {
    for (const { id } of catalog) {
        const machine = machineParts(id, places);
        assert.ok(machine?.intro, id);
        assert.ok(machine.parts.length >= 10, id);
        for (const { key, name, text, point, label } of machine.parts) {
            assert.ok(name && text, `${id} ${key}`);
            for (const value of [...point, ...label]) assert.ok(value >= 0 && value <= 1, `${id} ${key}`);
        }
        for (const width of [1200, 2400]) {
            assert.ok(existsSync(new URL(`../public/assets/inside/${id}-${width}.webp`, import.meta.url)), `${id} ${width}`);
        }
    }
});

test('text written for one machine belongs to a part in its picture', () => {
    const source = readFileSync(new URL('../src/machine-parts.js', import.meta.url), 'utf8');
    const machines = source.slice(source.indexOf('const machines'), source.indexOf('// The parts to label'));
    for (const { id } of catalog) {
        const start = machines.search(new RegExp(`^ {4}'?${id}'?: \\{`, 'm'));
        const block = machines.slice(start, machines.indexOf('\n    },', start));
        const written = [...block.matchAll(/(?:^ {12}|, )'?([a-z][a-z0-9-]*)'?: (?:\[|[a-z])/gmi)].map(match => match[1]);
        assert.ok(written.length, id);
        for (const key of written) assert.ok(places[id][key], `${id} has no ${key} in its picture`);
    }
});

test('an unknown machine has no exploded view', () => {
    assert.equal(machineParts('custom', places), null);
});
