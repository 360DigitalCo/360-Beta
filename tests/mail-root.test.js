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

test('Mail settings use hash routes and reopen the requested section after reload', () => {
    const sections = ['general', 'compose', 'rules', 'accounts', 'security', 'notifications', 'maintenance'];
    for (const section of sections) {
        assert.match(html, new RegExp('href="#settings/' + section + '"'));
        assert.match(html, new RegExp('data-mail-settings-section="' + section + '"'));
    }
    assert.match(mailScript, /function parseMailSettingsRoute/);
    assert.match(mailScript, /function applyMailSettingsRoute/);
    assert.match(mailScript, /addEventListener\("hashchange", applyMailSettingsRoute\)/);
    assert.match(mailScript, /writeMailSettingsRoute\("general"\)/);
});

test('settings deep links open the reader surface on phones instead of remaining hidden', () => {
    assert.match(mailScript, /classList\.toggle\("settings-open", Boolean\(section\)\)/);
    assert.match(css, /\.mail-root\.settings-open \.mail-list-panel\s*\{\s*display:\s*none/);
    assert.match(css, /\.mail-root\.settings-open \.mail-read-pane\s*\{\s*display:\s*flex/);
});

test('icon-only folder navigation keeps visible tooltips and selected-page semantics', () => {
    for (const [folder, label] of Object.entries({
        inbox: 'Inbox', sent: 'Sent', starred: 'Starred', snoozed: 'Snoozed',
        drafts: 'Drafts', scheduled: 'Scheduled', archive: 'Archive', spam: 'Spam', trash: 'Trash'
    })) {
        const button = html.match(new RegExp('<button[^>]*data-folder="' + folder + '"[^>]*>'));
        assert.ok(button, 'missing folder button: ' + folder);
        assert.ok(button[0].includes('aria-label="' + label + '"'), 'missing accessible name: ' + folder);
        assert.ok(button[0].includes('title="' + label + '"'), 'missing compact-rail tooltip: ' + folder);
    }
    assert.match(mailScript, /f\.removeAttribute\("aria-current"\)/);
    assert.match(mailScript, /target\.setAttribute\("aria-current", "page"\)/);
    assert.match(html, /id="composeBtn"[^>]*aria-label="Compose"[^>]*title="Compose"/);
    assert.match(html, /id="mailSettingsBtn"[^>]*aria-label="Settings"[^>]*title="Settings"/);
});

test('signature and undo-send preferences are stored locally and do not add service requests', () => {
    for (const id of ['msSignatureEnabled', 'msSignature', 'msUndoSendDelay']) {
        assert.match(html, new RegExp('id="' + id + '"'));
    }
    for (const seconds of ['0', '5', '10', '20']) {
        assert.match(html, new RegExp('<option value="' + seconds + '"'));
    }
    assert.match(mailScript, /360mail_compose_v1:/);
    assert.match(mailScript, /function appendMailSignature/);
    assert.match(mailScript, /data-360-mail-signature/);
    assert.match(mailScript, /function handleMailSendClick/);
    assert.match(mailScript, /cancelMailSendCountdown/);
});

test('Mail workspace elements that are created dynamically have scoped styles', () => {
    for (const selector of [
        '.mail-settings-nav',
        '.mail-local-writing-hint',
        '.contact-suggestions',
        '.att-chip',
        '.mail-img-bar',
        '.mail-thread-message-header',
        '.domain-dns-table',
        '.mail-rule-entry-main'
    ]) {
        assert.ok(css.includes(selector), 'missing Mail style: ' + selector);
    }
    assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, 'unbalanced CSS braces');
});

test('Mail controls use valid font declarations and mobile settings do not squeeze the content panel', () => {
    assert.doesNotMatch(css, /font\s*:\s*(?:(?:[1-9]00)\s+)?\d+(?:\.\d+)?px(?:\/[\d.]+)?\s+inherit\b/i);
    assert.match(css, /@media\s*\(max-width:\s*720px\)[\s\S]*?\.mail-settings-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    assert.match(css, /\.mail-settings-nav\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
});

test('recipient suggestions are anchored to the To field and dialog buttons avoid global hover transforms', () => {
    assert.match(css, /#composeModal\s+\.compose-field:first-child\s*\{[^}]*position:\s*relative/);
    assert.match(css, /#composeModal\s+\.contact-suggestions\s*\{[^}]*top:\s*100%[^}]*right:\s*0/);
    assert.match(css, /body\.mail-page\s+:is\([^)]*\.compose-modal[^)]*\)\s+button:hover/);
    assert.match(css, /body\.dark\.mail-page[\s\S]{0,300}color-scheme:\s*dark/);
});


test('the raw HTML editor toggle, compose status states and reload feedback are styled', () => {
    assert.match(css, /#composeModal\s+\.compose-editor\.hide\s*\{\s*display:\s*none/);
    assert.match(css, /#composeModal\s+\.compose-html-source\.show\s*\{\s*display:\s*block/);
    assert.match(css, /\.compose-status\.err\s*\{[^}]*color:/);
    assert.match(css, /\.compose-status\.ok\s*\{[^}]*color:/);
    assert.match(css, /#mailApp\s+\.spinning\s+svg\s*\{\s*animation:/);
    assert.match(css, /#mailApp\s+\.mail-thread-message\.expanded\s*\{/);
});

test('desktop and touch conversation row actions both have a styled presentation', () => {
    assert.match(css, /#mailApp\s+\.mi-row-actions\s+\.mi-action\s*\{/);
    assert.match(css, /#mailApp\s+\.mi-row-actions:not\(\[role="menu"\]\)\s+\.mw-action-label\s*\{/);
    assert.match(css, /#mailApp\s+\.mi-row-action-wrap\s+\.mi-row-actions\[role="menu"\]:not\(\[hidden\]\)\s*\{[^}]*display:\s*flex/);
    assert.match(css, /#mailApp\s+\.mi-row-action-wrap\s+\.mw-action-label\s*\{/);
});


test('the settings destination keeps its folder spacing in the mailbox sidebar', () => {
    assert.match(css, /\.mail-left\s+\.mail-settings-link\s*\{\s*margin-top:\s*4px/);
});
