const ARKAB_DB_KEY = 'arkab_destinations_db_v1';
const ARKAB_GH_KEY = 'arkab_gh_cfg_v1';

const DEFAULT_DESTINATIONS = {
  "أبها - نيوم": 3527.08,
  "أبها - الرياض": 1518.53,
  "أبها - جدة": 1275.25,
  "أبها - الدمام": 3016.92,
  "أبها - الأحساء": 3016.92,
  "أبها - تبوك": 3603.58,
  "أبها - المدينة المنورة": 2911.68,
  "أبها - حفر الباطن": 2414.9,
  "أبها - القيصومة": 2414.9,
  "أبها - الباحة": 2813.72,
  "أبها - العلا": 3098.68,
  "أبها - جازان": 2972.88,
  "أبها - طريف": 3112.59,
  "أبها - عرعر": 3114.56,
  "الرياض - نيوم": 2008.55,
  "الرياض - جدة": 1707.65,
  "الرياض - الدمام": 1498.39,
  "نجران - تبوك": 3826.7,
  "أبها - القريات": 3272.08,
  "جازان - نيوم": 3448.45,
  "الطائف - نيوم": 2949.08,
  "أبها - الجوف": 3224.49,
  "جازان - تبوك": 3539.4,
  "الرياض - تبوك": 2085.05
};

const ArkabDB = {
  async init() {
    const raw = localStorage.getItem(ARKAB_DB_KEY);
    if (raw) {
      return JSON.parse(raw);
    }

    try {
      const res = await fetch('data/destinations.json', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        const db = {
          version: 1,
          updatedAt: json.updatedAt || new Date().toISOString(),
          destinations: json.destinations || { ...DEFAULT_DESTINATIONS }
        };
        localStorage.setItem(ARKAB_DB_KEY, JSON.stringify(db));
        return db;
      }
    } catch (_) {}

    const fallback = {
      version: 1,
      updatedAt: new Date().toISOString(),
      destinations: { ...DEFAULT_DESTINATIONS }
    };
    localStorage.setItem(ARKAB_DB_KEY, JSON.stringify(fallback));
    return fallback;
  },

  getAll() {
    const raw = localStorage.getItem(ARKAB_DB_KEY);
    if (!raw) return { ...DEFAULT_DESTINATIONS };
    const db = JSON.parse(raw);
    return db.destinations || {};
  },

  upsert(name, amount, oldName = '') {
    const raw = localStorage.getItem(ARKAB_DB_KEY);
    const db = raw
      ? JSON.parse(raw)
      : { version: 1, updatedAt: '', destinations: { ...DEFAULT_DESTINATIONS } };

    if (oldName && oldName !== name) {
      delete db.destinations[oldName];
    }

    db.destinations[name] = Number(Number(amount).toFixed(2));
    db.updatedAt = new Date().toISOString();
    localStorage.setItem(ARKAB_DB_KEY, JSON.stringify(db));
    return db.destinations;
  },

  remove(name) {
    const raw = localStorage.getItem(ARKAB_DB_KEY);
    if (!raw) return {};
    const db = JSON.parse(raw);
    delete db.destinations[name];
    db.updatedAt = new Date().toISOString();
    localStorage.setItem(ARKAB_DB_KEY, JSON.stringify(db));
    return db.destinations;
  },

  saveGitHubConfig(cfg) {
    localStorage.setItem(ARKAB_GH_KEY, JSON.stringify(cfg));
  },

  getGitHubConfig() {
    const raw = localStorage.getItem(ARKAB_GH_KEY);
    return raw
      ? JSON.parse(raw)
      : { owner: '', repo: '', branch: 'main', path: 'data/destinations.json', token: '' };
  },

  async pushToGitHub(commitMessage = 'Update arkab destinations') {
    const { owner, repo, branch, path, token } = this.getGitHubConfig();
    if (!owner || !repo || !token) {
      throw new Error('أدخل Owner و Repo و Token أولاً.');
    }

    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    let sha;
    const getRes = await fetch(`${apiUrl}?ref=${branch || 'main'}`, { headers });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }

    const raw = localStorage.getItem(ARKAB_DB_KEY) || JSON.stringify({
      version: 1,
      updatedAt: new Date().toISOString(),
      destinations: this.getAll()
    });
    const contentBase64 = btoa(unescape(encodeURIComponent(raw)));

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: commitMessage,
        content: contentBase64,
        branch: branch || 'main',
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      throw new Error(`فشل الرفع إلى GitHub (${putRes.status})`);
    }
    return await putRes.json();
  }
};