(() => {
  const toastEl = document.getElementById("toast");
  const loginOverlay = document.getElementById("admin-login-overlay");
  const loginForm = document.getElementById("admin-login-form");
  const loginError = document.getElementById("admin-login-error");

  function getAdminToken() {
    return localStorage.getItem("doramacine_admin_token") || "";
  }

  async function adminFetch(url, options = {}) {
    const headers = Object.assign({}, options.headers || {}, {
      "X-Admin-Token": getAdminToken()
    });
    const res = await fetch(url, Object.assign({}, options, { headers }));
    if (res.status === 401) {
      localStorage.removeItem("doramacine_admin_token");
      loginOverlay.classList.remove("hidden");
      throw new Error("Não autorizado");
    }
    return res;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 3400);
  }

  async function ensureSeededCatalog() {
    const res = await fetch("/api/catalog");
    const data = await res.json();
    if (!data.items || data.items.length === 0) {
      const seedRes = await fetch("/api/catalog/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: window.MEDIA_CATALOG || [] })
      });
      const seeded = await seedRes.json();
      return seeded.items || [];
    }
    return data.items;
  }

  async function loadSmtpConfig() {
    try {
      const res = await adminFetch("/api/smtp-config");
      const data = await res.json();
      const c = data.config || {};
      document.getElementById("s-public-url").value = c.public_url || window.location.origin;
      document.getElementById("s-host").value = c.smtp_host || "smtp.gmail.com";
      document.getElementById("s-port").value = c.smtp_port || 587;
      document.getElementById("s-user").value = c.smtp_user || "";
      if (c.has_password) {
        document.getElementById("s-pass").placeholder = "Senha salva (deixe vazio para manter)";
      }
    } catch {}
  }

  async function loadDashboard() {
    const [catalog, usersRes] = await Promise.all([
      ensureSeededCatalog(),
      adminFetch("/api/users").then((r) => r.json())
    ]);
    const users = usersRes.users || [];

    document.getElementById("stat-total").textContent = catalog.length;
    document.getElementById("stat-filmes").textContent = catalog.filter((i) => i.type === "filme").length;
    document.getElementById("stat-doramas").textContent = catalog.filter((i) => i.type === "dorama").length;
    document.getElementById("stat-series").textContent = catalog.filter((i) => i.type === "serie").length;
    document.getElementById("stat-tv").textContent = catalog.filter((i) => i.type === "tv").length;
    document.getElementById("stat-users").textContent = users.filter((u) => u.status === "ativo").length;

    const catBody = document.getElementById("catalog-table-body");
    catBody.innerHTML = catalog
      .map(
        (item) => `
      <tr>
        <td><strong>${item.title}</strong><br><small style="color:var(--text-muted)">${item.year || ""}</small></td>
        <td>${item.type.toUpperCase()}</td>
        <td>${item.videoUrl ? (item.videoUrl.includes(".m3u8") ? "HLS (.m3u8)" : "Vídeo Direto") : "Trailer"}</td>
        <td>
          <button class="btn btn-ghost btn-sm" data-del-item="${item.id}">Excluir</button>
        </td>
      </tr>`
      )
      .join("");

    catBody.querySelectorAll("[data-del-item]").forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.dataset.delItem;
        await adminFetch(`/api/catalog/${encodeURIComponent(id)}`, { method: "DELETE" });
        showToast("Título removido do catálogo");
        loadDashboard();
      };
    });

    const publicBase = (document.getElementById("s-public-url").value || window.location.origin).replace(/\/$/, "");
    const usrBody = document.getElementById("users-table-body");
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    usrBody.innerHTML = users
      .map((u) => {
        let daysText = "-";
        if (u.expires_at) {
          const exp = new Date(u.expires_at + "T00:00:00");
          const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
          daysText = diffDays >= 0 ? `Restam ${diffDays} dia(s) (até ${u.expires_at})` : `Vencido há ${Math.abs(diffDays)} dia(s)`;
        }
        return `
      <tr>
        <td><strong>${u.name}</strong><br><small style="color:var(--text-muted)">${u.email}</small></td>
        <td>${u.plan}<br><small style="color:var(--text-muted)">${daysText}</small></td>
        <td><code>${u.access_code || "-"}</code></td>
        <td><span class="status-pill status-${u.status}">${u.status === "ativo" ? "Ativo" : "Bloqueado"}</span></td>
        <td style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" data-copy-invite="${u.email}|${u.access_code || ""}">📋 Link</button>
          <button class="btn btn-secondary btn-sm" data-wa-invite="${u.name}|${u.email}|${u.access_code || ""}|${u.expires_at || ""}">💬 WhatsApp</button>
          <button class="btn btn-secondary btn-sm" data-toggle-user="${u.id}" data-status="${u.status}">
            ${u.status === "ativo" ? "Bloquear" : "Ativar"}
          </button>
          <button class="btn btn-ghost btn-sm" data-del-user="${u.id}">✕</button>
        </td>
      </tr>`;
      })
      .join("");

    usrBody.querySelectorAll("[data-copy-invite]").forEach((btn) => {
      btn.onclick = async () => {
        const [email, code] = btn.dataset.copyInvite.split("|");
        const link = `${publicBase}/index.html?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`;
        await navigator.clipboard?.writeText(link);
        showToast(`Link de acesso copiado para ${email}!`);
      };
    });

    usrBody.querySelectorAll("[data-wa-invite]").forEach((btn) => {
      btn.onclick = () => {
        const [name, email, code, exp] = btn.dataset.waInvite.split("|");
        const link = `${publicBase}/index.html?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`;
        const msg = `Olá, ${name}! Seu acesso ao DoramaCine foi liberado (válido até ${exp}).\n\nAcesse pelo link: ${link}\nE-mail: ${email}\nCódigo: ${code}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
      };
    });

    usrBody.querySelectorAll("[data-toggle-user]").forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.dataset.toggleUser;
        const nextStatus = btn.dataset.status === "ativo" ? "bloqueado" : "ativo";
        await adminFetch(`/api/users/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus })
        });
        showToast(`Status alterado para ${nextStatus}`);
        loadDashboard();
      };
    });

    usrBody.querySelectorAll("[data-del-user]").forEach((btn) => {
      btn.onclick = async () => {
        await adminFetch(`/api/users/${encodeURIComponent(btn.dataset.delUser)}`, { method: "DELETE" });
        showToast("Assinante removido");
        loadDashboard();
      };
    });
  }

  document.getElementById("add-content-form").onsubmit = async (e) => {
    e.preventDefault();
    const type = document.getElementById("f-type").value;
    const colorsMap = {
      dorama: ["#ec4899", "#311042"],
      filme: ["#e50914", "#111827"],
      serie: ["#6366f1", "#181830"],
      tv: ["#10b981", "#064e3b"]
    };
    const payload = {
      title: document.getElementById("f-title").value.trim(),
      type,
      year: Number(document.getElementById("f-year").value) || 2025,
      rating: Number(document.getElementById("f-rating").value) || 9.0,
      popularity: 100,
      quality: document.getElementById("f-quality").value,
      audio: "Original / PT-BR",
      country: document.getElementById("f-country").value.trim() || "Internacional",
      genres: document.getElementById("f-genres").value.split(",").map((g) => g.trim()).filter(Boolean),
      cast: document.getElementById("f-cast").value.trim() || "Elenco Principal",
      duration: type === "tv" ? "Ao Vivo" : "Novo Lançamento",
      colors: colorsMap[type] || ["#e50914", "#111827"],
      videoUrl: document.getElementById("f-video-url").value.trim() || undefined,
      synopsis: document.getElementById("f-synopsis").value.trim() || "Cadastrado pelo Painel Administrativo."
    };

    const res = await adminFetch("/api/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      e.target.reset();
      showToast("Conteúdo publicado com sucesso!");
      loadDashboard();
    }
  };

  document.getElementById("add-user-form").onsubmit = async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById("u-name").value.trim(),
      email: document.getElementById("u-email").value.trim(),
      plan: document.getElementById("u-plan").value
    };
    const res = await adminFetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = await res.json();
      e.target.reset();
      if (data.email_sent) {
        showToast("Assinante cadastrado e e-mail enviado automaticamente!");
      } else {
        showToast(`Assinante cadastrado! Código: ${data.user.access_code}`);
      }
      loadDashboard();
    }
  };

  document.getElementById("smtp-config-form").onsubmit = async (e) => {
    e.preventDefault();
    const payload = {
      public_url: document.getElementById("s-public-url").value.trim(),
      smtp_host: document.getElementById("s-host").value.trim(),
      smtp_port: Number(document.getElementById("s-port").value) || 587,
      smtp_user: document.getElementById("s-user").value.trim(),
      smtp_password: document.getElementById("s-pass").value.trim()
    };
    const res = await adminFetch("/api/smtp-config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      document.getElementById("s-pass").value = "";
      showToast("Configuração de e-mail salva!");
      loadSmtpConfig();
    }
  };

  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");
    const email = document.getElementById("admin-login-email").value.trim();
    const code = document.getElementById("admin-login-code").value.trim();
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code })
      });
      const data = await res.json();
      if (!res.ok || !data.user?.is_admin || !data.admin_token) {
        loginError.textContent = data.error || "Apenas o administrador pode acessar esta área.";
        loginError.classList.remove("hidden");
        return;
      }
      localStorage.setItem("doramacine_admin_token", data.admin_token);
      loginOverlay.classList.add("hidden");
      await loadSmtpConfig();
      await loadDashboard();
    } catch {
      loginError.textContent = "Erro ao conectar com o servidor.";
      loginError.classList.remove("hidden");
    }
  };

  if (getAdminToken()) {
    loginOverlay.classList.add("hidden");
    loadSmtpConfig().then(loadDashboard).catch(() => {});
  }
})();
