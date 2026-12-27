(() => {
  const STORAGE_PLAYLISTS = "doramacine_iptv_playlists_v1";
  const STORAGE_ACTIVE_PL = "doramacine_iptv_active_pl_v1";
  const STORAGE_FAVS = "doramacine_iptv_favs_v1";
  const STORAGE_RECENTS = "doramacine_iptv_recents_v1";
  const STORAGE_PROXY = "doramacine_iptv_proxy_v1";

  const PRESET_LISTS = [
    {
      id: "preset-br",
      name: "🇧🇷 Brasil (TV Aberta)",
      desc: "Canais abertos e regionais do Brasil",
      url: "https://iptv-org.github.io/iptv/countries/br.m3u",
      epgUrl: ""
    },
    {
      id: "preset-por",
      name: "🇵🇹🇧🇷 Língua Portuguesa",
      desc: "Canais em português (Brasil, Portugal e mais)",
      url: "https://iptv-org.github.io/iptv/languages/por.m3u",
      epgUrl: ""
    },
    {
      id: "preset-sports",
      name: "⚽ Esportes ao Vivo",
      desc: "Canais gratuitos de esportes e competições",
      url: "https://iptv-org.github.io/iptv/categories/sports.m3u",
      epgUrl: ""
    },
    {
      id: "preset-news",
      name: "📰 Notícias ao Vivo",
      desc: "Principais redes de notícias do Brasil e do mundo",
      url: "https://iptv-org.github.io/iptv/categories/news.m3u",
      epgUrl: ""
    },
    {
      id: "preset-movies",
      name: "🎬 Filmes & Entretenimento (TV)",
      desc: "Canais de TV gratuitos de filmes e séries",
      url: "https://iptv-org.github.io/iptv/categories/movies.m3u",
      epgUrl: ""
    },
    {
      id: "preset-music",
      name: "🎵 Música & Clipes",
      desc: "Canais musicais e shows ao vivo",
      url: "https://iptv-org.github.io/iptv/categories/music.m3u",
      epgUrl: ""
    },
    {
      id: "preset-anime",
      name: "✨ Animação & Infantil",
      desc: "Canais de animação, desenhos e cultura pop",
      url: "https://iptv-org.github.io/iptv/categories/animation.m3u",
      epgUrl: ""
    },
    {
      id: "preset-docs",
      name: "🌍 Documentários & Cultura",
      desc: "Canais educativos, ciência e documentários",
      url: "https://iptv-org.github.io/iptv/categories/documentary.m3u",
      epgUrl: ""
    },
    {
      id: "preset-entertainment",
      name: "🎭 Entretenimento & Variedades",
      desc: "Canais de variedades, talk shows e cultura pop",
      url: "https://iptv-org.github.io/iptv/categories/entertainment.m3u",
      epgUrl: ""
    },
    {
      id: "preset-kids",
      name: "🧸 Infantil & Família",
      desc: "Canais infantis e programação para toda a família",
      url: "https://iptv-org.github.io/iptv/categories/kids.m3u",
      epgUrl: ""
    },
    {
      id: "preset-lifestyle",
      name: "🍳 Estilo de Vida & Culinária",
      desc: "Gastronomia, viagens, casa e bem-estar",
      url: "https://iptv-org.github.io/iptv/categories/lifestyle.m3u",
      epgUrl: ""
    },
    {
      id: "preset-classic",
      name: "🎞️ Clássicos da TV",
      desc: "Canais dedicados a filmes e séries clássicas",
      url: "https://iptv-org.github.io/iptv/categories/classic.m3u",
      epgUrl: ""
    }
  ];

  const state = {
    initialized: false,
    playlists: [],
    activePlaylistId: null,
    activeGroup: "__ALL__",
    search: "",
    favorites: JSON.parse(localStorage.getItem(STORAGE_FAVS) || "[]"),
    recents: JSON.parse(localStorage.getItem(STORAGE_RECENTS) || "[]"),
    useProxy: localStorage.getItem(STORAGE_PROXY) !== "false",
    currentChannel: null,
    hls: null,
    mpegtsPlayer: null,
    connectTimeout: null,
    epgData: {}, // { channelIdOrName: [{ start, stop, title, desc }] }
    epgTimer: null
  };

  // DOM
  const els = {
    playlistSelect: document.getElementById("iptv-playlist-select"),
    addBtn: document.getElementById("iptv-add-btn"),
    refreshBtn: document.getElementById("iptv-refresh-btn"),
    deletePlaylistBtn: document.getElementById("iptv-delete-playlist-btn"),
    channelSearch: document.getElementById("iptv-channel-search"),
    proxyCheckbox: document.getElementById("iptv-proxy-checkbox"),
    totalChannels: document.getElementById("iptv-total-channels"),
    groupsList: document.getElementById("iptv-groups-list"),
    activeGroupTitle: document.getElementById("iptv-active-group-title"),
    filteredCount: document.getElementById("iptv-filtered-count"),
    channelsList: document.getElementById("iptv-channels-list"),
    videoWrapper: document.getElementById("iptv-video-wrapper"),
    video: document.getElementById("iptv-video"),
    videoOverlay: document.getElementById("iptv-video-overlay"),
    overlayTitle: document.getElementById("iptv-overlay-title"),
    overlaySub: document.getElementById("iptv-overlay-sub"),
    retryBtn: document.getElementById("iptv-retry-btn"),
    nextChBtn: document.getElementById("iptv-next-ch-btn"),
    liveStatus: document.getElementById("iptv-live-status"),
    statusText: document.getElementById("iptv-status-text"),
    playBtn: document.getElementById("iptv-play-btn"),
    muteBtn: document.getElementById("iptv-mute-btn"),
    volume: document.getElementById("iptv-volume"),
    qualitySelect: document.getElementById("iptv-quality-select"),
    audioSelect: document.getElementById("iptv-audio-select"),
    pipBtn: document.getElementById("iptv-pip-btn"),
    fsBtn: document.getElementById("iptv-fs-btn"),
    nowLogo: document.getElementById("iptv-now-logo"),
    nowName: document.getElementById("iptv-now-name"),
    nowGroup: document.getElementById("iptv-now-group"),
    nowFavBtn: document.getElementById("iptv-now-fav-btn"),
    epgNow: document.getElementById("iptv-epg-now"),
    epgNext: document.getElementById("iptv-epg-next"),
    epgProgressTrack: document.getElementById("iptv-epg-progress-track"),
    epgProgressFill: document.getElementById("iptv-epg-progress-fill"),
    // Modal
    modal: document.getElementById("iptv-modal"),
    closeModalBtn: document.getElementById("close-iptv-modal-btn"),
    tabs: document.querySelectorAll(".iptv-tab"),
    panes: document.querySelectorAll(".iptv-tab-pane"),
    urlName: document.getElementById("iptv-url-name"),
    urlInput: document.getElementById("iptv-url-input"),
    epgInput: document.getElementById("iptv-epg-input"),
    submitUrlBtn: document.getElementById("iptv-submit-url-btn"),
    fileName: document.getElementById("iptv-file-name"),
    fileInput: document.getElementById("iptv-file-input"),
    rawInput: document.getElementById("iptv-raw-input"),
    submitFileBtn: document.getElementById("iptv-submit-file-btn"),
    xtName: document.getElementById("iptv-xt-name"),
    xtServer: document.getElementById("iptv-xt-server"),
    xtUser: document.getElementById("iptv-xt-user"),
    xtPass: document.getElementById("iptv-xt-pass"),
    submitXtreamBtn: document.getElementById("iptv-submit-xtream-btn"),
    presetsGrid: document.getElementById("iptv-presets-grid")
  };

  function toast(msg) {
    if (window.showDoramaToast) window.showDoramaToast(msg);
  }

  function proxyUrl(targetUrl, ua = "", ref = "", rewrite = true) {
    const params = new URLSearchParams({ url: targetUrl });
    if (ua) params.set("ua", ua);
    if (ref) params.set("ref", ref);
    if (rewrite) params.set("rewrite", "1");
    return `/api/proxy?${params.toString()}`;
  }

  async function fetchWithFallback(url, asText = true) {
    // Tenta via proxy local primeiro para evitar bloqueios CORS
    const target = state.useProxy ? proxyUrl(url, "", "", false) : url;
    const res = await fetch(target);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return asText ? await res.text() : await res.json();
  }

  // Parser M3U / M3U8 completo (compatível com IPTVnator)
  function parseM3U(content) {
    const lines = content.replace(/\r/g, "").split("\n");
    const channels = [];
    let epgUrl = "";
    let current = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      if (line.startsWith("#EXTM3U")) {
        const tvgMatch = line.match(/(?:url-tvg|x-tvg-url)="([^"]+)"/i);
        if (tvgMatch) epgUrl = tvgMatch[1].split(",")[0].trim();
        continue;
      }

      if (line.startsWith("#EXTINF:")) {
        const commaIdx = line.lastIndexOf(",");
        const metaPart = commaIdx !== -1 ? line.slice(0, commaIdx) : line;
        const namePart = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : "Canal sem nome";

        const getAttr = (attr) => {
          const m = metaPart.match(new RegExp(`${attr}="([^"]*)"`, "i"));
          return m ? m[1].trim() : "";
        };

        current = {
          id: "",
          name: namePart || getAttr("tvg-name") || "Canal",
          tvgId: getAttr("tvg-id"),
          tvgName: getAttr("tvg-name"),
          logo: getAttr("tvg-logo"),
          group: getAttr("group-title") || "Geral",
          userAgent: "",
          referer: "",
          url: ""
        };
        continue;
      }

      if (line.startsWith("#EXTGRP:") && current) {
        const grp = line.slice(8).trim();
        if (grp) current.group = grp;
        continue;
      }

      if (line.startsWith("#EXTVLCOPT:") && current) {
        const opt = line.slice(11).trim();
        if (opt.toLowerCase().startsWith("http-user-agent=")) {
          current.userAgent = opt.slice(16).trim();
        } else if (opt.toLowerCase().startsWith("http-referrer=")) {
          current.referer = opt.slice(14).trim();
        }
        continue;
      }

      if (!line.startsWith("#") && (line.startsWith("http://") || line.startsWith("https://"))) {
        if (!current) {
          current = {
            id: "",
            name: `Canal ${channels.length + 1}`,
            tvgId: "",
            tvgName: "",
            logo: "",
            group: "Geral",
            userAgent: "",
            referer: "",
            url: ""
          };
        }
        current.url = line;
        current.id = `${current.tvgId || current.name}__${line}`.slice(0, 120);
        channels.push(current);
        current = null;
      }
    }

    return { channels, epgUrl };
  }

  // Parser XMLTV (EPG)
  function parseXMLTVTime(str) {
    // Ex: 20261227103000 -0300
    const m = str.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-]\d{4})?/);
    if (!m) return 0;
    const [, y, mo, d, h, mi, s, tz] = m;
    const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}${tz ? tz.slice(0, 3) + ":" + tz.slice(3) : "Z"}`;
    const t = Date.parse(iso);
    return Number.isNaN(t) ? 0 : t;
  }

  function parseXMLTV(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, "text/xml");
    const map = {};
    const progs = doc.querySelectorAll("programme");
    const now = Date.now();
    const windowEnd = now + 24 * 3600 * 1000;

    progs.forEach((p) => {
      const ch = p.getAttribute("channel");
      const start = parseXMLTVTime(p.getAttribute("start") || "");
      const stop = parseXMLTVTime(p.getAttribute("stop") || "");
      if (!ch || !start || !stop || stop < now - 3600000 || start > windowEnd) return;
      const title = p.querySelector("title")?.textContent?.trim() || "Sem título";
      const desc = p.querySelector("desc")?.textContent?.trim() || "";
      if (!map[ch]) map[ch] = [];
      map[ch].push({ start, stop, title, desc });
    });

    Object.values(map).forEach((arr) => arr.sort((a, b) => a.start - b.start));
    return map;
  }

  async function loadEPG(epgUrl) {
    if (!epgUrl) return;
    try {
      const xml = await fetchWithFallback(epgUrl, true);
      state.epgData = parseXMLTV(xml);
      if (state.currentChannel) updateChannelEPG(state.currentChannel);
    } catch {
      // EPG opcional; falha silenciosa
    }
  }

  // Xtream Codes API (Canais ao Vivo + Filmes VOD + Séries/Doramas)
  async function loadXtreamPlaylist({ name, server, username, password }) {
    const base = server.replace(/\/+$/, "");
    const apiBase = `${base}/player_api.php?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`;

    const [catData, streamData, vodData, seriesData] = await Promise.all([
      fetchWithFallback(`${apiBase}&action=get_live_categories`, false).catch(() => []),
      fetchWithFallback(`${apiBase}&action=get_live_streams`, false).catch(() => []),
      fetchWithFallback(`${apiBase}&action=get_vod_streams`, false).catch(() => []),
      fetchWithFallback(`${apiBase}&action=get_series`, false).catch(() => [])
    ]);

    const catMap = {};
    if (Array.isArray(catData)) {
      catData.forEach((c) => {
        catMap[String(c.category_id)] = c.category_name || "Geral";
      });
    }

    const channels = (Array.isArray(streamData) ? streamData : []).map((s) => ({
      id: `xt_${s.stream_id}`,
      streamId: s.stream_id,
      name: s.name || `Canal ${s.stream_id}`,
      tvgId: s.epg_channel_id || "",
      tvgName: s.name || "",
      logo: s.stream_icon || "",
      group: catMap[String(s.category_id)] || "Ao Vivo",
      userAgent: "",
      referer: "",
      url: `${base}/live/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${s.stream_id}.m3u8`,
      fallbackUrl: `${base}/live/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${s.stream_id}.ts`
    }));

    const vodItems = [];
    if (Array.isArray(vodData)) {
      vodData.slice(0, 500).forEach((v) => {
        const ext = v.container_extension || "mp4";
        const title = v.name || `Filme ${v.stream_id}`;
        const isDorama = /dorama|korea|coreia|k-drama|kdrama/i.test(title);
        vodItems.push({
          id: `xt_vod_${v.stream_id}`,
          title,
          type: isDorama ? "dorama" : "filme",
          year: Number(v.year) || 2024,
          rating: Number(v.rating_5based ? v.rating_5based * 2 : v.rating) || 8.5,
          popularity: 90,
          quality: "HD",
          audio: "IPTV VOD",
          country: isDorama ? "Coreia do Sul" : "Internacional",
          genres: ["IPTV VOD"],
          cast: "Catálogo Xtream Codes",
          duration: "Filme VOD",
          posterUrl: v.stream_icon || "",
          colors: ["#e50914", "#111827"],
          synopsis: "Filme importado da sua lista Xtream Codes.",
          videoUrl: `${base}/movie/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${v.stream_id}.${ext}`
        });
      });
    }

    if (Array.isArray(seriesData)) {
      seriesData.slice(0, 400).forEach((sr) => {
        const title = sr.name || `Série ${sr.series_id}`;
        const isDorama = /dorama|korea|coreia|k-drama|kdrama/i.test(`${title} ${sr.genre || ""}`);
        vodItems.push({
          id: `xt_ser_${sr.series_id}`,
          xtreamSeriesId: sr.series_id,
          xtreamAuth: { server: base, username, password },
          title,
          type: isDorama ? "dorama" : "serie",
          year: Number((sr.releaseDate || "").slice(0, 4)) || 2024,
          rating: Number(sr.rating_5based ? sr.rating_5based * 2 : sr.rating) || 8.8,
          popularity: 92,
          quality: "HD",
          audio: "IPTV Séries",
          country: isDorama ? "Coreia do Sul" : "Internacional",
          genres: sr.genre ? sr.genre.split(",").map((g) => g.trim()).filter(Boolean) : ["Série IPTV"],
          cast: sr.cast || "Catálogo Xtream Codes",
          duration: "Série VOD",
          posterUrl: sr.cover || "",
          colors: isDorama ? ["#ec4899", "#311042"] : ["#6366f1", "#181830"],
          synopsis: sr.plot || "Série importada da sua lista Xtream Codes."
        });
      });
    }

    return {
      id: `xt_${Date.now()}`,
      name: name || `Xtream (${username})`,
      type: "xtream",
      xtream: { server: base, username, password },
      epgUrl: "",
      channels,
      vodItems
    };
  }

  async function fetchXtreamSeriesSeasons(item) {
    const { server, username, password } = item.xtreamAuth;
    const url = `${server}/player_api.php?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}&action=get_series_info&series_id=${item.xtreamSeriesId}`;
    const info = await fetchWithFallback(url, false);
    const seasons = {};
    const episodesBySeason = info?.episodes || {};
    Object.keys(episodesBySeason).forEach((sKey) => {
      const eps = Array.isArray(episodesBySeason[sKey]) ? episodesBySeason[sKey] : [];
      seasons[sKey] = eps.map((ep, idx) => {
        const ext = ep.container_extension || "mp4";
        return {
          num: Number(ep.episode_num) || idx + 1,
          title: ep.title || `Episódio ${ep.episode_num || idx + 1}`,
          duration: ep.info?.duration || "45 min",
          desc: ep.info?.plot || "",
          videoUrl: `${server}/series/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${ep.id}.${ext}`
        };
      });
    });
    return seasons;
  }

  function getVodCatalog() {
    const all = [];
    state.playlists.forEach((pl) => {
      if (Array.isArray(pl.vodItems)) {
        all.push(...pl.vodItems);
      }
      // Também extrai filmes/doramas/séries de listas M3U que contenham grupos VOD ou .mp4/.mkv
      (pl.channels || []).forEach((ch, idx) => {
        const grp = (ch.group || "").toLowerCase();
        const isVodFile = /\.(mp4|mkv|avi|mov)(\?|$)/i.test(ch.url);
        const isDoramaGrp = /dorama|kdrama|k-drama|novela/i.test(grp);
        const isMovieGrp = /filme|movie|cinema|vod/i.test(grp);
        const isSeriesGrp = /serie|série|series|anime/i.test(grp);
        if (!isVodFile && !isDoramaGrp && !isMovieGrp && !isSeriesGrp) return;

        let type = "filme";
        if (isDoramaGrp) type = "dorama";
        else if (isSeriesGrp) type = "serie";

        all.push({
          id: `m3u_vod_${pl.id}_${idx}`,
          title: ch.name,
          type,
          year: 2024,
          rating: 8.5,
          popularity: 85,
          quality: "HD",
          audio: "IPTV M3U",
          country: isDoramaGrp ? "Ásia" : "Internacional",
          genres: [ch.group || "IPTV VOD"],
          cast: pl.name,
          duration: type === "filme" ? "Filme" : "Episódio / Stream",
          posterUrl: ch.logo || "",
          colors: type === "dorama" ? ["#ec4899", "#311042"] : ["#e50914", "#111827"],
          synopsis: `Importado da lista "${pl.name}" (${ch.group || "VOD"}).`,
          videoUrl: ch.url
        });
      });
    });
    return all;
  }

  function savePlaylists() {
    try {
      // Evita estourar quota do localStorage caso a lista seja gigante (> 4000 canais)
      const compact = state.playlists.map((pl) => ({
        ...pl,
        channels: pl.channels.slice(0, 3500)
      }));
      localStorage.setItem(STORAGE_PLAYLISTS, JSON.stringify(compact));
      if (state.activePlaylistId) {
        localStorage.setItem(STORAGE_ACTIVE_PL, state.activePlaylistId);
      }
    } catch {
      toast("Lista muito grande para salvar offline; mantida na sessão.");
    }
  }

  function getActivePlaylist() {
    return state.playlists.find((p) => p.id === state.activePlaylistId) || state.playlists[0] || null;
  }

  function addOrUpdatePlaylist(pl) {
    const idx = state.playlists.findIndex((p) => p.id === pl.id);
    if (idx !== -1) state.playlists[idx] = pl;
    else state.playlists.push(pl);
    state.activePlaylistId = pl.id;
    state.activeGroup = "__ALL__";
    savePlaylists();
    renderPlaylistSelect();
    renderGroups();
    renderChannels();
    window.refreshDoramaCatalog?.();
    if (pl.epgUrl) loadEPG(pl.epgUrl);
  }

  async function importFromUrl(name, url, epgUrl = "") {
    toast("Carregando lista IPTV...");
    const text = await fetchWithFallback(url, true);
    const parsed = parseM3U(text);
    if (!parsed.channels.length) {
      throw new Error("Nenhum canal encontrado nessa lista M3U.");
    }
    const pl = {
      id: `url_${btoa(unescape(encodeURIComponent(url))).slice(0, 16)}`,
      name: name || "Lista M3U",
      type: "url",
      url,
      epgUrl: epgUrl || parsed.epgUrl || "",
      channels: parsed.channels
    };
    addOrUpdatePlaylist(pl);
    toast(`${pl.channels.length} canais carregados em "${pl.name}"!`);
  }

  function importFromRaw(name, rawText) {
    const parsed = parseM3U(rawText);
    if (!parsed.channels.length) {
      throw new Error("Nenhum canal válido encontrado no texto M3U.");
    }
    const pl = {
      id: `raw_${Date.now()}`,
      name: name || "Lista Local",
      type: "raw",
      epgUrl: parsed.epgUrl || "",
      channels: parsed.channels
    };
    addOrUpdatePlaylist(pl);
    toast(`${pl.channels.length} canais importados!`);
  }

  // Renderização
  function renderPlaylistSelect() {
    els.playlistSelect.innerHTML = "";
    if (!state.playlists.length) {
      els.playlistSelect.innerHTML = `<option value="">Nenhuma lista carregada</option>`;
      return;
    }
    state.playlists.forEach((pl) => {
      const opt = document.createElement("option");
      opt.value = pl.id;
      opt.textContent = `${pl.name} (${pl.channels.length})`;
      if (pl.id === state.activePlaylistId) opt.selected = true;
      els.playlistSelect.appendChild(opt);
    });
  }

  function renderGroups() {
    const pl = getActivePlaylist();
    const channels = pl ? pl.channels : [];
    els.totalChannels.textContent = channels.length;

    const groupCounts = {};
    channels.forEach((ch) => {
      const g = ch.group || "Geral";
      groupCounts[g] = (groupCounts[g] || 0) + 1;
    });

    const favCount = channels.filter((c) => state.favorites.includes(c.id)).length;
    const recentCount = channels.filter((c) => state.recents.includes(c.id)).length;

    const items = [
      { key: "__ALL__", label: "📺 Todos os Canais", count: channels.length },
      { key: "__FAVS__", label: "★ Favoritos", count: favCount },
      { key: "__RECENTS__", label: "🕒 Recentes", count: recentCount },
      ...Object.keys(groupCounts)
        .sort((a, b) => a.localeCompare(b, "pt-BR"))
        .map((g) => ({ key: g, label: g, count: groupCounts[g] }))
    ];

    els.groupsList.innerHTML = items
      .map(
        (it) => `
      <button class="iptv-group-btn ${state.activeGroup === it.key ? "active" : ""}" data-group="${escapeHtml(it.key)}">
        <span class="iptv-group-name">${escapeHtml(it.label)}</span>
        <span class="iptv-group-count">${it.count}</span>
      </button>`
      )
      .join("");

    els.groupsList.querySelectorAll(".iptv-group-btn").forEach((btn) => {
      btn.onclick = () => {
        state.activeGroup = btn.dataset.group;
        renderGroups();
        renderChannels();
      };
    });
  }

  function getFilteredChannels() {
    const pl = getActivePlaylist();
    if (!pl) return [];
    const q = state.search.trim().toLowerCase();

    return pl.channels.filter((ch) => {
      if (state.activeGroup === "__FAVS__" && !state.favorites.includes(ch.id)) return false;
      if (state.activeGroup === "__RECENTS__" && !state.recents.includes(ch.id)) return false;
      if (
        state.activeGroup !== "__ALL__" &&
        state.activeGroup !== "__FAVS__" &&
        state.activeGroup !== "__RECENTS__" &&
        (ch.group || "Geral") !== state.activeGroup
      ) {
        return false;
      }
      if (q) {
        const hay = `${ch.name} ${ch.group}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderChannels() {
    const list = getFilteredChannels();
    const titles = {
      __ALL__: "Todos os Canais",
      __FAVS__: "★ Canais Favoritos",
      __RECENTS__: "🕒 Assistidos Recentemente"
    };
    els.activeGroupTitle.textContent = titles[state.activeGroup] || state.activeGroup;
    els.filteredCount.textContent = list.length;

    if (!list.length) {
      els.channelsList.innerHTML = `
        <div class="iptv-empty-channels">
          <p>Nenhum canal encontrado nesta categoria.</p>
        </div>`;
      return;
    }

    // Renderiza até 400 canais por vez para manter fluidez instantânea
    const visible = list.slice(0, 400);
    els.channelsList.innerHTML = "";

    const frag = document.createDocumentFragment();
    visible.forEach((ch) => {
      const isFav = state.favorites.includes(ch.id);
      const isActive = state.currentChannel && state.currentChannel.id === ch.id;
      const row = document.createElement("div");
      row.className = `iptv-channel-row ${isActive ? "active" : ""}`;

      const initials = (ch.name || "TV").slice(0, 2).toUpperCase();
      row.innerHTML = `
        <div class="iptv-ch-logo-wrap">
          ${
            ch.logo
              ? `<img src="${escapeHtml(ch.logo)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
                 <span class="iptv-ch-initials" style="display:none">${escapeHtml(initials)}</span>`
              : `<span class="iptv-ch-initials">${escapeHtml(initials)}</span>`
          }
        </div>
        <div class="iptv-ch-meta">
          <div class="iptv-ch-name" title="${escapeHtml(ch.name)}">${escapeHtml(ch.name)}</div>
          <div class="iptv-ch-group">${escapeHtml(ch.group || "Geral")}</div>
        </div>
        <button class="iptv-fav-star ${isFav ? "saved" : ""}" title="${isFav ? "Remover dos favoritos" : "Favoritar"}">${isFav ? "★" : "☆"}</button>
      `;

      row.querySelector(".iptv-fav-star").onclick = (e) => {
        e.stopPropagation();
        toggleFavorite(ch);
      };
      row.onclick = () => playChannel(ch);
      frag.appendChild(row);
    });

    els.channelsList.appendChild(frag);
    if (list.length > 400) {
      const info = document.createElement("div");
      info.className = "iptv-more-hint";
      info.textContent = `Mostrando 400 de ${list.length} canais. Use a busca para filtrar os demais.`;
      els.channelsList.appendChild(info);
    }
  }

  function toggleFavorite(ch) {
    const idx = state.favorites.indexOf(ch.id);
    if (idx === -1) {
      state.favorites.push(ch.id);
      toast(`"${ch.name}" adicionado aos Favoritos`);
    } else {
      state.favorites.splice(idx, 1);
      toast(`"${ch.name}" removido dos Favoritos`);
    }
    localStorage.setItem(STORAGE_FAVS, JSON.stringify(state.favorites));
    renderGroups();
    renderChannels();
    updateNowFavBtn();
  }

  function updateNowFavBtn() {
    if (!state.currentChannel) {
      els.nowFavBtn.classList.add("hidden");
      return;
    }
    els.nowFavBtn.classList.remove("hidden");
    const isFav = state.favorites.includes(state.currentChannel.id);
    els.nowFavBtn.textContent = isFav ? "★ Favoritado" : "☆ Favoritar";
  }

  // Player HLS.js + mpegts.js + HTML5 Video
  function destroyHls() {
    clearTimeout(state.connectTimeout);
    if (state.hls) {
      state.hls.destroy();
      state.hls = null;
    }
    if (state.mpegtsPlayer) {
      try {
        state.mpegtsPlayer.pause();
        state.mpegtsPlayer.unload();
        state.mpegtsPlayer.detachMediaElement();
        state.mpegtsPlayer.destroy();
      } catch {}
      state.mpegtsPlayer = null;
    }
    els.video.pause();
    els.video.removeAttribute("src");
    els.video.load();
    els.qualitySelect.classList.add("hidden");
    els.audioSelect.classList.add("hidden");
  }

  function playChannel(ch, forceDirect = false) {
    state.currentChannel = ch;

    // Registrar recente
    state.recents = [ch.id, ...state.recents.filter((id) => id !== ch.id)].slice(0, 30);
    localStorage.setItem(STORAGE_RECENTS, JSON.stringify(state.recents));

    renderChannels();
    updateNowChannelInfo(ch);
    updateChannelEPG(ch);

    destroyHls();

    const useProxyNow = state.useProxy && !forceDirect;
    const lowerUrl = ch.url.toLowerCase();
    const isDirectVideo = /\.(mp4|webm|mkv|mp3)(\?|$)/.test(lowerUrl);
    const isRawTs = /\.(ts)(\?|$)/.test(lowerUrl) || (!lowerUrl.includes(".m3u8") && !isDirectVideo && /:\d+/.test(lowerUrl));
    const isM3u8 = !isDirectVideo && !isRawTs;
    const streamUrl = useProxyNow ? proxyUrl(ch.url, ch.userAgent, ch.referer, isM3u8) : ch.url;

    els.videoOverlay.classList.remove("hidden");
    els.overlayTitle.textContent = ch.name;
    els.overlaySub.textContent = "Conectando ao sinal ao vivo...";
    els.retryBtn.classList.add("hidden");
    els.nextChBtn.classList.add("hidden");
    els.liveStatus.classList.remove("hidden");
    els.statusText.textContent = "CONECTANDO";

    const showOffline = (msg) => {
      clearTimeout(state.connectTimeout);
      els.videoOverlay.classList.remove("hidden");
      els.overlayTitle.textContent = `Sinal indisponível: ${ch.name}`;
      els.overlaySub.textContent = msg || "O servidor do canal não respondeu ou está fora do ar no momento.";
      els.retryBtn.classList.remove("hidden");
      els.nextChBtn.classList.remove("hidden");
      els.statusText.textContent = "OFFLINE";
    };

    state.connectTimeout = setTimeout(() => {
      if (els.statusText.textContent === "CONECTANDO") {
        destroyHls();
        showOffline("Tempo esgotado ao conectar ao canal. Tente outro canal na lista.");
      }
    }, 12000);

    if (isRawTs && window.mpegts && window.mpegts.getFeatureList().mseLivePlayback) {
      const player = window.mpegts.createPlayer(
        { type: "mpegts", isLive: true, url: streamUrl },
        { enableWorker: true, lazyLoadMaxDuration: 3 * 60, seekType: "range" }
      );
      state.mpegtsPlayer = player;
      player.attachMediaElement(els.video);
      player.load();
      player.play().catch(() => {});

      els.video.onplaying = () => {
        clearTimeout(state.connectTimeout);
        els.videoOverlay.classList.add("hidden");
        els.statusText.textContent = "AO VIVO";
        els.playBtn.textContent = "⏸";
      };

      player.on(window.mpegts.Events.ERROR, () => {
        if (!forceDirect && state.useProxy) {
          playChannel(ch, true);
          return;
        }
        destroyHls();
        showOffline("Stream MPEG-TS fora do ar ou bloqueado na origem.");
      });
      return;
    }

    if (window.Hls && window.Hls.isSupported() && isM3u8) {
      const hls = new window.Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
        manifestLoadingTimeOut: 12000,
        fragLoadingTimeOut: 15000
      });
      state.hls = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(els.video);

      hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        clearTimeout(state.connectTimeout);
        els.videoOverlay.classList.add("hidden");
        els.statusText.textContent = "AO VIVO";
        els.playBtn.textContent = "⏸";
        els.video.play().catch(() => {});
        populateQualitySelector(hls);
        populateAudioSelector(hls);
      });

      hls.on(window.Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) return;
        if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
          return;
        }
        if (!forceDirect && state.useProxy) {
          playChannel(ch, true);
          return;
        }
        hls.destroy();
        showOffline();
      });
    } else {
      // Fallback nativo (Safari HLS ou MP4 direto)
      els.video.src = streamUrl;
      els.video.oncanplay = () => {
        clearTimeout(state.connectTimeout);
        els.videoOverlay.classList.add("hidden");
        els.statusText.textContent = "AO VIVO";
        els.playBtn.textContent = "⏸";
      };
      els.video.onerror = () => {
        if (!forceDirect && state.useProxy) {
          playChannel(ch, true);
          return;
        }
        showOffline("Formato não suportado pelo navegador ou canal offline.");
      };
      els.video.play().catch(() => {});
    }
  }

  function populateQualitySelector(hls) {
    if (!hls.levels || hls.levels.length <= 1) {
      els.qualitySelect.classList.add("hidden");
      return;
    }
    els.qualitySelect.classList.remove("hidden");
    els.qualitySelect.innerHTML = `<option value="-1">Auto (Qualidade)</option>`;
    hls.levels.forEach((lvl, idx) => {
      const label = lvl.height ? `${lvl.height}p` : `${Math.round((lvl.bitrate || 0) / 1000)} kbps`;
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = label;
      els.qualitySelect.appendChild(opt);
    });
    els.qualitySelect.onchange = (e) => {
      hls.currentLevel = Number(e.target.value);
    };
  }

  function populateAudioSelector(hls) {
    if (!hls.audioTracks || hls.audioTracks.length <= 1) {
      els.audioSelect.classList.add("hidden");
      return;
    }
    els.audioSelect.classList.remove("hidden");
    els.audioSelect.innerHTML = "";
    hls.audioTracks.forEach((trk, idx) => {
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = trk.name || trk.lang || `Áudio ${idx + 1}`;
      if (idx === hls.audioTrack) opt.selected = true;
      els.audioSelect.appendChild(opt);
    });
    els.audioSelect.onchange = (e) => {
      hls.audioTrack = Number(e.target.value);
    };
  }

  function updateNowChannelInfo(ch) {
    els.nowName.textContent = ch.name;
    els.nowGroup.textContent = ch.group || "TV ao Vivo";
    if (ch.logo) {
      els.nowLogo.src = ch.logo;
      els.nowLogo.classList.remove("hidden");
      els.nowLogo.onerror = () => els.nowLogo.classList.add("hidden");
    } else {
      els.nowLogo.classList.add("hidden");
    }
    updateNowFavBtn();
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  async function updateChannelEPG(ch) {
    clearInterval(state.epgTimer);
    const key = ch.tvgId || ch.tvgName || ch.name;
    let list = state.epgData[key] || state.epgData[ch.tvgName] || state.epgData[ch.name];

    // Se for Xtream Codes, busca EPG curto direto da API
    const pl = getActivePlaylist();
    if ((!list || !list.length) && pl?.type === "xtream" && ch.streamId) {
      try {
        const { server, username, password } = pl.xtream;
        const epgRes = await fetchWithFallback(
          `${server}/player_api.php?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}&action=get_short_epg&stream_id=${ch.streamId}&limit=4`,
          false
        );
        if (epgRes?.epg_listings?.length) {
          list = epgRes.epg_listings.map((item) => ({
            start: Number(item.start_timestamp) * 1000,
            stop: Number(item.stop_timestamp) * 1000,
            title: decodeBase64Safe(item.title),
            desc: decodeBase64Safe(item.description)
          }));
        }
      } catch {
        // ignora erro de EPG Xtream
      }
    }

    const renderEpgNow = () => {
      if (!list || !list.length) {
        els.epgNow.textContent = "Sem guia de programação (EPG) para este canal";
        els.epgNext.textContent = "—";
        els.epgProgressTrack.classList.add("hidden");
        return;
      }
      const now = Date.now();
      const current = list.find((p) => p.start <= now && p.stop >= now);
      const next = list.find((p) => p.start > now);

      if (current) {
        els.epgNow.textContent = `${fmtTime(current.start)} - ${fmtTime(current.stop)} • ${current.title}`;
        const pct = Math.max(2, Math.min(100, ((now - current.start) / (current.stop - current.start)) * 100));
        els.epgProgressTrack.classList.remove("hidden");
        els.epgProgressFill.style.width = `${pct}%`;
      } else {
        els.epgNow.textContent = "Programação ao vivo";
        els.epgProgressTrack.classList.add("hidden");
      }

      els.epgNext.textContent = next ? `${fmtTime(next.start)} • ${next.title}` : "—";
    };

    renderEpgNow();
    state.epgTimer = setInterval(renderEpgNow, 30000);
  }

  function decodeBase64Safe(str) {
    try {
      return decodeURIComponent(escape(atob(str)));
    } catch {
      return str || "";
    }
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  // Modal de Adicionar Lista
  function openModal() {
    renderPresets();
    els.modal.classList.remove("hidden");
  }

  function closeModal() {
    els.modal.classList.add("hidden");
  }

  function renderPresets() {
    els.presetsGrid.innerHTML = PRESET_LISTS.map(
      (p) => `
      <div class="iptv-preset-card" data-preset="${p.id}">
        <h4>${p.name}</h4>
        <p>${p.desc}</p>
        <span class="preset-action">Carregar lista →</span>
      </div>`
    ).join("");

    els.presetsGrid.querySelectorAll(".iptv-preset-card").forEach((card) => {
      card.onclick = async () => {
        const p = PRESET_LISTS.find((x) => x.id === card.dataset.preset);
        if (!p) return;
        try {
          closeModal();
          await importFromUrl(p.name, p.url, p.epgUrl);
        } catch (err) {
          toast(`Erro ao carregar lista: ${err.message}`);
        }
      };
    });
  }

  function bindEvents() {
    els.playlistSelect.onchange = (e) => {
      state.activePlaylistId = e.target.value;
      state.activeGroup = "__ALL__";
      localStorage.setItem(STORAGE_ACTIVE_PL, state.activePlaylistId);
      renderGroups();
      renderChannels();
      const pl = getActivePlaylist();
      if (pl?.epgUrl) loadEPG(pl.epgUrl);
    };

    els.addBtn.onclick = openModal;
    els.closeModalBtn.onclick = closeModal;
    els.modal.onclick = (e) => {
      if (e.target === els.modal) closeModal();
    };

    els.tabs.forEach((tab) => {
      tab.onclick = () => {
        els.tabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.iptvTab;
        els.panes.forEach((pane) => pane.classList.toggle("hidden", pane.id !== `iptv-pane-${target}`));
      };
    });

    els.submitUrlBtn.onclick = async () => {
      const url = els.urlInput.value.trim();
      const name = els.urlName.value.trim() || "Lista M3U";
      const epg = els.epgInput.value.trim();
      if (!url) return toast("Informe a URL da lista M3U.");
      try {
        els.submitUrlBtn.disabled = true;
        await importFromUrl(name, url, epg);
        closeModal();
      } catch (err) {
        toast(`Erro ao carregar: ${err.message}`);
      } finally {
        els.submitUrlBtn.disabled = false;
      }
    };

    els.fileInput.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      els.rawInput.value = text;
      if (!els.fileName.value.trim()) {
        els.fileName.value = file.name.replace(/\.(m3u8?|txt)$/i, "");
      }
    };

    els.submitFileBtn.onclick = () => {
      const raw = els.rawInput.value.trim();
      const name = els.fileName.value.trim() || "Lista Local";
      if (!raw) return toast("Selecione um arquivo ou cole o conteúdo M3U.");
      try {
        importFromRaw(name, raw);
        closeModal();
      } catch (err) {
        toast(err.message);
      }
    };

    els.submitXtreamBtn.onclick = async () => {
      const name = els.xtName.value.trim();
      const server = els.xtServer.value.trim();
      const username = els.xtUser.value.trim();
      const password = els.xtPass.value.trim();
      if (!server || !username || !password) {
        return toast("Preencha servidor, usuário e senha do Xtream Codes.");
      }
      try {
        els.submitXtreamBtn.disabled = true;
        toast("Conectando ao servidor Xtream...");
        const pl = await loadXtreamPlaylist({ name, server, username, password });
        if (!pl.channels.length) throw new Error("Nenhum canal encontrado nessa conta.");
        addOrUpdatePlaylist(pl);
        toast(`${pl.channels.length} canais Xtream carregados!`);
        closeModal();
      } catch (err) {
        toast(`Erro Xtream: ${err.message}`);
      } finally {
        els.submitXtreamBtn.disabled = false;
      }
    };

    els.refreshBtn.onclick = async () => {
      const pl = getActivePlaylist();
      if (!pl) return;
      try {
        if (pl.type === "url") {
          await importFromUrl(pl.name, pl.url, pl.epgUrl);
        } else if (pl.type === "xtream") {
          toast("Atualizando canais Xtream...");
          const updated = await loadXtreamPlaylist({ name: pl.name, ...pl.xtream });
          updated.id = pl.id;
          addOrUpdatePlaylist(updated);
          toast("Lista Xtream atualizada!");
        } else {
          toast("Lista local já está atualizada.");
        }
      } catch (err) {
        toast(`Erro ao atualizar: ${err.message}`);
      }
    };

    els.deletePlaylistBtn.onclick = () => {
      const pl = getActivePlaylist();
      if (!pl) return;
      state.playlists = state.playlists.filter((p) => p.id !== pl.id);
      state.activePlaylistId = state.playlists[0]?.id || null;
      savePlaylists();
      renderPlaylistSelect();
      renderGroups();
      renderChannels();
      toast(`Lista "${pl.name}" removida.`);
    };

    els.channelSearch.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderChannels();
    });

    els.proxyCheckbox.checked = state.useProxy;
    els.proxyCheckbox.onchange = (e) => {
      state.useProxy = e.target.checked;
      localStorage.setItem(STORAGE_PROXY, String(state.useProxy));
      if (state.currentChannel) playChannel(state.currentChannel);
    };

    els.retryBtn.onclick = () => {
      if (state.currentChannel) playChannel(state.currentChannel);
    };

    function playAdjacentChannel(step = 1) {
      const list = getFilteredChannels();
      if (!list.length) return;
      const idx = state.currentChannel ? list.findIndex((c) => c.id === state.currentChannel.id) : -1;
      const targetIdx = idx === -1 ? 0 : (idx + step + list.length) % list.length;
      if (list[targetIdx]) playChannel(list[targetIdx]);
    }

    els.nextChBtn.onclick = () => playAdjacentChannel(1);

    els.nowFavBtn.onclick = () => {
      if (state.currentChannel) toggleFavorite(state.currentChannel);
    };

    // Controles do vídeo
    els.playBtn.onclick = () => {
      if (els.video.paused) {
        els.video.play().catch(() => {});
        els.playBtn.textContent = "⏸";
      } else {
        els.video.pause();
        els.playBtn.textContent = "▶";
      }
    };

    els.muteBtn.onclick = () => {
      els.video.muted = !els.video.muted;
      els.muteBtn.textContent = els.video.muted ? "🔇" : "🔊";
    };

    els.volume.oninput = (e) => {
      els.video.volume = Number(e.target.value);
      els.video.muted = els.video.volume === 0;
      els.muteBtn.textContent = els.video.muted ? "🔇" : "🔊";
    };

    els.pipBtn.onclick = async () => {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else if (els.video.readyState >= 2) {
          await els.video.requestPictureInPicture();
        }
      } catch {
        toast("Picture-in-Picture indisponível neste navegador.");
      }
    };

    els.fsBtn.onclick = () => {
      if (!document.fullscreenElement) {
        els.videoWrapper.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    };

    // Navegação rápida no topo (TV ao Vivo, Favoritos, Recentes)
    document.querySelectorAll("[data-tv-nav]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (btn.tagName === "A") e.preventDefault();
        const target = btn.dataset.tvNav;
        document.querySelectorAll(".nav-btn[data-tv-nav]").forEach((b) => {
          b.classList.toggle("active", b.dataset.tvNav === target);
        });
        if (target === "favs") state.activeGroup = "__FAVS__";
        else if (target === "recents") state.activeGroup = "__RECENTS__";
        else state.activeGroup = "__ALL__";
        renderGroups();
        renderChannels();
      });
    });

    // Atalhos de teclado estilo Smart TV (apenas quando a aba de Canais ao Vivo está visível)
    document.addEventListener("keydown", (e) => {
      const iptvView = document.getElementById("iptv-view");
      if (!iptvView || iptvView.classList.contains("hidden")) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.key === "PageDown" || (e.key === "ArrowDown" && e.altKey)) {
        e.preventDefault();
        playAdjacentChannel(1);
      } else if (e.key === "PageUp" || (e.key === "ArrowUp" && e.altKey)) {
        e.preventDefault();
        playAdjacentChannel(-1);
      } else if (e.key.toLowerCase() === "m") {
        els.muteBtn.click();
      } else if (e.key.toLowerCase() === "f") {
        els.fsBtn.click();
      }
    });
  }

  async function activate() {
    if (!state.initialized) {
      state.initialized = true;
      bindEvents();
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_PLAYLISTS) || "[]");
        if (Array.isArray(saved) && saved.length) {
          state.playlists = saved;
          state.activePlaylistId = localStorage.getItem(STORAGE_ACTIVE_PL) || saved[0].id;
        }
      } catch {
        state.playlists = [];
      }

      renderPlaylistSelect();
      renderGroups();
      renderChannels();

      // Se não houver nenhuma lista salva, carrega automaticamente a lista pública do Brasil
      if (!state.playlists.length) {
        try {
          await importFromUrl(PRESET_LISTS[0].name, PRESET_LISTS[0].url, PRESET_LISTS[0].epgUrl);
        } catch {
          toast("Clique em '+ Adicionar Lista' para importar seus canais M3U ou Xtream.");
        }
      }
    }
  }

  function deactivate() {
    if (state.initialized && !els.video.paused) {
      els.video.pause();
      els.playBtn.textContent = "▶";
    }
  }

  // Carrega playlists salvas no boot para alimentar Filmes/Doramas/Séries imediatamente
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PLAYLISTS) || "[]");
    if (Array.isArray(saved) && saved.length) {
      state.playlists = saved;
      state.activePlaylistId = localStorage.getItem(STORAGE_ACTIVE_PL) || saved[0].id;
    }
  } catch {
    state.playlists = [];
  }

  window.IPTVApp = { activate, deactivate, getVodCatalog, fetchXtreamSeriesSeasons };
})();
