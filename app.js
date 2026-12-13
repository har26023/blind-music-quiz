(() => {
  const LZ_TRACKS = window.LZ_TRACKS || [];
  const POP_80S_TRACKS = window.POP_80S_TRACKS || [];
  const ROCK_80S_TRACKS = window.ROCK_80S_TRACKS || [];
  const ROCK_70S_TRACKS = window.ROCK_70S_TRACKS || [];
  const isExcludedArtist = (artist) => (artist || "").toLowerCase().includes("tom petty");
  let ROCK_90S_TRACKS = (() => {
    try {
      const cached = JSON.parse(localStorage.getItem("lz_rock90s_full_playlist") || "null");
      if (Array.isArray(cached) && cached.length > (window.ROCK_90S_TRACKS || []).length) {
        return cached.filter((t) => !isExcludedArtist(t.artist));
      }
    } catch {
      // ignore storage error
    }
    return (window.ROCK_90S_TRACKS || []).filter((t) => !isExcludedArtist(t.artist));
  })();
  const ROCK_90S_PLAYLIST_ID = "4X7yuHdmXnrICrg7c9r39t";

  const ALBUM_ORDER = [
    "Led Zeppelin",
    "Led Zeppelin II",
    "Led Zeppelin III",
    "Led Zeppelin IV",
    "Houses of the Holy",
    "Physical Graffiti",
    "Presence",
    "In Through the Out Door",
    "Coda",
  ];

  // State
  const state = {
    category: "lz", // "lz" | "rock90s" | "pop80s"
    source: "itunes", // "itunes" | "spotify"
    mode: "mc", // "mc" | "type"
    length: "10", // "10" | "20" | "all"
    timerSeconds: 0, // 0 | 15 | 30
    clipLimitSeconds: 0, // 0 (full) | 1 (1-second clip)
    clipStartSec: 0,
    timerRemaining: 0,
    timerInterval: null,
    randomStart: false,
    autocomplete: false,
    fuzzyMatch: true,
    selectedAlbums: new Set(ALBUM_ORDER),
    deck: [],
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    answered: false,
    results: [],
    audio: new Audio(),
    hasAppliedRandomOffset: false,
    spotify: {
      clientId: localStorage.getItem("lz_sp_client_id") || "",
      accessToken: localStorage.getItem("lz_sp_access_token") || "",
      refreshToken: localStorage.getItem("lz_sp_refresh_token") || "",
      expiresAt: Number(localStorage.getItem("lz_sp_expires_at") || 0),
      player: null,
      deviceId: null,
      ready: false,
      pollTimer: null,
      uriCache: JSON.parse(localStorage.getItem("lz_sp_uri_cache") || "{}"),
    },
  };

  // Elements
  const el = {
    statsPill: document.getElementById("stats-pill"),
    statRound: document.getElementById("stat-round"),
    statScore: document.getElementById("stat-score"),
    statStreak: document.getElementById("stat-streak"),
    statTimerWrap: document.getElementById("stat-timer-wrap"),
    statTimer: document.getElementById("stat-timer"),

    screenSetup: document.getElementById("screen-setup"),
    screenQuiz: document.getElementById("screen-quiz"),
    screenSummary: document.getElementById("screen-summary"),

    categoryGroup: document.querySelector(".category-group"),
    heroEyebrow: document.getElementById("hero-eyebrow"),
    lzAlbumsSection: document.getElementById("lz-albums-section"),
    rock90sSection: document.getElementById("rock90s-section"),
    rock90sDesc: document.getElementById("rock90s-desc"),

    sourceSelect: document.getElementById("source-select"),
    spotifyBox: document.getElementById("spotify-box"),
    spotifyDot: document.getElementById("spotify-dot"),
    spotifyStatusText: document.getElementById("spotify-status-text"),
    spotifyConnectRow: document.getElementById("spotify-connect-row"),
    spotifyConnectedRow: document.getElementById("spotify-connected-row"),
    spotifyClientId: document.getElementById("spotify-client-id"),
    btnSpotifyConnect: document.getElementById("btn-spotify-connect"),
    btnSpotifyDisconnect: document.getElementById("btn-spotify-disconnect"),
    spotifyRedirectUri: document.getElementById("spotify-redirect-uri"),

    modeSelect: document.getElementById("mode-select"),
    lengthSelect: document.getElementById("length-select"),
    timerSelect: document.getElementById("timer-select"),
    clipSelect: document.getElementById("clip-select"),
    fuzzyWrap: document.getElementById("fuzzy-wrap"),
    optFuzzy: document.getElementById("opt-fuzzy"),
    autocompleteWrap: document.getElementById("autocomplete-wrap"),
    optAutocomplete: document.getElementById("opt-autocomplete"),
    optRandomStart: document.getElementById("opt-random-start"),
    albumChips: document.getElementById("album-chips"),
    btnSelectAll: document.getElementById("btn-select-all"),
    btnClearAll: document.getElementById("btn-clear-all"),
    poolInfo: document.getElementById("pool-info"),
    btnStart: document.getElementById("btn-start"),

    vinylDisc: document.getElementById("vinyl-disc"),
    audioStatus: document.getElementById("audio-status"),
    timeCurrent: document.getElementById("time-current"),
    timeTotal: document.getElementById("time-total"),
    progressBar: document.getElementById("progress-bar"),
    progressFill: document.getElementById("progress-fill"),
    btnPlay: document.getElementById("btn-play"),
    playIcon: document.getElementById("play-icon"),
    playLabel: document.getElementById("play-label"),
    btnReplay: document.getElementById("btn-replay"),
    volumeSlider: document.getElementById("volume-slider"),

    mcArea: document.getElementById("mc-area"),
    mcGrid: document.getElementById("mc-grid"),
    typeArea: document.getElementById("type-area"),
    typeForm: document.getElementById("type-form"),
    guessInput: document.getElementById("guess-input"),
    suggestions: document.getElementById("suggestions"),
    typeHint: document.getElementById("type-hint"),
    artistBrowser: document.getElementById("artist-browser"),
    artistSearchInput: document.getElementById("artist-search-input"),
    artistSongsList: document.getElementById("artist-songs-list"),

    revealPanel: document.getElementById("reveal-panel"),
    revealBadge: document.getElementById("reveal-badge"),
    revealArt: document.getElementById("reveal-art"),
    revealTitle: document.getElementById("reveal-title"),
    revealAlbum: document.getElementById("reveal-album"),
    btnNext: document.getElementById("btn-next"),
    btnSkip: document.getElementById("btn-skip"),
    btnQuit: document.getElementById("btn-quit"),

    summaryHeadline: document.getElementById("summary-headline"),
    sumAccuracy: document.getElementById("sum-accuracy"),
    sumBestStreak: document.getElementById("sum-best-streak"),
    sumTotal: document.getElementById("sum-total"),
    resultsList: document.getElementById("results-list"),
    btnPlayAgain: document.getElementById("btn-play-again"),
    btnBackSetup: document.getElementById("btn-back-setup"),
  };

  function normTitle(str, stripParens = false) {
    let s = str
      .toLowerCase()
      .replace(/\(coda\)/g, "")
      .replace(/\s*[-–]\s*(\d{4}\s*)?(remaster(ed)?(\s*\d{4})?|acoustic(\s*version)?|unplugged|live(\s+at.*)?|radio edit|album version|single version|deluxe(\s*edition)?|bonus track).*$/i, "")
      .replace(/\s*\((acoustic(\s*version)?|unplugged|live|remaster(ed)?(\s*\d{4})?|radio edit|album version|single version)\)/gi, "");
    if (stripParens) {
      s = s.replace(/\([^)]*\)/g, "");
    }
    return s.replace(/[^a-z0-9]+/g, " ").trim();
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    return dp[m][n];
  }

  function evaluateTypedGuess(guess, targetTitle) {
    const g = normTitle(guess, false);
    if (!g) return { correct: false, autocorrected: false };

    const targets = Array.from(
      new Set([normTitle(targetTitle, false), normTitle(targetTitle, true)].filter(Boolean))
    );

    if (targets.includes(g)) return { correct: true, autocorrected: false };
    if (!state.fuzzyMatch) return { correct: false, autocorrected: false };

    const stripLeadingFiller = (s) => s.replace(/^(the|a|an|it s|its|i m|im)\s+/, "");
    const gNoPrefix = stripLeadingFiller(g);
    for (const t of targets) {
      const tNoPrefix = stripLeadingFiller(t);
      if (gNoPrefix && tNoPrefix.length >= 6 && gNoPrefix === tNoPrefix) {
        return { correct: true, autocorrected: true };
      }

      const dist = Math.min(levenshtein(g, t), levenshtein(gNoPrefix, tNoPrefix));
      const maxLen = Math.max(g.length, t.length);
      const similarity = 1 - dist / maxLen;
      const allowedEdits = t.length <= 6 ? 1 : t.length <= 12 ? 2 : t.length <= 20 ? 3 : 4;

      if (dist <= allowedEdits && similarity >= 0.7) {
        return { correct: true, autocorrected: true };
      }
    }
    return { correct: false, autocorrected: false };
  }

  function secureRandFloat() {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const clockMix = (Date.now() ^ Math.floor(performance.now() * 1000)) >>> 0;
    return ((buf[0] ^ clockMix) >>> 0) / 4294967296;
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(secureRandFloat() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem.toString().padStart(2, "0")}`;
  }

  const GENRE_CONFIG = {
    grunge_hardrock: {
      label: "Grunge, Post-Grunge & 2000s Hard Rock",
      artists: new Set([
        "3 doors down", "alice in chains", "audioslave", "breaking benjamin", "bush",
        "candlebox", "chris cornell", "collective soul", "creed", "daughtry",
        "days of the new", "dishwalla", "finger eleven", "foo fighters", "fuel",
        "hinder", "hoobastank", "live", "mad season", "mother love bone",
        "nickelback", "nirvana", "oleander", "pearl jam", "puddle of mudd",
        "seether", "seven mary three", "shinedown", "skillet", "soundgarden",
        "staind", "stone sour", "stone temple pilots", "switchfoot",
        "temple of the dog", "theory of a deadman", "three days grace", "toadies",
        "tonic", "trapt", "velvet revolver",
      ]),
    },
    alt_funk_reggae: {
      label: "Alt-Rock / Funk Rock / Reggae-Rock",
      artists: new Set([
        "311", "afi", "basement", "beck", "billy talent", "cake", "coldplay",
        "daniel powter", "eve 6", "everclear", "everlast", "extreme", "faith no more",
        "gin blossoms", "hootie & the blowfish", "incubus", "inspiral carpets",
        "jane's addiction", "jellyfish", "jesus jones", "jimmy eat world",
        "lenny kravitz", "lifehouse", "living colour", "matchbox twenty", "muse",
        "queens of the stone age", "r.e.m.", "radiohead", "red hot chili peppers",
        "santana", "snow patrol", "social distortion", "sublime", "sugar ray",
        "superheaven", "the all-american rejects", "the cardigans", "the cranberries",
        "the goo goo dolls", "the smashing pumpkins", "the temper trap",
        "the wallflowers", "them crooked vultures", "third eye blind",
        "toad the wet sprocket", "train", "war", "weezer",
      ]),
    },
    numetal_altmetal: {
      label: "Nu-Metal / Alt-Metal",
      artists: new Set([
        "a perfect circle", "chevelle", "danzig", "deftones", "demon hunter",
        "disturbed", "drowning pool", "evanescence", "filter", "godsmack",
        "korn", "limp bizkit", "linkin park", "nine inch nails", "p.o.d.",
        "papa roach", "rob zombie", "saliva", "sevendust", "system of a down", "tool",
      ]),
    },
    newwave_synth: {
      label: "New Wave / Synth-Pop",
      artists: new Set([
        "a flock of seagulls", "alphaville", "berlin", "cause & effect",
        "crowded house", "depeche mode", "duran duran", "eurythmics",
        "frankie goes to hollywood", "howard jones", "information society", "inxs",
        "johnny hates jazz", "men without hats", "missing persons", "modern english",
        "mr. mister", "naked eyes", "pet shop boys", "simple minds", "soft cell",
        "spandau ballet", "talk talk", "tears for fears", "the cure", "the fixx",
        "the human league", "the police", "the smiths", "thompson twins", "u2",
        "when in rome",
      ]),
    },
    pop80s_dance_rb: {
      label: "80s Pop / Dance-Pop / R&B / Funk",
      artists: new Set([
        "billy idol", "billy joel", "billy ocean", "bobby caldwell", "bonnie tyler",
        "cameo", "chic", "chris de burgh", "daryl hall & john oates", "david bowie",
        "dead or alive", "deniece williams", "dexys midnight runners", "earth",
        "elton john", "fine young cannibals", "george michael", "glenn frey",
        "haddaway", "huey lewis & the news", "irene cara", "james ingram",
        "kool & the gang", "level 42", "lionel richie", "lipps inc.", "madonna",
        "matthew wilder", "men at work", "michael jackson", "michael sembello",
        "mike + the mechanics", "peter gabriel", "phil collins", "philip bailey",
        "prince", "rick astley", "rick james", "robert palmer", "steve winwood",
        "tiffany", "tina turner", "tone-loc", "toto", "ub40", "village people",
        "wham!", "whitney houston",
      ]),
    },
    hair_glam: {
      label: "Hair / Glam Metal",
      artists: new Set([
        "black 'n blue", "bon jovi", "def leppard", "dokken", "guns n' roses",
        "kiss", "mötley crüe", "poison", "ratt", "skid row", "slaughter",
        "twisted sister", "van halen", "whitesnake",
      ]),
    },
    heavy_nwobhm_thrash: {
      label: "Heavy Metal / NWOBHM / Thrash",
      artists: new Set([
        "black sabbath", "dio", "iron maiden", "judas priest", "krokus",
        "metallica", "ozzy osbourne", "sabaton", "scorpions",
      ]),
    },
    prog_metal_rock: {
      label: "Prog Metal / Prog Rock",
      artists: new Set([
        "electric light orchestra", "genesis", "pink floyd", "queensrÿche",
        "rush", "styx", "yes",
      ]),
    },
    yacht_soft: {
      label: "Yacht Rock / Soft Rock",
      artists: new Set([
        "10cc", "ace", "ambrosia", "america", "atlanta rhythm section",
        "bill labounty", "chicago", "crosby", "don henley", "eagles", "firefall",
        "fleetwood mac", "little river band", "michael mcdonald", "pages",
        "player", "robbie dupree", "seals and crofts", "steely dan",
        "the doobie brothers",
      ]),
    },
  };

  function dedupeTracks(list) {
    const seen = new Set();
    const out = [];
    for (const t of list) {
      const key = t.spotifyUri || t.id;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(t);
    }
    return out;
  }

  function lzWithArtist(filterFn = () => true) {
    return LZ_TRACKS.filter(filterFn).map((t) => ({ ...t, artist: "Led Zeppelin" }));
  }

  function getAllPlaylistTracks() {
    return dedupeTracks([
      ...ROCK_70S_TRACKS,
      ...ROCK_80S_TRACKS,
      ...POP_80S_TRACKS,
      ...ROCK_90S_TRACKS,
    ]);
  }

  function getCategoryTracks() {
    if (state.category === "rock70s") return ROCK_70S_TRACKS;
    if (state.category === "rock80s") return ROCK_80S_TRACKS;
    if (state.category === "rock90s") return ROCK_90S_TRACKS;
    if (state.category === "pop80s") return POP_80S_TRACKS;
    if (state.category === "dec_70s") {
      return dedupeTracks([
        ...ROCK_70S_TRACKS,
        ...lzWithArtist((t) => t.year >= 1970 && t.year <= 1979),
      ]);
    }
    if (state.category === "dec_80s") {
      return dedupeTracks([
        ...ROCK_80S_TRACKS,
        ...POP_80S_TRACKS,
        ...lzWithArtist((t) => t.year >= 1980),
      ]);
    }
    if (state.category === "dec_90s_00s") return ROCK_90S_TRACKS;
    if (state.category === "all_tracks") {
      return dedupeTracks([...getAllPlaylistTracks(), ...lzWithArtist()]);
    }
    if (GENRE_CONFIG[state.category]) {
      const set = GENRE_CONFIG[state.category].artists;
      return getAllPlaylistTracks().filter((t) =>
        set.has((t.artist || "").split(",")[0].trim().toLowerCase())
      );
    }
    return LZ_TRACKS;
  }

  function getFilteredPool() {
    if (state.category !== "lz") {
      const tracks = getCategoryTracks();
      return state.source === "spotify"
        ? tracks.filter((t) => Boolean(t.spotifyUri))
        : tracks;
    }
    return LZ_TRACKS.filter((t) => state.selectedAlbums.has(t.album));
  }

  function renderAlbumChips() {
    el.albumChips.innerHTML = "";
    ALBUM_ORDER.forEach((album) => {
      const count = LZ_TRACKS.filter((t) => t.album === album).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "album-chip" + (state.selectedAlbums.has(album) ? " selected" : "");
      btn.textContent = `${album} (${count})`;
      btn.addEventListener("click", () => {
        if (state.selectedAlbums.has(album)) {
          state.selectedAlbums.delete(album);
        } else {
          state.selectedAlbums.add(album);
        }
        renderAlbumChips();
        updatePoolInfo();
      });
      el.albumChips.appendChild(btn);
    });
  }

  function updateCategoryUI() {
    const isLz = state.category === "lz";
    el.lzAlbumsSection.hidden = !isLz;
    el.rock90sSection.hidden = isLz;
    const count = getFilteredPool().length;
    if (state.category === "rock70s") {
      el.heroEyebrow.textContent = `${count} Tracks • 70's`;
      el.rock90sDesc.textContent = "70's classics and deep cuts from your Spotify playlist.";
    } else if (state.category === "rock80s") {
      el.heroEyebrow.textContent = `${count} Tracks • 80's Rock`;
      el.rock90sDesc.textContent = "80's Rock classics and deep cuts from your Spotify playlist.";
    } else if (state.category === "rock90s") {
      el.heroEyebrow.textContent = `${count} Tracks • 90s & 2000s Rock, Grunge & Alt-Rock`;
      el.rock90sDesc.textContent = "90s & 2000s Rock, Grunge, and Alternative Rock from your Spotify playlist.";
    } else if (state.category === "pop80s") {
      el.heroEyebrow.textContent = `${count} Tracks • 80's Pop and New Wave`;
      el.rock90sDesc.textContent = "80's Pop and New Wave classics from your Spotify playlist.";
    } else if (state.category === "dec_70s") {
      el.heroEyebrow.textContent = `${count} Tracks • 70s (All)`;
      el.rock90sDesc.textContent = "All 70s tracks across your playlists and 1970s Led Zeppelin albums.";
    } else if (state.category === "dec_80s") {
      el.heroEyebrow.textContent = `${count} Tracks • 80s (All)`;
      el.rock90sDesc.textContent = "All 80s Rock, 80s Pop & New Wave, and Coda (1982) combined.";
    } else if (state.category === "dec_90s_00s") {
      el.heroEyebrow.textContent = `${count} Tracks • 90s & 2000s (All)`;
      el.rock90sDesc.textContent = "All 90s & 2000s Rock, Grunge, Alt-Rock, and Nu-Metal tracks.";
    } else if (state.category === "all_tracks") {
      el.heroEyebrow.textContent = `${count} Tracks • Everything (All Decades & Genres)`;
      el.rock90sDesc.textContent = "Every single track across all playlists and Led Zeppelin albums.";
    } else if (GENRE_CONFIG[state.category]) {
      const label = GENRE_CONFIG[state.category].label;
      el.heroEyebrow.textContent = `${count} Tracks • ${label}`;
      el.rock90sDesc.textContent = `Filtered to ${label} artists across your playlists.`;
    } else {
      el.heroEyebrow.textContent = "81 Studio Tracks • 9 Albums (1969–1982)";
    }
  }

  function updatePoolInfo() {
    updateCategoryUI();
    const pool = getFilteredPool();
    el.poolInfo.textContent = `${pool.length} track${pool.length === 1 ? "" : "s"} selected`;
    const needsMc = state.mode === "mc" && pool.length < 4;
    const needsSpotify = state.source === "spotify" && !state.spotify.accessToken;
    el.btnStart.disabled = pool.length === 0 || needsMc || needsSpotify;
    if (state.mode === "mc" && pool.length > 0 && pool.length < 4) {
      el.poolInfo.textContent += " (select at least 4 tracks for Multiple Choice)";
    } else if (needsSpotify) {
      el.poolInfo.textContent += " • Connect Spotify Premium above to start Intro Mode";
    }
  }

  // --- Spotify PKCE OAuth & Web Playback SDK ---
  function getSpotifyRedirectUri() {
    return window.location.origin + window.location.pathname;
  }

  function randomString(length) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    const arr = new Uint8Array(length);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => chars[b % chars.length]).join("");
  }

  async function sha256Base64Url(plain) {
    const data = new TextEncoder().encode(plain);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return btoa(String.fromCharCode(...new Uint8Array(digest)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }

  function saveSpotifyTokens(data) {
    state.spotify.accessToken = data.access_token;
    if (data.refresh_token) state.spotify.refreshToken = data.refresh_token;
    state.spotify.expiresAt = Date.now() + (data.expires_in - 60) * 1000;
    localStorage.setItem("lz_sp_access_token", state.spotify.accessToken);
    localStorage.setItem("lz_sp_refresh_token", state.spotify.refreshToken);
    localStorage.setItem("lz_sp_expires_at", String(state.spotify.expiresAt));
  }

  function disconnectSpotify() {
    if (state.spotify.player) {
      state.spotify.player.disconnect();
      state.spotify.player = null;
    }
    state.spotify.accessToken = "";
    state.spotify.refreshToken = "";
    state.spotify.expiresAt = 0;
    state.spotify.deviceId = null;
    state.spotify.ready = false;
    localStorage.removeItem("lz_sp_access_token");
    localStorage.removeItem("lz_sp_refresh_token");
    localStorage.removeItem("lz_sp_expires_at");
    updateSpotifyUI();
    updatePoolInfo();
  }

  async function startSpotifyAuth() {
    const clientId = el.spotifyClientId.value.trim();
    if (!clientId) {
      el.spotifyStatusText.textContent = "Please paste your Spotify App Client ID first.";
      return;
    }
    state.spotify.clientId = clientId;
    localStorage.setItem("lz_sp_client_id", clientId);

    const verifier = randomString(64);
    sessionStorage.setItem("lz_sp_verifier", verifier);
    const challenge = await sha256Base64Url(verifier);

    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      scope: "streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state",
      redirect_uri: getSpotifyRedirectUri(),
      code_challenge_method: "S256",
      code_challenge: challenge,
    });
    window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
  }

  async function handleSpotifyCallback() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const error = params.get("error");
    if (error) {
      el.spotifyStatusText.textContent = `Spotify auth error: ${error}`;
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }
    if (!code) return;

    const verifier = sessionStorage.getItem("lz_sp_verifier");
    const clientId = localStorage.getItem("lz_sp_client_id");
    window.history.replaceState({}, document.title, window.location.pathname);
    if (!verifier || !clientId) return;

    try {
      const resp = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          grant_type: "authorization_code",
          code,
          redirect_uri: getSpotifyRedirectUri(),
          code_verifier: verifier,
        }),
      });
      const data = await resp.json();
      if (data.access_token) {
        saveSpotifyTokens(data);
        state.source = "spotify";
        el.sourceSelect.querySelectorAll(".seg-btn").forEach((b) =>
          b.classList.toggle("active", b.dataset.source === "spotify")
        );
        el.spotifyBox.hidden = false;
        initSpotifyPlayer();
      } else {
        el.spotifyStatusText.textContent = `Spotify login failed: ${data.error_description || data.error}`;
      }
    } catch {
      el.spotifyStatusText.textContent = "Network error completing Spotify login.";
    }
  }

  async function getValidSpotifyToken() {
    if (!state.spotify.accessToken) return null;
    if (Date.now() < state.spotify.expiresAt) return state.spotify.accessToken;
    if (!state.spotify.refreshToken || !state.spotify.clientId) return null;

    try {
      const resp = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: state.spotify.clientId,
          grant_type: "refresh_token",
          refresh_token: state.spotify.refreshToken,
        }),
      });
      const data = await resp.json();
      if (data.access_token) {
        saveSpotifyTokens(data);
        return data.access_token;
      }
    } catch {
      // ignore
    }
    return null;
  }

  function updateSpotifyUI() {
    const connected = Boolean(state.spotify.accessToken);
    el.spotifyDot.classList.toggle("online", connected && state.spotify.ready);
    el.spotifyConnectRow.hidden = connected;
    el.spotifyConnectedRow.hidden = !connected;
    if (!connected) {
      el.spotifyStatusText.textContent = "Not connected to Spotify";
    } else if (state.spotify.ready) {
      el.spotifyStatusText.textContent = "Connected to Spotify Premium (Ready for 0:00 Intros)";
    } else {
      el.spotifyStatusText.textContent = "Connected — initializing Spotify player...";
    }
  }

  function initSpotifyPlayer() {
    if (!state.spotify.accessToken || state.spotify.player || !window.Spotify) return;

    const player = new window.Spotify.Player({
      name: "Blind Music Quiz",
      getOAuthToken: async (cb) => {
        const tok = await getValidSpotifyToken();
        if (tok) cb(tok);
      },
      volume: Number(el.volumeSlider.value),
    });

    player.addListener("ready", ({ device_id }) => {
      state.spotify.deviceId = device_id;
      state.spotify.ready = true;
      updateSpotifyUI();
      loadFullSpotifyPlaylist();
      updatePoolInfo();
    });

    player.addListener("not_ready", () => {
      state.spotify.ready = false;
      updateSpotifyUI();
    });

    player.addListener("authentication_error", () => {
      disconnectSpotify();
      el.spotifyStatusText.textContent = "Spotify session expired — please reconnect.";
    });

    player.addListener("account_error", () => {
      el.spotifyStatusText.textContent = "Spotify Premium is required for Web Playback.";
    });

    player.addListener("player_state_changed", (ps) => {
      if (!ps || state.source !== "spotify") return;
      const playing = !ps.paused;
      el.vinylDisc.classList.toggle("spinning", playing);
      el.playIcon.textContent = playing ? "⏸" : "▶";
      el.playLabel.textContent = playing ? "Pause" : "Play Clip";
    });

    player.connect();
    state.spotify.player = player;
    updateSpotifyUI();
  }

  window.onSpotifyWebPlaybackSDKReady = () => {
    if (state.spotify.accessToken) initSpotifyPlayer();
  };

  async function loadFullSpotifyPlaylist() {
    const token = await getValidSpotifyToken();
    if (!token) return;
    try {
      const existingByUri = new Map(ROCK_90S_TRACKS.map((t) => [t.spotifyUri, t]));
      const loaded = [];
      let nextUrl = `https://api.spotify.com/v1/playlists/${ROCK_90S_PLAYLIST_ID}/tracks?limit=100`;
      while (nextUrl) {
        const resp = await fetch(nextUrl, { headers: { Authorization: `Bearer ${token}` } });
        if (!resp.ok) break;
        const data = await resp.json();
        for (const item of data.items || []) {
          const tr = item.track;
          if (!tr || !tr.uri || tr.is_local) continue;
          const artistStr = tr.artists.map((a) => a.name).join(", ");
          if (isExcludedArtist(artistStr)) continue;
          const prev = existingByUri.get(tr.uri);
          loaded.push({
            id: `rock90s_${loaded.length + 1}`,
            title: tr.name,
            artist: artistStr,
            album: tr.album?.name || "",
            year: tr.album?.release_date ? tr.album.release_date.slice(0, 4) : "",
            trackNumber: loaded.length + 1,
            spotifyUri: tr.uri,
            trackId: prev?.trackId || null,
            previewUrl: prev?.previewUrl || tr.preview_url || null,
            artwork: tr.album?.images?.[0]?.url || prev?.artwork || "",
          });
        }
        nextUrl = data.next;
      }
      if (loaded.length > 0) {
        ROCK_90S_TRACKS = loaded;
        try {
          localStorage.setItem("lz_rock90s_full_playlist", JSON.stringify(loaded));
        } catch {
          // ignore quota error
        }
        el.rock90sDesc.textContent = `Loaded all ${ROCK_90S_TRACKS.length} tracks from your 90s & 2000s Rock Spotify playlist.`;
        updatePoolInfo();
      }
    } catch {
      // Keep preloaded playlist tracks on network error
    }
  }

  async function findPlayableSpotifyUri(track, excludeUri) {
    const token = await getValidSpotifyToken();
    if (!token) return null;
    const cleanTitle = track.title.replace(/\s*[-–]\s*.*$/, "").replace(/\s*\([^)]*\)/g, "").trim();
    const primaryArtist = (track.artist || "Led Zeppelin").split(",")[0].trim();
    const queries = [
      `track:"${cleanTitle}" artist:"${primaryArtist}"`,
      `track:"${cleanTitle}"`,
    ];
    for (const q of queries) {
      const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&market=from_token&limit=5`;
      const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!resp.ok) continue;
      const data = await resp.json();
      const items = data.tracks?.items || [];
      const match = items.find((item) => item.uri && item.uri !== excludeUri && item.is_playable !== false);
      if (match) return match.uri;
    }
    return null;
  }

  async function fallbackToItunesAudio(track, autoPlay) {
    if (!track.previewUrl) {
      await refreshPreviewUrl(track);
    }
    if (!track.previewUrl) {
      el.audioStatus.textContent = "Track unavailable on Spotify or iTunes — click Skip.";
      return;
    }
    state.audio.src = track.previewUrl;
    state.audio.volume = Number(el.volumeSlider.value);
    if (autoPlay) {
      try {
        await state.audio.play();
        startRoundTimer();
        el.audioStatus.textContent = "Spotify track unavailable — playing iTunes preview instead!";
      } catch {
        el.audioStatus.textContent = "Press Play to hear the fallback clip";
      }
    }
  }

  async function resolveSpotifyUri(track) {
    if (track.spotifyUri) return track.spotifyUri;
    if (state.spotify.uriCache[track.id]) return state.spotify.uriCache[track.id];
    const token = await getValidSpotifyToken();
    if (!token) return null;

    const cleanTitle = track.title.replace(/\s*\(Coda\)/i, "");
    const queries = [
      `track:"${cleanTitle}" artist:"Led Zeppelin" album:"${track.album}"`,
      `track:"${cleanTitle}" artist:"Led Zeppelin"`,
    ];

    for (const q of queries) {
      const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=5`;
      const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!resp.ok) continue;
      const data = await resp.json();
      const items = data.tracks?.items || [];
      const match = items.find((item) =>
        item.artists.some((a) => a.name.toLowerCase().includes("led zeppelin"))
      );
      if (match) {
        state.spotify.uriCache[track.id] = match.uri;
        localStorage.setItem("lz_sp_uri_cache", JSON.stringify(state.spotify.uriCache));
        return match.uri;
      }
    }
    return null;
  }

  function getEffectiveClipLimit() {
    if (state.clipLimitSeconds > 0) return state.clipLimitSeconds;
    if (state.timerSeconds > 0) return state.timerSeconds;
    return 0;
  }

  function startSpotifyProgressPoller() {
    stopSpotifyProgressPoller();
    const clipLimit = getEffectiveClipLimit();
    const intervalMs = state.clipLimitSeconds > 0 ? 100 : 300;
    state.spotify.pollTimer = setInterval(async () => {
      if (!state.spotify.player || state.source !== "spotify") return;
      const ps = await state.spotify.player.getCurrentState();
      if (!ps) return;
      const fullDur = (ps.duration || 30000) / 1000;
      const cur = (ps.position || 0) / 1000;
      if (
        clipLimit > 0 &&
        !state.answered &&
        !ps.paused &&
        cur >= state.clipStartSec + clipLimit
      ) {
        await state.spotify.player.pause().catch(() => {});
        await state.spotify.player.seek(state.clipStartSec * 1000).catch(() => {});
        el.audioStatus.textContent =
          clipLimit === 1
            ? "1-second snippet played — name that tune!"
            : `${clipLimit}-second clip finished — submit your guess!`;
        return;
      }
      const displayDur = clipLimit > 0 && !state.answered ? clipLimit : fullDur;
      const displayCur = clipLimit > 0 && !state.answered ? Math.max(0, cur - state.clipStartSec) : cur;
      el.timeTotal.textContent = formatTime(displayDur);
      el.timeCurrent.textContent = formatTime(displayCur);
      el.progressFill.style.width = `${Math.min(100, (displayCur / displayDur) * 100)}%`;
    }, intervalMs);
  }

  function stopSpotifyProgressPoller() {
    if (state.spotify.pollTimer) {
      clearInterval(state.spotify.pollTimer);
      state.spotify.pollTimer = null;
    }
  }

  function showScreen(name) {
    el.screenSetup.hidden = name !== "setup";
    el.screenQuiz.hidden = name !== "quiz";
    el.screenSummary.hidden = name !== "summary";
    el.statsPill.hidden = name !== "quiz";
  }

  async function refreshPreviewUrl(track) {
    try {
      if (track.trackId) {
        const resp = await fetch(`https://itunes.apple.com/lookup?id=${track.trackId}`);
        const data = await resp.json();
        if (data.results && data.results[0] && data.results[0].previewUrl) {
          track.previewUrl = data.results[0].previewUrl;
          return track.previewUrl;
        }
      }
      const cleanTitle = track.title.replace(/\s*[-–]\s*.*$/, "").trim();
      const term = track.artist ? `${cleanTitle} ${track.artist.split(",")[0]}` : `Led Zeppelin ${cleanTitle}`;
      const resp = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=5`);
      const data = await resp.json();
      const hit = (data.results || []).find((r) => r.previewUrl);
      if (hit) {
        track.previewUrl = hit.previewUrl;
        track.trackId = hit.trackId;
        if (!track.artwork && hit.artworkUrl100) {
          track.artwork = hit.artworkUrl100.replace("100x100bb", "300x300bb");
        }
        return track.previewUrl;
      }
    } catch {
      // ignore network error
    }
    return track.previewUrl;
  }

  function stopRoundTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function updateTimerDisplay() {
    if (!state.timerSeconds) {
      el.statTimerWrap.hidden = true;
      return;
    }
    el.statTimerWrap.hidden = false;
    el.statTimer.textContent = `${state.timerRemaining}s`;
    el.statTimer.classList.toggle("urgent", state.timerRemaining <= 5);
  }

  function startRoundTimer() {
    stopRoundTimer();
    if (!state.timerSeconds) {
      el.statTimerWrap.hidden = true;
      return;
    }
    state.timerRemaining = state.timerSeconds;
    updateTimerDisplay();
    state.timerInterval = setInterval(() => {
      if (state.answered) {
        stopRoundTimer();
        return;
      }
      state.timerRemaining -= 1;
      updateTimerDisplay();
      if (state.timerRemaining <= 0) {
        stopRoundTimer();
        handleTimeout();
      }
    }, 1000);
  }

  function stopAudio() {
    state.audio.pause();
    state.audio.currentTime = 0;
    stopSpotifyProgressPoller();
    if (state.spotify.player) {
      state.spotify.player.pause().catch(() => {});
    }
    el.vinylDisc.classList.remove("spinning");
    el.playIcon.textContent = "▶";
    el.playLabel.textContent = "Play Clip";
    el.progressFill.style.width = "0%";
    el.timeCurrent.textContent = "0:00";
  }

  async function loadCurrentTrack(autoPlay = true) {
    const track = state.deck[state.index];
    state.answered = false;
    state.hasAppliedRandomOffset = false;
    state.clipStartSec = 0;

    stopRoundTimer();
    stopAudio();
    el.revealPanel.hidden = true;
    el.btnSkip.hidden = false;
    el.audioStatus.textContent = "Loading mystery track...";

    el.statRound.textContent = `${state.index + 1} / ${state.deck.length}`;
    el.statScore.textContent = String(state.score);
    el.statStreak.textContent = String(state.streak);
    if (state.timerSeconds) {
      state.timerRemaining = state.timerSeconds;
      updateTimerDisplay();
    } else {
      el.statTimerWrap.hidden = true;
    }

    if (state.mode === "mc") {
      el.mcArea.hidden = false;
      el.typeArea.hidden = true;
      renderMultipleChoice(track);
    } else {
      el.mcArea.hidden = true;
      el.typeArea.hidden = false;
      el.guessInput.value = "";
      el.guessInput.disabled = false;
      el.suggestions.hidden = true;
      el.typeHint.classList.remove("warn");
      el.typeHint.textContent = state.fuzzyMatch
        ? "Must submit a typed response to earn points. Close spellings are autocorrected on submit."
        : "Must submit an exact typed response to earn points.";
      el.artistBrowser.hidden = state.category === "lz";
      el.artistSearchInput.value = "";
      el.artistSearchInput.disabled = false;
      el.artistSongsList.innerHTML = "";
      el.artistSongsList.hidden = true;
      el.guessInput.focus();
    }

    if (state.source === "spotify") {
      if (!state.spotify.deviceId) {
        el.audioStatus.textContent = "Spotify player not ready yet — wait a moment or reconnect.";
        return;
      }
      const uri = await resolveSpotifyUri(track);
      const token = await getValidSpotifyToken();
      if (!uri || !token) {
        el.audioStatus.textContent = "Could not load track on Spotify.";
        return;
      }
      const startSec = state.randomStart ? Math.floor(secureRandFloat() * 45) + 10 : 0;
      state.clipStartSec = startSec;
      const startMs = startSec * 1000;
      const playOnSpotify = async (targetUri) =>
        fetch(`https://api.spotify.com/v1/me/player/play?device_id=${state.spotify.deviceId}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ uris: [targetUri], position_ms: startMs }),
        });

      let resp = await playOnSpotify(uri);
      if (!resp.ok) {
        const altUri = await findPlayableSpotifyUri(track, uri);
        if (altUri) {
          track.spotifyUri = altUri;
          resp = await playOnSpotify(altUri);
        }
      }
      if (resp.ok) {
        if (!autoPlay) state.spotify.player.pause().catch(() => {});
        startSpotifyProgressPoller();
        startRoundTimer();
        el.audioStatus.textContent = state.clipLimitSeconds === 1
          ? "Playing 1-second snippet — listen closely!"
          : state.randomStart
            ? "Playing mystery track from random offset!"
            : "Playing intro from 0:00 — listen closely!";
      } else {
        await fallbackToItunesAudio(track, autoPlay);
      }
      return;
    }

    if (!track.previewUrl) {
      await refreshPreviewUrl(track);
    }
    state.audio.src = track.previewUrl || "";
    state.audio.volume = Number(el.volumeSlider.value);

    if (autoPlay) {
      try {
        await state.audio.play();
        startRoundTimer();
        el.audioStatus.textContent = state.clipLimitSeconds === 1
          ? "Playing 1-second snippet — listen closely!"
          : "Playing mystery track — listen closely!";
      } catch {
        el.audioStatus.textContent = "Press Play to hear the mystery track";
      }
    } else {
      el.audioStatus.textContent = "Press Play to hear the mystery track";
    }
  }

  function renderMultipleChoice(correctTrack) {
    const getTrackKey = (t) => `${(t.artist || "").toLowerCase()}::${normTitle(t.title, true)}`;
    const seenKeys = new Set([getTrackKey(correctTrack)]);
    const pool = getFilteredPool().filter((t) => t.id !== correctTrack.id);

    let orderedCandidates;
    if (state.category === "lz") {
      const sameAlbum = shuffle(
        LZ_TRACKS.filter((t) => t.id !== correctTrack.id && t.album === correctTrack.album)
      );
      orderedCandidates = [...sameAlbum, ...shuffle(pool)];
    } else {
      const getPrimaryArtist = (t) => (t.artist || "").split(",")[0].trim().toLowerCase();
      const primary = getPrimaryArtist(correctTrack);
      const sameArtist = primary
        ? shuffle(pool.filter((t) => getPrimaryArtist(t) === primary))
        : [];
      const others = shuffle(pool.filter((t) => !primary || getPrimaryArtist(t) !== primary));
      orderedCandidates = [...sameArtist, ...others];
    }

    const distractors = [];
    for (const t of orderedCandidates) {
      const key = getTrackKey(t);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      distractors.push(t);
      if (distractors.length === 3) break;
    }
    const options = shuffle([correctTrack, ...distractors]);

    el.mcGrid.innerHTML = "";
    options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mc-option";
      btn.dataset.trackId = opt.id;
      const label = opt.artist ? `${opt.title} — ${opt.artist}` : opt.title;
      btn.innerHTML = `<span class="mc-key">${idx + 1}</span><span>${label}</span>`;
      btn.addEventListener("click", () => handleGuess(opt.title, btn, opt.id));
      el.mcGrid.appendChild(btn);
    });
  }

  function handleGuess(guessedTitle, clickedBtn = null, guessedTrackId = null) {
    if (state.answered) return;
    state.answered = true;
    stopRoundTimer();

    const track = state.deck[state.index];
    let isCorrect = false;
    let autocorrected = false;

    if (state.mode === "mc") {
      isCorrect = guessedTrackId ? guessedTrackId === track.id : guessedTitle === track.title;
    } else {
      const verdict = evaluateTypedGuess(guessedTitle, track.title);
      isCorrect = verdict.correct;
      autocorrected = verdict.autocorrected;
    }

    if (isCorrect) {
      state.score += 1;
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    } else {
      state.streak = 0;
    }

    state.results.push({
      track,
      correct: isCorrect,
      userGuess: guessedTitle,
    });

    if (state.mode === "mc") {
      const buttons = el.mcGrid.querySelectorAll(".mc-option");
      buttons.forEach((b) => {
        b.disabled = true;
        if (b.dataset.trackId === track.id) {
          b.classList.add("correct");
        } else if (b === clickedBtn && !isCorrect) {
          b.classList.add("wrong");
        }
      });
    } else {
      el.guessInput.disabled = true;
      el.suggestions.hidden = true;
      el.artistSearchInput.disabled = true;
      el.artistSongsList.hidden = true;
    }

    showReveal(track, isCorrect ? "correct" : "wrong", autocorrected ? guessedTitle : null);
  }

  function handleSkip(isTimeout = false) {
    if (state.answered) return;
    state.answered = true;
    stopRoundTimer();
    state.streak = 0;

    const track = state.deck[state.index];
    state.results.push({
      track,
      correct: false,
      userGuess: isTimeout ? "(Time's Up)" : "(Skipped)",
    });

    if (state.mode === "mc") {
      el.mcGrid.querySelectorAll(".mc-option").forEach((b) => {
        b.disabled = true;
        if (b.dataset.trackId === track.id) b.classList.add("correct");
      });
    } else {
      el.guessInput.disabled = true;
      el.suggestions.hidden = true;
      el.artistSearchInput.disabled = true;
      el.artistSongsList.hidden = true;
    }

    showReveal(track, isTimeout ? "timeout" : "skipped");
  }

  function handleTimeout() {
    handleSkip(true);
  }

  async function ensureRevealArtwork(track) {
    if (track.artwork) return track.artwork;
    if (state.source === "spotify" && state.spotify.player) {
      try {
        const ps = await state.spotify.player.getCurrentState();
        const imgs = ps?.track_window?.current_track?.album?.images;
        if (imgs && imgs.length > 0 && imgs[0].url) {
          track.artwork = imgs[0].url;
          return track.artwork;
        }
      } catch {
        // ignore
      }
    }
    await refreshPreviewUrl(track);
    return track.artwork || "";
  }

  function showReveal(track, status, autocorrectedFrom = null) {
    el.statScore.textContent = String(state.score);
    el.statStreak.textContent = String(state.streak);
    el.btnSkip.hidden = true;

    el.revealBadge.className = "reveal-badge" + (status === "correct" ? "" : ` ${status === "timeout" ? "wrong" : status}`);
    if (status === "correct" && autocorrectedFrom) {
      el.revealBadge.textContent = "CORRECT (AUTOCORRECTED)";
    } else if (status === "timeout") {
      el.revealBadge.textContent = "TIME'S UP";
    } else {
      el.revealBadge.textContent =
        status === "correct" ? "CORRECT" : status === "skipped" ? "REVEALED" : "INCORRECT";
    }

    if (track.artwork) {
      el.revealArt.src = track.artwork;
      el.revealArt.hidden = false;
    } else {
      el.revealArt.removeAttribute("src");
      el.revealArt.hidden = true;
      ensureRevealArtwork(track).then((url) => {
        if (url && state.deck[state.index]?.id === track.id) {
          el.revealArt.src = url;
          el.revealArt.hidden = false;
        }
      });
    }

    el.revealTitle.textContent = track.artist ? `${track.artist} — ${track.title}` : track.title;
    const metaParts = [track.album ? `${track.album}${track.year ? ` (${track.year})` : ""}` : ""];
    if (!track.artist) metaParts.push(`Track ${track.trackNumber}`);
    if (autocorrectedFrom) metaParts.push(`Matched "${autocorrectedFrom}"`);
    el.revealAlbum.textContent = metaParts.filter(Boolean).join(" • ");
    el.btnNext.textContent =
      state.index + 1 >= state.deck.length ? "See Final Score →" : "Next Track →";

    el.revealPanel.hidden = false;
  }

  function showSummary() {
    stopRoundTimer();
    stopAudio();
    showScreen("summary");
    const total = state.results.length || 1;
    const pct = Math.round((state.score / total) * 100);
    el.summaryHeadline.textContent = `You scored ${state.score} / ${total}`;
    el.sumAccuracy.textContent = `${pct}%`;
    el.sumBestStreak.textContent = String(state.bestStreak);
    el.sumTotal.textContent = String(total);

    el.resultsList.innerHTML = "";
    state.results.forEach((res) => {
      const row = document.createElement("div");
      row.className = "result-item" + (res.correct ? "" : " wrong");
      row.innerHTML = `
        <div class="result-item-info">
          <strong>${res.track.artist ? `${res.track.artist} — ${res.track.title}` : res.track.title}</strong>
          <span>${res.track.album}${res.track.year ? ` (${res.track.year})` : ""}${res.correct ? "" : ` • Your guess: ${res.userGuess}`}</span>
        </div>
        <span>${res.correct ? "✓" : "✕"}</span>
      `;
      el.resultsList.appendChild(row);
    });
  }

  function startQuiz() {
    const pool = shuffle(getFilteredPool());
    const count = state.length === "all" ? pool.length : Math.min(Number(state.length), pool.length);
    state.deck = pool.slice(0, count);
    state.index = 0;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.results = [];
    showScreen("quiz");
    loadCurrentTrack(true);
  }

  // Audio events
  state.audio.addEventListener("play", () => {
    el.vinylDisc.classList.add("spinning");
    el.playIcon.textContent = "⏸";
    el.playLabel.textContent = "Pause";
  });

  state.audio.addEventListener("pause", () => {
    el.vinylDisc.classList.remove("spinning");
    el.playIcon.textContent = "▶";
    el.playLabel.textContent = "Play Clip";
  });

  state.audio.addEventListener("loadedmetadata", () => {
    const clipLimit = getEffectiveClipLimit();
    el.timeTotal.textContent = formatTime(clipLimit > 0 ? clipLimit : state.audio.duration || 30);
    if (state.randomStart && !state.hasAppliedRandomOffset && state.audio.duration > 18) {
      state.hasAppliedRandomOffset = true;
      const maxOffset = clipLimit > 0 ? Math.max(1, Math.floor((state.audio.duration || 30) - clipLimit)) : 14;
      const offset = Math.floor(secureRandFloat() * Math.min(14, maxOffset)) + (maxOffset > 2 ? 2 : 0);
      state.clipStartSec = offset;
      state.audio.currentTime = offset;
    }
  });

  state.audio.addEventListener("timeupdate", () => {
    const fullDur = state.audio.duration || 30;
    const cur = state.audio.currentTime || 0;
    const clipLimit = getEffectiveClipLimit();
    if (
      clipLimit > 0 &&
      !state.answered &&
      !state.audio.paused &&
      cur >= state.clipStartSec + clipLimit
    ) {
      state.audio.pause();
      state.audio.currentTime = state.clipStartSec;
      el.audioStatus.textContent =
        clipLimit === 1
          ? "1-second snippet played — name that tune!"
          : `${clipLimit}-second clip finished — submit your guess!`;
      return;
    }
    const displayDur = clipLimit > 0 && !state.answered ? clipLimit : fullDur;
    const displayCur = clipLimit > 0 && !state.answered ? Math.max(0, cur - state.clipStartSec) : cur;
    el.timeTotal.textContent = formatTime(displayDur);
    el.timeCurrent.textContent = formatTime(displayCur);
    el.progressFill.style.width = `${Math.min(100, (displayCur / displayDur) * 100)}%`;
  });

  state.audio.addEventListener("error", async () => {
    const track = state.deck[state.index];
    if (!track || track._refreshed) return;
    track._refreshed = true;
    const freshUrl = await refreshPreviewUrl(track);
    if (freshUrl) {
      state.audio.src = freshUrl;
      state.audio.play().catch(() => {});
    } else {
      el.audioStatus.textContent = "Audio preview unavailable for this track.";
    }
  });

  // Setup UI listeners
  el.categoryGroup.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn[data-cat]");
    if (!btn) return;
    state.category = btn.dataset.cat;
    el.categoryGroup.querySelectorAll(".seg-btn[data-cat]").forEach((b) =>
      b.classList.toggle("active", b === btn)
    );
    updatePoolInfo();
  });

  el.sourceSelect.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.source = btn.dataset.source;
    el.sourceSelect.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
    el.spotifyBox.hidden = state.source !== "spotify";
    if (state.source === "spotify" && state.spotify.accessToken) {
      initSpotifyPlayer();
    }
    updateSpotifyUI();
    updatePoolInfo();
  });

  el.btnSpotifyConnect.addEventListener("click", startSpotifyAuth);
  el.btnSpotifyDisconnect.addEventListener("click", disconnectSpotify);

  el.modeSelect.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.mode = btn.dataset.mode;
    el.modeSelect.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
    el.fuzzyWrap.hidden = state.mode !== "type";
    el.autocompleteWrap.hidden = state.mode !== "type";
    updatePoolInfo();
  });

  el.lengthSelect.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.length = btn.dataset.len;
    el.lengthSelect.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
  });

  el.timerSelect.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.timerSeconds = Number(btn.dataset.timer);
    el.timerSelect.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
  });

  el.clipSelect.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.clipLimitSeconds = Number(btn.dataset.clip);
    el.clipSelect.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
  });

  el.optFuzzy.addEventListener("change", () => {
    state.fuzzyMatch = el.optFuzzy.checked;
  });

  el.optAutocomplete.addEventListener("change", () => {
    state.autocomplete = el.optAutocomplete.checked;
  });

  el.optRandomStart.addEventListener("change", () => {
    state.randomStart = el.optRandomStart.checked;
  });

  el.btnSelectAll.addEventListener("click", () => {
    state.selectedAlbums = new Set(ALBUM_ORDER);
    renderAlbumChips();
    updatePoolInfo();
  });

  el.btnClearAll.addEventListener("click", () => {
    state.selectedAlbums.clear();
    renderAlbumChips();
    updatePoolInfo();
  });

  el.btnStart.addEventListener("click", startQuiz);

  // Quiz UI listeners
  el.btnPlay.addEventListener("click", async () => {
    if (state.timerSeconds && !state.timerInterval && !state.answered) {
      startRoundTimer();
    }
    if (state.source === "spotify") {
      if (state.spotify.player) {
        if (getEffectiveClipLimit() > 0) {
          const ps = await state.spotify.player.getCurrentState();
          if (ps && ps.paused) {
            await state.spotify.player.seek(state.clipStartSec * 1000).catch(() => {});
          }
        }
        await state.spotify.player.togglePlay().catch(() => {});
      }
      return;
    }
    if (state.audio.paused) {
      if (getEffectiveClipLimit() > 0) {
        state.audio.currentTime = state.clipStartSec;
      }
      state.audio.play().catch(() => {});
    } else {
      state.audio.pause();
    }
  });

  el.btnReplay.addEventListener("click", async () => {
    if (state.source === "spotify") {
      if (state.spotify.player) {
        await state.spotify.player.seek(state.clipStartSec * 1000).catch(() => {});
        await state.spotify.player.resume().catch(() => {});
      }
      return;
    }
    state.audio.currentTime = state.clipStartSec;
    state.audio.play().catch(() => {});
  });

  el.volumeSlider.addEventListener("input", () => {
    const vol = Number(el.volumeSlider.value);
    state.audio.volume = vol;
    if (state.spotify.player) {
      state.spotify.player.setVolume(vol).catch(() => {});
    }
  });

  el.progressBar.addEventListener("click", async (e) => {
    const rect = el.progressBar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (state.source === "spotify" && state.spotify.player) {
      const ps = await state.spotify.player.getCurrentState();
      if (ps && ps.duration) {
        await state.spotify.player.seek(Math.floor(ratio * ps.duration)).catch(() => {});
      }
      return;
    }
    state.audio.currentTime = ratio * (state.audio.duration || 30);
  });

  el.typeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = el.guessInput.value.trim();
    if (!val) {
      el.typeHint.classList.add("warn");
      el.typeHint.textContent = "Type a song title first — you must give a response to score points!";
      el.guessInput.focus();
      return;
    }
    handleGuess(val);
  });

  el.guessInput.addEventListener("input", () => {
    if (!state.autocomplete || state.answered) {
      el.suggestions.hidden = true;
      return;
    }
    const q = normTitle(el.guessInput.value);
    if (q.length < 2) {
      el.suggestions.hidden = true;
      return;
    }
    const matches = getCategoryTracks().filter((t) => normTitle(t.title).includes(q)).slice(0, 7);
    if (matches.length === 0) {
      el.suggestions.hidden = true;
      return;
    }
    el.suggestions.innerHTML = "";
    matches.forEach((m) => {
      const li = document.createElement("li");
      li.textContent = m.artist ? `${m.title} — ${m.artist}` : m.title;
      li.addEventListener("click", () => {
        el.guessInput.value = m.title;
        el.suggestions.hidden = true;
        handleGuess(m.title);
      });
      el.suggestions.appendChild(li);
    });
    el.suggestions.hidden = false;
  });

  el.artistSearchInput.addEventListener("input", () => {
    if (state.answered || state.category === "lz") {
      el.artistSongsList.hidden = true;
      return;
    }
    const q = el.artistSearchInput.value.toLowerCase().trim();
    if (q.length < 2) {
      el.artistSongsList.innerHTML = "";
      el.artistSongsList.hidden = true;
      return;
    }
    const matches = getCategoryTracks().filter((t) =>
      (t.artist || "").toLowerCase().includes(q)
    );
    const seen = new Set();
    const unique = [];
    for (const m of matches) {
      const key = `${(m.artist || "").toLowerCase()}::${normTitle(m.title, true)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(m);
    }
    unique.sort((a, b) => a.title.localeCompare(b.title));

    el.artistSongsList.innerHTML = "";
    if (unique.length === 0) {
      const empty = document.createElement("span");
      empty.className = "artist-song-empty";
      empty.textContent = "No matching artists in this playlist.";
      el.artistSongsList.appendChild(empty);
    } else {
      unique.slice(0, 50).forEach((m) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "artist-song-btn";
        btn.textContent = `${m.title} (${m.artist})`;
        btn.addEventListener("click", () => {
          el.guessInput.value = m.title;
          handleGuess(m.title);
        });
        el.artistSongsList.appendChild(btn);
      });
    }
    el.artistSongsList.hidden = false;
  });

  el.btnNext.addEventListener("click", () => {
    if (state.index + 1 >= state.deck.length) {
      showSummary();
    } else {
      state.index += 1;
      loadCurrentTrack(true);
    }
  });

  el.btnSkip.addEventListener("click", () => handleSkip(false));
  el.btnQuit.addEventListener("click", showSummary);
  el.btnPlayAgain.addEventListener("click", startQuiz);
  el.btnBackSetup.addEventListener("click", () => showScreen("setup"));

  // Keyboard shortcuts (1-4 for Multiple Choice, Enter for Next)
  document.addEventListener("keydown", (e) => {
    if (el.screenQuiz.hidden) return;
    if (state.mode === "mc" && !state.answered && ["1", "2", "3", "4"].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const btn = el.mcGrid.querySelectorAll(".mc-option")[idx];
      if (btn) btn.click();
    } else if (state.answered && e.key === "Enter") {
      e.preventDefault();
      el.btnNext.click();
    }
  });

  // Init
  el.revealArt.addEventListener("error", () => {
    el.revealArt.hidden = true;
  });
  el.spotifyRedirectUri.textContent = getSpotifyRedirectUri();
  if (state.spotify.clientId) {
    el.spotifyClientId.value = state.spotify.clientId;
  }
  handleSpotifyCallback().then(() => {
    if (state.spotify.accessToken && window.Spotify) {
      initSpotifyPlayer();
    }
    updateSpotifyUI();
    renderAlbumChips();
    updatePoolInfo();
  });
})();
