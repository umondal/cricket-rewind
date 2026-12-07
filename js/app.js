(() => {
  "use strict";

  const MOMENTS = [...window.MOMENTS].sort((a, b) => a.date.localeCompare(b.date));
  const PLAYERS = window.PLAYERS;
  const TEAMS = window.TEAMS;
  const app = document.getElementById("app");

  const FORMATS = [
    { key: "All", label: "All formats" },
    { key: "Test", label: "Tests" },
    { key: "ODI", label: "ODIs" },
    { key: "T20I", label: "T20Is" },
    { key: "T20", label: "IPL" },
    { key: "Women", label: "Women's" },
  ];
  const DECADES = ["All", "Before 1950", "1950s", "1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"];
  const EVENTS = [
    { key: "All", label: "All matches" },
    { key: "WC", label: "World Cups & finals" },
    { key: "Other", label: "Beyond World Cups" },
  ];
  const isWorldEvent = (m) => /World Cup|World Twenty20|World Test Championship/i.test(m.tournament);
  const state = { format: "All", decade: "All", event: "All", q: "" };

  // ---------- helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const year = (m) => m.date.slice(0, 4);
  const decadeOf = (m) => `${year(m).slice(0, 3)}0s`;
  // Matches before 1950 share one filter, so the decade chips stay short.
  const eraOf = (m) => (Number(year(m)) < 1950 ? "Before 1950" : decadeOf(m));
  const fmtDate = (d) => new Date(d + "T12:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  const teamName = (code) => TEAMS[code]?.name ?? code;
  const teamColor = (code) => TEAMS[code]?.color ?? "#555";
  const formatLabel = (f) => ({ WODI: "Women's ODI", WTest: "Women's Test", WT20I: "Women's T20I", T20: "IPL T20", T20I: "T20I", ODI: "ODI", Test: "Test" }[f] || f);
  // IPL sides are franchises, not nations.
  const FRANCHISES = new Set(["KKR", "RCB", "PWI", "CSK", "GT", "SRH"]);
  const isNation = (code) => !!TEAMS[code] && !FRANCHISES.has(code);
  // The winner is whichever of the two teams the result says "won" (e.g. "Tied — England won on boundary count").
  const winnerOf = (m) => m.teams.find((t) => new RegExp(`(^|— )${teamName(t)} won`).test(m.result));
  const nationMoments = (code) => MOMENTS.filter((m) => m.teams.includes(code));
  const teamLink = (code) => isNation(code) ? `<a class="team-link" href="#/country/${code}">${esc(teamName(code))}</a>` : esc(teamName(code));
  const initials = (name) => name.split(/[\s.]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("");

  function playerMoments(pid) {
    return MOMENTS.filter((m) => m.potm === pid || m.performances.some((p) => p.player === pid));
  }

  function storage(fn, fallback) {
    try { return fn(); } catch { return fallback; }
  }

  // ---------- images from Wikipedia ----------
  // Fetch the lead image of a Wikipedia article. Results are cached in memory and localStorage.
  const CACHE_KEY = "cricket-rewind-img-v2";
  const memCache = storage(() => JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"), {});
  const inflight = {};

  function saveCache() {
    storage(() => localStorage.setItem(CACHE_KEY, JSON.stringify(memCache)));
  }

  const stripTags = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

  // A Wikimedia Commons file ("File:Name.jpg"): returns its URLs plus photographer and licence.
  async function commonsInfo(file) {
    const url = "https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url|size|extmetadata" +
      "&iiextmetadatafilter=Artist|LicenseShortName&iiurlwidth=330&format=json&origin=*&titles=" + encodeURIComponent(file);
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const page = Object.values((await res.json()).query.pages)[0];
    const ii = page?.imageinfo?.[0];
    if (!ii) return null; // file deleted or renamed
    const meta = ii.extmetadata || {};
    return {
      orig: ii.url,
      width: ii.width,
      thumb: ii.thumburl || ii.url,
      page: ii.descriptionurl,
      credit: [stripTags(meta.Artist?.value), stripTags(meta.LicenseShortName?.value)].filter(Boolean).join(" · "),
    };
  }

  async function lookup(title) {
    if (title in memCache) return memCache[title];
    if (inflight[title]) return inflight[title];
    inflight[title] = (async () => {
      if (title.startsWith("File:")) {
        try {
          const info = await commonsInfo(title);
          memCache[title] = info;
          saveCache();
          return info;
        } catch {
          return null;
        }
      }
      try {
        const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`);
        if (!res.ok) throw new Error(res.status);
        const data = await res.json();
        const orig = data.originalimage;
        const thumb = data.thumbnail;
        let info = null;
        // Use only freely licensed Commons photos: skip logos, SVGs and English-Wikipedia-only (fair-use) files.
        if (orig && !/logo|\.svg(\?|$)/i.test(orig.source) && !/\/wikipedia\/en\//.test(orig.source)) {
          info = {
            orig: orig.source,
            width: orig.width,
            thumb: thumb?.source || orig.source,
            page: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
          };
        }
        memCache[title] = info;
        saveCache();
        return info;
      } catch {
        return null; // offline or not found; not cached so it can retry later
      }
    })();
    return inflight[title];
  }

  function sized(info, width) {
    if (!info) return null;
    if (info.width && info.width <= width) return info.orig;
    // Wikimedia thumbnail URLs contain "/NNNpx-"; swap in a standard size.
    return /\/\d+px-/.test(info.thumb) ? info.thumb.replace(/\/\d+px-/, `/${width}px-`) : info.orig;
  }

  async function hydrateImages(root = document) {
    const slots = root.querySelectorAll("[data-wiki]:not([data-done])");
    await Promise.all([...slots].map(async (slot) => {
      slot.dataset.done = "1";
      const titles = slot.dataset.wiki.split("|");
      const width = Number(slot.dataset.w || 500);
      for (const t of titles) {
        const info = await lookup(t);
        const src = sized(info, width);
        if (!src) continue;
        const ok = await new Promise((resolve) => {
          const img = new Image();
          img.alt = slot.dataset.alt || "";
          img.decoding = "async";
          img.onload = () => {
            slot.querySelector(".art")?.remove();
            slot.querySelector("img")?.remove();
            slot.prepend(img);
            img.classList.add("fade-in");
            if (slot.dataset.credit !== undefined) {
              const a = document.createElement("a");
              a.className = "credit";
              a.href = info.page;
              a.target = "_blank";
              a.rel = "noopener";
              a.textContent = info.credit ? `Photo: ${info.credit}` : "Photo: Wikipedia";
              slot.appendChild(a);
            }
            resolve(true);
          };
          img.onerror = () => {
            if (img.src !== info.orig) img.src = info.orig; else resolve(false);
          };
          img.src = src;
        });
        if (ok) return;
      }
    }));
  }

  function art(text, colors) {
    const [a, b] = colors;
    return `<div class="art" style="background:linear-gradient(135deg, ${a}, ${b})"><span>${esc(text)}</span></div>`;
  }

  function momentImage(m, width, { credit = false } = {}) {
    const [t1, t2] = m.teams;
    const main = m.innings.find((i) => i.team === m.teams[0]) || m.innings[0];
    // If no ground or match photo is available, fall back to the star player's photo.
    const star = PLAYERS[m.potm || m.performances[0]?.player]?.wiki;
    // A photo taken at the match itself comes first.
    const gamePhoto = m.photos?.length ? [`File:${m.photos[0].file}`] : [];
    const titles = [...gamePhoto, ...m.wiki, ...(star ? [star] : [])];
    return `<div class="img-slot" data-wiki="${esc(titles.join("|"))}" data-w="${width}" data-alt="${esc(m.venue)}" ${credit ? "data-credit" : ""} style="width:100%;height:100%;position:relative">
      ${art(main.score, [teamColor(t1), teamColor(t2)])}
    </div>`;
  }

  function playerImage(pid, width) {
    const p = PLAYERS[pid];
    if (!p) return "";
    return `<div class="img-slot" data-wiki="${esc(p.wiki)}" data-w="${width}" data-alt="${esc(p.name)}" style="width:100%;height:100%;position:relative">
      ${art(initials(p.name), [teamColor(p.team), "#111"])}
    </div>`;
  }

  // ---------- match photo gallery ----------
  function galleryPanel(m) {
    if (!m.photos?.length) return "";
    return `<section class="panel">
      <h2>From the game</h2>
      <div class="gallery">${m.photos.map((p, i) => `
        <button class="gallery-item" data-photo="${i}" aria-label="Open photo: ${esc(p.caption)}">
          <div class="img-slot" data-wiki="${esc("File:" + p.file)}" data-w="500" data-alt="${esc(p.caption)}" style="width:100%;height:100%;position:relative">
            <div class="art" style="background:var(--surface-2)"></div>
          </div>
        </button>`).join("")}
      </div>
      <p class="gallery-note">Freely licensed photos from Wikimedia Commons. Select a photo to see the photographer and licence.</p>
    </section>`;
  }

  function bindGallery(m) {
    const dialog = document.getElementById("lightbox");
    app.querySelectorAll("[data-photo]").forEach((btn) => btn.addEventListener("click", async () => {
      const p = m.photos[Number(btn.dataset.photo)];
      const info = await lookup("File:" + p.file);
      if (!info) return;
      dialog.querySelector("img").src = sized(info, 1280) || info.orig;
      dialog.querySelector("img").alt = p.caption;
      dialog.querySelector(".lb-caption").textContent = p.caption;
      const a = dialog.querySelector(".lb-credit");
      a.textContent = info.credit ? `Photo: ${info.credit} — view on Wikimedia Commons` : "View on Wikimedia Commons";
      a.href = info.page;
      dialog.showModal();
    }));
  }

  // ---------- views ----------
  function teamRow(inn) {
    return `<div class="row"><span><span class="team-dot" style="background:${teamColor(inn.team)}"></span>${esc(teamName(inn.team))}</span><strong>${esc(inn.score)}</strong></div>`;
  }

  function momentCard(m, ctx) {
    // Show each team's first innings on the card.
    const seen = new Set();
    const rows = m.innings.filter((i) => !i.overs?.includes?.("Super") && !seen.has(i.team) && seen.add(i.team));
    return `<a class="card fade-in" href="#/moment/${m.id}${ctx ? "/" + ctx : ""}">
      <div class="card-media">${momentImage(m, 500)}<span class="badge">${esc(formatLabel(m.format))}</span>${m.photos?.length ? `<span class="badge badge-photos">${m.photos.length} match photo${m.photos.length === 1 ? "" : "s"}</span>` : ""}</div>
      <div class="card-body">
        <div class="card-meta"><span>${fmtDate(m.date)}</span><span>·</span><span>${esc(m.venue.split(",").pop().trim())}</span></div>
        <h3>${esc(m.title)}</h3>
        <p>${esc(m.subtitle)}</p>
        <div class="scoreline">${rows.map(teamRow).join("")}<div class="res">${esc(m.result)}</div></div>
      </div>
    </a>`;
  }

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return MOMENTS.filter((m) => {
      if (state.format === "Women" && !m.format.startsWith("W")) return false;
      if (state.event === "WC" && !isWorldEvent(m)) return false;
      if (state.event === "Other" && isWorldEvent(m)) return false;
      if (!["All", "Women"].includes(state.format) && m.format !== state.format) return false;
      if (state.decade !== "All" && eraOf(m) !== state.decade) return false;
      if (!q) return true;
      const names = [m.potm, ...m.performances.map((p) => p.player)].map((id) => PLAYERS[id]?.name || "");
      const hay = [m.title, m.subtitle, m.tournament, m.venue, m.result, ...m.tags, ...m.teams.map(teamName), ...names].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  // ---------- Top 10 collections ----------
  // Hand-picked lists. The order is our pick, not an official ranking.
  const COLLECTIONS = [
    { key: "wire", title: "Down to the wire", blurb: "Ties, one-run wins and last-ball finishes.",
      ids: ["2005-edgbaston", "1960-brisbane-tie", "2019-headingley", "2019-wc-final", "1986-chennai-tie", "1902-jessop-oval", "1986-miandad-sharjah", "1982-mcg-3-runs", "2015-elliott-six", "2023-wellington-1-run"] },
    { key: "archive", title: "From the archive", blurb: "Before 1970: the Ashes born, Bodyline, Bradman's 99.94 and the first tie.",
      ids: ["1882-ashes-born", "1877-first-test", "1948-bradman-last-innings", "1933-bodyline-adelaide", "1956-laker-19", "1960-brisbane-tie", "1930-bradman-334", "1902-jessop-oval", "1939-timeless-test", "1958-sobers-365"] },
    { key: "giants", title: "Giant-killers", blurb: "Underdogs who beat the favourites.",
      ids: ["1983-wc-final", "1983-zimbabwe-stun-australia", "2003-kenya-sri-lanka", "2007-ireland-pakistan", "2011-obrien-bangalore", "2023-afg-beat-eng", "2024-shamar-gabba", "1954-fazal-oval", "1992-wc-final", "1971-chandra-oval"] },
    { key: "comebacks", title: "Comebacks & chases", blurb: "Matches that were lost until they weren't.",
      ids: ["1981-headingley", "2001-kolkata-281", "1894-sydney-follow-on", "2021-gabba", "2023-maxwell-201", "1948-headingley-404", "1976-india-406", "2008-perth-414", "1999-hobart-chase", "1937-bradman-270"] },
    { key: "innings", title: "Monster innings", blurb: "Triple-hundreds, double-hundreds and records that stood for decades.",
      ids: ["2004-lara-400", "2003-hayden-380", "1994-lara-375", "1958-sobers-365", "1938-hutton-364", "1958-hanif-337", "1930-bradman-334", "2014-rohit-264", "2015-guptill-237", "2018-kerr-232"] },
    { key: "bowling", title: "Bowling spells", blurb: "19 in a match, all ten in an innings, and 7 for 1.",
      ids: ["1956-laker-19", "1999-kumble-10", "2021-ajaz-10", "1993-ambrose-7-1", "2015-broad-815", "1972-massie-lords", "1998-murali-16", "1934-verity-lords", "1882-ashes-born", "1985-hadlee-9-52"] },
    { key: "power", title: "Fastest & fiercest", blurb: "The quickest hundreds and the biggest totals.",
      ids: ["2015-abd-31", "2013-gayle-175", "2024-srh-287", "2018-england-481", "2014-anderson-36", "1996-jayasuriya-48", "1986-richards-56-balls", "2007-six-sixes", "1996-afridi-37", "2022-rawalpindi-506"] },
    { key: "firsts", title: "Firsts & milestones", blurb: "The first Test, the first ODI, first wins and landmark numbers.",
      ids: ["1877-first-test", "1932-india-first-test", "1952-india-first-win", "1952-pakistan-first-win", "1971-first-odi", "1973-womens-world-cup", "1975-wc-final", "1977-boycott-100th", "1987-gavaskar-10000", "1989-tendulkar-sialkot"] },
    { key: "finals", title: "Finals to remember", blurb: "Trophies won on the last day.",
      ids: ["2019-wc-final", "2011-wc-final", "1983-wc-final", "2024-t20wc-final", "2021-wtc-final", "2025-wtc-final", "2022-t20wc-final", "2016-wwt20-final", "2017-wwc-final", "2025-ct-final"] },
    { key: "ashes", title: "Ashes epics", blurb: "England v Australia at its best.",
      ids: ["1882-ashes-born", "2005-edgbaston", "1981-headingley", "1933-bodyline-adelaide", "2019-headingley", "1956-laker-19", "1948-headingley-404", "2023-edgbaston-cummins", "1993-ball-of-the-century", "2015-broad-815"] },
    { key: "women", title: "Women's game", blurb: "From the first World Cup in 1973 to record innings and recent finals.",
      ids: ["2025-womens-wc-final", "1973-womens-world-cup", "2017-wwc-final", "2017-harmanpreet-171", "2020-wt20-final-mcg", "1982-wwc-final", "2016-wwt20-final", "2024-wt20wc-final", "2017-perry-213", "2018-kerr-232"] },
  ].map((c) => ({ ...c, moments: c.ids.map((id) => MOMENTS.find((m) => m.id === id)).filter(Boolean) }));
  const collectionByKey = Object.fromEntries(COLLECTIONS.map((c) => [c.key, c]));

  function rankCard(m, rank, c) {
    return `<a class="rank-card" href="#/moment/${m.id}/${c.key}">
      <div class="rank-media">${momentImage(m, 500)}<span class="rank-num">${rank}</span></div>
      <div class="rank-body">
        <div class="card-meta"><span>${year(m)}</span><span>·</span><span>${esc(m.teams.map(teamName).join(" v "))}</span></div>
        <h3>${esc(m.title)}</h3>
      </div>
    </a>`;
  }

  // ---------- shuffle ----------
  // A shuffled deck of every moment, so "Next random" does not repeat until all have been seen.
  const SHUFFLE_KEY = "cricket-rewind-shuffle";
  function shuffled() {
    const ids = MOMENTS.map((m) => m.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return ids;
  }
  let deck = storage(() => JSON.parse(sessionStorage.getItem(SHUFFLE_KEY)), null);
  if (!deck || !Array.isArray(deck.ids) || deck.ids.length !== MOMENTS.length) deck = { ids: shuffled(), pos: 0 };
  function drawRandom() {
    if (deck.pos >= deck.ids.length) deck = { ids: shuffled(), pos: 0 };
    const id = deck.ids[deck.pos++];
    storage(() => sessionStorage.setItem(SHUFFLE_KEY, JSON.stringify(deck)));
    location.replace(`#/moment/${id}/shuffle`);
  }

  let jumpTo = null; // a collection to scroll to when the home page next renders
  function renderHome() {
    const nationCodes = [...new Set(MOMENTS.flatMap((m) => m.teams).filter(isNation))].sort((a, b) => nationMoments(b).length - nationMoments(a).length);
    const nations = nationCodes.length;
    app.innerHTML = `
      <section class="hero">
        <div>
          <p class="eyebrow">${year(MOMENTS[0])} — ${year(MOMENTS[MOMENTS.length - 1])}</p>
          <h1>Nearly 150 years of cricket&rsquo;s greatest moments</h1>
          <p>From the first Test in 1877 to the 2025 finals. Start with a Top 10, or let the app pick a moment for you.</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#/shuffle"><span aria-hidden="true">🎲</span> Surprise me</a>
            <a class="btn" href="#/quiz"><span aria-hidden="true">❓</span> Play the quiz</a>
            <a class="btn" href="#/all">Browse all ${MOMENTS.length} moments</a>
          </div>
        </div>
        <div class="hero-stats">
          <div class="stat-tile"><div class="v">${MOMENTS.length}</div><div class="l">Moments</div></div>
          <div class="stat-tile"><div class="v">${Object.keys(PLAYERS).length}</div><div class="l">Players</div></div>
          <a class="stat-tile stat-link" href="#/countries"><div class="v">${nations}</div><div class="l">Nations →</div></a>
          <div class="stat-tile"><div class="v">${year(MOMENTS[MOMENTS.length - 1]) - year(MOMENTS[0])}</div><div class="l">Years</div></div>
        </div>
      </section>
      <nav class="collection-jump" aria-label="Collections">${COLLECTIONS.map((c) => `<a class="chip" href="#${"c-" + c.key}" data-jump="${c.key}">${esc(c.title)}</a>`).join("")}</nav>
      ${COLLECTIONS.map((c) => `
        <section class="collection" id="c-${c.key}">
          <div class="collection-head">
            <div>
              <h2>${c.moments.length === 10 ? "Top 10: " : ""}${esc(c.title)}</h2>
              <p>${esc(c.blurb)}</p>
            </div>
            <a class="btn btn-small" href="#/moment/${c.moments[0].id}/${c.key}">Play through →</a>
          </div>
          <div class="rank-row">${c.moments.map((m, i) => rankCard(m, i + 1, c)).join("")}</div>
        </section>`).join("")}
      <section class="collection country-strip">
        <div class="collection-head">
          <div>
            <h2>Browse by country</h2>
            <p>Every nation's moments, wins and players on one page.</p>
          </div>
          <a class="btn btn-small" href="#/countries">All countries →</a>
        </div>
        <div class="country-chips">${nationCodes.map((t) => `<a class="country-chip" href="#/country/${t}"><span class="team-dot" style="background:${teamColor(t)}"></span>${esc(teamName(t))}<small>${nationMoments(t).length}</small></a>`).join("")}</div>
      </section>
      <section class="browse-all">
        <h2>Want the whole lot?</h2>
        <p>Filter all ${MOMENTS.length} moments by format, decade or player.</p>
        <a class="btn btn-primary" href="#/all">Browse all moments</a>
      </section>`;
    // The jump links scroll within the page instead of changing the route.
    app.querySelectorAll("[data-jump]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      document.getElementById("c-" + a.dataset.jump).scrollIntoView({ behavior: "smooth", block: "start" });
    }));
    hydrateImages(app);
    if (jumpTo) { document.getElementById("c-" + jumpTo)?.scrollIntoView({ block: "start" }); jumpTo = null; }
  }

  function renderAll() {
    app.innerHTML = `
      <section class="page-head">
        <h1>All moments</h1>
        <p>Every match in the app, in date order. Filter by format, event or decade, or search for a player.</p>
      </section>
      <div class="filters" role="search">
        <div class="chip-group" aria-label="Format">${FORMATS.map((f) => `<button class="chip" data-format="${f.key}" aria-pressed="${state.format === f.key}">${f.label}</button>`).join("")}</div>
        <span class="sep"></span>
        <div class="chip-group" aria-label="Event">${EVENTS.map((e) => `<button class="chip" data-event="${e.key}" aria-pressed="${state.event === e.key}">${e.label}</button>`).join("")}</div>
        <span class="sep"></span>
        <div class="chip-group" aria-label="Decade">${DECADES.map((d) => `<button class="chip" data-decade="${d}" aria-pressed="${state.decade === d}">${d === "All" ? "All years" : d}</button>`).join("")}</div>
        <input class="search" type="search" placeholder="Search player, team, venue…" value="${esc(state.q)}" aria-label="Search moments" />
      </div>
      <div id="timeline"></div>`;

    app.querySelectorAll("[data-format]").forEach((b) => b.addEventListener("click", () => { state.format = b.dataset.format; renderAll(); }));
    app.querySelectorAll("[data-event]").forEach((b) => b.addEventListener("click", () => { state.event = b.dataset.event; renderAll(); }));
    app.querySelectorAll("[data-decade]").forEach((b) => b.addEventListener("click", () => { state.decade = b.dataset.decade; renderAll(); }));
    const input = app.querySelector(".search");
    input.addEventListener("input", () => { state.q = input.value; renderTimeline(); });
    renderTimeline();
  }

  function renderTimeline() {
    const list = filtered();
    const el = document.getElementById("timeline");
    if (!list.length) {
      el.innerHTML = `<div class="empty"><p>No moments match those filters.</p><button class="chip" id="clear">Clear filters</button></div>`;
      el.querySelector("#clear").addEventListener("click", () => { Object.assign(state, { format: "All", decade: "All", event: "All", q: "" }); renderAll(); });
      return;
    }
    const byYear = {};
    list.forEach((m) => (byYear[year(m)] ||= []).push(m));
    el.innerHTML = `<p class="result-count">Showing ${list.length} of ${MOMENTS.length} moments</p>` +
      Object.entries(byYear).map(([y, ms]) => `
        <section class="year-block">
          <div class="year-label">${y}</div>
          <div class="year-cards">${ms.map(momentCard).join("")}</div>
        </section>`).join("");
    hydrateImages(el);
  }

  // The bar above a moment when you arrive from a Top 10 or from shuffle.
  function trailBar(m, ctx) {
    if (ctx === "shuffle") {
      const seen = Math.min(deck.pos, MOMENTS.length);
      return `<div class="trail">
        <span class="trail-label"><span aria-hidden="true">🎲</span> Shuffle · ${seen} of ${MOMENTS.length} seen</span>
        <a class="btn btn-primary btn-small" href="#/shuffle">Next random →</a>
      </div>`;
    }
    if (ctx?.startsWith("n-") && isNation(ctx.slice(2))) {
      const code = ctx.slice(2), list = nationMoments(code), k = list.findIndex((x) => x.id === m.id);
      if (k < 0) return "";
      const prev = list[k - 1], next = list[k + 1];
      return `<div class="trail">
        <span class="trail-label"><span class="team-dot" style="background:${teamColor(code)}"></span><a href="#/country/${code}">${esc(teamName(code))}</a> · ${k + 1} of ${list.length}</span>
        <span class="trail-steps">
          ${prev ? `<a class="btn btn-small" href="#/moment/${prev.id}/${ctx}" aria-label="Previous ${esc(teamName(code))} moment">← ${year(prev)}</a>` : ""}
          ${next ? `<a class="btn btn-primary btn-small" href="#/moment/${next.id}/${ctx}">${year(next)} →</a>` : `<a class="btn btn-small" href="#/country/${code}">Back to ${esc(teamName(code))}</a>`}
        </span>
      </div>`;
    }
    const c = collectionByKey[ctx];
    if (!c) return "";
    const k = c.moments.findIndex((x) => x.id === m.id);
    if (k < 0) return "";
    const prev = c.moments[k - 1], next = c.moments[k + 1];
    return `<div class="trail">
      <span class="trail-label"><a href="#/" data-home-collection="${c.key}">${esc(c.title)}</a> · No. ${k + 1} of ${c.moments.length}</span>
      <span class="trail-steps">
        ${prev ? `<a class="btn btn-small" href="#/moment/${prev.id}/${c.key}" aria-label="Previous in ${esc(c.title)}">← No. ${k}</a>` : ""}
        ${next ? `<a class="btn btn-primary btn-small" href="#/moment/${next.id}/${c.key}">No. ${k + 2} →</a>` : `<a class="btn btn-small" href="#/">Back to Top 10s</a>`}
      </span>
    </div>`;
  }

  function renderMoment(id, ctx) {
    const i = MOMENTS.findIndex((m) => m.id === id);
    const m = MOMENTS[i];
    if (!m) return renderNotFound();
    const prev = MOMENTS[i - 1], next = MOMENTS[i + 1];
    const perfIds = [...new Set([m.potm, ...m.performances.map((p) => p.player)])].filter((pid) => PLAYERS[pid]);
    const perfLine = (pid) => m.performances.find((p) => p.player === pid)?.line || PLAYERS[pid].bio;
    const inCollection = !!collectionByKey[ctx];
    const nationCtx = ctx?.startsWith("n-") && isNation(ctx.slice(2)) ? ctx.slice(2) : null;
    const back = nationCtx ? [`#/country/${nationCtx}`, teamName(nationCtx)] : inCollection ? ["#/", "Top 10s"] : ["#/all", "All moments"];

    app.innerHTML = `
      <div class="moment-top">
        <a class="back" href="${back[0]}">← ${esc(back[1])}</a>
        ${ctx === "shuffle" ? "" : `<a class="btn btn-small" href="#/shuffle"><span aria-hidden="true">🎲</span> Random moment</a>`}
      </div>
      ${trailBar(m, ctx)}
      <article class="fade-in">
        <div class="detail-hero">
          ${momentImage(m, 1280, { credit: true })}
          <div class="overlay">
            <p class="eyebrow" style="color:#9ff0c6">${esc(m.tournament)} · ${fmtDate(m.date)}</p>
            <h1>${esc(m.title)}</h1>
            <div class="sub">${esc(m.subtitle)}</div>
          </div>
        </div>

        <div class="detail-grid">
          <div>
            <section class="panel story">
              <h2>The story</h2>
              ${m.story.split("\n\n").map((p) => `<p>${esc(p)}</p>`).join("")}
              <div class="tags">${m.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
            </section>
            <section class="panel">
              <h2>Key numbers</h2>
              <div class="stat-grid">${m.stats.map((s) => `<div class="stat-tile"><div class="v">${esc(s.value)}</div><div class="l">${esc(s.label)}</div></div>`).join("")}</div>
            </section>
            ${galleryPanel(m)}
          </div>
          <aside>
            <section class="panel">
              <h2>Scorecard</h2>
              <table class="scorecard">
                <thead><tr><th>Team</th><th>Score</th><th>Overs</th></tr></thead>
                <tbody>${m.innings.map((inn) => `
                  <tr>
                    <td><span class="team-dot" style="background:${teamColor(inn.team)}"></span>${teamLink(inn.team)}${inn.note ? ` <span class="note">(${esc(inn.note)})</span>` : ""}</td>
                    <td class="num">${esc(inn.score)}</td>
                    <td>${esc(inn.overs || "—")}</td>
                  </tr>`).join("")}</tbody>
              </table>
              <div class="result-banner">${esc(m.result)}</div>
              <dl class="facts" style="margin-top:16px">
                <dt>Teams</dt><dd>${m.teams.map(teamLink).join(" v ")}</dd>
                <dt>Format</dt><dd>${esc(formatLabel(m.format))}</dd>
                <dt>Venue</dt><dd>${esc(m.venue)}</dd>
                <dt>Date</dt><dd>${fmtDate(m.date)}</dd>
                <dt>Player of the match</dt><dd>${PLAYERS[m.potm] ? `<a href="#/player/${m.potm}">${esc(PLAYERS[m.potm].name)}</a>` : esc(m.potmName || "—")}</dd>
              </dl>
            </section>
            <section class="panel">
              <h2>Player highlights</h2>
              ${perfIds.map((pid) => `
                <a class="perf" href="#/player/${pid}">
                  <div class="avatar">${playerImage(pid, 250)}</div>
                  <div>
                    <div class="perf-name">${esc(PLAYERS[pid].name)}${pid === m.potm ? '<span class="potm">POTM</span>' : ""}</div>
                    <div class="perf-line">${esc(perfLine(pid))}</div>
                  </div>
                </a>`).join("")}
            </section>
          </aside>
        </div>

        <nav class="pager">
          ${prev ? `<a href="#/moment/${prev.id}"><small>← ${year(prev)}</small>${esc(prev.title)}</a>` : "<span></span>"}
          ${next ? `<a class="next" href="#/moment/${next.id}"><small>${year(next)} →</small>${esc(next.title)}</a>` : ""}
        </nav>
      </article>`;
    // Show the shuffle or collection bar again at the bottom, so you can carry on without scrolling up.
    const bar = app.querySelector(".trail");
    if (bar) app.querySelector(".pager").before(Object.assign(bar.cloneNode(true), { className: "trail trail-bottom" }));
    app.querySelectorAll("[data-home-collection]").forEach((a) => a.addEventListener("click", () => { jumpTo = a.dataset.homeCollection; }));
    bindGallery(m);
    hydrateImages(app);
  }

  function renderPlayers() {
    const ids = Object.keys(PLAYERS).sort((a, b) => playerMoments(b).length - playerMoments(a).length || PLAYERS[a].name.localeCompare(PLAYERS[b].name));
    app.innerHTML = `
      <section class="page-head">
        <p class="eyebrow">The players</p>
        <h1>Who made the moments</h1>
        <p>${ids.length} players from ${new Set(ids.map((id) => PLAYERS[id].team)).size} nations. Open a profile for headline career numbers and every highlight they feature in.</p>
      </section>
      <div class="player-grid">
        ${ids.map((id) => {
          const p = PLAYERS[id];
          const n = playerMoments(id).length;
          return `<a class="player-card fade-in" href="#/player/${id}">
            <div class="ph">${playerImage(id, 500)}</div>
            <div class="pb">
              <h3>${esc(p.name)}</h3>
              <div class="pm"><span class="team-dot" style="background:${teamColor(p.team)}"></span>${esc(teamName(p.team))} · ${esc(p.role)}</div>
              <div class="count">${n} highlight${n === 1 ? "" : "s"}</div>
            </div>
          </a>`;
        }).join("")}
      </div>`;
    hydrateImages(app);
  }

  function renderPlayer(id) {
    const p = PLAYERS[id];
    if (!p) return renderNotFound();
    const ms = playerMoments(id);
    app.innerHTML = `
      <a class="back" href="#/players">← All players</a>
      <section class="player-hero fade-in">
        <div class="player-photo">${playerImage(id, 500)}</div>
        <div>
          <p class="eyebrow">${esc(teamName(p.team))} · ${esc(p.span)}</p>
          <h1>${esc(p.name)}</h1>
          <div class="meta">${esc(p.role)}</div>
          <p class="bio">${esc(p.bio)}</p>
          <div class="stat-grid">${p.career.map((s) => `<div class="stat-tile"><div class="v">${esc(s.value)}</div><div class="l">${esc(s.label)}</div></div>`).join("")}</div>
        </div>
      </section>
      <h2 class="section-title">Highlights (${ms.length})</h2>
      ${ms.map((m) => {
        const line = m.performances.find((x) => x.player === id)?.line;
        return `<div class="panel" style="margin-bottom:16px">
          <div class="card-meta"><span>${fmtDate(m.date)}</span><span>·</span><span>${esc(m.tournament)}</span>${m.potm === id ? '<span class="potm">Player of the match</span>' : ""}</div>
          <h3 style="font-family:var(--serif);font-size:1.3rem;margin:6px 0"><a href="#/moment/${m.id}" style="text-decoration:none">${esc(m.title)} →</a></h3>
          ${line ? `<p style="margin:0 0 8px">${esc(line)}</p>` : ""}
          <div class="card-meta"><strong style="color:var(--accent)">${esc(m.result)}</strong></div>
        </div>`;
      }).join("")}`;
    hydrateImages(app);
  }

  // ---------- countries ----------
  function nationSummary(code) {
    const ms = nationMoments(code);
    const wins = ms.filter((m) => winnerOf(m) === code).length;
    const losses = ms.filter((m) => winnerOf(m) && winnerOf(m) !== code).length;
    const players = Object.keys(PLAYERS).filter((id) => PLAYERS[id].team === code);
    return { ms, wins, losses, other: ms.length - wins - losses, players, women: ms.filter((m) => m.format.startsWith("W")).length };
  }

  // A country's cover moment: its highest-placed Top 10 win, else its latest win, else its latest moment.
  function coverMoment(code, ms) {
    for (const c of COLLECTIONS) { const hit = c.moments.find((m) => winnerOf(m) === code); if (hit) return hit; }
    return [...ms].reverse().find((m) => winnerOf(m) === code) || ms[ms.length - 1];
  }

  function renderCountries() {
    const codes = Object.keys(TEAMS).filter((t) => isNation(t) && nationMoments(t).length).sort((a, b) => nationMoments(b).length - nationMoments(a).length || teamName(a).localeCompare(teamName(b)));
    app.innerHTML = `
      <section class="page-head">
        <p class="eyebrow">Countries</p>
        <h1>Moments by country</h1>
        <p>${codes.length} nations, from the first Test sides to the associates behind the upsets. Pick one to see its moments in order, its record in the collection and its players.</p>
      </section>
      <div class="country-grid">
        ${codes.map((code) => {
          const s = nationSummary(code);
          const first = year(s.ms[0]), last = year(s.ms[s.ms.length - 1]);
          return `<a class="country-card fade-in" href="#/country/${code}" style="--team:${teamColor(code)}">
            <div class="cc-media">${momentImage(coverMoment(code, s.ms), 500)}</div>
            <div class="cc-body">
              <h3><span class="team-dot" style="background:${teamColor(code)}"></span>${esc(teamName(code))}</h3>
              <div class="cc-meta">${s.ms.length} moment${s.ms.length === 1 ? "" : "s"} · ${first}${first !== last ? `–${last}` : ""}</div>
              <div class="cc-record"><span><b>${s.wins}</b> won</span><span><b>${s.losses}</b> lost</span><span><b>${s.other}</b> other</span></div>
            </div>
          </a>`;
        }).join("")}
      </div>`;
    hydrateImages(app);
  }

  const countryState = { code: null, show: "all" };
  function renderCountry(code) {
    if (!isNation(code) || !nationMoments(code).length) return renderNotFound();
    if (countryState.code !== code) Object.assign(countryState, { code, show: "all" });
    const s = nationSummary(code);
    const ctx = "n-" + code;
    const finalsWon = s.ms.filter((m) => /final/i.test(m.tournament) && !/semi|quarter/i.test(m.tournament) && winnerOf(m) === code).length;
    const opp = {};
    s.ms.forEach((m) => m.teams.filter((t) => t !== code && isNation(t)).forEach((t) => (opp[t] = (opp[t] || 0) + 1)));
    const opponents = Object.entries(opp).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const players = s.players.sort((a, b) => playerMoments(b).length - playerMoments(a).length || PLAYERS[a].name.localeCompare(PLAYERS[b].name));
    const FILTERS = [
      { key: "all", label: "All", test: () => true },
      { key: "won", label: "Wins", test: (m) => winnerOf(m) === code },
      { key: "men", label: "Men", test: (m) => !m.format.startsWith("W") },
      { key: "women", label: "Women", test: (m) => m.format.startsWith("W") },
      { key: "test", label: "Tests", test: (m) => /Test/.test(m.format) },
      { key: "white", label: "ODIs & T20s", test: (m) => !/Test/.test(m.format) },
    ].filter((f) => f.key === "all" || s.ms.some(f.test));
    if (!FILTERS.some((f) => f.key === countryState.show)) countryState.show = "all";
    const list = s.ms.filter(FILTERS.find((f) => f.key === countryState.show).test);
    const byEra = {};
    list.forEach((m) => (byEra[eraOf(m)] ||= []).push(m));
    const cover = coverMoment(code, s.ms);
    const first = year(s.ms[0]), last = year(s.ms[s.ms.length - 1]);

    app.innerHTML = `
      <a class="back" href="#/countries">← All countries</a>
      <section class="country-hero fade-in" style="--team:${teamColor(code)}">
        <div class="country-hero-media">${momentImage(cover, 1280)}</div>
        <div class="country-hero-text">
          <p class="eyebrow">Country · ${first}${first !== last ? `–${last}` : ""}</p>
          <h1>${esc(teamName(code))}</h1>
          <p>${s.ms.length} moment${s.ms.length === 1 ? "" : "s"} in the collection. Pictured: <a href="#/moment/${cover.id}/${ctx}">${esc(cover.title)}</a>.</p>
          <div class="hero-actions"><a class="btn btn-primary" href="#/moment/${s.ms[0].id}/${ctx}">Play through in order →</a></div>
        </div>
      </section>
      <div class="stat-grid country-stats">
        <div class="stat-tile"><div class="v">${s.ms.length}</div><div class="l">Moments</div></div>
        <div class="stat-tile"><div class="v">${s.wins}</div><div class="l">Won</div></div>
        <div class="stat-tile"><div class="v">${s.losses}</div><div class="l">Lost</div></div>
        <div class="stat-tile"><div class="v">${s.other}</div><div class="l">Drawn, tied or no result</div></div>
        <div class="stat-tile"><div class="v">${finalsWon}</div><div class="l">Finals won</div></div>
        <div class="stat-tile"><div class="v">${s.women}</div><div class="l">Women's moments</div></div>
      </div>
      <div class="country-layout">
        <div>
          ${FILTERS.length > 1 ? `<div class="filters"><div class="chip-group" aria-label="Show">${FILTERS.map((f) => `<button class="chip" data-show="${f.key}" aria-pressed="${countryState.show === f.key}">${f.label}</button>`).join("")}</div></div>` : ""}
          <p class="result-count">Showing ${list.length} of ${s.ms.length} moments</p>
          ${Object.entries(byEra).map(([era, ms]) => `
            <section class="year-block">
              <div class="year-label">${era}</div>
              <div class="year-cards">${ms.map((m) => momentCard(m, ctx)).join("")}</div>
            </section>`).join("")}
        </div>
        <aside>
          ${players.length ? `<section class="panel">
            <h2>Players (${players.length})</h2>
            <div class="country-players">${players.map((id) => {
              const n = playerMoments(id).length;
              return `<a class="perf" href="#/player/${id}">
                <div class="avatar">${playerImage(id, 250)}</div>
                <div><div class="perf-name">${esc(PLAYERS[id].name)}</div><div class="perf-line">${esc(PLAYERS[id].role)} · ${n} highlight${n === 1 ? "" : "s"}</div></div>
              </a>`;
            }).join("")}</div>
          </section>` : ""}
          ${opponents.length ? `<section class="panel"><h2>Most-met opponents</h2>${bars(opponents.map(([t, n]) => [teamName(t), n, teamColor(t)]))}</section>` : ""}
        </aside>
      </div>`;
    app.querySelectorAll("[data-show]").forEach((b) => b.addEventListener("click", () => { countryState.show = b.dataset.show; renderCountry(code); }));
    hydrateImages(app);
  }

  // Curated records drawn from the moments above.
  const TOP_INNINGS = [
    { v: "400*", who: "lara", m: "2004-lara-400", c: "Highest Test score" },
    { v: "380", who: "hayden", m: "2003-hayden-380", c: "Test record for six months" },
    { v: "333 & 123", who: "gooch", m: "1990-gooch-333", c: "456 runs in one Lord's Test" },
    { v: "374", who: "jayawardene", m: "2006-624-stand", c: "In a 624-run stand" },
    { v: "319", who: "sehwag", m: "2008-sehwag-319", c: "Fastest Test triple-hundred" },
    { v: "303*", who: "karun", m: "2016-karun-303", c: "His first Test hundred" },
    { v: "317", who: "brook", m: "2024-multan-823", c: "In England's 823/7d" },
    { v: "375", who: "lara", m: "1994-lara-375", c: "Broke Sobers' 365*" },
    { v: "365*", who: "sobers", m: "1958-sobers-365", c: "His first Test hundred" },
    { v: "364", who: "hutton", m: "1938-hutton-364", c: "In England's 903/7d" },
    { v: "337", who: "hanif", m: "1958-hanif-337", c: "970 minutes, following on" },
    { v: "334", who: "bradman", m: "1930-bradman-334", c: "309 of them in one day" },
    { v: "311", who: "simpson", m: "1964-simpson-311", c: "His first Test hundred" },
    { v: "165", who: "bannerman", m: "1877-first-test", c: "The first Test hundred" },
    { v: "291", who: "richards", m: "1976-holding-oval", c: "The Oval Test" },
    { v: "281", who: "laxman", m: "2001-kolkata-281", c: "Follow-on Test innings" },
    { v: "264", who: "rohit", m: "2014-rohit-264", c: "Highest ODI score" },
    { v: "237*", who: "guptill", m: "2015-guptill-237", c: "Highest World Cup score" },
    { v: "214*", who: "greenidge", m: "1984-greenidge-214", c: "Chasing 342 at Lord's" },
    { v: "185*", who: "atherton", m: "1995-atherton-185", c: "643 minutes to save a Test" },
    { v: "115 & 160", who: "hughes", m: "2009-hughes-twin-tons", c: "Twin hundreds at 20" },
    { v: "210", who: "jones", m: "1986-chennai-tie", c: "Tied Test, in the heat" },
    { v: "201*", who: "maxwell", m: "2023-maxwell-201", c: "First ODI 200 in a chase" },
    { v: "241*", who: "tendulkar", m: "2004-sachin-241", c: "No cover-drives, Sydney" },
    { v: "233 & 72*", who: "dravid", m: "2003-dravid-adelaide", c: "Won in Adelaide" },
    { v: "269 & 161", who: "gill", m: "2025-gill-edgbaston", c: "430 runs in one Test" },
    { v: "232*", who: "kerr", m: "2018-kerr-232", c: "Women's ODI record, aged 17" },
    { v: "213*", who: "perry", m: "2017-perry-213", c: "First day-night women's Test" },
    { v: "210", who: "ishan", m: "2022-ishan-210", c: "Fastest ODI 200 (126 balls)" },
    { v: "194", who: "anwar", m: "1997-anwar-194", c: "ODI record for 13 years" },
    { v: "189*", who: "richards", m: "1984-viv-189", c: "From 166/9" },
    { v: "183*", who: "dhoni", m: "2005-dhoni-183", c: "Chasing 299" },
    { v: "200*", who: "tendulkar", m: "2010-first-200", c: "First ODI double-hundred" },
    { v: "175*", who: "kapil", m: "1983-kapil-175", c: "From 17/5" },
    { v: "175", who: "gibbs", m: "2006-438", c: "438 chase" },
    { v: "171*", who: "harmanpreet", m: "2017-harmanpreet-171", c: "Women's WC semi-final" },
    { v: "149", who: "abd", m: "2015-abd-31", c: "Off 44 balls" },
  ];
  const BEST_BOWLING = [
    { v: "800", who: "murali", m: "2010-murali-800", c: "Test wickets, reached with his last ball" },
    { v: "10/74", who: "kumble", m: "1999-kumble-10", c: "All ten in an innings" },
    { v: "10/119", who: "ajaz", m: "2021-ajaz-10", c: "All ten, in his birthplace" },
    { v: "19/90", who: "laker", m: "1956-laker-19", c: "Test match record" },
    { v: "16/137", who: "massie", m: "1972-massie-lords", c: "Match figures on debut" },
    { v: "15/104", who: "verity", m: "1934-verity-lords", c: "14 of them in one day" },
    { v: "9/52", who: "hadlee", m: "1985-hadlee-9-52", c: "15 wickets in the match" },
    { v: "14/90", who: "spofforth", m: "1882-ashes-born", c: "The Test that made the Ashes" },
    { v: "6/14", who: "gilmour", m: "1975-gilmour-semi", c: "World Cup semi-final" },
    { v: "16/220", who: "murali", m: "1998-murali-16", c: "Match figures at The Oval" },
    { v: "16/136", who: "hirwani", m: "1988-hirwani-16", c: "Match figures on debut" },
    { v: "9/57", who: "malcolm", m: "1994-malcolm-957", c: "South Africa all out 175" },
    { v: "6/13", who: "mendis", m: "2008-mendis-asia-cup", c: "Asia Cup final" },
    { v: "7/40", who: "johnson", m: "2013-johnson-adelaide", c: "Adelaide Ashes Test" },
    { v: "6/46", who: "shrubsole", m: "2017-wwc-final", c: "Women's World Cup final" },
    { v: "5-3-8-5", who: "hazlewood", m: "2020-adelaide-36", c: "India 36/9" },
    { v: "7/68", who: "shamar", m: "2024-shamar-gabba", c: "With a broken toe" },
    { v: "6/38", who: "chandrasekhar", m: "1971-chandra-oval", c: "India's first win in England" },
    { v: "8/15", who: "broad", m: "2015-broad-815", c: "Australia all out for 60" },
    { v: "7 for 1", who: "ambrose", m: "1993-ambrose-7-1", c: "In a 32-ball spell" },
    { v: "14/149", who: "holding", m: "1976-holding-oval", c: "Match figures" },
    { v: "8/43", who: "willis", m: "1981-headingley", c: "Headingley" },
    { v: "161.3 km/h", who: "shoaib", m: "2003-shoaib-100mph", c: "Fastest recorded ball" },
  ];
  const FASTEST = [
    { v: "12 balls", who: "yuvraj", m: "2007-six-sixes", c: "T20I fifty" },
    { v: "30 balls", who: "gayle", m: "2013-gayle-175", c: "T20 hundred, in a 175*" },
    { v: "36 balls", who: "anderson", m: "2014-anderson-36", c: "ODI hundred, 2014" },
    { v: "48 balls", who: "jayasuriya", m: "1996-jayasuriya-48", c: "ODI hundred, 1996" },
    { v: "50 balls", who: "kobrien", m: "2011-obrien-bangalore", c: "World Cup hundred, 2011" },
    { v: "41 balls", who: "head", m: "2024-srh-287", c: "IPL 102, in a total of 287/3" },
    { v: "92 balls", who: "hales", m: "2018-england-481", c: "147 in England's 481/6" },
    { v: "54 balls", who: "mccullum", m: "2016-mccullum-54", c: "Fastest Test hundred" },
    { v: "56 balls", who: "richards", m: "1986-richards-56-balls", c: "Test hundred, 1986" },
    { v: "77 minutes", who: "jessop", m: "1902-jessop-oval", c: "104 to set up a 1-wicket win" },
    { v: "37 balls", who: "afridi", m: "1996-afridi-37", c: "ODI hundred, first innings" },
    { v: "6 × 6", who: "gibbs", m: "2007-gibbs-six-sixes", c: "First international six sixes" },
    { v: "16 balls", who: "abd", m: "2015-abd-31", c: "ODI fifty" },
    { v: "31 balls", who: "abd", m: "2015-abd-31", c: "ODI hundred" },
    { v: "4 in a row", who: "brathwaite", m: "2016-wt20-final", c: "Sixes to win a final" },
  ];

  function bars(entries) {
    const max = Math.max(...entries.map(([, n]) => n));
    return `<div class="bars">${entries.map(([label, n, color]) => `
      <div class="bar-row"><span>${esc(label)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${(n / max) * 100}%;${color ? `background:${color}` : ""}"></div></div>
        <span class="n">${n}</span></div>`).join("")}</div>`;
  }

  function recList(items) {
    return `<ul class="rec-list">${items.map((r) => `
      <li><div><a href="#/moment/${r.m}"><strong>${esc(PLAYERS[r.who].name)}</strong></a><small>${esc(r.c)} · ${year(MOMENTS.find((x) => x.id === r.m))}</small></div><span class="v">${esc(r.v)}</span></li>`).join("")}</ul>`;
  }

  function renderRecords() {
    const count = (fn) => MOMENTS.reduce((acc, m) => { [].concat(fn(m)).forEach((k) => (acc[k] = (acc[k] || 0) + 1)); return acc; }, {});
    const byDecade = count(eraOf);
    const byFormat = count((m) => formatLabel(m.format));
    const byTeam = Object.entries(count((m) => m.teams)).sort((a, b) => b[1] - a[1]);
    const finals = MOMENTS.filter((m) => /final/i.test(m.tournament) && !/semi|quarter/i.test(m.tournament));
    const finalWins = count((m) => (finals.includes(m) && winnerOf(m)) || []);
    const topPlayers = Object.keys(PLAYERS).map((id) => [PLAYERS[id].name, playerMoments(id).length, teamColor(PLAYERS[id].team)]).sort((a, b) => b[1] - a[1]).slice(0, 8);

    app.innerHTML = `
      <section class="page-head">
        <p class="eyebrow">By the numbers</p>
        <h1>The collection, counted</h1>
        <p>Where the ${MOMENTS.length} moments come from, who keeps turning up, and the standout figures among them.</p>
      </section>
      <div class="records-grid fade-in">
        <section class="panel"><h2>Biggest innings</h2>${recList(TOP_INNINGS)}</section>
        <section class="panel"><h2>Bowling</h2>${recList(BEST_BOWLING)}</section>
        <section class="panel"><h2>Fastest &amp; most explosive</h2>${recList(FASTEST)}
          <h2 style="margin-top:24px">Finals in the collection</h2>
          <p style="margin:0 0 12px;color:var(--muted)">${finals.length} of the ${MOMENTS.length} moments are finals. Winners:</p>
          ${bars(Object.entries(finalWins).sort((a, b) => b[1] - a[1]).map(([t, n]) => [teamName(t), n, teamColor(t)]))}
        </section>
        <section class="panel"><h2>Moments by decade</h2>${bars(DECADES.slice(1).map((d) => [d, byDecade[d] || 0]))}
          <h2 style="margin-top:24px">By format</h2>${bars(Object.entries(byFormat).sort((a, b) => b[1] - a[1]))}
        </section>
        <section class="panel"><h2>Teams involved</h2>${bars(byTeam.map(([t, n]) => [teamName(t), n, teamColor(t)]))}</section>
        <section class="panel"><h2>Most highlights per player</h2>${bars(topPlayers)}</section>
      </div>`;
  }

  function renderNotFound() {
    app.innerHTML = `<div class="empty"><h1 style="font-family:var(--serif)">Out of bounds</h1><p>That page doesn't exist.</p><a class="chip" href="#/">Back to moments</a></div>`;
  }

  // ---------- quiz ----------
  const QUIZ_LEN = 10;
  const BEST_KEY = "cricket-rewind-quiz-best";
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const mix = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const sameMatchName = (a, b) => a.title.toLowerCase() === b.title.toLowerCase();

  // Three wrong moments for a "which match?" question. Same format first, so the answer is not obvious.
  function decoyMoments(m) {
    const others = mix(MOMENTS.filter((x) => x.id !== m.id && !sameMatchName(x, m)));
    const same = others.filter((x) => x.format === m.format);
    return [...new Set([...same, ...others])].slice(0, 3);
  }

  // Hide a player's name (and its parts) in a line of text.
  function maskName(text, name) {
    const parts = [name, ...name.split(/\s+/).filter((w) => w.length > 2 && !/^(de|van|ul|al)$/i.test(w))];
    return parts.reduce((t, p) => t.replace(new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "___"), text);
  }

  // Players who appear in women's matches.
  const WOMEN_PLAYERS = new Set(MOMENTS.filter((m) => m.format.startsWith("W")).flatMap((m) => [m.potm, ...m.performances.map((p) => p.player)]));

  const QUESTION_TYPES = {
    photo: {
      ok: (m) => m.photos?.length,
      make(m) {
        const photo = pick(m.photos);
        return {
          prompt: "Which match was this photo taken at?",
          body: `<div class="quiz-photo"><div class="img-slot" data-wiki="${esc("File:" + photo.file)}" data-w="800" data-alt="Mystery match photo" data-credit style="width:100%;height:100%;position:relative"><div class="art" style="background:var(--surface-2)"></div></div></div>`,
          options: [m, ...decoyMoments(m)].map((x) => ({ label: x.title, sub: "", correct: x === m })),
          reveal: photo.caption,
        };
      },
    },
    perf: {
      // Not for women's matches yet: there are too few women players in the data for three wrong answers.
      ok: (m) => !m.format.startsWith("W") && m.performances.some((p) => PLAYERS[p.player]),
      make(m) {
        const perf = pick(m.performances.filter((p) => PLAYERS[p.player]));
        const star = PLAYERS[perf.player];
        const inMatch = new Set([m.potm, ...m.performances.map((p) => p.player)]);
        // Wrong answers come from the same game (men's or women's), so the answer is not obvious.
        const pool = Object.entries(PLAYERS).filter(([id]) => !inMatch.has(id) && WOMEN_PLAYERS.has(id) === m.format.startsWith("W"));
        const sameSide = mix(pool.filter(([, p]) => m.teams.includes(p.team)));
        const decoys = [...new Set([...sameSide, ...mix(pool)])].slice(0, 3).map(([, p]) => p);
        return {
          prompt: "Whose performance was this?",
          body: `<blockquote class="quiz-quote">“${esc(maskName(perf.line, star.name))}”</blockquote>
            <p class="quiz-context">${esc(m.tournament)} · ${year(m)} · ${esc(m.teams.map(teamName).join(" v "))}</p>`,
          options: [star, ...decoys].map((p) => ({ label: p.name, sub: teamName(p.team), correct: p === star })),
          reveal: `${star.name}: ${perf.line}`,
        };
      },
    },
    scorecard: {
      ok: (m) => m.innings.length >= 2,
      make(m) {
        return {
          prompt: "Which match had this scorecard?",
          body: `<p class="quiz-context">${esc(formatLabel(m.format))} · ${year(m)}</p>
            <div class="quiz-score">${m.innings.map((inn) => `<div class="row"><span><span class="team-dot" style="background:${teamColor(inn.team)}"></span>${esc(teamName(inn.team))}</span><strong>${esc(inn.score)}</strong></div>`).join("")}</div>`,
          options: [m, ...decoyMoments(m)].map((x) => ({ label: x.title, sub: "", correct: x === m })),
          reveal: m.result,
        };
      },
    },
    year: {
      // Skip moments whose title or subtitle gives the year away.
      ok: (m) => !/\b(19|20)\d\d\b/.test(m.title + m.subtitle),
      make(m) {
        const y = Number(year(m));
        const near = mix([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7]).map((d) => y + d).filter((v) => v >= Number(year(MOMENTS[0])) && v <= Number(year(MOMENTS[MOMENTS.length - 1])));
        return {
          prompt: "What year did this happen?",
          body: `<h3 class="quiz-title">${esc(m.title)}</h3><p class="quiz-context">${esc(m.subtitle)}</p>`,
          options: [y, ...near.slice(0, 3)].sort((a, b) => a - b).map((v) => ({ label: String(v), sub: "", correct: v === y })),
          reveal: `${fmtDate(m.date)}, ${m.venue}.`,
          keepOrder: true,
        };
      },
    },
  };

  function newQuiz() {
    // 3 photo, 3 performance, 2 scorecard and 2 year questions, each about a different match.
    const plan = mix(["photo", "photo", "photo", "perf", "perf", "perf", "scorecard", "scorecard", "year", "year"]);
    const used = new Set();
    const qs = plan.map((type) => {
      const t = QUESTION_TYPES[type];
      const m = mix(MOMENTS).find((x) => !used.has(x.id) && t.ok(x)) || mix(MOMENTS).find((x) => !used.has(x.id) && QUESTION_TYPES.scorecard.ok(x));
      used.add(m.id);
      const q = (t.ok(m) ? t : QUESTION_TYPES.scorecard).make(m);
      if (!q.keepOrder) q.options = mix(q.options);
      return { ...q, type, moment: m, picked: null };
    });
    return { qs, i: 0, score: 0, streak: 0, bestStreak: 0 };
  }

  let quiz = null;

  function renderQuiz() {
    if (!quiz) return renderQuizStart();
    if (quiz.i >= quiz.qs.length) return renderQuizEnd();
    const q = quiz.qs[quiz.i];
    const answered = q.picked !== null;
    const right = answered && q.options[q.picked].correct;
    app.innerHTML = `
      <section class="quiz fade-in">
        <div class="quiz-top">
          <span class="quiz-progress-label">Question ${quiz.i + 1} of ${quiz.qs.length}</span>
          <span class="quiz-scoreline"><strong>${quiz.score}</strong> pts${quiz.streak >= 2 ? ` · <span class="streak">🔥 ${quiz.streak} in a row</span>` : ""}</span>
        </div>
        <div class="quiz-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${quiz.qs.length}" aria-valuenow="${quiz.i + (answered ? 1 : 0)}"><span style="width:${((quiz.i + (answered ? 1 : 0)) / quiz.qs.length) * 100}%"></span></div>
        <h1 class="quiz-prompt">${esc(q.prompt)}</h1>
        <div class="quiz-card">${q.body}</div>
        <div class="quiz-options" role="group" aria-label="Answers">
          ${q.options.map((o, k) => {
            const cls = !answered ? "" : o.correct ? " is-correct" : k === q.picked ? " is-wrong" : " is-dim";
            return `<button class="quiz-option${cls}" data-opt="${k}" ${answered ? "disabled" : ""}>
              <span class="key" aria-hidden="true">${k + 1}</span>
              <span><span class="opt-label">${esc(o.label)}</span>${o.sub ? `<span class="opt-sub">${esc(o.sub)}</span>` : ""}</span>
            </button>`;
          }).join("")}
        </div>
        ${answered ? `
          <div class="quiz-feedback ${right ? "good" : "bad"}" role="status">
            <p class="verdict">${right ? pick(["Correct!", "Spot on!", "Out of the middle!", "Nailed it!"]) : pick(["Not quite.", "Edged and dropped.", "Close, but no."])}</p>
            <p>${esc(q.reveal)}</p>
            <div class="quiz-actions">
              <a class="btn btn-small" href="#/moment/${q.moment.id}">Read about ${esc(q.moment.title)}</a>
              <button class="btn btn-primary" id="quizNext">${quiz.i + 1 < quiz.qs.length ? "Next question →" : "See your score →"}</button>
            </div>
          </div>` : `<p class="quiz-hint">Tip: press 1–4 to answer.</p>`}
      </section>`;

    app.querySelectorAll("[data-opt]").forEach((b) => b.addEventListener("click", () => answerQuiz(Number(b.dataset.opt))));
    app.querySelector("#quizNext")?.addEventListener("click", nextQuiz);
    (answered ? app.querySelector("#quizNext") : null)?.focus({ preventScroll: true });
    hydrateImages(app);
  }

  function answerQuiz(k) {
    const q = quiz.qs[quiz.i];
    if (q.picked !== null) return;
    q.picked = k;
    if (q.options[k].correct) {
      quiz.streak++;
      quiz.bestStreak = Math.max(quiz.bestStreak, quiz.streak);
      quiz.score += 10 + Math.min(quiz.streak - 1, 5) * 2; // streak bonus, up to +10
    } else {
      quiz.streak = 0;
    }
    renderQuiz();
  }

  function nextQuiz() {
    quiz.i++;
    if (quiz.i >= quiz.qs.length) {
      const best = storage(() => Number(localStorage.getItem(BEST_KEY)) || 0, 0);
      quiz.prevBest = best;
      if (quiz.score > best) storage(() => localStorage.setItem(BEST_KEY, String(quiz.score)));
    }
    renderQuiz();
    window.scrollTo({ top: 0 });
  }

  function renderQuizStart() {
    const best = storage(() => Number(localStorage.getItem(BEST_KEY)) || 0, 0);
    app.innerHTML = `
      <section class="quiz quiz-start fade-in">
        <p class="eyebrow">Quiz</p>
        <h1>Guess the match</h1>
        <p class="lead">Ten questions from nearly 150 years of cricket. Name the match from a photo or a scorecard, work out whose performance it was, and pin down the year.</p>
        <ul class="quiz-rules">
          <li><strong>10 points</strong> for each right answer</li>
          <li><strong>Streak bonus</strong>: up to +10 more for answers in a row</li>
          <li>Every answer links to the full story</li>
        </ul>
        ${best ? `<p class="quiz-best">Your best score: <strong>${best}</strong></p>` : ""}
        <button class="btn btn-primary btn-big" id="quizStart">Start the quiz</button>
      </section>`;
    app.querySelector("#quizStart").addEventListener("click", () => { quiz = newQuiz(); renderQuiz(); });
  }

  function renderQuizEnd() {
    const right = quiz.qs.filter((q) => q.options[q.picked]?.correct).length;
    const best = Math.max(quiz.prevBest || 0, quiz.score);
    const rating = right === 10 ? "Perfect ten. Hall of fame material." : right >= 8 ? "Superb. You clearly watched a lot of cricket." : right >= 6 ? "A solid innings." : right >= 4 ? "A useful knock. More reading needed." : "Early wicket. Have a look through the Top 10s and try again.";
    app.innerHTML = `
      <section class="quiz quiz-end fade-in">
        <p class="eyebrow">Your score</p>
        <h1><span class="big-score">${right}</span>/10 right</h1>
        <p class="lead">${rating}</p>
        <div class="stat-grid quiz-stats">
          <div class="stat-tile"><div class="v">${quiz.score}</div><div class="l">Points</div></div>
          <div class="stat-tile"><div class="v">${quiz.bestStreak}</div><div class="l">Best streak</div></div>
          <div class="stat-tile"><div class="v">${best}</div><div class="l">${quiz.score > (quiz.prevBest || 0) && quiz.prevBest ? "New best!" : "Best score"}</div></div>
        </div>
        <ol class="quiz-review">
          ${quiz.qs.map((q) => {
            const ok = q.options[q.picked]?.correct;
            return `<li class="${ok ? "good" : "bad"}"><span class="mark" aria-label="${ok ? "Right" : "Wrong"}">${ok ? "✓" : "✗"}</span>
              <span><a href="#/moment/${q.moment.id}">${esc(q.moment.title)}</a><small>${esc(q.prompt)}</small></span></li>`;
          }).join("")}
        </ol>
        <div class="quiz-actions">
          <button class="btn btn-primary btn-big" id="quizAgain">Play again</button>
          <a class="btn" href="#/">Back to Top 10s</a>
        </div>
      </section>`;
    app.querySelector("#quizAgain").addEventListener("click", () => { quiz = newQuiz(); renderQuiz(); window.scrollTo({ top: 0 }); });
  }

  // Number keys answer, Enter moves on.
  document.addEventListener("keydown", (e) => {
    if (!location.hash.startsWith("#/quiz") || !quiz || quiz.i >= quiz.qs.length || e.target.matches?.("input, textarea")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const q = quiz.qs[quiz.i];
    if (q.picked === null && /^[1-4]$/.test(e.key) && Number(e.key) <= q.options.length) answerQuiz(Number(e.key) - 1);
    else if (q.picked !== null && e.key === "Enter" && document.activeElement?.id !== "quizNext") { e.preventDefault(); nextQuiz(); }
  });

  // ---------- router ----------
  function route() {
    const [, section = "", id] = (location.hash || "#/").split("/");
    if (section === "shuffle") return drawRandom();
    const ctx = (location.hash || "").split("/")[3];
    const nav = { "": "home", all: "all", moment: "all", players: "players", player: "players", records: "records", quiz: "quiz", countries: "countries", country: "countries" }[section];
    const navKey = section === "moment" && collectionByKey[ctx] ? "home" : section === "moment" && ctx?.startsWith("n-") ? "countries" : nav;
    document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === navKey));
    if (section === "") renderHome();
    else if (section === "all") renderAll();
    else if (section === "quiz") renderQuiz();
    else if (section === "moment") renderMoment(decodeURIComponent(id || ""), ctx);
    else if (section === "players") renderPlayers();
    else if (section === "player") renderPlayer(decodeURIComponent(id || ""));
    else if (section === "records") renderRecords();
    else if (section === "countries") renderCountries();
    else if (section === "country") renderCountry(decodeURIComponent(id || ""));
    else renderNotFound();
    if (section !== "") window.scrollTo({ top: 0 });
    const titleBits = { moment: MOMENTS.find((m) => m.id === id)?.title, player: PLAYERS[id]?.name, all: "All moments", quiz: "Quiz", players: "Players", records: "By the numbers", countries: "Countries", country: isNation(id) ? teamName(id) : null };
    document.title = titleBits[section] ? `${titleBits[section]} · Cricket Rewind` : "Cricket Rewind";
  }

  // ---------- theme ----------
  const root = document.documentElement;
  const savedTheme = storage(() => localStorage.getItem("cricket-rewind-theme"));
  if (savedTheme) root.dataset.theme = savedTheme;
  document.getElementById("themeToggle").addEventListener("click", () => {
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    storage(() => localStorage.setItem("cricket-rewind-theme", root.dataset.theme));
  });

  // Close the photo lightbox when the backdrop is clicked.
  const lightbox = document.getElementById("lightbox");
  lightbox.addEventListener("click", (e) => { if (e.target === lightbox) lightbox.close(); });

  window.addEventListener("hashchange", route);
  route();
})();
