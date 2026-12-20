(function(){
    'use strict';

    const app = document.getElementById('mailApp');
    const header = app?.querySelector('.mail-app-header');
    const sidebar = document.getElementById('mailLeft');
    const toggle = document.getElementById('mailMobileFoldersBtn');
    const composeShortcut = document.getElementById('mailMobileComposeBtn');
    const composeButton = document.getElementById('composeBtn');
    const scrim = document.getElementById('mailMobileScrim');
    if (!app || !header || !sidebar || !toggle || !scrim) return;

    const mobile = window.matchMedia('(max-width: 640px)');
    let open = false;
    let previousFocus = null;

    function updateDrawerOffset(){
        app.style.setProperty('--mail-mobile-drawer-top', Math.ceil(header.getBoundingClientRect().bottom) + 'px');
    }

    function closeDrawer(restoreFocus){
        if (!open) return;
        open = false;
        sidebar.classList.remove('mobile-open');
        scrim.classList.remove('is-open');
        scrim.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('mail-mobile-drawer-open');
        if (restoreFocus) (previousFocus?.isConnected ? previousFocus : toggle).focus();
        previousFocus = null;
    }

    function openDrawer(){
        if (!mobile.matches || open) return;
        previousFocus = document.activeElement;
        updateDrawerOffset();
        open = true;
        sidebar.classList.add('mobile-open');
        scrim.hidden = false;
        scrim.classList.add('is-open');
        toggle.setAttribute('aria-expanded', 'true');
        document.body.classList.add('mail-mobile-drawer-open');
        requestAnimationFrame(() => {
            (composeButton || sidebar.querySelector('.folder-item[data-folder]'))?.focus();
        });
    }

    toggle.addEventListener('click', () => open ? closeDrawer(true) : openDrawer());
    scrim.addEventListener('click', () => closeDrawer(true));

    composeShortcut?.addEventListener('click', () => {
        closeDrawer(false);
        composeButton?.click();
    });

    sidebar.querySelectorAll('.folder-item[data-folder]').forEach(item => {
        item.setAttribute('role', 'button');
        item.setAttribute('tabindex', '0');
    });

    sidebar.addEventListener('keydown', event => {
        if (event.key === 'Escape' && open) {
            event.preventDefault();
            closeDrawer(true);
            return;
        }
        if (event.key === 'Tab' && open) {
            const focusable = [...sidebar.querySelectorAll('button:not([disabled]),a[href],[tabindex="0"],input:not([disabled])')]
                .filter(element => element.getClientRects().length);
            if (!focusable.length) return;
            const first = focusable[0], last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
            return;
        }
        const item = event.target.closest('.folder-item[data-folder]');
        if (!item || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        item.click();
    });

    sidebar.addEventListener('click', event => {
        if (event.target.closest('.folder-item[data-folder], #composeBtn, #addDomainBtn, #catLabelAddBtn, #addCategoryBtnAlt, #mailSettingsBtn')) {
            closeDrawer(false);
        }
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && open) closeDrawer(true);
    });

    window.addEventListener('resize', () => {
        if (!mobile.matches) closeDrawer(false);
        else if (open) updateDrawerOffset();
    });

    window.addEventListener('mail360:opened', () => closeDrawer(false));
    window.addEventListener('mail360:folder', () => closeDrawer(false));
    window.addEventListener('mail360:signed-out', () => closeDrawer(false));
    if (mobile.addEventListener) mobile.addEventListener('change', event => {
        if (!event.matches) closeDrawer(false);
    });
    else mobile.addListener(event => {
        if (!event.matches) closeDrawer(false);
    });

    window.MailMobileNav = { open: openDrawer, close: closeDrawer };
})();