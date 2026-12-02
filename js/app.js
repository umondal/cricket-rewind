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
  const DECADES = ["All", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"];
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
  const fmtDate = (d) => new Date(d + "T12:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  const teamName = (code) => TEAMS[code]?.name ?? code;
  const teamColor = (code) => TEAMS[code]?.color ?? "#555";
  const formatLabel = (f) => ({ WODI: "Women's ODI", WTest: "Women's Test", T20: "IPL T20", T20I: "T20I", ODI: "ODI", Test: "Test" }[f] || f);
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

  function momentCard(m) {
    // Show each team's first innings on the card.
    const seen = new Set();
    const rows = m.innings.filter((i) => !i.overs?.includes?.("Super") && !seen.has(i.team) && seen.add(i.team));
    return `<a class="card fade-in" href="#/moment/${m.id}">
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
      if (state.decade !== "All" && decadeOf(m) !== state.decade) return false;
      if (!q) return true;
      const names = [m.potm, ...m.performances.map((p) => p.player)].map((id) => PLAYERS[id]?.name || "");
      const hay = [m.title, m.subtitle, m.tournament, m.venue, m.result, ...m.tags, ...m.teams.map(teamName), ...names].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function renderHome() {
    const nations = new Set(MOMENTS.flatMap((m) => m.teams)).size;
    app.innerHTML = `
      <section class="hero">
        <div>
          <p class="eyebrow">${year(MOMENTS[0])} — ${year(MOMENTS[MOMENTS.length - 1])}</p>
          <h1>Fifty years of cricket&rsquo;s greatest moments</h1>
          <p>From Lloyd at Lord's in 1975 to the 2025 finals: World Cup wins, record innings, last-ball finishes and the players who made them. Pick a moment for the scorecard, the key numbers and the story.</p>
        </div>
        <div class="hero-stats">
          <div class="stat-tile"><div class="v">${MOMENTS.length}</div><div class="l">Moments</div></div>
          <div class="stat-tile"><div class="v">${Object.keys(PLAYERS).length}</div><div class="l">Players</div></div>
          <div class="stat-tile"><div class="v">${nations}</div><div class="l">Nations</div></div>
          <div class="stat-tile"><div class="v">${year(MOMENTS[MOMENTS.length - 1]) - year(MOMENTS[0])}</div><div class="l">Years</div></div>
        </div>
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

    app.querySelectorAll("[data-format]").forEach((b) => b.addEventListener("click", () => { state.format = b.dataset.format; renderHome(); }));
    app.querySelectorAll("[data-event]").forEach((b) => b.addEventListener("click", () => { state.event = b.dataset.event; renderHome(); }));
    app.querySelectorAll("[data-decade]").forEach((b) => b.addEventListener("click", () => { state.decade = b.dataset.decade; renderHome(); }));
    const input = app.querySelector(".search");
    input.addEventListener("input", () => { state.q = input.value; renderTimeline(); });
    renderTimeline();
  }

  function renderTimeline() {
    const list = filtered();
    const el = document.getElementById("timeline");
    if (!list.length) {
      el.innerHTML = `<div class="empty"><p>No moments match those filters.</p><button class="chip" id="clear">Clear filters</button></div>`;
      el.querySelector("#clear").addEventListener("click", () => { Object.assign(state, { format: "All", decade: "All", event: "All", q: "" }); renderHome(); });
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

  function renderMoment(id) {
    const i = MOMENTS.findIndex((m) => m.id === id);
    const m = MOMENTS[i];
    if (!m) return renderNotFound();
    const prev = MOMENTS[i - 1], next = MOMENTS[i + 1];
    const perfIds = [...new Set([m.potm, ...m.performances.map((p) => p.player)])].filter((pid) => PLAYERS[pid]);
    const perfLine = (pid) => m.performances.find((p) => p.player === pid)?.line || PLAYERS[pid].bio;

    app.innerHTML = `
      <a class="back" href="#/">← All moments</a>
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
                    <td><span class="team-dot" style="background:${teamColor(inn.team)}"></span>${esc(teamName(inn.team))}${inn.note ? ` <span class="note">(${esc(inn.note)})</span>` : ""}</td>
                    <td class="num">${esc(inn.score)}</td>
                    <td>${esc(inn.overs || "—")}</td>
                  </tr>`).join("")}</tbody>
              </table>
              <div class="result-banner">${esc(m.result)}</div>
              <dl class="facts" style="margin-top:16px">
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

  // Curated records drawn from the moments above.
  const TOP_INNINGS = [
    { v: "400*", who: "lara", m: "2004-lara-400", c: "Highest Test score" },
    { v: "374", who: "jayawardene", m: "2006-624-stand", c: "In a 624-run stand" },
    { v: "319", who: "sehwag", m: "2008-sehwag-319", c: "Fastest Test triple-hundred" },
    { v: "303*", who: "karun", m: "2016-karun-303", c: "His first Test hundred" },
    { v: "317", who: "brook", m: "2024-multan-823", c: "In England's 823/7d" },
    { v: "375", who: "lara", m: "1994-lara-375", c: "Broke Sobers' 365*" },
    { v: "291", who: "richards", m: "1976-holding-oval", c: "The Oval Test" },
    { v: "281", who: "laxman", m: "2001-kolkata-281", c: "Follow-on Test innings" },
    { v: "264", who: "rohit", m: "2014-rohit-264", c: "Highest ODI score" },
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
    { v: "54 balls", who: "mccullum", m: "2016-mccullum-54", c: "Fastest Test hundred" },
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
    const byDecade = count(decadeOf);
    const byFormat = count((m) => formatLabel(m.format));
    const byTeam = Object.entries(count((m) => m.teams)).sort((a, b) => b[1] - a[1]);
    const finals = MOMENTS.filter((m) => /final/i.test(m.tournament) && !/semi/i.test(m.tournament));
    const finalWins = count((m) => (/final/i.test(m.tournament) && !/semi/i.test(m.tournament)) ? m.teams[0] : []);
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

  // ---------- router ----------
  function route() {
    const [, section = "", id] = (location.hash || "#/").split("/");
    const nav = { "": "moments", moment: "moments", players: "players", player: "players", records: "records" }[section];
    document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === nav));
    if (section === "") renderHome();
    else if (section === "moment") renderMoment(decodeURIComponent(id || ""));
    else if (section === "players") renderPlayers();
    else if (section === "player") renderPlayer(decodeURIComponent(id || ""));
    else if (section === "records") renderRecords();
    else renderNotFound();
    if (section !== "") window.scrollTo({ top: 0 });
    const titleBits = { moment: MOMENTS.find((m) => m.id === id)?.title, player: PLAYERS[id]?.name, players: "Players", records: "By the numbers" };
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
