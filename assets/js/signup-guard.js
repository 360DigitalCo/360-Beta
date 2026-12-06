(function () {
  var URL_BASE = 'https://wiswfpfsjiowtrdyqpxy.supabase.co/functions/v1/signup-guard';
  var LOCK = '360_underage_lock';

  function locked() {
    try { return Number(localStorage.getItem(LOCK) || 0) > Date.now(); } catch (e) { return false; }
  }
  function lock() {
    try { localStorage.setItem(LOCK, String(Date.now() + 24 * 3600 * 1000)); } catch (e) {}
  }
  function ageOf(v) {
    var parts = String(v || '').slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || !parts.every(Number.isFinite)) return null;
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (d.getFullYear() !== parts[0] || d.getMonth() !== parts[1] - 1 || d.getDate() !== parts[2] || d > new Date()) return null;
    var n = new Date(), a = n.getFullYear() - d.getFullYear(), m = n.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && n.getDate() < d.getDate())) a--;
    return a;
  }

  async function signUp(sb, payload) {
    var key = sb.supabaseKey;
    var cleanPayload = payload || {};
    if (cleanPayload.data) {
      cleanPayload = { ...cleanPayload, data: { ...cleanPayload.data } };
      delete cleanPayload.data.age_verification;
    }
    var res = await fetch(URL_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key },
      body: JSON.stringify(cleanPayload)
    });
    var out = {};
    try { out = await res.json(); } catch (e) {}
    if (!res.ok || out.error) return { data: null, error: { message: out.error || 'Sign up failed. Try again.' } };
    if (out.session && out.session.access_token) {
      await sb.auth.setSession({ access_token: out.session.access_token, refresh_token: out.session.refresh_token });
    }
    return { data: { user: out.user, session: out.session, avatar_url: out.avatar_url || null, avatar_warning: out.avatar_warning || null }, error: null };
  }

  async function pixabaySearch(sb, query) {
    var value = String(query || '').trim();
    if (value.length < 2) throw new Error('Enter at least two characters to search.');
    var res = await fetch(URL_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: sb.supabaseKey,
        Authorization: 'Bearer ' + sb.supabaseKey
      },
      body: JSON.stringify({ action: 'pixabay-search', query: value.slice(0, 100) })
    });
    var out = {};
    try { out = await res.json(); } catch (e) {}
    if (!res.ok || out.error) throw new Error(out.error || 'Pixabay search failed.');
    return out;
  }

  window.SignupGuard = { signUp: signUp, pixabaySearch: pixabaySearch, locked: locked, lock: lock, ageOf: ageOf };
})();
