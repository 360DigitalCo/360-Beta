const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync(require.resolve('../360mail.html'), 'utf8');
const css = fs.readFileSync(require.resolve('../assets/css/mail-root.css'), 'utf8');
const script = fs.readFileSync(require.resolve('../assets/js/mail-mobile.js'), 'utf8');

test('mobile Mail exposes folder navigation and compose controls in the app header', () => {
    assert.match(html, /id="mailMobileFoldersBtn"/);
    assert.match(html, /id="mailMobileComposeBtn"/);
    assert.match(html, /id="mailMobileScrim"/);
    assert.match(css, /mail-mobile-folders-btn[\s\S]*display:\s*inline-flex/);
    assert.ok(css.includes('#mailApp #mailLeft.mobile-open'));
    assert.ok(css.includes('display: flex !important'));
});

test('mobile folder drawer supports Escape, scrim dismissal, focus restoration and a focus loop', () => {
    assert.match(script, /event\.key === 'Escape'/);
    assert.match(script, /scrim\.addEventListener\('click'/);
    assert.match(script, /previousFocus/);
    assert.match(script, /event\.key === 'Tab'/);
    assert.match(script, /aria-expanded/);
});

test('folder items are keyboard operable from the mobile drawer', () => {
    assert.match(script, /setAttribute\('tabindex', '0'\)/);
    assert.match(script, /item\.click\(\)/);
});
