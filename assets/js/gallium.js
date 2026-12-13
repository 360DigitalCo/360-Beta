/* 360 Liquid Glass mode. The gallium filename, storage key and public API are
   retained so existing pages, settings sync and appearance-mode integrations
   keep working without changing their script URLs. */
(function init360LiquidGlass() {
    "use strict";

    const STORAGE_KEY = "360_gallium_mode";
    let enabled = readPreference();
    let runtime = null;
    let runtimePromise = null;

    function readPreference() {
        try {
            return localStorage.getItem(STORAGE_KEY) === "true";
        } catch (error) {
            return false;
        }
    }

    function savePreference() {
        try {
            localStorage.setItem(STORAGE_KEY, String(enabled));
        } catch (error) {
            // The current page still works when storage is unavailable.
        }
    }

    function loadRuntime() {
        if (runtime) return Promise.resolve(runtime);
        if (runtimePromise) return runtimePromise;

        runtimePromise = import("/assets/js/liquid-glass-runtime.js?v=ce60ac1").then((module) => {
            runtime = module;
            runtime.setEnabled(enabled);
            return runtime;
        }).catch((error) => {
            runtimePromise = null;
            console.warn("360 Liquid Glass could not load its WebGL renderer. The CSS glass fallback remains active.", error);
            throw error;
        });

        return runtimePromise;
    }

    function syncControls() {
        const track = document.getElementById("galliumTrack");
        if (track) track.classList.toggle("on", enabled);

        const inlineToggle = document.getElementById("galliumToggleClickTarget");
        if (inlineToggle) inlineToggle.setAttribute("aria-pressed", String(enabled));

        const settingsToggle = document.getElementById("settingsGalliumToggle");
        if (settingsToggle) {
            settingsToggle.classList.toggle("on", enabled);
            settingsToggle.setAttribute("aria-pressed", String(enabled));
        }
    }

    function applyState() {
        const update = () => {
            if (!document.body) return;
            document.body.classList.toggle("liquid-glass-mode", enabled);
            document.body.classList.toggle("gallium-mode", enabled);
            document.documentElement.dataset.liquidGlass = enabled ? "on" : "off";
            document.documentElement.dataset.gallium = enabled ? "on" : "off";
            document.dispatchEvent(new CustomEvent("liquidglasschange", { detail: { enabled } }));
            document.dispatchEvent(new CustomEvent("galliumchange", { detail: { enabled } }));
            syncControls();
        };

        if (document.body) update();
        else document.addEventListener("DOMContentLoaded", update, { once: true });

        if (enabled) {
            loadRuntime().catch(() => {});
        } else if (runtime) {
            runtime.setEnabled(false);
        }
    }

    function setEnabled(value) {
        const next = Boolean(value);
        if (enabled === next) {
            syncControls();
            return;
        }
        enabled = next;
        savePreference();
        applyState();

        if (enabled && window.WideMode && window.WideMode.isOn) {
            window.WideMode.disable();
        }
    }

    function toggle() {
        setEnabled(!enabled);
    }

    const api = {
        enable: () => setEnabled(true),
        disable: () => setEnabled(false),
        toggle,
        get isOn() { return enabled; }
    };

    // GalliumMode remains a compatibility alias for older pages and 360 Wide / Zero-G.
    window.LiquidGlassMode = api;
    window.GalliumMode = api;

    function createInlineToggle() {
        const panel = document.getElementById("settingsPanel");
        if (!panel || document.getElementById("galliumToggleRow")) return;

        const heading = document.createElement("h3");
        heading.style.marginTop = "25px";
        heading.textContent = "360 Liquid Glass";

        const row = document.createElement("div");
        row.id = "galliumToggleRow";
        row.style.marginTop = "10px";

        const button = document.createElement("button");
        button.type = "button";
        button.id = "galliumToggleClickTarget";
        button.setAttribute("aria-pressed", String(enabled));
        button.setAttribute("aria-label", "Toggle 360 Liquid Glass");
        button.style.cssText = "display:flex;width:100%;align-items:center;justify-content:space-between;gap:14px;cursor:pointer;background:none;border:0;padding:0;text-align:left;color:inherit;";

        const copy = document.createElement("span");
        const title = document.createElement("span");
        title.textContent = "360 Liquid Glass";
        title.style.cssText = "display:block;font-size:13px;font-weight:600;color:var(--txt);";

        const description = document.createElement("span");
        description.textContent = "Powered by Bilal Gursen’s Liquid Glass UI.";
        description.style.cssText = "display:block;font-size:11px;color:var(--mut);margin-top:2px;";
        copy.append(title, description);

        const track = document.createElement("span");
        track.id = "galliumTrack";
        track.className = "gallium-toggle-track liquid-glass-toggle-track";
        track.setAttribute("aria-hidden", "true");

        button.append(copy, track);
        button.addEventListener("click", toggle);
        row.appendChild(button);

        const headings = panel.querySelectorAll("h3");
        const lastHeading = headings.length ? headings[headings.length - 1] : null;
        if (lastHeading) {
            lastHeading.after(heading);
            heading.after(row);
        } else {
            panel.append(heading, row);
        }
        syncControls();
    }

    function createSettingsCard() {
        const marker = document.getElementById("visBobToggle");
        const panel = document.getElementById("panel-preference");
        if (!marker || !panel) return;

        const existingToggle = document.getElementById("settingsGalliumToggle");
        if (existingToggle) {
            if (existingToggle.dataset.liquidGlassWired !== "true") {
                existingToggle.addEventListener("click", toggle);
                existingToggle.dataset.liquidGlassWired = "true";
            }
            syncControls();
            return;
        }
        if (document.getElementById("settingsGalliumCard")) return;

        const card = document.createElement("div");
        card.className = "st-card";
        card.id = "settingsGalliumCard";

        const title = document.createElement("div");
        title.className = "st-card-title";
        title.textContent = "360 Liquid Glass";

        const row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:14px;";

        const copy = document.createElement("div");
        const label = document.createElement("div");
        label.textContent = "Enable 360 Liquid Glass";
        label.style.cssText = "font-size:14px;font-weight:500;";

        const description = document.createElement("div");
        description.textContent = "Refractive glass surfaces powered by Bilal Gursen’s Liquid Glass UI.";
        description.style.cssText = "font-size:12px;color:var(--mut);margin-top:2px;";
        copy.append(label, description);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "st-toggle";
        button.id = "settingsGalliumToggle";
        button.setAttribute("aria-label", "Enable 360 Liquid Glass");
        button.setAttribute("aria-pressed", String(enabled));
        button.addEventListener("click", toggle);
        button.dataset.liquidGlassWired = "true";

        row.append(copy, button);
        card.append(title, row);

        const siblingCards = [...panel.querySelectorAll(".st-card")];
        const wideCard = siblingCards.find((item) => item.textContent.includes("360 Wide"));
        const bobCard = siblingCards.find((item) => item.textContent.includes("Bob"));
        if (wideCard) wideCard.after(card);
        else if (bobCard) bobCard.after(card);
        else panel.appendChild(card);
        syncControls();
    }

    function injectSettings() {
        createInlineToggle();
        createSettingsCard();
    }

    function initialize() {
        applyState();
        injectSettings();

        const panelObserver = new MutationObserver(() => {
            injectSettings();
            const inlineReady = Boolean(document.getElementById("galliumToggleRow"));
            const settingsReady = !document.getElementById("visBobToggle") || Boolean(document.getElementById("settingsGalliumToggle"));
            if (inlineReady && settingsReady) panelObserver.disconnect();
        });
        if (document.body) panelObserver.observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize, { once: true });
    } else {
        initialize();
    }
})();
