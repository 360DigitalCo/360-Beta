/* ============================================================
   360 — PINNED HOMEPAGE WIDGETS
   Uses the existing 360_widgets_v3 local layout.
   ============================================================ */
(function () {
  "use strict";

  const STORAGE_KEY = "360_widgets_v3";
  const STOCK_ENDPOINT = "https://wiswfpfsjiowtrdyqpxy.supabase.co/functions/v1/stock-data";
  const NOTES_PATH = "/apps/360Notes.html";
  let topZIndex = 40;

  const WIDGET_TYPES = {
    clock: { label: "Clock", description: "Time, date and greeting.", icon: "clock", width: 240, height: 175 },
    weather: { label: "Weather", description: "Current conditions near you.", icon: "weather", width: 270, height: 200 },
    note: { label: "Note", description: "A private scratchpad on this device.", icon: "note", width: 260, height: 220 },
    notes: { label: "My Notes", description: "Your latest saved 360Notes.", icon: "notes", width: 300, height: 250 },
    stocks: { label: "Stocks", description: "Live market quotes from 360 Stocks.", icon: "stocks", width: 310, height: 270 },
    countdown: { label: "Countdown", description: "Count down to a date that matters.", icon: "countdown", width: 290, height: 200 },
    quote: { label: "Quote", description: "A thought for the day.", icon: "quote", width: 270, height: 185 },
    news: { label: "News", description: "Latest headlines from a news feed.", icon: "news", width: 300, height: 290 },
    todo: { label: "To-Do", description: "A checklist saved on this device.", icon: "todo", width: 270, height: 270 },
    calendar: { label: "Calendar", description: "A compact monthly calendar.", icon: "calendar", width: 270, height: 270 },
    pomodoro: { label: "Pomodoro", description: "A focus timer with breaks.", icon: "timer", width: 250, height: 220 },
    currency: { label: "Currency", description: "Convert with live exchange rates.", icon: "currency", width: 270, height: 220 },
    rss: { label: "RSS Feed", description: "Pin a feed you follow.", icon: "rss", width: 310, height: 280 },
    time: { label: "Clock", description: "Time, date and greeting.", icon: "clock", width: 240, height: 175 }
  };

  const ICON_PATHS = {
    clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    weather: "M20 16a5 5 0 0 0-4-8.8A6 6 0 1 0 6 17h12",
    note: "M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h8",
    notes: "M4 4h16v16H4zM8 8h8M8 12h8M8 16h5",
    stocks: "M4 19V5m0 14h16M7 15l4-4 3 2 5-7",
    countdown: "M6 3h12M6 21h12M7 3c0 4 5 5 5 9s-5 5-5 9m10-18c0 4-5 5-5 9s5 5 5 9",
    quote: "M5 5h14v11H9l-4 3zM8 9h8M8 12h5",
    news: "M4 4h16v16H4zM8 8h8M8 12h8M8 16h5",
    todo: "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",
    calendar: "M4 5h16v15H4zM8 3v4M16 3v4M4 9h16",
    timer: "M12 8v4l3 2M9 2h6M12 2v3M20 8l-2 2M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z",
    currency: "M4 8h14l-3-3m5 11H6l3 3",
    rss: "M5 19h.01M5 12a7 7 0 0 1 7 7M5 5a14 14 0 0 1 14 14",
    close: "M6 6l12 12M18 6 6 18"
  };

  const WEATHER = {
    0: ["Clear sky", "sun"], 1: ["Mainly clear", "sun"], 2: ["Partly cloudy", "weather"],
    3: ["Overcast", "weather"], 45: ["Fog", "weather"], 48: ["Icy fog", "weather"],
    51: ["Light drizzle", "weather"], 53: ["Drizzle", "weather"], 55: ["Heavy drizzle", "weather"],
    61: ["Light rain", "weather"], 63: ["Rain", "weather"], 65: ["Heavy rain", "weather"],
    71: ["Light snow", "weather"], 73: ["Snow", "weather"], 75: ["Heavy snow", "weather"],
    77: ["Snow grains", "weather"], 80: ["Rain showers", "weather"], 81: ["Heavy showers", "weather"],
    82: ["Violent showers", "weather"], 85: ["Snow showers", "weather"], 86: ["Heavy snow showers", "weather"],
    95: ["Thunderstorm", "weather"], 96: ["Thunderstorm with hail", "weather"], 99: ["Thunderstorm with heavy hail", "weather"]
  };

  const QUOTES = [
    ["The secret of getting ahead is getting started.", "Mark Twain"],
    ["It does not matter how slowly you go, as long as you do not stop.", "Confucius"],
    ["Build. Break. Learn. Repeat.", "360"],
    ["Simplicity is the soul of efficiency.", "Austin Freeman"],
    ["Make it work, make it right, make it fast.", "Kent Beck"],
    ["Every expert was once a beginner.", "Helen Hayes"],
    ["Progress, not perfection.", "Unknown"],
    ["The best way to predict the future is to create it.", "Peter Drucker"],
    ["Focus is the art of knowing what to ignore.", "Unknown"],
    ["Small steps every day lead to big results.", "Unknown"],
    ["Discipline is the bridge between goals and accomplishment.", "Jim Rohn"],
    ["Great things are done by a series of small things brought together.", "Vincent van Gogh"]
  ];

  function icon(name) {
    const path = ICON_PATHS[name] || ICON_PATHS.note;
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"></path></svg>';
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function loadWidgets() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(stored) ? stored : [];
    } catch (error) {
      return [];
    }
  }

  function saveWidgets(widgets) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets));
      return true;
    } catch (error) {
      console.warn("360 widgets could not be saved in this browser.", error);
      return false;
    }
  }

  function uid() {
    return "w_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
  }

  function isMobile() {
    return window.matchMedia("(max-width: 640px)").matches;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function setDefaultPosition(widget, index) {
    const type = WIDGET_TYPES[widget.type] || WIDGET_TYPES.note;
    const width = Math.min(type.width, Math.max(190, window.innerWidth - 32));
    const height = type.height;
    const corner = index % 4;
    const right = corner % 2 === 1;
    const top = corner >= 2;
    widget.x = right ? Math.max(16, window.innerWidth - width - 20) : 20;
    widget.y = top ? 92 + Math.floor(index / 4) * 18 : Math.max(82, window.innerHeight - height - 84 - Math.floor(index / 4) * 18);
  }

  async function fetchWeather(lat, lon, unit) {
    const temperatureUnit = unit === "F" ? "fahrenheit" : "celsius";
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
      "&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m,apparent_temperature" +
      "&temperature_unit=" + temperatureUnit + "&wind_speed_unit=mph&timezone=auto";
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error("Weather service unavailable.");
    const data = await response.json();

    let place = {};
    try {
      const reverseUrl = "https://nominatim.openstreetmap.org/reverse?lat=" + lat + "&lon=" + lon + "&format=json&accept-language=en";
      const reverseResponse = await fetch(reverseUrl, { signal: AbortSignal.timeout(8000) });
      if (reverseResponse.ok) place = await reverseResponse.json();
    } catch (error) {}

    const current = data.current || {};
    const weather = WEATHER[current.weather_code] || ["Current conditions", "weather"];
    const address = place.address || {};
    return {
      temperature: Math.round(current.temperature_2m),
      feels: Math.round(current.apparent_temperature),
      humidity: current.relative_humidity_2m,
      wind: Math.round(current.wind_speed_10m),
      unit,
      description: weather[0],
      icon: weather[1],
      city: address.city || address.town || address.village || address.municipality || "Your location"
    };
  }

  async function fetchStock(symbol) {
    const url = STOCK_ENDPOINT + "?symbol=" + encodeURIComponent(symbol) + "&range=1d";
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
    const data = await response.json();
    if (!response.ok || data.error || !Number.isFinite(Number(data.lastClose))) {
      throw new Error(data.error || "Quote unavailable.");
    }
    return data;
  }

  async function fetchNews(feedUrl) {
    const url = "https://api.rss2json.com/v1/api.json?count=6&rss_url=" + encodeURIComponent(feedUrl);
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error("Feed unavailable.");
    const data = await response.json();
    if (!Array.isArray(data.items)) throw new Error("Feed unavailable.");
    return data.items;
  }

  async function fetchRates(base) {
    const cacheKey = "360_currency_cache";
    let cached = {};
    try { cached = JSON.parse(localStorage.getItem(cacheKey) || "{}"); } catch (error) {}
    if (cached.base === base && cached.rates && Date.now() - cached.ts < 3600000) return cached.rates;

    const response = await fetch("https://open.er-api.com/v6/latest/" + encodeURIComponent(base), {
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error("Exchange rate service unavailable.");
    const data = await response.json();
    if (!data.rates) throw new Error("Exchange rates unavailable.");
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ base, rates: data.rates, ts: Date.now() }));
    } catch (error) {}
    return data.rates;
  }

  function openWidgetLink(path, label) {
    const link = element("a", "wg-inline-link", label);
    link.href = path;
    return link;
  }

  function renderWidget(widget, host, persist, removeWidget) {
    const definition = WIDGET_TYPES[widget.type] || WIDGET_TYPES.note;
    const card = element("section", "home-widget");
    card.dataset.id = widget.id;
    card.dataset.type = widget.type;
    const width = Math.min(Math.max(180, Number(widget.width) || definition.width), Math.max(180, window.innerWidth - 24));
    const height = Math.min(Math.max(120, Number(widget.height) || definition.height), Math.max(120, window.innerHeight - 88));
    widget.width = width;
    widget.height = height;
    widget.x = clamp(Number(widget.x) || 0, 8, Math.max(8, window.innerWidth - width - 8));
    widget.y = clamp(Number(widget.y) || 0, 72, Math.max(72, window.innerHeight - height - 8));
    card.style.left = widget.x + "px";
    card.style.top = widget.y + "px";
    card.style.width = width + "px";
    card.style.height = height + "px";

    const header = element("div", "home-widget-header");
    header.title = "Drag to move";
    const widgetIcon = element("span", "home-widget-icon");
    widgetIcon.innerHTML = icon(definition.icon);
    const title = element("span", "home-widget-title", widget.title || definition.label);
    const close = element("button", "home-widget-close");
    close.type = "button";
    close.title = "Remove widget";
    close.setAttribute("aria-label", "Remove " + (widget.title || definition.label));
    close.innerHTML = icon("close");
    header.append(widgetIcon, title, close);

    const body = element("div", "home-widget-body");
    const resize = element("button", "home-widget-resizer");
    resize.type = "button";
    resize.title = "Drag to resize";
    resize.setAttribute("aria-label", "Resize widget");
    card.append(header, body, resize);
    host.appendChild(card);

    close.addEventListener("click", event => {
      event.stopPropagation();
      card.classList.add("is-removing");
      const remove = () => {
        if (typeof removeWidget === "function") removeWidget(widget.id);
        card.remove();
      };
      card.addEventListener("animationend", remove, { once: true });
      window.setTimeout(remove, 220);
    });

    renderContent(widget, body, persist);
    makeDraggable(card, header, widget, persist);
    makeResizable(card, resize, widget, persist);
    return card;
  }

  function makeDraggable(card, header, widget, persist) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;

    header.addEventListener("pointerdown", event => {
      if (isMobile() || event.target.closest("button,a,input,textarea,select")) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      originX = widget.x;
      originY = widget.y;
      card.style.zIndex = String(++topZIndex);
      card.classList.add("is-dragging");
      header.setPointerCapture(event.pointerId);
    });

    header.addEventListener("pointermove", event => {
      if (!dragging) return;
      widget.x = clamp(originX + event.clientX - startX, 8, Math.max(8, window.innerWidth - card.offsetWidth - 8));
      widget.y = clamp(originY + event.clientY - startY, 72, Math.max(72, window.innerHeight - card.offsetHeight - 8));
      card.style.left = widget.x + "px";
      card.style.top = widget.y + "px";
    });

    function finish() {
      if (!dragging) return;
      dragging = false;
      card.classList.remove("is-dragging");
      persist();
    }
    header.addEventListener("pointerup", finish);
    header.addEventListener("pointercancel", finish);
  }

  function makeResizable(card, handle, widget, persist) {
    let resizing = false;
    let startX = 0;
    let startY = 0;
    let startWidth = 0;
    let startHeight = 0;

    handle.addEventListener("pointerdown", event => {
      if (isMobile()) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      resizing = true;
      startX = event.clientX;
      startY = event.clientY;
      startWidth = card.offsetWidth;
      startHeight = card.offsetHeight;
      card.style.zIndex = String(++topZIndex);
      card.classList.add("is-resizing");
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener("pointermove", event => {
      if (!resizing) return;
      widget.width = clamp(startWidth + event.clientX - startX, 190, Math.max(190, window.innerWidth - widget.x - 8));
      widget.height = clamp(startHeight + event.clientY - startY, 140, Math.max(140, window.innerHeight - widget.y - 8));
      card.style.width = widget.width + "px";
      card.style.height = widget.height + "px";
    });

    function finish() {
      if (!resizing) return;
      resizing = false;
      card.classList.remove("is-resizing");
      persist();
    }
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
    handle.addEventListener("keydown", event => {
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const step = event.shiftKey ? 48 : 16;
      if (event.key === "ArrowLeft") widget.width = Math.max(190, widget.width - step);
      if (event.key === "ArrowRight") widget.width = Math.min(window.innerWidth - widget.x - 8, widget.width + step);
      if (event.key === "ArrowUp") widget.height = Math.max(140, widget.height - step);
      if (event.key === "ArrowDown") widget.height = Math.min(window.innerHeight - widget.y - 8, widget.height + step);
      card.style.width = widget.width + "px";
      card.style.height = widget.height + "px";
      persist();
    });
  }

  function renderContent(widget, body, persist) {
    switch (widget.type) {
      case "clock":
      case "time": renderClock(body, widget); break;
      case "weather": renderWeather(body, widget); break;
      case "note": renderNote(body, widget); break;
      case "notes": renderNotes(body); break;
      case "stocks": renderStocks(body, widget, persist); break;
      case "countdown": renderCountdown(body, widget, persist); break;
      case "quote": renderQuote(body); break;
      case "news": renderNews(body, widget); break;
      case "todo": renderTodo(body, widget); break;
      case "calendar": renderCalendar(body); break;
      case "pomodoro": renderPomodoro(body, widget); break;
      case "currency": renderCurrency(body, widget, persist); break;
      case "rss": renderRss(body, widget, persist); break;
      default: body.textContent = "Unknown widget type.";
    }
  }

  function renderClock(body, widget) {
    const time = element("div", "wg-clock-time", "--:--");
    const date = element("div", "wg-clock-date");
    const greeting = element("div", "wg-clock-greeting");
    body.append(time, date, greeting);
    const locale = widget.locale || undefined;
    const timezone = widget.timezone || undefined;
    const tick = () => {
      const now = new Date();
      time.textContent = now.toLocaleTimeString(locale, {
        timeZone: timezone, hour: "2-digit", minute: "2-digit", second: "2-digit",
        hour12: widget.format24 === true ? false : undefined
      });
      const local = timezone ? new Date(now.toLocaleString("en-US", { timeZone: timezone })) : now;
      date.textContent = local.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" });
      const hour = local.getHours();
      greeting.textContent = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Good night";
    };
    tick();
    const timer = window.setInterval(() => {
      if (!body.isConnected) return window.clearInterval(timer);
      tick();
    }, 1000);
  }

  function renderWeather(body, widget) {
    body.textContent = "Finding your local forecast…";
    const unit = widget.unit || localStorage.getItem("tempUnit") || localStorage.getItem("360_weather_unit") || "C";
    if (!navigator.geolocation) {
      body.textContent = "Location is not available in this browser.";
      body.appendChild(openWidgetLink("/weather", "Open Weather"));
      return;
    }

    navigator.geolocation.getCurrentPosition(position => {
      fetchWeather(position.coords.latitude, position.coords.longitude, unit).then(data => {
        if (!body.isConnected) return;
        body.replaceChildren();
        const main = element("div", "wg-weather-main");
        const weatherIcon = element("span", "wg-weather-icon");
        weatherIcon.innerHTML = icon(data.icon);
        const details = element("div");
        details.append(
          element("div", "wg-weather-temp", data.temperature + "°" + data.unit),
          element("div", "wg-weather-desc", data.description)
        );
        main.append(weatherIcon, details);
        const city = element("div", "wg-weather-loc", data.city);
        const extra = element("div", "wg-weather-extra");
        extra.append(
          element("span", "", "Feels " + data.feels + "°" + data.unit),
          element("span", "", "Humidity " + (data.humidity == null ? "—" : data.humidity + "%")),
          element("span", "", "Wind " + (Number.isFinite(data.wind) ? data.wind + " mph" : "—"))
        );
        body.append(main, city, extra, openWidgetLink("/weather", "Open full forecast"));
      }).catch(() => {
        if (!body.isConnected) return;
        body.textContent = "Weather is unavailable right now.";
        body.appendChild(openWidgetLink("/weather", "Open Weather"));
      });
    }, () => {
      body.textContent = "Allow location access to see local conditions.";
      body.appendChild(openWidgetLink("/weather", "Open Weather"));
    }, { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 });
  }

  function renderNote(body, widget) {
    const key = "360_widget_note_" + widget.id;
    const textarea = element("textarea", "wg-note-area");
    textarea.placeholder = "Write something to remember…";
    textarea.maxLength = 1200;
    try { textarea.value = localStorage.getItem(key) ?? widget.text ?? ""; } catch (error) {}
    body.style.padding = "0";
    const status = element("div", "wg-note-status", "Saved on this device");
    body.append(textarea, status);
    let debounce = null;
    textarea.addEventListener("input", () => {
      status.textContent = "Saving…";
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        try {
          localStorage.setItem(key, textarea.value);
          status.textContent = "Saved on this device";
        } catch (error) {
          status.textContent = "Could not save in this browser";
        }
      }, 350);
    });
  }

  async function renderNotes(body) {
    body.textContent = "Loading your notes…";
    const client = window.supabaseClient;
    const open = openWidgetLink(NOTES_PATH, "Open 360Notes");
    if (!client) {
      body.textContent = "Your notes are unavailable right now.";
      body.appendChild(open);
      return;
    }
    try {
      const sessionResult = await client.auth.getSession();
      const user = sessionResult.data && sessionResult.data.session && sessionResult.data.session.user;
      if (!user) {
        body.textContent = "Sign in to see your saved notes.";
        const signin = openWidgetLink("/signin?from=" + encodeURIComponent(NOTES_PATH), "Sign in");
        body.append(signin, open);
        return;
      }
      const result = await client.from("notes")
        .select("id,title,body,updated_at")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .limit(4);
      if (result.error) throw result.error;
      if (!body.isConnected) return;

      body.replaceChildren();
      const notes = result.data || [];
      if (!notes.length) {
        body.appendChild(element("div", "wg-widget-message", "No saved notes yet."));
      } else {
        const list = element("div", "wg-notes-list");
        notes.forEach(note => {
          const row = element("a", "wg-notes-row");
          row.href = NOTES_PATH;
          const title = element("strong", "", note.title || "Untitled");
          const snippet = String(note.body || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
          const excerpt = element("span", "", snippet || "Empty note");
          const date = element("small", "", note.updated_at ? new Date(note.updated_at).toLocaleDateString() : "");
          row.append(title, excerpt, date);
          list.appendChild(row);
        });
        body.appendChild(list);
      }
      body.appendChild(open);
    } catch (error) {
      if (!body.isConnected) return;
      body.textContent = "Could not load your notes.";
      body.appendChild(open);
    }
  }

  function renderStocks(body, widget, persist) {
    const tickers = Array.isArray(widget.tickers) && widget.tickers.length
      ? widget.tickers.slice(0, 4)
      : ["AAPL", "GOOGL", "MSFT"];
    widget.tickers = tickers;

    const controls = element("div", "wg-stocks-tools");
    const form = element("form", "wg-stocks-add");
    const input = element("input", "wg-stocks-symbol");
    input.placeholder = "Add ticker";
    input.maxLength = 12;
    input.setAttribute("aria-label", "Stock symbol");
    const add = element("button", "", "Add");
    add.type = "submit";
    const refresh = element("button", "wg-stocks-refresh", "Refresh");
    refresh.type = "button";
    form.append(input, add);
    controls.append(form, refresh);
    const status = element("div", "wg-stocks-status", "Loading quotes…");
    status.setAttribute("role", "status");
    const list = element("div", "wg-stocks-list");
    body.append(controls, status, list, openWidgetLink("/stocks", "Open 360 Stocks"));

    let loading = false;
    async function load() {
      if (loading || !body.isConnected) return;
      loading = true;
      refresh.disabled = true;
      status.textContent = "Updating market data…";
      const results = await Promise.all(tickers.map(async symbol => {
        try { return { symbol, data: await fetchStock(symbol) }; }
        catch (error) { return { symbol, error }; }
      }));
      if (body.isConnected) {
        list.replaceChildren();
        results.forEach(result => {
          const row = element("div", "wg-stock-row");
          if (result.error) {
            row.append(element("strong", "", result.symbol), element("span", "wg-stock-error", "Unavailable"));
          } else {
            const data = result.data;
            const identity = element("div", "wg-stock-identity");
            identity.append(
              element("strong", "", data.symbol || result.symbol),
              element("small", "", data.companyName || data.exchangeName || "")
            );
            let priceText = "—";
            try {
              priceText = new Intl.NumberFormat(undefined, {
                style: "currency", currency: data.currency || "USD", maximumFractionDigits: 2
              }).format(Number(data.lastClose));
            } catch (error) {
              priceText = Number(data.lastClose).toFixed(2);
            }
            const price = element("strong", "wg-stock-price", priceText);
            const changeValue = Number(data.changePct);
            const change = element("span", "wg-stock-change " + (changeValue >= 0 ? "up" : "down"));
            change.textContent = Number.isFinite(changeValue)
              ? (changeValue >= 0 ? "+" : "") + changeValue.toFixed(2) + "%"
              : "—";
            row.append(identity, price, change);
          }
          list.appendChild(row);
        });
        const available = results.filter(result => !result.error).length;
        status.textContent = available
          ? "Live data · Updated " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
          : "Market data is unavailable. Try again later.";
      }
      loading = false;
      refresh.disabled = false;
    }

    form.addEventListener("submit", event => {
      event.preventDefault();
      const symbol = input.value.trim().toUpperCase();
      if (!/^[A-Z0-9.^=-]{1,12}$/.test(symbol)) return;
      if (tickers.includes(symbol) || tickers.length >= 4) return;
      tickers.push(symbol);
      widget.tickers = tickers;
      input.value = "";
      persist();
      load();
    });
    refresh.addEventListener("click", load);
    load();

    const timer = window.setInterval(() => {
      if (!body.isConnected) return window.clearInterval(timer);
      load();
    }, 300000);
  }

  function renderCountdown(body, widget, persist) {
    const event = element("div", "wg-cd-event");
    const display = element("div", "wg-cd-display");
    ["days", "hours", "minutes", "seconds"].forEach((part, index) => {
      const block = element("div", "wg-cd-block");
      block.append(
        element("strong", "", index === 0 ? "0" : "00"),
        element("small", "", ["days", "hrs", "min", "sec"][index])
      );
      block.dataset.part = part;
      display.appendChild(block);
    });

    const edit = element("button", "wg-cd-edit", "Set countdown");
    edit.type = "button";
    const form = element("form", "wg-cd-form");
    form.hidden = true;
    const eventLabel = element("label", "", "Event");
    const eventInput = element("input");
    eventInput.name = "event";
    eventInput.maxLength = 60;
    eventInput.placeholder = "What are you waiting for?";
    eventLabel.appendChild(eventInput);
    const dateLabel = element("label", "", "Date and time");
    const dateInput = element("input");
    dateInput.type = "datetime-local";
    dateInput.name = "target";
    dateInput.required = true;
    dateLabel.appendChild(dateInput);
    const save = element("button", "", "Save countdown");
    save.type = "submit";
    form.append(eventLabel, dateLabel, save);
    body.append(event, display, edit, form);

    eventInput.value = widget.eventName || "";
    dateInput.value = widget.targetDate ? String(widget.targetDate).slice(0, 16) : "";

    function render() {
      const target = new Date(widget.targetDate).getTime();
      if (!Number.isFinite(target)) {
        event.textContent = "Choose a date to start.";
        display.hidden = true;
        form.hidden = false;
        edit.textContent = "Set countdown";
        return;
      }
      display.hidden = false;
      form.hidden = true;
      edit.textContent = "Edit";
      event.textContent = widget.eventName || "Countdown";
      const difference = Math.max(0, target - Date.now());
      const values = {
        days: Math.floor(difference / 86400000),
        hours: Math.floor(difference % 86400000 / 3600000),
        minutes: Math.floor(difference % 3600000 / 60000),
        seconds: Math.floor(difference % 60000 / 1000)
      };
      Object.entries(values).forEach(([key, value]) => {
        const number = display.querySelector('[data-part="' + key + '"] strong');
        number.textContent = key === "days" ? String(value) : String(value).padStart(2, "0");
      });
      if (!difference) event.textContent = (widget.eventName || "Your event") + " is here!";
    }

    edit.addEventListener("click", () => {
      form.hidden = !form.hidden;
      if (!form.hidden) eventInput.focus();
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!dateInput.value) return;
      widget.eventName = eventInput.value.trim() || "Countdown";
      widget.targetDate = new Date(dateInput.value).toISOString();
      persist();
      render();
    });
    render();
    const timer = window.setInterval(() => {
      if (!body.isConnected) return window.clearInterval(timer);
      render();
    }, 1000);
  }

  function renderQuote(body) {
    const quote = QUOTES[new Date().getDate() % QUOTES.length];
    body.append(
      element("div", "wg-quote-mark", "“"),
      element("div", "wg-quote-text", quote[0]),
      element("div", "wg-quote-author", "— " + quote[1])
    );
  }

  function renderFeedItems(body, items, emptyMessage) {
    body.replaceChildren();
    if (!items.length) {
      body.appendChild(element("div", "wg-widget-message", emptyMessage));
      return;
    }
    items.slice(0, 6).forEach(item => {
      let href = "";
      try {
        const parsed = new URL(item.link || "");
        if (parsed.protocol === "http:" || parsed.protocol === "https:") href = parsed.href;
      } catch (error) {}
      const row = element(href ? "a" : "div", "wg-news-item");
      if (href) {
        row.href = href;
        row.target = "_blank";
        row.rel = "noopener noreferrer";
      }
      const title = element("strong", "wg-news-headline", item.title || "Untitled story");
      const published = item.pubDate ? new Date(item.pubDate) : null;
      const dateText = published && !Number.isNaN(published.getTime()) ? published.toLocaleDateString() : "";
      row.append(title, element("small", "wg-news-meta", dateText));
      body.appendChild(row);
    });
  }

  async function renderNews(body, widget) {
    body.textContent = "Loading headlines…";
    try {
      const items = await fetchNews(widget.feedUrl || "https://feeds.bbci.co.uk/news/rss.xml");
      if (body.isConnected) renderFeedItems(body, items, "No headlines are available.");
    } catch (error) {
      if (body.isConnected) renderFeedItems(body, [], "News is unavailable right now.");
    }
  }

  function renderTodo(body, widget) {
    const key = "360_widget_todo_" + widget.id;
    let tasks = [];
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      tasks = Array.isArray(saved) ? saved : [];
    } catch (error) {}

    const form = element("form", "wg-todo-input-row");
    const input = element("input", "wg-todo-input");
    input.placeholder = "Add a task…";
    input.maxLength = 80;
    const add = element("button", "wg-todo-add", "+");
    add.type = "submit";
    form.append(input, add);
    const list = element("div", "wg-todo-list");
    body.append(form, list);

    function save() {
      try { localStorage.setItem(key, JSON.stringify(tasks)); } catch (error) {}
    }
    function render() {
      list.replaceChildren();
      if (!tasks.length) {
        list.appendChild(element("div", "wg-widget-message", "No tasks yet."));
        return;
      }
      tasks.forEach((task, index) => {
        const row = element("div", "wg-todo-item" + (task.done ? " done" : ""));
        const checkbox = element("input");
        checkbox.type = "checkbox";
        checkbox.checked = !!task.done;
        checkbox.setAttribute("aria-label", "Mark task complete");
        checkbox.addEventListener("change", () => {
          tasks[index].done = checkbox.checked;
          save();
          render();
        });
        const label = element("span", "wg-todo-text", task.text || "");
        const remove = element("button", "wg-todo-del", "×");
        remove.type = "button";
        remove.setAttribute("aria-label", "Remove task");
        remove.addEventListener("click", () => {
          tasks.splice(index, 1);
          save();
          render();
        });
        row.append(checkbox, label, remove);
        list.appendChild(row);
      });
    }
    form.addEventListener("submit", event => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      tasks.unshift({ text, done: false });
      input.value = "";
      save();
      render();
    });
    render();
  }

  function renderCalendar(body) {
    const today = new Date();
    let year = today.getFullYear();
    let month = today.getMonth();
    const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const days = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
    function render() {
      body.replaceChildren();
      const nav = element("div", "wg-cal-nav");
      const previous = element("button", "", "‹");
      previous.type = "button";
      previous.setAttribute("aria-label", "Previous month");
      const label = element("strong", "", names[month] + " " + year);
      const next = element("button", "", "›");
      next.type = "button";
      next.setAttribute("aria-label", "Next month");
      nav.append(previous, label, next);
      const grid = element("div", "wg-cal-grid");
      days.forEach(day => grid.appendChild(element("div", "wg-cal-daylabel", day)));
      const offset = new Date(year, month, 1).getDay();
      const count = new Date(year, month + 1, 0).getDate();
      for (let i = 0; i < offset; i++) grid.appendChild(element("div"));
      for (let day = 1; day <= count; day++) {
        const cell = element("div", "wg-cal-day", String(day));
        if (day === today.getDate() && month === today.getMonth() && year === today.getFullYear()) cell.classList.add("today");
        grid.appendChild(cell);
      }
      previous.addEventListener("click", () => {
        month--;
        if (month < 0) { month = 11; year--; }
        render();
      });
      next.addEventListener("click", () => {
        month++;
        if (month > 11) { month = 0; year++; }
        render();
      });
      body.append(nav, grid);
    }
    render();
  }

  function renderPomodoro(body, widget) {
    const workSeconds = (Number(widget.workMin) || 25) * 60;
    const breakSeconds = (Number(widget.breakMin) || 5) * 60;
    let remaining = workSeconds;
    let running = false;
    let onBreak = false;
    let timer = null;

    const label = element("div", "wg-pom-label", "Focus");
    const time = element("div", "wg-pom-time", "25:00");
    const controls = element("div", "wg-pom-controls");
    const toggle = element("button", "wg-pom-btn", "Start");
    const reset = element("button", "wg-pom-btn reset", "Reset");
    toggle.type = reset.type = "button";
    const status = element("div", "wg-pom-status");
    controls.append(toggle, reset);
    body.append(label, time, controls, status);

    function render() {
      time.textContent = String(Math.floor(remaining / 60)).padStart(2, "0") + ":" + String(remaining % 60).padStart(2, "0");
      toggle.textContent = running ? "Pause" : "Start";
    }
    function tick() {
      remaining--;
      if (remaining <= 0) {
        window.clearInterval(timer);
        timer = null;
        running = false;
        onBreak = !onBreak;
        remaining = onBreak ? breakSeconds : workSeconds;
        label.textContent = onBreak ? "Break" : "Focus";
        status.textContent = onBreak ? "Break time." : "Back to focus.";
      }
      render();
    }
    toggle.addEventListener("click", () => {
      if (running) {
        window.clearInterval(timer);
        timer = null;
        running = false;
      } else {
        running = true;
        timer = window.setInterval(() => {
          if (!body.isConnected) {
            window.clearInterval(timer);
            return;
          }
          tick();
        }, 1000);
      }
      render();
    });
    reset.addEventListener("click", () => {
      window.clearInterval(timer);
      timer = null;
      running = false;
      onBreak = false;
      remaining = workSeconds;
      label.textContent = "Focus";
      status.textContent = "";
      render();
    });
    render();
  }

  async function renderCurrency(body, widget, persist) {
    const base = element("select", "wg-cur-base");
    ["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "CHF", "CNY", "INR", "BRL", "MXN", "KRW"].forEach(code => {
      const option = element("option", "", code);
      option.value = code;
      if (code === (widget.baseCurrency || "USD")) option.selected = true;
      base.appendChild(option);
    });
    const amount = element("input", "wg-cur-amount");
    amount.type = "number";
    amount.min = "0";
    amount.step = "any";
    amount.value = "1";
    amount.setAttribute("aria-label", "Amount to convert");
    const results = element("div", "wg-cur-results", "Loading exchange rates…");
    const row = element("div", "wg-cur-row");
    row.append(base, amount);
    body.append(row, results);

    let debounce = null;
    async function load() {
      results.textContent = "Loading exchange rates…";
      try {
        const rates = await fetchRates(base.value);
        if (!body.isConnected) return;
        const value = Math.max(0, Number(amount.value) || 0);
        results.replaceChildren();
        ["EUR", "GBP", "JPY", "CAD"].filter(code => code !== base.value).forEach(code => {
          const rate = rates[code];
          if (!Number.isFinite(Number(rate))) return;
          const output = element("div", "wg-cur-pair");
          output.append(
            element("span", "wg-cur-code", code),
            element("strong", "wg-cur-val", (Number(rate) * value).toLocaleString(undefined, { maximumFractionDigits: 4 }))
          );
          results.appendChild(output);
        });
        if (!results.children.length) results.textContent = "No rates available.";
        widget.baseCurrency = base.value;
        persist();
      } catch (error) {
        results.textContent = "Exchange rates are unavailable.";
      }
    }
    base.addEventListener("change", load);
    amount.addEventListener("input", () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(load, 350);
    });
    load();
  }

  async function renderRss(body, widget, persist) {
    const form = element("form", "wg-rss-form");
    const input = element("input", "wg-rss-url");
    input.type = "url";
    input.placeholder = "https://example.com/feed.xml";
    input.setAttribute("aria-label", "RSS feed URL");
    input.value = widget.feedUrl || "https://feeds.bbci.co.uk/news/rss.xml";
    const button = element("button", "", "Load feed");
    button.type = "submit";
    form.append(input, button);
    const list = element("div", "wg-rss-list");
    body.append(form, list);

    async function load() {
      let url;
      try {
        url = new URL(input.value.trim());
        if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid protocol");
      } catch (error) {
        list.textContent = "Enter a valid feed URL.";
        return;
      }
      widget.feedUrl = url.href;
      persist();
      list.textContent = "Loading feed…";
      try {
        const items = await fetchNews(url.href);
        if (!body.isConnected) return;
        renderFeedItems(list, items, "No posts were found in this feed.");
      } catch (error) {
        if (body.isConnected) list.textContent = "This feed is unavailable.";
      }
    }
    form.addEventListener("submit", event => {
      event.preventDefault();
      load();
    });
    load();
  }

  function renderFeedItems(container, items, emptyMessage) {
    container.replaceChildren();
    if (!items.length) {
      container.appendChild(element("div", "wg-widget-message", emptyMessage));
      return;
    }
    items.slice(0, 6).forEach(item => {
      let href = "";
      try {
        const url = new URL(item.link || "");
        if (url.protocol === "https:" || url.protocol === "http:") href = url.href;
      } catch (error) {}
      const row = element(href ? "a" : "div", "wg-news-item");
      if (href) {
        row.href = href;
        row.target = "_blank";
        row.rel = "noopener noreferrer";
      }
      const title = element("strong", "wg-news-headline", item.title || "Untitled story");
      const published = item.pubDate ? new Date(item.pubDate) : null;
      const date = published && !Number.isNaN(published.getTime()) ? published.toLocaleDateString() : "";
      row.append(title, element("small", "wg-news-meta", date));
      container.appendChild(row);
    });
  }

  function setupPicker() {
    const picker = document.getElementById("widgetPicker");
    const pickerList = document.getElementById("widgetPickerList");
    const addButton = document.getElementById("widgetAddToggle");
    const closeButton = document.getElementById("widgetPickerClose");
    const board = document.getElementById("widgetBoard");
    const area = document.getElementById("widgetArea");
    if (!picker || !pickerList || !addButton || !board) return;

    let widgets = loadWidgets().filter(widget => widget && widget.id && WIDGET_TYPES[widget.type]);
    function persist() {
      saveWidgets(widgets);
      area.classList.toggle("has-widgets", widgets.length > 0);
    }

    function openPicker(open, restoreFocus) {
      picker.hidden = !open;
      addButton.setAttribute("aria-expanded", String(open));
      if (open) pickerList.querySelector("button")?.focus();
      else if (restoreFocus) addButton.focus();
    }

    function addWidget(type) {
      const definition = WIDGET_TYPES[type];
      if (!definition) return;
      const widget = {
        id: uid(),
        type,
        title: definition.label,
        width: definition.width,
        height: definition.height
      };
      setDefaultPosition(widget, widgets.length);
      if (type === "stocks") widget.tickers = ["AAPL", "GOOGL", "MSFT"];
      if (type === "currency") widget.baseCurrency = "USD";
      if (type === "rss") widget.feedUrl = "https://feeds.bbci.co.uk/news/rss.xml";
      if (type === "pomodoro") {
        widget.workMin = 25;
        widget.breakMin = 5;
      }
      widgets.push(widget);
      persist();
      renderAll();
      openPicker(false, false);
    }

    function renderPicker() {
      pickerList.replaceChildren();
      Object.entries(WIDGET_TYPES).forEach(([type, definition]) => {
        if (type === "time") return;
        const button = element("button", "widget-picker-item");
        button.type = "button";
        const widgetIcon = element("span", "widget-picker-icon");
        widgetIcon.innerHTML = icon(definition.icon);
        const copy = element("span", "widget-picker-copy");
        copy.append(
          element("strong", "", definition.label),
          element("small", "", definition.description)
        );
        button.append(widgetIcon, copy);
        button.addEventListener("click", () => addWidget(type));
        pickerList.appendChild(button);
      });
    }

    function renderAll() {
      board.replaceChildren();
      widgets.forEach(widget => renderWidget(widget, board, persist, id => {
        widgets = widgets.filter(item => item.id !== id);
        persist();
      }));
      area.classList.toggle("has-widgets", widgets.length > 0);
    }

    addButton.addEventListener("click", () => openPicker(picker.hidden, false));
    closeButton.addEventListener("click", () => openPicker(false, true));
    document.addEventListener("pointerdown", event => {
      if (!picker.hidden && !event.target.closest("#widgetDock")) openPicker(false, false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !picker.hidden) openPicker(false, true);
    });
    window.addEventListener("resize", () => {
      if (isMobile()) return;
      widgets.forEach(widget => {
        const card = Array.from(board.children).find(item => item.dataset.id === widget.id);
        if (!card) return;
        widget.x = clamp(widget.x, 8, Math.max(8, window.innerWidth - card.offsetWidth - 8));
        widget.y = clamp(widget.y, 72, Math.max(72, window.innerHeight - card.offsetHeight - 8));
        card.style.left = widget.x + "px";
        card.style.top = widget.y + "px";
      });
      persist();
    });

    renderPicker();
    renderAll();
  }

  function renderAll() {
    const board = document.getElementById("widgetBoard");
    const area = document.getElementById("widgetArea");
    if (!board || !area) return;
    const widgets = loadWidgets().filter(widget => widget && widget.id && WIDGET_TYPES[widget.type]);
    board.replaceChildren();
    widgets.forEach(widget => renderWidget(widget, board, () => {
      const remaining = loadWidgets().filter(item => item.id !== widget.id);
      saveWidgets(remaining);
      area.classList.toggle("has-widgets", remaining.length > 0);
    }));
    area.classList.toggle("has-widgets", widgets.length > 0);
  }

  function boot() {
    if (window.__360PinnedWidgetsLoaded) return;
    window.__360PinnedWidgetsLoaded = true;
    setupPicker();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();