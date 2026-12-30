(function(){
    'use strict';

    const $ = id => document.getElementById(id);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ARM_RATIO = 0.35;

    function setupSwipe(){
        const scroll = $('mailListScroll');
        if(!scroll){
            return;
        }
        let drag = null;
        let swallowClick = false;

        function reset(){
            if(!drag){
                return;
            }
            const { row, backing } = drag;
            drag = null;
            row.style.transition = calm.matches ? '' : 'transform .26s cubic-bezier(.2,.9,.3,1.2)';
            row.style.transform = '';
            setTimeout(() => {
                row.classList.remove('mail-swiping');
                row.style.transition = '';
                backing?.remove();
            }, calm.matches ? 0 : 270);
        }

        function start(){
            const backing = document.createElement('div');
            backing.className = 'mail-swipe-backing';
            backing.style.top = drag.row.offsetTop + 'px';
            backing.style.height = drag.row.offsetHeight + 'px';
            backing.setAttribute('aria-hidden', 'true');
            backing.innerHTML = '<span class="mail-swipe-fill"></span><span class="mail-swipe-icon"></span>';
            scroll.appendChild(backing);
            drag.backing = backing;
            drag.row.classList.add('mail-swiping');
            drag.row.style.transition = '';
        }

        function paint(dx){
            const action = dx > 0 ? 'archive' : 'trash';
            if(drag.action !== action){
                drag.action = action;
                drag.backing.dataset.action = action;
                const button = drag.row.querySelector('.mi-action[data-action="' + action + '"] .mw-action-icon');
                drag.backing.querySelector('.mail-swipe-icon').innerHTML = button ? button.innerHTML : '';
            }
            const armed = Math.abs(dx) > drag.row.offsetWidth * ARM_RATIO;
            if(armed !== drag.armed){
                drag.armed = armed;
                drag.backing.classList.toggle('armed', armed);
                if(armed){
                    navigator.vibrate?.(8);
                }
            }
            drag.row.style.transform = 'translateX(' + dx + 'px)';
        }

        function commit(){
            const { row, backing, action, dx } = drag;
            const button = row.querySelector('.mi-action[data-action="' + action + '"]');
            const height = row.offsetHeight;
            const time = calm.matches ? 0 : 200;
            drag = null;
            row.style.transition = 'transform ' + time + 'ms ease-in';
            row.style.transform = 'translateX(' + (dx > 0 ? 100 : -100) + '%)';
            setTimeout(() => {
                const collapse = [{ height: height + 'px' }, { height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', borderWidth: '0px' }];
                const options = { duration: time, easing: 'ease-out', fill: 'forwards' };
                row.animate(collapse, options);
                backing.animate(collapse, options);
                setTimeout(() => {
                    backing.remove();
                    button.click();
                }, time);
            }, time);
        }

        scroll.addEventListener('pointerdown', event => {
            swallowClick = false;
            const row = event.target.closest('.mail-item');
            if(event.pointerType === 'mouse' || !row || drag || event.target.closest('button, input, label, .mi-row-action-wrap')){
                return;
            }
            if(scroll.querySelector('.mail-item.selected') || !row.querySelector('.mi-action[data-action="archive"]')){
                return;
            }
            drag = { row, x: event.clientX, y: event.clientY, dx: 0, locked: false, armed: false, action: '', id: event.pointerId };
        });

        scroll.addEventListener('pointermove', event => {
            if(!drag || event.pointerId !== drag.id){
                return;
            }
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;
            if(!drag.locked){
                if(Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)){
                    drag = null;
                    return;
                }
                if(Math.abs(dx) < 12){
                    return;
                }
                drag.locked = true;
                swallowClick = true;
                drag.row.setPointerCapture?.(event.pointerId);
                start();
            }
            drag.dx = dx;
            paint(dx);
        });

        scroll.addEventListener('pointerup', event => {
            if(!drag || event.pointerId !== drag.id){
                return;
            }
            if(!drag.locked){
                drag = null;
                return;
            }
            if(drag.armed){
                commit();
                return;
            }
            reset();
        });

        scroll.addEventListener('pointercancel', () => {
            if(drag?.locked){
                reset();
                return;
            }
            drag = null;
        });

        scroll.addEventListener('click', event => {
            if(swallowClick && event.target.closest('.mail-item') && !event.target.closest('.mi-action')){
                swallowClick = false;
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, true);
    }

    function setupCopies(){
        const modal = $('composeModal');
        const toggle = $('cCopiesToggle');
        if(!modal || !toggle){
            return;
        }
        let asked = false;
        new MutationObserver(async () => {
            if(asked || !modal.classList.contains('open') || !window.Mail360?.supportsCopies){
                return;
            }
            asked = true;
            toggle.hidden = !await window.Mail360.supportsCopies().catch(() => false);
        }).observe(modal, { attributes: true, attributeFilter: ['class'] });

        toggle.addEventListener('click', () => {
            modal.classList.add('show-copies');
            $('cCc').focus();
        });
        ['cCc', 'cBcc'].forEach(id => $(id).addEventListener('input', () => window.Mail360?.copiesChanged()));
    }

    const toBase64 = buffer => btoa(String.fromCharCode(...new Uint8Array(buffer)));

    // Android reads this to open the same encrypted mail. It never leaves the device unwrapped.
    async function sealKey(privateJwk, passphrase){
        const algorithm = { name: 'RSA-OAEP', hash: 'SHA-256' };
        const privateKey = await crypto.subtle.importKey('jwk', privateJwk, algorithm, true, ['decrypt']);
        const pkcs8 = await crypto.subtle.exportKey('pkcs8', privateKey);
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const iterations = 310000;
        const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
        const wrapping = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
        const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrapping, pkcs8);
        return JSON.stringify({ format: '360mail-key', version: 1, iterations, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(data) });
    }

    function exportDialog(){
        const dialog = document.createElement('dialog');
        dialog.className = 'mail-key-dialog';
        dialog.innerHTML = '<form method="dialog">'
            + '<h2>Copy key to phone</h2>'
            + '<p>Choose a passphrase, save the file, then import it in 360 for Android under Mail settings.</p>'
            + '<label>Passphrase<input type="password" minlength="8" required autocomplete="new-password"></label>'
            + '<p class="mail-key-status" role="status"></p>'
            + '<div><button type="button" data-cancel>Cancel</button><button type="submit">Save file</button></div>'
            + '</form>';
        document.body.appendChild(dialog);
        const status = dialog.querySelector('.mail-key-status');
        dialog.addEventListener('close', () => dialog.remove());
        dialog.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
        dialog.querySelector('form').addEventListener('submit', async event => {
            event.preventDefault();
            try{
                const user = window.Mail360?.getContext().user;
                const stored = localStorage.getItem('360mail_privkey_' + user?.id);
                if(!stored){
                    status.textContent = 'This browser has no key yet. Open an encrypted message or send one first.';
                    return;
                }
                const file = await sealKey(JSON.parse(stored).privJwk, dialog.querySelector('input').value);
                const link = document.createElement('a');
                link.href = URL.createObjectURL(new Blob([file], { type: 'application/json' }));
                link.download = '360mail-key.json';
                link.click();
                URL.revokeObjectURL(link.href);
                dialog.close();
            }catch(error){
                status.textContent = 'Could not export the key: ' + error.message;
            }
        });
        dialog.showModal();
    }

    setupSwipe();
    setupCopies();
    $('msExportKey')?.addEventListener('click', exportDialog);
})();
