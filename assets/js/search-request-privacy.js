(function (global) {
  "use strict";

  const blockedHosts = ["ep2.adtrafficquality.google"];
  const adResourceHosts = ["cse.google.com", "syndicatedsearch.goog"];
  const adResourcePaths = [
    /(?:^|\/)async-ads\.js$/i,
    /(?:^|\/)afs\/ads\/i\/iframe\.html$/i,
    /(?:^|\/)adsense\/search\/iframe\.html$/i
  ];
  const trackingParameters = new Set([
    "gclid", "dclid", "gclsrc", "gbraid", "wbraid", "gad_source",
    "gad_campaignid", "_gl", "ved", "ei", "usg", "uact", "sa",
    "sourceid", "oq", "aqs", "sclient", "sxsrf", "sca_esv",
    "iflsig", "gs_lcrp", "gs_lp", "ictx", "fbs",
    "cd", "cad", "rct", "esrc", "opi", "ref_src",
    "ref_url", "srsltid", "gcl_aw", "gcl_dc", "fbclid", "msclkid"
  ]);
  const urlAttributes = new Set([
    "src", "href", "action", "formaction", "poster", "data"
  ]);

  function hostMatches(host, domain) {
    return host === domain || host.endsWith("." + domain);
  }

  function isBlockedUrl(value, base) {
    const raw = value && typeof value.url === "string" ? value.url : String(value || "");
    try {
      const url = new URL(raw, base || global.location.href);
      const host = url.hostname.toLowerCase();
      if (hostMatches(host, "ep2.adtrafficquality.google")) return true;
      if (!adResourceHosts.some(domain => hostMatches(host, domain))) return false;

      if (adResourcePaths.some(pattern => pattern.test(url.pathname))) return true;

      // The uploaded Google ads module builds this request from its service host.
      // It also loads the iframe endpoint found in that same module.
      return hostMatches(host, "cse.google.com") && /(?:^|\/)cse_v2\/ads\/?$/i.test(url.pathname);
    } catch (_) {
      return false;
    }
  }

  function isTrackingParameter(name) {
    const key = name.toLowerCase();
    return trackingParameters.has(key) ||
      key.startsWith("utm_") ||
      key.startsWith("_ga") ||
      key.startsWith("mc_");
  }

  function sanitizeUrl(value, base) {
    if (value === null || value === undefined) return value;

    const raw = value instanceof URL
      ? value.href
      : value && typeof value.url === "string"
        ? value.url
        : String(value);

    if (!raw || /^(?:data|blob|javascript|mailto|tel|about):/i.test(raw.trim())) {
      return raw;
    }

    let url;
    try {
      url = new URL(raw, base || global.location.href);
    } catch (_) {
      return raw;
    }

    const host = url.hostname.toLowerCase();
    if (hostMatches(host, "ep2.adtrafficquality.google")) return null;

    const isGoogle = hostMatches(host, "google.com");
    const isSyndicatedSearch = hostMatches(host, "syndicatedsearch.goog");
    if (!isGoogle && !isSyndicatedSearch) return raw;

    if (isGoogle && /^\/url\/?$/i.test(url.pathname)) {
      const destination = url.searchParams.get("q") || url.searchParams.get("url");
      if (destination && /^https?:\/\//i.test(destination)) {
        return sanitizeUrl(destination, url.origin);
      }
    }

    let changed = false;
    for (const key of Array.from(url.searchParams.keys())) {
      if (isTrackingParameter(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }

    return changed ? url.href : raw;
  }

  function patchUrlProperty(constructor, property) {
    if (!constructor || !constructor.prototype) return;
    const prototype = constructor.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, property);
    if (!descriptor || !descriptor.configurable || typeof descriptor.set !== "function") return;

    Object.defineProperty(prototype, property, {
      configurable: descriptor.configurable,
      enumerable: descriptor.enumerable,
      get: descriptor.get,
      set: function (value) {
        const clean = sanitizeUrl(value, this.baseURI || global.document.baseURI);
        descriptor.set.call(this, clean === null ? "about:blank" : clean);
      }
    });
  }

  const document = global.document;
  if (!document) return;

  const nativeSetAttribute = global.Element && global.Element.prototype.setAttribute;
  if (nativeSetAttribute) {
    global.Element.prototype.setAttribute = function (name, value) {
      const attribute = String(name).toLowerCase();
      if (!urlAttributes.has(attribute)) {
        return nativeSetAttribute.call(this, name, value);
      }

      const clean = sanitizeUrl(value, this.baseURI || document.baseURI);
      return nativeSetAttribute.call(this, name, clean === null ? "about:blank" : clean);
    };
  }

  [
    [global.HTMLAnchorElement, "href"],
    [global.HTMLAreaElement, "href"],
    [global.HTMLImageElement, "src"],
    [global.HTMLScriptElement, "src"],
    [global.HTMLIFrameElement, "src"],
    [global.HTMLFrameElement, "src"],
    [global.HTMLLinkElement, "href"],
    [global.HTMLFormElement, "action"],
    [global.HTMLInputElement, "formAction"],
    [global.HTMLButtonElement, "formAction"],
    [global.HTMLSourceElement, "src"],
    [global.HTMLMediaElement, "src"],
    [global.HTMLVideoElement, "poster"],
    [global.HTMLObjectElement, "data"]
  ].forEach(([constructor, property]) => patchUrlProperty(constructor, property));

  if (typeof global.fetch === "function") {
    const nativeFetch = global.fetch;
    global.fetch = function (input, init) {
      const requestObject = typeof global.Request === "function" && input instanceof global.Request;
      const originalUrl = requestObject ? input.url : input instanceof URL ? input.href : input;
      const clean = sanitizeUrl(originalUrl);

      if (clean === null) {
        return Promise.resolve(new global.Response(null, { status: 204, statusText: "No Content" }));
      }

      if (clean === originalUrl) return nativeFetch.call(this, input, init);
      if (requestObject) return nativeFetch.call(this, new global.Request(clean, input), init);
      return nativeFetch.call(this, clean, init);
    };
  }

  if (global.XMLHttpRequest) {
    const prototype = global.XMLHttpRequest.prototype;
    const nativeOpen = prototype.open;
    const nativeSend = prototype.send;
    const nativeAbort = prototype.abort;

    prototype.open = function (method, url) {
      const clean = sanitizeUrl(url);
      this.__360PrivacyBlocked = clean === null;
      this.__360PrivacyAsync = arguments.length < 3 || arguments[2] !== false;
      if (this.__360PrivacyBlocked) return;
      const args = Array.from(arguments);
      args[1] = clean;
      return nativeOpen.apply(this, args);
    };

    prototype.send = function (body) {
      if (!this.__360PrivacyBlocked) return nativeSend.call(this, body);

      const request = this;
      const complete = function () {
        request.__360PrivacyBlocked = false;
        const response = request.responseType === "json" ? null
          : request.responseType === "arraybuffer" ? new ArrayBuffer(0)
          : request.responseType === "blob" ? new Blob([])
          : "";

        [
          ["readyState", 4],
          ["status", 204],
          ["statusText", "No Content"],
          ["responseURL", ""],
          ["response", response],
          ["responseText", ""]
        ].forEach(([name, value]) => {
          try {
            Object.defineProperty(request, name, {
              configurable: true,
              get: function () { return value; }
            });
          } catch (_) {}
        });

        ["readystatechange", "load", "loadend"].forEach(name => {
          request.dispatchEvent(new global.Event(name));
        });
      };

      if (this.__360PrivacyAsync) global.setTimeout(complete, 0);
      else complete();
    };

    prototype.abort = function () {
      if (this.__360PrivacyBlocked) {
        this.__360PrivacyBlocked = false;
        return;
      }
      return nativeAbort.call(this);
    };
  }

  if (global.navigator && typeof global.navigator.sendBeacon === "function") {
    const nativeSendBeacon = global.navigator.sendBeacon.bind(global.navigator);
    try {
      Object.defineProperty(global.navigator, "sendBeacon", {
        configurable: true,
        value: function (url, data) {
          const clean = sanitizeUrl(url);
          if (clean === null) return true;
          return nativeSendBeacon(clean, data);
        }
      });
    } catch (_) {}
  }

  if (typeof global.open === "function") {
    const nativeOpenWindow = global.open;
    global.open = function (url, target, features) {
      const clean = sanitizeUrl(url);
      if (clean === null) return null;
      return nativeOpenWindow.call(global, clean, target, features);
    };
  }

  function sanitizeElement(element) {
    if (!element || element.nodeType !== 1) return;
    urlAttributes.forEach(attribute => {
      if (!element.hasAttribute(attribute)) return;
      const current = element.getAttribute(attribute);
      const clean = sanitizeUrl(current, element.baseURI || document.baseURI);
      if (clean === null) {
        nativeSetAttribute.call(element, attribute, "about:blank");
      } else if (clean !== current) {
        nativeSetAttribute.call(element, attribute, clean);
      }
    });
  }

  function sanitizeTree(root) {
    if (!root || root.nodeType !== 1) return;
    sanitizeElement(root);
    if (typeof root.querySelectorAll === "function") {
      root.querySelectorAll("[src],[href],[action],[formaction],[poster],[data]").forEach(sanitizeElement);
    }
  }

  if (document.documentElement && typeof global.MutationObserver === "function") {
    const observer = new global.MutationObserver(records => {
      records.forEach(record => {
        if (record.type === "attributes") sanitizeElement(record.target);
        else record.addedNodes.forEach(sanitizeTree);
      });
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: Array.from(urlAttributes),
      childList: true,
      subtree: true
    });
    sanitizeTree(document.documentElement);
  }

  document.addEventListener("click", function (event) {
    const target = event.target && event.target.nodeType === 1 ? event.target : event.target && event.target.parentElement;
    const link = target && target.closest ? target.closest("a[href],area[href]") : null;
    if (!link) return;

    const clean = sanitizeUrl(link.href);
    if (clean === null) {
      event.preventDefault();
      event.stopImmediatePropagation();
    } else if (clean !== link.href) {
      link.href = clean;
    }
  }, true);

  document.addEventListener("submit", function (event) {
    const form = event.target;
    if (!form || form.tagName !== "FORM") return;
    const clean = sanitizeUrl(form.action);
    if (clean === null) {
      event.preventDefault();
      event.stopImmediatePropagation();
    } else if (clean !== form.action) {
      form.action = clean;
    }
  }, true);

  global.SearchRequestPrivacy = Object.freeze({
    sanitizeUrl: sanitizeUrl,
    isBlockedUrl: isBlockedUrl,
    isBlockedRequest: isBlockedUrl
  });
})(window);
