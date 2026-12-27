(() => {
  const BASE_CATALOG = window.MEDIA_CATALOG || [];
  const CLIENT_TOKEN_KEY = "topcine_client_token";
  const CLIENT_USER_KEY = "topcine_client_user";
  let adminCatalog = [];

  function getCatalog() {
    const vod = window.IPTVApp?.getVodCatalog ? window.IPTVApp.getVodCatalog() : [];
    return [...adminCatalog, ...vod, ...BASE_CATALOG];
  }

  async function loadAdminCatalog() {
    const token = sessionStorage.getItem(CLIENT_TOKEN_KEY) || "";
    if (!token) return;
    try {
      const res = await fetch("/api/catalog", {
        cache: "no-store",
        headers: { Authorization: "Bearer " + token }
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.items)) {
        adminCatalog = data.items;
        renderGenreChips();
        renderAll();
      }
    } catch {
      // Silencioso se offline
    }
  }

  // Estado da aplicação
  const state = {
    category: "inicio",
    genre: "Todos",
    sort: "popular",
    search: "",
    watchlist: JSON.parse(localStorage.getItem("doramacine_watchlist") || "[]"),
    history: JSON.parse(localStorage.getItem("doramacine_history") || "{}"),
    heroIndex: 0,
    heroTimer: null,
    activeItem: null,
    player: {
      playing: false,
      currentTime: 0,
      duration: 2700,
      timer: null,
      season: null,
      epNum: null
    }
  };

  // Destaques do Hero (mistura de dorama, filme e série)
  const HERO_IDS = ["pousando-no-amor", "interestelar", "alquimia-das-almas", "stranger-things", "parasita"];
  const HERO_ITEMS = HERO_IDS.map((id) => BASE_CATALOG.find((m) => m.id === id)).filter(Boolean);

  // Elementos DOM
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
    filtersBar: document.getElementById("filters-bar"),
    genreChips: document.getElementById("genre-chips"),
    sortSelect: document.getElementById("sort-select"),
    catalogSections: document.getElementById("catalog-sections"),
    continueSection: document.getElementById("continue-watching-section"),
    continueRow: document.getElementById("continue-watching-row"),
    clearHistoryBtn: document.getElementById("clear-history-btn"),
    trendingRow: document.getElementById("trending-row"),
    doramasRow: document.getElementById("doramas-row"),
    filmesRow: document.getElementById("filmes-row"),
    seriesRow: document.getElementById("series-row"),
    filteredView: document.getElementById("filtered-view"),
    iptvView: document.getElementById("iptv-view"),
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
    vodVideo: document.getElementById("vod-video"),
    playerVisual: document.getElementById("player-visual"),
    playerCenterIcon: document.getElementById("player-center-icon"),
    playerCcBox: document.getElementById("player-cc-box"),
    vodUrlPrompt: document.getElementById("vod-url-prompt"),
    vodUrlMsg: document.getElementById("vod-url-msg"),
    vodCustomUrl: document.getElementById("vod-custom-url"),
    vodLoadUrlBtn: document.getElementById("vod-load-url-btn"),
    progressContainer: document.getElementById("progress-container"),
    progressFill: document.getElementById("progress-fill"),
    playPauseBtn: document.getElementById("play-pause-btn"),
    rewindBtn: document.getElementById("rewind-btn"),
    forwardBtn: document.getElementById("forward-btn"),
    timeDisplay: document.getElementById("time-display"),
    playerAudioSelect: document.getElementById("player-audio-select"),
    nextEpBtn: document.getElementById("next-ep-btn"),
    fullscreenBtn: document.getElementById("fullscreen-btn"),
    toast: document.getElementById("toast")
  };

  // Utilitários
  function escapeXml(str) {
    return String(str).replace(/[<>&'"]/g, (c) => ({
      "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;"
    }[c]));
  }

  function typeLabel(type) {
    if (type === "dorama") return "Dorama";
    if (type === "filme") return "Filme";
    return "Série";
  }

  // Gera arte SVG cinematográfica em Data URI para pôster (2:3) ou banner (16:9)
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

    const subText = `${typeLabel(item.type).toUpperCase()} • ${item.year} • ★ ${item.rating}`;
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
          <rect x="28" y="${startY - 52}" width="92" height="24" rx="6" fill="${c1}" fill-opacity="0.88"/>
          <text x="40" y="${startY - 35}" fill="#ffffff" font-family="Inter, sans-serif" font-weight="700" font-size="12">${typeLabel(item.type).toUpperCase()}</text>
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
    showToast._t = setTimeout(() => els.toast.classList.add("hidden"), 2600);
  }
  window.showDoramaToast = showToast;

  function saveWatchlist() {
    localStorage.setItem("doramacine_watchlist", JSON.stringify(state.watchlist));
    els.watchlistCount.textContent = state.watchlist.length;
  }

  function toggleWatchlist(id) {
    const idx = state.watchlist.indexOf(id);
    const item = getCatalog().find((m) => m.id === id);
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

  // Hero Carousel
  function renderHero(index) {
    if (!HERO_ITEMS.length) return;
    state.heroIndex = (index + HERO_ITEMS.length) % HERO_ITEMS.length;
    const item = HERO_ITEMS[state.heroIndex];
    const saved = state.watchlist.includes(item.id);

    els.heroBackdrop.style.backgroundImage = `url("${createArtwork(item, "banner")}")`;
    els.heroBadges.innerHTML = `
      <span class="type-badge type-${item.type}">${typeLabel(item.type)}</span>
      <span class="tag-pill">${item.quality}</span>
      <span class="tag-pill">${item.country}</span>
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

  // Gêneros disponíveis
  function renderGenreChips() {
    const allGenres = ["Todos", ...new Set(getCatalog().flatMap((m) => m.genres || []))];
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

  // Criação de Card
  function createCardElement(item, progressPercent = null) {
    const saved = state.watchlist.includes(item.id);
    const card = document.createElement("article");
    card.className = "media-card";
    const fallbackPoster = createArtwork(item, "poster");
    const posterSrc = item.posterUrl || fallbackPoster;
    card.innerHTML = `
      <div class="card-poster">
        <img src="${posterSrc}" alt="${item.title}" loading="lazy" onerror="this.onerror=null;this.src='${fallbackPoster}'" />
        <div class="card-top-badges">
          <span class="card-quality">${item.quality}</span>
          <span class="card-rating">★ ${item.rating}</span>
        </div>
        <div class="card-hover-actions">
          <button class="icon-circle-btn play" title="Assistir agora">▶</button>
          <button class="icon-circle-btn fav ${saved ? "saved" : ""}" title="${saved ? "Remover da lista" : "Adicionar à lista"}">${saved ? "✓" : "+"}</button>
        </div>
      </div>
      ${progressPercent !== null ? `<div class="progress-mini"><div class="progress-mini-fill" style="width:${progressPercent}%"></div></div>` : ""}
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
    card.querySelector(".fav").onclick = (e) => {
      e.stopPropagation();
      toggleWatchlist(item.id);
    };
    card.onclick = () => openDetails(item.id);
    return card;
  }

  function sortItems(items) {
    const list = [...items];
    if (state.sort === "rating") return list.sort((a, b) => b.rating - a.rating);
    if (state.sort === "recent") return list.sort((a, b) => b.year - a.year);
    if (state.sort === "az") return list.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    return list.sort((a, b) => b.popularity - a.popularity);
  }

  function filterCatalog() {
    const q = state.search.trim().toLowerCase();
    return sortItems(
      getCatalog().filter((item) => {
        if (state.category === "filmes" && item.type !== "filme") return false;
        if (state.category === "doramas" && item.type !== "dorama") return false;
        if (state.category === "series" && item.type !== "serie") return false;
        if (state.category === "minha-lista" && !state.watchlist.includes(item.id)) return false;
        if (state.genre !== "Todos" && !item.genres.includes(state.genre)) return false;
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

  function renderContinueWatching() {
    const entries = Object.entries(state.history).sort((a, b) => b[1].updatedAt - a[1].updatedAt);
    if (!entries.length) {
      els.continueSection.classList.add("hidden");
      return;
    }
    els.continueSection.classList.remove("hidden");
    els.continueRow.innerHTML = "";
    entries.forEach(([id, info]) => {
      const item = getCatalog().find((m) => m.id === id);
      if (item) {
        els.continueRow.appendChild(createCardElement(item, info.percent || 25));
      }
    });
  }

  function renderAll() {
    if (state.category === "canais" && !state.search.trim()) {
      els.heroSection.classList.add("hidden");
      els.filtersBar.classList.add("hidden");
      els.catalogSections.classList.add("hidden");
      els.filteredView.classList.add("hidden");
      els.iptvView.classList.remove("hidden");
      window.IPTVApp?.activate();
      return;
    }

    els.filtersBar.classList.remove("hidden");
    els.iptvView.classList.add("hidden");
    window.IPTVApp?.deactivate();

    const isHomeMode = state.category === "inicio" && state.genre === "Todos" && !state.search.trim();

    if (isHomeMode) {
      els.heroSection.classList.remove("hidden");
      els.catalogSections.classList.remove("hidden");
      els.filteredView.classList.add("hidden");

      const cat = getCatalog();
      renderContinueWatching();
      renderShelf(els.trendingRow, sortItems(cat).slice(0, 10));
      renderShelf(els.doramasRow, sortItems(cat.filter((m) => m.type === "dorama")));
      renderShelf(els.filmesRow, sortItems(cat.filter((m) => m.type === "filme")));
      renderShelf(els.seriesRow, sortItems(cat.filter((m) => m.type === "serie")));
    } else {
      els.heroSection.classList.add("hidden");
      els.catalogSections.classList.add("hidden");
      els.filteredView.classList.remove("hidden");

      const titlesMap = {
        inicio: "Explorar Catálogo",
        filmes: "🎬 Filmes",
        doramas: "🌸 Doramas",
        series: "📺 Séries",
        "minha-lista": "❤️ Minha Lista"
      };
      let heading = titlesMap[state.category] || "Catálogo";
      if (state.genre !== "Todos") heading += ` • ${state.genre}`;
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

  // Modal de Detalhes
  async function openDetails(id) {
    const item = getCatalog().find((m) => m.id === id);
    if (!item) return;
    state.activeItem = item;

    els.modalHero.style.backgroundImage = `url("${item.posterUrl || createArtwork(item, "banner")}")`;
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

    if (item.xtreamSeriesId && !item.seasons && window.IPTVApp?.fetchXtreamSeriesSeasons) {
      els.episodesSection.classList.remove("hidden");
      els.seasonSelect.innerHTML = `<option>Carregando episódios...</option>`;
      els.episodesList.innerHTML = `<p style="color:var(--text-secondary);padding:12px;">Buscando temporadas e episódios no servidor...</p>`;
      els.detailsModal.classList.remove("hidden");
      try {
        item.seasons = await window.IPTVApp.fetchXtreamSeriesSeasons(item);
      } catch {
        item.seasons = null;
      }
    }

    if (item.seasons && Object.keys(item.seasons).length) {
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

  // Player de Vídeo Real (HTML5 + HLS.js + Proxy CORS)
  let vodHls = null;

  function formatTime(secs) {
    if (!Number.isFinite(secs) || secs < 0) return "00:00";
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function destroyVodMedia() {
    if (vodHls) {
      vodHls.destroy();
      vodHls = null;
    }
    els.vodVideo.pause();
    els.vodVideo.removeAttribute("src");
    els.vodVideo.load();
  }

  function loadVodUrl(rawUrl, item, forceDirect = false) {
    destroyVodMedia();
    els.vodUrlPrompt.classList.add("hidden");
    els.vodVideo.classList.remove("hidden");
    els.playerVisual.classList.add("hidden");

    const isM3u8 = rawUrl.toLowerCase().includes(".m3u8");
    const streamUrl = forceDirect
      ? rawUrl
      : `/api/proxy?${new URLSearchParams({ url: rawUrl, rewrite: isM3u8 ? "1" : "0" }).toString()}`;

    state.player.isRealVideo = true;
    state.player.playing = true;

    if (window.Hls && window.Hls.isSupported() && isM3u8) {
      vodHls = new window.Hls({ enableWorker: true });
      vodHls.loadSource(streamUrl);
      vodHls.attachMedia(els.vodVideo);
      vodHls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        els.vodVideo.play().catch(() => {});
      });
      vodHls.on(window.Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) return;
        if (!forceDirect) {
          loadVodUrl(rawUrl, item, true);
          return;
        }
        showToast("Não foi possível reproduzir este vídeo.");
      });
    } else {
      els.vodVideo.src = streamUrl;
      els.vodVideo.onerror = () => {
        if (!forceDirect) {
          loadVodUrl(rawUrl, item, true);
          return;
        }
        showToast("Erro ao carregar o vídeo.");
      };
      els.vodVideo.play().catch(() => {});
    }
  }

  function startPlayback(item, season = null, epNum = null) {
    state.activeItem = item;
    let subtitle = `${typeLabel(item.type)} • ${item.year || ""}`;
    let hasNext = false;
    let epObj = null;

    if (item.seasons) {
      const firstSeason = Number(Object.keys(item.seasons)[0]);
      const chosenSeason = season || firstSeason;
      const eps = item.seasons[chosenSeason] || [];
      const chosenEp = epNum || (eps[0] ? eps[0].num : 1);
      epObj = eps.find((e) => e.num === chosenEp) || eps[0];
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
    els.playerVisual.style.backgroundImage = `url("${item.posterUrl || createArtwork(item, "banner")}")`;
    els.nextEpBtn.classList.toggle("hidden", !hasNext);

    const videoUrl = epObj?.videoUrl || item.videoUrl || "";

    els.playerOverlay.classList.remove("hidden");

    if (videoUrl) {
      loadVodUrl(videoUrl, item);
      recordHistory(item.id);
    } else {
      destroyVodMedia();
      state.player.isRealVideo = false;
      state.player.playing = false;
      els.vodVideo.classList.add("hidden");
      els.playerVisual.classList.remove("hidden");
      els.vodUrlPrompt.classList.remove("hidden");
      els.vodUrlMsg.textContent = `O vídeo de "${item.title}" estará disponível em breve no TOP-CINE.`;
      updatePlayerUI();
    }
  }

  function recordHistory(id) {
    const dur = state.player.isRealVideo ? els.vodVideo.duration || 1 : state.player.duration;
    const cur = state.player.isRealVideo ? els.vodVideo.currentTime || 0 : state.player.currentTime;
    const pct = Math.max(5, Math.min(98, Math.round((cur / dur) * 100)));
    state.history[id] = { percent: pct, updatedAt: Date.now() };
    localStorage.setItem("doramacine_history", JSON.stringify(state.history));
  }

  function updatePlayerUI() {
    const cur = state.player.isRealVideo ? els.vodVideo.currentTime || 0 : state.player.currentTime;
    const dur = state.player.isRealVideo ? els.vodVideo.duration || 0 : state.player.duration;
    const pct = dur > 0 ? (cur / dur) * 100 : 0;
    const isPlaying = state.player.isRealVideo ? !els.vodVideo.paused : state.player.playing;

    els.progressFill.style.width = `${pct}%`;
    els.timeDisplay.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
    els.playPauseBtn.textContent = isPlaying ? "⏸" : "▶";
    els.playerCenterIcon.textContent = isPlaying ? "⏸" : "▶";
  }

  function togglePlayPause() {
    if (!state.player.isRealVideo) return;
    if (els.vodVideo.paused) {
      els.vodVideo.play().catch(() => {});
    } else {
      els.vodVideo.pause();
    }
    updatePlayerUI();
  }

  function closePlayer() {
    clearInterval(state.player.timer);
    destroyVodMedia();
    state.player.playing = false;
    state.player.isRealVideo = false;
    els.playerOverlay.classList.add("hidden");
    renderAll();
  }

  // Eventos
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

    els.closeDetailsBtn.onclick = closeDetails;
    els.detailsModal.onclick = (e) => {
      if (e.target === els.detailsModal) closeDetails();
    };

    els.closePlayerBtn.onclick = closePlayer;
    els.playPauseBtn.onclick = togglePlayPause;
    els.playerCenterIcon.onclick = togglePlayPause;
    els.rewindBtn.onclick = () => {
      if (state.player.isRealVideo) {
        els.vodVideo.currentTime = Math.max(0, (els.vodVideo.currentTime || 0) - 10);
      }
      updatePlayerUI();
    };
    els.forwardBtn.onclick = () => {
      if (state.player.isRealVideo) {
        els.vodVideo.currentTime = Math.min(els.vodVideo.duration || 0, (els.vodVideo.currentTime || 0) + 10);
      }
      updatePlayerUI();
    };
    els.progressContainer.onclick = (e) => {
      if (!state.player.isRealVideo || !els.vodVideo.duration) return;
      const rect = els.progressContainer.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      els.vodVideo.currentTime = ratio * els.vodVideo.duration;
      updatePlayerUI();
    };
    els.vodVideo.addEventListener("timeupdate", () => {
      updatePlayerUI();
      if (state.activeItem && Math.floor(els.vodVideo.currentTime) % 5 === 0) {
        recordHistory(state.activeItem.id);
      }
    });
    els.vodVideo.addEventListener("loadedmetadata", updatePlayerUI);
    els.vodVideo.addEventListener("durationchange", updatePlayerUI);
    els.vodVideo.addEventListener("play", updatePlayerUI);
    els.vodVideo.addEventListener("pause", updatePlayerUI);
    els.vodVideo.addEventListener("click", togglePlayPause);
    els.vodVideo.addEventListener("dblclick", () => {
      if (!document.fullscreenElement) {
        els.playerOverlay.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    });
    els.playerAudioSelect.onchange = updatePlayerUI;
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

    setupHorizontalNavigation();
  }

  function setupHorizontalNavigation() {
    // Permite rolar lateralmente os botões do menu superior com a roda do mouse
    const navLinks = document.getElementById("nav-links");
    if (navLinks) {
      navLinks.addEventListener(
        "wheel",
        (e) => {
          if (navLinks.scrollWidth > navLinks.clientWidth && Math.abs(e.deltaY) > 0) {
            e.preventDefault();
            navLinks.scrollLeft += e.deltaY;
          }
        },
        { passive: false }
      );
    }

    // Adiciona setas ‹ › e arrasto com o mouse em todas as prateleiras (.cards-row)
    document.querySelectorAll(".cards-row").forEach((row) => {
      if (row.parentElement.classList.contains("shelf-carousel")) return;
      const wrapper = document.createElement("div");
      wrapper.className = "shelf-carousel";
      row.parentNode.insertBefore(wrapper, row);
      wrapper.appendChild(row);

      const prevBtn = document.createElement("button");
      prevBtn.className = "shelf-arrow prev";
      prevBtn.type = "button";
      prevBtn.setAttribute("aria-label", "Rolar para a esquerda");
      prevBtn.textContent = "‹";
      prevBtn.onclick = () => row.scrollBy({ left: -660, behavior: "smooth" });

      const nextBtn = document.createElement("button");
      nextBtn.className = "shelf-arrow next";
      nextBtn.type = "button";
      nextBtn.setAttribute("aria-label", "Rolar para a direita");
      nextBtn.textContent = "›";
      nextBtn.onclick = () => row.scrollBy({ left: 660, behavior: "smooth" });

      wrapper.appendChild(prevBtn);
      wrapper.appendChild(nextBtn);

      // Arrastar com o mouse para jogar pro lado
      let isDown = false;
      let startX = 0;
      let scrollLeft = 0;
      row.addEventListener("mousedown", (e) => {
        if (e.target.closest("button")) return;
        isDown = true;
        startX = e.pageX - row.offsetLeft;
        scrollLeft = row.scrollLeft;
      });
      window.addEventListener("mouseup", () => {
        isDown = false;
      });
      row.addEventListener("mousemove", (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - row.offsetLeft;
        row.scrollLeft = scrollLeft - (x - startX) * 1.4;
      });
    });
  }

  // Inicialização com bloqueio por Login + Código (sem entrada automática)
  async function initClientGate() {
    const screen = document.getElementById("client-login-screen");
    const form = document.getElementById("client-login-form");
    const userInput = document.getElementById("client-login-user");
    const codeInput = document.getElementById("client-login-code");
    const errEl = document.getElementById("client-login-error");
    const profileName = document.getElementById("client-profile-name");
    const logoutBtn = document.getElementById("client-logout-btn");

    const unlock = (username) => {
      if (profileName && username) profileName.textContent = username;
      screen?.classList.add("hidden");
      loadAdminCatalog();
    };

    const lock = () => {
      sessionStorage.removeItem(CLIENT_TOKEN_KEY);
      sessionStorage.removeItem(CLIENT_USER_KEY);
      if (userInput) userInput.value = "";
      if (codeInput) codeInput.value = "";
      screen?.classList.remove("hidden");
    };

    if (logoutBtn) {
      logoutBtn.onclick = () => {
        lock();
      };
    }

    const existingToken = sessionStorage.getItem(CLIENT_TOKEN_KEY) || "";
    if (existingToken) {
      try {
        const res = await fetch("/api/client/verify", {
          headers: { Authorization: "Bearer " + existingToken }
        });
        if (res.ok) {
          unlock(sessionStorage.getItem(CLIENT_USER_KEY) || "Cliente");
          return;
        }
      } catch {
        // Segue para tela de login manual
      }
      lock();
    }

    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        errEl?.classList.add("hidden");
        const username = userInput.value.trim();
        const code = codeInput.value.trim();
        try {
          const res = await fetch("/api/client/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, code })
          });
          const data = await res.json();
          if (!res.ok) {
            if (errEl) {
              errEl.textContent = data.error || "Login ou código inválido.";
              errEl.classList.remove("hidden");
            }
            return;
          }
          sessionStorage.setItem(CLIENT_TOKEN_KEY, data.token);
          sessionStorage.setItem(CLIENT_USER_KEY, data.username);
          unlock(data.username);
        } catch {
          if (errEl) {
            errEl.textContent = "Erro de conexão com o servidor.";
            errEl.classList.remove("hidden");
          }
        }
      });
    }
  }

  function init() {
    saveWatchlist();
    renderGenreChips();
    renderHero(0);
    resetHeroTimer();
    bindEvents();
    renderAll();
    initClientGate();

    // Sincronizar barra inferior mobile
    document.querySelectorAll(".mobile-nav-btn[data-category]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.dataset.category;
        const targetBtn = document.querySelector(`.nav-btn[data-category="${cat}"]`);
        if (targetBtn) targetBtn.click();
        document.querySelectorAll(".mobile-nav-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.category === cat);
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  window.refreshDoramaCatalog = () => {
    renderGenreChips();
    renderAll();
  };

  init();
})();
