const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync(require.resolve('../360mail.html'), 'utf8');
const mailScript = fs.readFileSync(require.resolve('../assets/js/mail.js'), 'utf8');
const styleStart = html.indexOf('<style id="mail-inline-styles">');
const styleEnd = html.indexOf('</style>', styleStart);
assert.ok(styleStart >= 0 && styleEnd > styleStart, 'missing inline Mail workspace stylesheet');
const css = html.slice(styleStart, styleEnd);

test('the root route is its own rebuilt 360 Mail page with the full shared shell', () => {
    for (const id of ['mailApp', 'mailLeft', 'mailListPanel', 'mailReadPane', 'mailReadContent', 'composeModal', 'mailSettings', 'mailSettingsClose']) {
        assert.match(html, new RegExp(`id=["']${id}["']`), `missing root Mail element: ${id}`);
    }
    assert.match(html, /id="sidebar-slot"/);
    assert.match(html, /id="sidebarToggle"/);
    assert.match(html, /id="settingsPanel"/);
});

test('the root composer uses local writing assistance rather than a remote assistant button', () => {
    assert.match(html, /id="localWritingHint"/);
    assert.ok(html.includes('mail-local-compose.js'));
    assert.ok(html.includes('mail-drafts.js'));
    assert.ok(html.includes(mailScript.trim()), 'the inline Mail module must match its checked-in source');
    assert.doesNotMatch(html, /cAiAssistBtn|groq-proxy|Help me write/);
    assert.doesNotMatch(mailScript, /cAiAssistBtn|groq-proxy|setupMailWritingAssistant/);
});

test('focus mode puts the message body before the action bar and hides search chrome', () => {
    assert.ok(css.includes('.mail-root.reader-open[data-reader-layout="focus"] .mail-reader-heading{order:1}'));
    assert.ok(css.includes('.mail-root.reader-open[data-reader-layout="focus"] .mail-read-body{order:2}'));
    assert.ok(css.includes('.mail-root.reader-open[data-reader-layout="focus"] .mrd-topbar{order:3;'));
    assert.ok(css.includes('.mail-root.reader-open[data-reader-layout="focus"] .mail-global-search{display:none}'));
});

test('the back control remains with the subject while message actions follow the content', () => {
    const back = html.indexOf('id="rdBack"');
    const heading = html.indexOf('class="mail-reader-heading"');
    const toolbar = html.indexOf('class="mrd-topbar"');
    const body = html.indexOf('id="rdBody"');
    assert.ok(toolbar < heading && heading < back && back < body);
    assert.ok(css.includes('.mail-root.reader-open[data-reader-layout="focus"] .mrd-topbar{order:3;'));
});
