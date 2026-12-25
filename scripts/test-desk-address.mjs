import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeskAddress } from '../src/timeline/desk-address.js';

function openPage(hash = '') {
    const page = { location: { hash }, updates: 0 };
    page.history = {
        state: null,
        replaceState(state, title, url) {
            page.updates++;
            page.location.hash = url;
        },
    };
    return page;
}

test('The address names a desk once it settles', context => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const page = openPage();
    const address = createDeskAddress('win95', page);
    address.follow('win95');
    context.mock.timers.tick(1000);
    assert.equal(page.location.hash, '');
    address.follow(undefined);
    address.follow('redhat-42');
    assert.equal(page.location.hash, '');
    context.mock.timers.tick(1000);
    assert.equal(page.location.hash, '#redhat-42');
    address.follow('win95');
    context.mock.timers.tick(1000);
    assert.equal(page.location.hash, '#win95');
});

test('Desks passed on the way are not named', context => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const page = openPage();
    const address = createDeskAddress('win95', page);
    for (let i = 0; i < 300; i++) {
        address.follow(`desk-${i}`);
        context.mock.timers.tick(33);
    }
    assert.equal(page.updates, 0);
    context.mock.timers.tick(1000);
    assert.equal(page.location.hash, '#desk-299');
    assert.equal(page.updates, 1);
});

test('An address that names another desk is corrected', context => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const page = openPage('#win-31');
    const address = createDeskAddress('win95', page);
    for (const hash of ['#unknown', '']) {
        address.follow('win-31');
        page.location.hash = hash;
        address.follow('win-31');
        context.mock.timers.tick(1000);
        assert.equal(page.location.hash, '#win-31');
    }
});

test('Opening a PC names its desk right away', context => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const page = openPage('#pcdos-200');
    const address = createDeskAddress('win95', page);
    address.follow('msdos-4-beta');
    address.name('msdos-4-beta');
    assert.equal(page.location.hash, '#msdos-4-beta');
    context.mock.timers.tick(1000);
    assert.equal(page.updates, 1);
});
