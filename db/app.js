(() => {
  let CATALOG = window.MEDIA_CATALOG || [];

  // IDs de trailers oficiais no YouTube para os títulos do catálogo
  const TRAILER_IDS = {
    "pousando-no-amor": "GVQGWgeVc4k",
    "goblin": "8AcNEVUzV4o",
    "alquimia-das-almas": "nlk6g2r2dGk",
    "round-6": "oqxAJKy0ii4",
    "a-licao": "tqVVrTvrI8U",
    "pretendente-surpresa": "M-PHcxPyasA",
    "sorriso-real": "AGF16szMOmo",
    "vincenzo": "S12-4mXCNj4",
    "beleza-verdadeira": "BhP1eASE5Ik",
    "interestelar": "zSWdZVtXT7E",
    "parasita": "5xH0HfJHsaY",
    "a-viagem-de-chihiro": "ByXuk9QqQkk",
    "duna-parte-2": "Way9Dexny3w",
    "your-name": "xU47nhruN-Q",
    "a-origem": "YoHD9XEInc0",
    "oppenheimer": "uYPbbksJxIg",
    "tudo-em-todo-lugar": "wxN1T1uxQ2g",
    "invasao-zumbi": "pyWuHv2-Abk",
    "stranger-things": "b9EkMc79ZSU",
    "breaking-bad": "HhesaQXLuRY",
    "the-last-of-us": "uLtkt8BonwM",
    "dark": "rrwycJ08PSA",
    "wandinha": "Di310WS8zLk",
    "arcane": "fXmAurh012s",
    "ruptura": "xEQP4VVuyrY",
    "la-casa-de-papel": "_InqQJRqGW4",
    "the-bear": "y-cqqAJIXhs"
  };

  const state = {
    category: "inicio",
    genre: "Todos",
    sort: "popular",
    search: "",
    watchlist: JSON.parse(localStorage.getItem("doramacine_watchlist") || "[]"),
    history: JSON.parse(localStorage.getItem("doramacine_history") || "{}"),
    localVideos: [],
    m3uChannels: JSON.parse(localStorage.getItem("doramacine_m3u_channels") || "[]"),
    heroIndex: 0,
    heroTimer: null,
    activeItem: null,
    hlsInstance: null,
    player: {
      season: null,
      epNum: null,
      objectUrl: null
    }
  };

  const HERO_IDS = ["sintel-livre", "pousando-no-amor", "interestelar", "alquimia-das-almas", "stranger-things"];
  const HERO_ITEMS = HERO_IDS.map((id) => CATALOG.find((m) => m.id === id)).filter(Boolean);

  const els = {
    navbar: document.getElementById("navbar"),
    navBtns: document.querySelectorAll(".nav-btn"),
    watchlistCount: document.getElementById("watchlist-count"),
    searchInput: document.getElementById("search-input"),
    clearSearch: document.getElementById("clear-search"),
    heroSection: document.getElementById("hero-section"),
    heroBackdrop: document.getElementById("hero-backdrop"),
    heroBadges: document.getElementById("hero-badges"),
    heroTitle: document.getElementById("hero-title"),
    heroMeta: document.getElementById("hero-meta"),
    heroDesc: document.getElementById("hero-desc"),
    heroPlayBtn: document.getElementById("hero-play-btn"),
    heroListBtn: document.getElementById("hero-list-btn"),
    heroInfoBtn: document.getElementById("hero-info-btn"),
    heroIndicators: document.getElementById("hero-indicators"),
    genreChips: document.getElementById("genre-chips"),
    sortSelect: document.getElementById("sort-select"),
    catalogSections: document.getElementById("catalog-sections"),
    continueSection: document.getElementById("continue-watching-section"),
    continueRow: document.getElementById("continue-watching-row"),
    clearHistoryBtn: document.getElementById("clear-history-btn"),
    freeMoviesRow: document.getElementById("free-movies-row"),
    localVideosShelf: document.getElementById("local-videos-shelf"),
    localVideosRow: document.getElementById("local-videos-row"),
    openLocalFileBtn: document.getElementById("open-local-file-btn"),
    refreshLocalBtn: document.getElementById("refresh-local-btn"),
    trendingRow: document.getElementById("trending-row"),
    doramasRow: document.getElementById("doramas-row"),
    filmesRow: document.getElementById("filmes-row"),
    seriesRow: document.getElementById("series-row"),
    filteredView: document.getElementById("filtered-view"),
    m3uPanel: document.getElementById("m3u-panel"),
    m3uUrlInput: document.getElementById("m3u-url-input"),
    playM3uUrlBtn: document.getElementById("play-m3u-url-btn"),
    importM3uFileBtn: document.getElementById("import-m3u-file-btn"),
    clearM3uBtn: document.getElementById("clear-m3u-btn"),
    m3uFileInput: document.getElementById("m3u-file-input"),
    filteredTitle: document.getElementById("filtered-title"),
    resultCount: document.getElementById("result-count"),
    filteredGrid: document.getElementById("filtered-grid"),
    emptyState: document.getElementById("empty-state"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    detailsModal: document.getElementById("details-modal"),
    closeDetailsBtn: document.getElementById("close-details-btn"),
    modalHero: document.getElementById("modal-hero"),
    modalBadges: document.getElementById("modal-badges"),
    modalTitle: document.getElementById("modal-title"),
    modalMeta: document.getElementById("modal-meta"),
    modalPlayBtn: document.getElementById("modal-play-btn"),
    modalListBtn: document.getElementById("modal-list-btn"),
    modalSynopsis: document.getElementById("modal-synopsis"),
    modalCast: document.getElementById("modal-cast"),
    modalCountry: document.getElementById("modal-country"),
    modalAudio: document.getElementById("modal-audio"),
    modalGenres: document.getElementById("modal-genres"),
    episodesSection: document.getElementById("episodes-section"),
    seasonSelect: document.getElementById("season-select"),
    episodesList: document.getElementById("episodes-list"),
    playerOverlay: document.getElementById("player-overlay"),
    closePlayerBtn: document.getElementById("close-player-btn"),
    playerTitle: document.getElementById("player-title"),
    playerSubtitle: document.getElementById("player-subtitle"),
    playerVisual: document.getElementById("player-visual"),
    realVideo: document.getElementById("real-video-player"),
    youtubePlayer: document.getElementById("youtube-player"),
    playerFallback: document.getElementById("player-fallback"),
    playerCenterIcon: document.getElementById("player-center-icon"),
    playerCcBox: document.getElementById("player-cc-box"),
    playerModeLabel: document.getElementById("player-mode-label"),
    playerPickFileBtn: document.getElementById("player-pick-file-btn"),
    localFileInput: document.getElementById("local-file-input"),
    nextEpBtn: document.getElementById("next-ep-btn"),
    fullscreenBtn: document.getElementById("fullscreen-btn"),
    loginOverlay: document.getElementById("login-overlay"),
    loginForm: document.getElementById("login-form"),
    loginEmail: document.getElementById("login-email"),
    loginCode: document.getElementById("login-code"),
    loginError: document.getElementById("login-error"),
    userAvatar: document.getElementById("user-avatar"),
    userDisplayName: document.getElementById("user-display-name"),
    adminNavBtn: document.getElementById("admin-nav-btn"),
    logoutBtn: document.getElementById("logout-btn"),
    toast: document.getElementById("toast")
  };

  function escapeXml(str) {
    return String(str).replace(/[<>&'"]/g, (c) => ({
      "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;"
    }[c]));
  }

  function typeLabel(type) {
    if (type === "dorama") return "Dorama";
    if (type === "filme") return "Filme";
    if (type === "local") return "Vídeo Local";
    if (type === "tv") return "TV / Stream";
    return "Série";
  }

  function createArtwork(item, mode = "poster") {
    const [c1, c2] = item.colors || ["#e50914", "#111827"];
    const w = mode === "poster" ? 400 : 1280;
    const h = mode === "poster" ? 600 : 720;
    const words = item.title.split(" ");
    const lines = [];
    let current = "";
    const maxLen = mode === "poster" ? 14 : 26;
    for (const word of words) {
      if ((current + " " + word).trim().length > maxLen && current) {
        lines.push(current.trim());
        current = word;
      } else {
        current = (current + " " + word).trim();
      }
    }
    if (current) lines.push(current);

    const fontSize = mode === "poster" ? 34 : 58;
    const startY = mode === "poster" ? 390 - (lines.length - 1) * 20 : 340;
    const titleSvg = lines
      .slice(0, 3)
      .map((line, i) => `<text x="${mode === "poster" ? 28 : 80}" y="${startY + i * (fontSize + 8)}" fill="#ffffff" font-family="Outfit, Inter, sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="-0.5">${escapeXml(line)}</text>`)
      .join("");

    const subText = `${typeLabel(item.type).toUpperCase()} • ${item.year || "Disco H"}`;
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
        <defs>
          <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${c2}"/>
            <stop offset="55%" stop-color="#0d111a"/>
            <stop offset="100%" stop-color="${c1}" stop-opacity="0.72"/>
          </linearGradient>
          <radialGradient id="glow" cx="72%" cy="28%" r="55%">
            <stop offset="0%" stop-color="${c1}" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="${c1}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#bg)"/>
        <rect width="${w}" height="${h}" fill="url(#glow)"/>
        <circle cx="${w * 0.78}" cy="${h * 0.25}" r="${w * 0.24}" fill="${c1}" fill-opacity="0.16"/>
        <circle cx="${w * 0.78}" cy="${h * 0.25}" r="${w * 0.14}" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2" fill="none"/>
        <path d="M0 ${h * 0.65} Q ${w * 0.5} ${h * 0.55} ${w} ${h * 0.72} L ${w} ${h} L 0 ${h} Z" fill="#06080d" fill-opacity="0.55"/>
        ${mode === "poster" ? `
          <rect x="28" y="${startY - 52}" width="110" height="24" rx="6" fill="${c1}" fill-opacity="0.88"/>
          <text x="38" y="${startY - 35}" fill="#ffffff" font-family="Inter, sans-serif" font-weight="700" font-size="12">${typeLabel(item.type).toUpperCase()}</text>
          ${titleSvg}
          <text x="28" y="${h - 32}" fill="#cbd5e1" font-family="Inter, sans-serif" font-weight="500" font-size="15">${escapeXml(subText)}</text>
        ` : ""}
      </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => els.toast.classList.add("hidden"), 3000);
  }

  function saveWatchlist() {
    localStorage.setItem("doramacine_watchlist", JSON.stringify(state.watchlist));
    els.watchlistCount.textContent = state.watchlist.length;
  }

  function toggleWatchlist(id) {
    const idx = state.watchlist.indexOf(id);
    const item = CATALOG.find((m) => m.id === id);
    if (!item) return;
    if (idx === -1) {
      state.watchlist.push(id);
      showToast(`"${item.title}" adicionado à Minha Lista`);
    } else {
      state.watchlist.splice(idx, 1);
      showToast(`"${item.title}" removido da Minha Lista`);
    }
    saveWatchlist();
    renderAll();
    if (state.activeItem && state.activeItem.id === id) {
      updateModalListBtn(id);
    }
    renderHero(state.heroIndex);
  }

  function updateModalListBtn(id) {
    const saved = state.watchlist.includes(id);
    els.modalListBtn.textContent = saved ? "✓ Na Minha Lista" : "+ Minha Lista";
  }

  async function fetchLocalVideos(notify = false) {
    try {
      const res = await fetch("/api/local-videos");
      if (!res.ok) return;
      const data = await res.json();
      state.localVideos = (data.videos || []).map((v, idx) => ({
        id: `local-${idx}-${v.name}`,
        title: v.title,
        type: "local",
        year: "Disco H",
        rating: "MP4",
        popularity: 100,
        quality: `${v.size_mb} MB`,
        audio: "Arquivo Local",
        country: "Seu Computador",
        genres: ["Meus Vídeos"],
        cast: "Arquivo em H:\\doramacine-app\\videos",
        duration: `${v.size_mb} MB`,
        colors: ["#10b981", "#064e3b"],
        videoUrl: v.url,
        synopsis: `Vídeo local carregado diretamente de ${v.name} na pasta H:\\doramacine-app\\videos.`
      }));
      renderAll();
      if (notify) {
        showToast(`${state.localVideos.length} vídeo(s) encontrado(s) em H:\\doramacine-app\\videos`);
      }
    } catch {
      state.localVideos = [];
    }
  }

  function renderHero(index) {
    if (!HERO_ITEMS.length) return;
    state.heroIndex = (index + HERO_ITEMS.length) % HERO_ITEMS.length;
    const item = HERO_ITEMS[state.heroIndex];
    const saved = state.watchlist.includes(item.id);

    els.heroBackdrop.style.backgroundImage = `url("${createArtwork(item, "banner")}")`;
    els.heroBadges.innerHTML = `
      <span class="type-badge type-${item.type}">${typeLabel(item.type)}</span>
      <span class="tag-pill">${item.quality}</span>
      <span class="tag-pill">${item.videoUrl ? "Filme Completo" : "Trailer Oficial"}</span>
    `;
    els.heroTitle.textContent = item.title;
    els.heroMeta.innerHTML = `
      <span class="rating-star">★ ${item.rating}</span>
      <span>•</span>
      <span>${item.year}</span>
      <span>•</span>
      <span>${item.duration}</span>
      <span>•</span>
      <span>${item.genres.join(", ")}</span>
    `;
    els.heroDesc.textContent = item.synopsis;
    els.heroListBtn.textContent = saved ? "✓ Na Minha Lista" : "+ Minha Lista";

    els.heroPlayBtn.onclick = () => startPlayback(item);
    els.heroListBtn.onclick = () => toggleWatchlist(item.id);
    els.heroInfoBtn.onclick = () => openDetails(item.id);

    els.heroIndicators.innerHTML = HERO_ITEMS.map((_, idx) =>
      `<button class="hero-dot ${idx === state.heroIndex ? "active" : ""}" data-hero="${idx}" aria-label="Destaque ${idx + 1}"></button>`
    ).join("");

    els.heroIndicators.querySelectorAll(".hero-dot").forEach((dot) => {
      dot.onclick = () => {
        renderHero(Number(dot.dataset.hero));
        resetHeroTimer();
      };
    });
  }

  function resetHeroTimer() {
    clearInterval(state.heroTimer);
    state.heroTimer = setInterval(() => renderHero(state.heroIndex + 1), 7000);
  }

  function renderGenreChips() {
    const allGenres = ["Todos", ...new Set(CATALOG.flatMap((m) => m.genres))];
    els.genreChips.innerHTML = allGenres
      .map((g) => `<button class="chip ${state.genre === g ? "active" : ""}" data-genre="${g}">${g}</button>`)
      .join("");

    els.genreChips.querySelectorAll(".chip").forEach((chip) => {
      chip.onclick = () => {
        state.genre = chip.dataset.genre;
        renderGenreChips();
        renderAll();
      };
    });
  }

  function createCardElement(item) {
    const saved = state.watchlist.includes(item.id);
    const isLocal = item.type === "local";
    const card = document.createElement("article");
    card.className = "media-card";
    card.innerHTML = `
      <div class="card-poster">
        <img src="${createArtwork(item, "poster")}" alt="${item.title}" loading="lazy" />
        <div class="card-top-badges">
          <span class="card-quality">${item.videoUrl ? "▶ REAL" : item.quality}</span>
          <span class="card-rating">★ ${item.rating}</span>
        </div>
        <div class="card-hover-actions">
          <button class="icon-circle-btn play" title="Assistir agora">▶</button>
          ${isLocal ? "" : `<button class="icon-circle-btn fav ${saved ? "saved" : ""}" title="${saved ? "Remover da lista" : "Adicionar à lista"}">${saved ? "✓" : "+"}</button>`}
        </div>
      </div>
      <div class="card-body">
        <div class="card-title" title="${item.title}">${item.title}</div>
        <div class="card-sub">
          <span>${typeLabel(item.type)} • ${item.year}</span>
          <span>${item.genres[0]}</span>
        </div>
      </div>
    `;

    card.querySelector(".play").onclick = (e) => {
      e.stopPropagation();
      startPlayback(item);
    };
    const favBtn = card.querySelector(".fav");
    if (favBtn) {
      favBtn.onclick = (e) => {
        e.stopPropagation();
        toggleWatchlist(item.id);
      };
    }
    card.onclick = () => (isLocal ? startPlayback(item) : openDetails(item.id));
    return card;
  }

  function sortItems(items) {
    const list = [...items];
    if (state.sort === "rating") return list.sort((a, b) => Number(b.rating) - Number(a.rating));
    if (state.sort === "recent") return list.sort((a, b) => Number(b.year) - Number(a.year));
    if (state.sort === "az") return list.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    return list.sort((a, b) => b.popularity - a.popularity);
  }

  function filterCatalog() {
    const q = state.search.trim().toLowerCase();
    let source = CATALOG;
    if (state.category === "meus-videos") source = state.localVideos;
    if (state.category === "tv-m3u") source = state.m3uChannels;
    return sortItems(
      source.filter((item) => {
        if (state.category === "filmes" && item.type !== "filme") return false;
        if (state.category === "filmes-livres" && !item.videoUrl) return false;
        if (state.category === "doramas" && item.type !== "dorama") return false;
        if (state.category === "series" && item.type !== "serie") return false;
        if (state.category === "minha-lista" && !state.watchlist.includes(item.id)) return false;
        if (state.genre !== "Todos" && state.category !== "meus-videos" && state.category !== "tv-m3u" && !item.genres.includes(state.genre)) return false;
        if (q) {
          const hay = `${item.title} ${item.cast} ${item.country} ${item.genres.join(" ")} ${typeLabel(item.type)}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
    );
  }

  function renderShelf(container, items) {
    container.innerHTML = "";
    items.forEach((item) => container.appendChild(createCardElement(item)));
  }

  function renderLocalShelf() {
    if (!state.localVideos.length) {
      els.localVideosRow.innerHTML = `
        <div class="empty-state" style="min-width:100%;padding:26px;">
          <p style="margin:0 0 12px;">Coloque seus arquivos <strong>.mp4</strong> ou <strong>.webm</strong> na pasta <code>H:\\doramacine-app\\videos</code> ou clique em <strong>"+ Abrir vídeo do PC"</strong> para assistir agora.</p>
        </div>`;
      return;
    }
    renderShelf(els.localVideosRow, state.localVideos);
  }

  function renderContinueWatching() {
    const entries = Object.entries(state.history).sort((a, b) => b[1].updatedAt - a[1].updatedAt);
    if (!entries.length) {
      els.continueSection.classList.add("hidden");
      return;
    }
    els.continueSection.classList.remove("hidden");
    els.continueRow.innerHTML = "";
    entries.forEach(([id]) => {
      const item = CATALOG.find((m) => m.id === id);
      if (item) els.continueRow.appendChild(createCardElement(item));
    });
  }

  function renderAll() {
    const isHomeMode = state.category === "inicio" && state.genre === "Todos" && !state.search.trim();

    if (isHomeMode) {
      els.heroSection.classList.remove("hidden");
      els.catalogSections.classList.remove("hidden");
      els.filteredView.classList.add("hidden");

      renderContinueWatching();
      renderShelf(els.freeMoviesRow, sortItems(CATALOG.filter((m) => Boolean(m.videoUrl))));
      renderLocalShelf();
      renderShelf(els.trendingRow, sortItems(CATALOG).slice(0, 10));
      renderShelf(els.doramasRow, sortItems(CATALOG.filter((m) => m.type === "dorama")));
      renderShelf(els.filmesRow, sortItems(CATALOG.filter((m) => m.type === "filme")));
      renderShelf(els.seriesRow, sortItems(CATALOG.filter((m) => m.type === "serie")));
    } else {
      els.heroSection.classList.add("hidden");
      els.catalogSections.classList.add("hidden");
      els.filteredView.classList.remove("hidden");

      const titlesMap = {
        inicio: "Explorar Catálogo",
        filmes: "🎬 Filmes",
        "filmes-livres": "🎬 Filmes Completos (Livres)",
        doramas: "🌸 Doramas",
        series: "📺 Séries",
        "tv-m3u": "📡 TV / Listas M3U",
        "meus-videos": "📁 Meus Vídeos (Disco H)",
        "minha-lista": "❤️ Minha Lista"
      };
      els.m3uPanel.classList.toggle("hidden", state.category !== "tv-m3u");
      let heading = titlesMap[state.category] || "Catálogo";
      if (state.genre !== "Todos" && state.category !== "meus-videos" && state.category !== "tv-m3u") heading += ` • ${state.genre}`;
      if (state.search.trim()) heading = `Busca: "${state.search.trim()}"`;

      const results = filterCatalog();
      els.filteredTitle.textContent = heading;
      els.resultCount.textContent = `${results.length} ${results.length === 1 ? "título" : "títulos"}`;
      els.filteredGrid.innerHTML = "";

      if (results.length === 0) {
        els.emptyState.classList.remove("hidden");
      } else {
        els.emptyState.classList.add("hidden");
        results.forEach((item) => els.filteredGrid.appendChild(createCardElement(item)));
      }
    }
  }

  function openDetails(id) {
    const item = CATALOG.find((m) => m.id === id);
    if (!item) return;
    state.activeItem = item;

    els.modalHero.style.backgroundImage = `url("${createArtwork(item, "banner")}")`;
    els.modalBadges.innerHTML = `
      <span class="type-badge type-${item.type}">${typeLabel(item.type)}</span>
      <span class="tag-pill">${item.quality}</span>
    `;
    els.modalTitle.textContent = item.title;
    els.modalMeta.innerHTML = `
      <span class="rating-star">★ ${item.rating}</span>
      <span>•</span>
      <span>${item.year}</span>
      <span>•</span>
      <span>${item.duration}</span>
    `;
    els.modalSynopsis.textContent = item.synopsis;
    els.modalCast.textContent = item.cast;
    els.modalCountry.textContent = item.country;
    els.modalAudio.textContent = item.audio;
    els.modalGenres.textContent = item.genres.join(", ");

    updateModalListBtn(item.id);
    els.modalListBtn.onclick = () => toggleWatchlist(item.id);
    els.modalPlayBtn.onclick = () => {
      closeDetails();
      startPlayback(item);
    };

    if (item.seasons) {
      els.episodesSection.classList.remove("hidden");
      const seasonKeys = Object.keys(item.seasons);
      els.seasonSelect.innerHTML = seasonKeys
        .map((s) => `<option value="${s}">Temporada ${s}</option>`)
        .join("");
      renderEpisodes(item, seasonKeys[0]);
      els.seasonSelect.onchange = (e) => renderEpisodes(item, e.target.value);
    } else {
      els.episodesSection.classList.add("hidden");
    }

    els.detailsModal.classList.remove("hidden");
  }

  function renderEpisodes(item, seasonKey) {
    const eps = item.seasons[seasonKey] || [];
    els.episodesList.innerHTML = eps
      .map(
        (ep) => `
      <div class="episode-item" data-ep="${ep.num}">
        <div class="ep-left">
          <span class="ep-num">${String(ep.num).padStart(2, "0")}</span>
          <div class="ep-info">
            <h4>${ep.title}</h4>
            <p>${ep.desc}</p>
          </div>
        </div>
        <span class="ep-dur">▶ ${ep.duration}</span>
      </div>`
      )
      .join("");

    els.episodesList.querySelectorAll(".episode-item").forEach((el) => {
      el.onclick = () => {
        const epNum = Number(el.dataset.ep);
        closeDetails();
        startPlayback(item, Number(seasonKey), epNum);
      };
    });
  }

  function closeDetails() {
    els.detailsModal.classList.add("hidden");
  }

  function resetPlayers() {
    if (state.hlsInstance) {
      state.hlsInstance.destroy();
      state.hlsInstance = null;
    }
    els.realVideo.pause();
    els.realVideo.removeAttribute("src");
    els.realVideo.load();
    els.realVideo.classList.add("hidden");

    els.youtubePlayer.src = "";
    els.youtubePlayer.classList.add("hidden");
    els.playerFallback.classList.add("hidden");
  }

  function startPlayback(item, season = null, epNum = null) {
    state.activeItem = item;
    resetPlayers();

    let subtitle = `${typeLabel(item.type)} • ${item.year}`;
    let hasNext = false;

    if (item.seasons) {
      const firstSeason = Number(Object.keys(item.seasons)[0]);
      const chosenSeason = season || firstSeason;
      const eps = item.seasons[chosenSeason] || [];
      const chosenEp = epNum || (eps[0] ? eps[0].num : 1);
      const epObj = eps.find((e) => e.num === chosenEp) || eps[0];
      state.player.season = chosenSeason;
      state.player.epNum = chosenEp;
      subtitle = `Temporada ${chosenSeason} • ${epObj ? epObj.title : "Episódio " + chosenEp}`;
      hasNext = eps.some((e) => e.num === chosenEp + 1);
    } else {
      state.player.season = null;
      state.player.epNum = null;
    }

    els.playerTitle.textContent = item.title;
    els.playerSubtitle.textContent = subtitle;
    els.nextEpBtn.classList.toggle("hidden", !hasNext);
    els.playerOverlay.classList.remove("hidden");

    if (item.videoUrl) {
      els.realVideo.classList.remove("hidden");
      const isHls = item.videoUrl.toLowerCase().includes(".m3u8");
      if (isHls && window.Hls && window.Hls.isSupported()) {
        const hls = new window.Hls();
        hls.loadSource(item.videoUrl);
        hls.attachMedia(els.realVideo);
        hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
          els.realVideo.play().catch(() => {});
        });
        state.hlsInstance = hls;
      } else {
        els.realVideo.src = item.videoUrl;
        els.realVideo.play().catch(() => {});
      }
      els.playerModeLabel.textContent = isHls
        ? "Stream HLS (.m3u8)"
        : item.type === "local"
          ? "Vídeo Local (Disco H)"
          : "Filme Completo (Licença Livre)";
    } else if (TRAILER_IDS[item.id]) {
      const ytId = TRAILER_IDS[item.id];
      els.youtubePlayer.src = `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`;
      els.youtubePlayer.classList.remove("hidden");
      els.playerModeLabel.textContent = "Trailer Oficial (YouTube)";
    } else {
      els.playerFallback.classList.remove("hidden");
      els.playerModeLabel.textContent = "Selecione um arquivo .mp4";
    }

    if (item.type !== "local" && item.type !== "tv") {
      state.history[item.id] = { updatedAt: Date.now() };
      localStorage.setItem("doramacine_history", JSON.stringify(state.history));
    }
  }

  function parseM3U(text) {
    const lines = text.split(/\r?\n/);
    const channels = [];
    let currentTitle = null;
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith("#EXTINF:")) {
        const commaIdx = line.indexOf(",");
        currentTitle = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : "Canal";
      } else if (!line.startsWith("#") && (line.startsWith("http://") || line.startsWith("https://"))) {
        channels.push({
          id: `tv-${channels.length}-${Date.now()}`,
          title: currentTitle || `Canal ${channels.length + 1}`,
          type: "tv",
          year: "Ao Vivo",
          rating: "HLS",
          popularity: 100 - channels.length,
          quality: "HD",
          audio: "Ao Vivo",
          country: "Lista M3U",
          genres: ["TV / Stream"],
          cast: "Player Aberto",
          duration: "Ao Vivo",
          colors: ["#6366f1", "#0f172a"],
          videoUrl: line,
          synopsis: `Stream carregado via lista M3U: ${line}`
        });
        currentTitle = null;
      }
    }
    return channels;
  }

  function playPickedFile(file) {
    if (!file) return;
    if (state.player.objectUrl) {
      URL.revokeObjectURL(state.player.objectUrl);
    }
    const url = URL.createObjectURL(file);
    state.player.objectUrl = url;
    startPlayback({
      id: "picked-file",
      title: file.name.replace(/\.[^/.]+$/, ""),
      type: "local",
      year: "Arquivo Local",
      videoUrl: url
    });
  }

  function closePlayer() {
    resetPlayers();
    els.playerOverlay.classList.add("hidden");
    renderAll();
  }

  function bindEvents() {
    window.addEventListener("scroll", () => {
      els.navbar.classList.toggle("scrolled", window.scrollY > 30);
    });

    els.navBtns.forEach((btn) => {
      btn.onclick = () => {
        els.navBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.category = btn.dataset.category;
        renderAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
    });

    document.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.jump;
        document.querySelector(`.nav-btn[data-category="${target}"]`)?.click();
      };
    });

    document.querySelector(".logo").onclick = (e) => {
      e.preventDefault();
      document.querySelector('.nav-btn[data-category="inicio"]').click();
    };

    els.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      els.clearSearch.classList.toggle("hidden", !state.search);
      renderAll();
    });

    els.clearSearch.onclick = () => {
      els.searchInput.value = "";
      state.search = "";
      els.clearSearch.classList.add("hidden");
      renderAll();
    };

    els.sortSelect.onchange = (e) => {
      state.sort = e.target.value;
      renderAll();
    };

    els.resetFiltersBtn.onclick = () => {
      state.category = "inicio";
      state.genre = "Todos";
      state.search = "";
      els.searchInput.value = "";
      els.clearSearch.classList.add("hidden");
      els.navBtns.forEach((b) => b.classList.toggle("active", b.dataset.category === "inicio"));
      renderGenreChips();
      renderAll();
    };

    els.clearHistoryBtn.onclick = () => {
      state.history = {};
      localStorage.removeItem("doramacine_history");
      renderAll();
      showToast("Histórico de reprodução limpo");
    };

    els.openLocalFileBtn.onclick = () => els.localFileInput.click();
    els.playerPickFileBtn.onclick = () => els.localFileInput.click();
    els.localFileInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (file) playPickedFile(file);
      e.target.value = "";
    };
    els.refreshLocalBtn.onclick = () => fetchLocalVideos(true);

    els.playM3uUrlBtn.onclick = () => {
      const url = els.m3uUrlInput.value.trim();
      if (!url) {
        showToast("Cole um link .m3u8 ou .mp4 primeiro");
        return;
      }
      startPlayback({
        id: "direct-stream",
        title: "Transmissão / Stream Direto",
        type: "tv",
        year: "Ao Vivo",
        videoUrl: url
      });
    };
    els.importM3uFileBtn.onclick = () => els.m3uFileInput.click();
    els.m3uFileInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = parseM3U(String(reader.result || ""));
        state.m3uChannels = parsed;
        localStorage.setItem("doramacine_m3u_channels", JSON.stringify(parsed));
        renderAll();
        showToast(`${parsed.length} canal(is)/stream(s) importado(s)`);
      };
      reader.readAsText(file);
      e.target.value = "";
    };
    els.clearM3uBtn.onclick = () => {
      state.m3uChannels = [];
      localStorage.removeItem("doramacine_m3u_channels");
      renderAll();
      showToast("Lista M3U limpa");
    };

    els.closeDetailsBtn.onclick = closeDetails;
    els.detailsModal.onclick = (e) => {
      if (e.target === els.detailsModal) closeDetails();
    };

    els.closePlayerBtn.onclick = closePlayer;
    els.nextEpBtn.onclick = () => {
      if (state.activeItem && state.player.epNum) {
        startPlayback(state.activeItem, state.player.season, state.player.epNum + 1);
      }
    };
    els.fullscreenBtn.onclick = () => {
      if (!document.fullscreenElement) {
        els.playerOverlay.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    };

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!els.playerOverlay.classList.contains("hidden")) closePlayer();
        else if (!els.detailsModal.classList.contains("hidden")) closeDetails();
      }
    });
  }

  async function loadCatalogFromApi() {
    try {
      const res = await fetch("/api/catalog");
      if (!res.ok) return;
      const data = await res.json();
      if (!data.items || data.items.length === 0) {
        const seedRes = await fetch("/api/catalog/seed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: CATALOG })
        });
        const seeded = await seedRes.json();
        if (seeded.items && seeded.items.length) CATALOG = seeded.items;
      } else {
        CATALOG = data.items;
      }
      renderGenreChips();
      renderHero(0);
      renderAll();
    } catch {
      // Fallback para window.MEDIA_CATALOG
    }
  }

  async function performLogin(email, code) {
    els.loginError.classList.add("hidden");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code })
      });
      const data = await res.json();
      if (!res.ok) {
        els.loginError.textContent = data.error || "Acesso negado.";
        els.loginError.classList.remove("hidden");
        return false;
      }
      localStorage.setItem("doramacine_session", JSON.stringify({
        email: data.user.email,
        code,
        name: data.user.name,
        plan: data.user.plan,
        is_admin: Boolean(data.user.is_admin)
      }));
      if (data.admin_token) {
        localStorage.setItem("doramacine_admin_token", data.admin_token);
      } else {
        localStorage.removeItem("doramacine_admin_token");
      }
      applyAuthenticatedUser(data.user);
      return true;
    } catch {
      els.loginError.textContent = "Erro ao conectar com o servidor.";
      els.loginError.classList.remove("hidden");
      return false;
    }
  }

  function applyAuthenticatedUser(user) {
    els.loginOverlay.classList.add("hidden");
    els.userDisplayName.textContent = user.name.split(" ")[0];
    els.userAvatar.textContent = user.name.slice(0, 2).toUpperCase();
    els.logoutBtn.classList.remove("hidden");
    if (els.adminNavBtn) {
      els.adminNavBtn.classList.toggle("hidden", !user.is_admin);
    }
  }

  async function initAuth() {
    els.loginForm.onsubmit = async (e) => {
      e.preventDefault();
      await performLogin(els.loginEmail.value.trim(), els.loginCode.value.trim());
    };

    els.logoutBtn.onclick = () => {
      localStorage.removeItem("doramacine_session");
      localStorage.removeItem("doramacine_admin_token");
      els.userDisplayName.textContent = "Você";
      els.logoutBtn.classList.add("hidden");
      if (els.adminNavBtn) els.adminNavBtn.classList.add("hidden");
      els.loginOverlay.classList.remove("hidden");
    };

    const params = new URLSearchParams(window.location.search);
    const urlEmail = params.get("email");
    const urlCode = params.get("code");
    if (urlEmail && urlCode) {
      els.loginEmail.value = urlEmail;
      els.loginCode.value = urlCode;
      const ok = await performLogin(urlEmail, urlCode);
      if (ok) {
        window.history.replaceState({}, "", window.location.pathname);
        return;
      }
    }

    const saved = JSON.parse(localStorage.getItem("doramacine_session") || "null");
    if (saved && saved.email && saved.code) {
      const ok = await performLogin(saved.email, saved.code);
      if (ok) return;
      localStorage.removeItem("doramacine_session");
    }
    els.loginOverlay.classList.remove("hidden");
  }

  function init() {
    saveWatchlist();
    renderGenreChips();
    renderHero(0);
    resetHeroTimer();
    bindEvents();
    renderAll();
    fetchLocalVideos(false);
    loadCatalogFromApi();
    initAuth();
  }

  init();
})();
