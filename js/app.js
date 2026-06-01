(function () {
  "use strict";

  const DEMO_PIN = "1234";
  const STORAGE_KEY = "novapay-demo-v1";

  const defaultState = {
    balance: 248750,
    savings: 85000,
    hiddenBalance: false,
    theme: "dark",
    transactions: [
      { id: "1", title: "Яндекс Еда", category: "food", amount: -890, date: daysAgo(0) },
      { id: "2", title: "Зарплата", category: "income", amount: 185000, date: daysAgo(2) },
      { id: "3", title: "Spotify", category: "sub", amount: -299, date: daysAgo(3) },
      { id: "4", title: "Перевод от Марии", category: "transfer", amount: 5000, date: daysAgo(4) },
      { id: "5", title: "АЗС Лукойл", category: "transport", amount: -3200, date: daysAgo(5) },
      { id: "6", title: "OZON", category: "shop", amount: -4560, date: daysAgo(6) },
    ],
    cards: [
      { id: "c1", name: "Основная", last4: "4821", type: "debit", frozen: false },
      { id: "c2", name: "Онлайн-покупки", last4: "7733", type: "virtual", frozen: false },
    ],
  };

  const categoryIcons = {
    food: "🍔",
    income: "💰",
    sub: "🎵",
    transfer: "↔",
    transport: "⛽",
    shop: "🛒",
    other: "•",
  };

  let state = loadState();
  let pinBuffer = "";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function daysAgo(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString();
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...defaultState, ...JSON.parse(raw) };
    } catch (_) {}
    return structuredClone(defaultState);
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function formatMoney(n, sign) {
    const abs = Math.abs(n);
    const formatted = new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: "RUB",
      maximumFractionDigits: 0,
    }).format(abs);
    if (sign && n > 0) return `+${formatted}`;
    if (n < 0) return `−${formatted.replace("−", "")}`;
    return formatted;
  }

  function formatDate(iso) {
    const d = new Date(iso);
    const now = new Date();
    const diff = Math.floor((now - d) / 86400000);
    if (diff === 0) return "Сегодня";
    if (diff === 1) return "Вчера";
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  }

  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    $("#toasts").appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const label = $("#theme-label");
    if (label) label.textContent = state.theme === "dark" ? "Тёмная" : "Светлая";
  }

  function renderBalance() {
    const total = state.balance + state.savings;
    const el = $("#balance-total");
    const savingsEl = $("#savings-balance");
    if (state.hiddenBalance) {
      el.textContent = "••••••";
      el.classList.add("blurred");
      savingsEl.textContent = "••••";
    } else {
      el.textContent = formatMoney(total);
      el.classList.remove("blurred");
      savingsEl.textContent = formatMoney(state.savings);
    }
    $("#toggle-balance").textContent = state.hiddenBalance ? "Показать" : "Скрыть";
  }

  function renderTransactions(limit) {
    const list = limit ? state.transactions.slice(0, limit) : state.transactions;
    const html = list
      .map(
        (tx, i) => `
      <li class="tx-item" style="animation-delay:${i * 0.05}s">
        <span class="tx-item__icon tx-item__icon--${tx.amount > 0 ? "in" : "out"}">
          ${categoryIcons[tx.category] || categoryIcons.other}
        </span>
        <div class="tx-item__body">
          <p class="tx-item__title">${escapeHtml(tx.title)}</p>
          <p class="tx-item__meta">${formatDate(tx.date)}</p>
        </div>
        <span class="tx-item__amount tx-item__amount--${tx.amount > 0 ? "pos" : "neg"}">
          ${formatMoney(tx.amount, true)}
        </span>
      </li>`
      )
      .join("");
    return html;
  }

  function escapeHtml(s) {
    const d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  function renderPreview() {
    $("#tx-preview").innerHTML = renderTransactions(4);
  }

  function renderCards() {
    const stack = $("#cards-stack");
    stack.innerHTML = state.cards
      .map(
        (c) => `
      <div class="card-manage" data-card-id="${c.id}">
        <div class="card-manage__row">
          <div>
            <strong>${escapeHtml(c.name)}</strong>
            <p class="muted tiny">•••• ${c.last4} · ${c.type === "virtual" ? "Виртуальная" : "Дебетовая"}</p>
          </div>
          <span class="muted">${c.frozen ? "🔒 Заморожена" : "✓ Активна"}</span>
        </div>
        <div class="card-manage__actions">
          <button type="button" data-card-action="freeze">${c.frozen ? "Разморозить" : "Заморозить"}</button>
          <button type="button" data-card-action="details">Реквизиты</button>
        </div>
      </div>`
      )
      .join("");
  }

  function renderStats(period) {
    const txs = state.transactions.filter((t) => t.amount < 0);
    const spent = txs.reduce((s, t) => s + Math.abs(t.amount), 0);
    const income = state.transactions
      .filter((t) => t.amount > 0)
      .reduce((s, t) => s + t.amount, 0);

    const multiplier = period === "month" ? 4.2 : 1;
    const displaySpent = Math.round(spent * multiplier);
    const displayIncome = Math.round(income * (period === "month" ? 1 : 0.3));

    $("#stats-grid").innerHTML = `
      <div class="stat-box">
        <p class="stat-box__label">Расходы</p>
        <p class="stat-box__value">${formatMoney(-displaySpent)}</p>
      </div>
      <div class="stat-box">
        <p class="stat-box__label">Доходы</p>
        <p class="stat-box__value" style="color:var(--accent)">${formatMoney(displayIncome)}</p>
      </div>
      <div class="stat-box">
        <p class="stat-box__label">Средний чек</p>
        <p class="stat-box__value">${formatMoney(Math.round(displaySpent / Math.max(txs.length, 1)))}</p>
      </div>
      <div class="stat-box">
        <p class="stat-box__label">Операций</p>
        <p class="stat-box__value">${state.transactions.length}</p>
      </div>`;

    drawChart(txs, period);
  }

  function drawChart(txs, period) {
    const canvas = $("#spend-chart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const days = period === "month" ? 30 : 7;
    const buckets = Array(days).fill(0);
    txs.forEach((t) => {
      const day = Math.floor((Date.now() - new Date(t.date)) / 86400000);
      if (day >= 0 && day < days) buckets[days - 1 - day] += Math.abs(t.amount);
    });
    const max = Math.max(...buckets, 1);
    const barW = (w - 40) / days - 4;

    buckets.forEach((val, i) => {
      const barH = (val / max) * (h - 40);
      const x = 20 + i * (barW + 4);
      const y = h - 20 - barH;
      const grad = ctx.createLinearGradient(0, y, 0, h);
      grad.addColorStop(0, "#6ee7b7");
      grad.addColorStop(1, "#38bdf8");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 4);
      ctx.fill();
    });
  }

  function generateQr() {
    const box = $("#qr-display");
    box.innerHTML = "";
    for (let i = 0; i < 64; i++) {
      const cell = document.createElement("div");
      cell.className = "qr-cell" + (Math.random() > 0.45 ? "" : " qr-cell--light");
      box.appendChild(cell);
    }
  }

  function showApp() {
    sessionStorage.setItem("novapay-session", "1");
    $("#screen-auth").classList.remove("screen--active");
    $("#screen-app").classList.add("screen--active");
    refreshUI();
  }

  function showAuth() {
    sessionStorage.removeItem("novapay-session");
    pinBuffer = "";
    updatePinDots();
    $("#screen-app").classList.remove("screen--active");
    $("#screen-auth").classList.add("screen--active");
    $("#auth-error").hidden = true;
  }

  function refreshUI() {
    applyTheme();
    renderBalance();
    renderPreview();
    renderCards();
    renderStats("week");
  }

  function navigate(tab) {
    $$(".tab-panel").forEach((p) => {
      p.classList.toggle("tab-panel--active", p.dataset.tab === tab);
    });
    $$(".nav-item[data-nav]").forEach((n) => {
      n.classList.toggle("nav-item--active", n.dataset.nav === tab);
    });
    if (tab === "stats") renderStats(document.querySelector(".period-btn--active")?.dataset.period || "week");
    if (tab === "home") {
      const main = $("#app-main");
      const panel = document.querySelector('.tab-panel[data-tab="history"]');
      if (!panel) {
        /* history is same list extended - reuse home with more items */
      }
    }
  }

  function openModal(id) {
    const dialog = document.getElementById(id);
    if (dialog) dialog.showModal();
  }

  function addTransaction(title, amount, category) {
    state.transactions.unshift({
      id: String(Date.now()),
      title,
      category: category || "other",
      amount,
      date: new Date().toISOString(),
    });
    if (amount < 0) state.balance += amount;
    else state.balance += amount;
    saveState();
    refreshUI();
  }

  function updatePinDots() {
    const dots = $("#pin-dots").querySelectorAll("span");
    dots.forEach((d, i) => d.classList.toggle("filled", i < pinBuffer.length));
  }

  function checkPin() {
    if (pinBuffer.length < 4) return;
    if (pinBuffer === DEMO_PIN) {
      pinBuffer = "";
      updatePinDots();
      showApp();
      toast("Добро пожаловать в NovaPay");
    } else {
      $("#auth-error").hidden = false;
      $("#pin-dots").classList.add("shake");
      setTimeout(() => $("#pin-dots").classList.remove("shake"), 400);
      pinBuffer = "";
      updatePinDots();
    }
  }

  /* PIN pad */
  $("#pin-pad").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-key]");
    if (!btn) return;
    const key = btn.dataset.key;
    if (key === "back") {
      pinBuffer = pinBuffer.slice(0, -1);
    } else if (pinBuffer.length < 4) {
      pinBuffer += key;
    }
    updatePinDots();
    $("#auth-error").hidden = true;
    checkPin();
  });

  /* Navigation */
  $$(".nav-item[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.nav));
  });

  $$('[data-nav="history"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      navigate("home");
      $("#tx-preview").innerHTML = renderTransactions();
      toast("Полная история операций");
    });
  });

  /* Quick actions */
  document.body.addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (!action) return;

    switch (action) {
      case "transfer":
        openModal("modal-transfer");
        break;
      case "topup":
        openModal("modal-topup");
        break;
      case "qr":
        generateQr();
        openModal("modal-qr");
        break;
      case "pay":
        toast("Оплата по NFC — демо-режим");
        break;
      case "exchange":
        toast("Курс USD/RUB: 92.45 · EUR/RUB: 99.12");
        break;
      case "hide-balance":
        state.hiddenBalance = !state.hiddenBalance;
        saveState();
        renderBalance();
        break;
    }
  });

  $$(".modal-close, [data-close]").forEach((btn) => {
    btn.addEventListener("click", () => btn.closest("dialog")?.close());
  });

  $("#form-transfer").addEventListener("submit", (e) => {
    e.preventDefault();
    const to = $("#transfer-to").value.trim();
    const amount = Number($("#transfer-amount").value);
    const note = $("#transfer-note").value.trim();
    if (!to || amount <= 0) return;
    if (amount > state.balance) {
      toast("Недостаточно средств");
      return;
    }
    addTransaction(`Перевод: ${to}${note ? " — " + note : ""}`, -amount, "transfer");
    $("#modal-transfer").close();
    e.target.reset();
    toast(`Отправлено ${formatMoney(-amount)}`);
  });

  $("#form-topup").addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = Number($("#topup-amount").value);
    if (amount < 100) {
      toast("Минимум 100 ₽");
      return;
    }
    addTransaction("Пополнение счёта", amount, "income");
    $("#modal-topup").close();
    e.target.reset();
    toast(`+${formatMoney(amount)}`);
  });

  $$(".amount-presets button").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("#topup-amount").value = btn.dataset.amount;
    });
  });

  $$(".period-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".period-btn").forEach((b) => b.classList.remove("period-btn--active"));
      btn.classList.add("period-btn--active");
      renderStats(btn.dataset.period);
    });
  });

  $("#btn-add-card").addEventListener("click", () => {
    const last4 = String(1000 + Math.floor(Math.random() * 9000));
    state.cards.push({
      id: "c" + Date.now(),
      name: "Виртуальная " + (state.cards.length + 1),
      last4,
      type: "virtual",
      frozen: false,
    });
    saveState();
    renderCards();
    toast(`Карта •••• ${last4} выпущена`);
  });

  $("#cards-stack").addEventListener("click", (e) => {
    const cardEl = e.target.closest("[data-card-id]");
    if (!cardEl) return;
    const id = cardEl.dataset.cardId;
    const card = state.cards.find((c) => c.id === id);
    if (!card) return;
    const action = e.target.closest("[data-card-action]")?.dataset.cardAction;
    if (action === "freeze") {
      card.frozen = !card.frozen;
      saveState();
      renderCards();
      toast(card.frozen ? "Карта заморожена" : "Карта активна");
    }
    if (action === "details") {
      toast(`IBAN: RU12 3456 7890 ${card.last4} 0001`);
    }
  });

  $$("[data-setting]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = btn.dataset.setting;
      if (s === "theme") {
        state.theme = state.theme === "dark" ? "light" : "dark";
        saveState();
        applyTheme();
        toast(state.theme === "dark" ? "Тёмная тема" : "Светлая тема");
      } else if (s === "support") {
        toast("Оператор ответит в течение 2 минут");
      } else {
        toast("Раздел в демо-режиме");
      }
    });
  });

  $("#btn-logout").addEventListener("click", () => {
    showAuth();
    toast("Вы вышли из аккаунта");
  });

  $("#btn-notifications").addEventListener("click", () => {
    toast("2 новых: кэшбэк 3% · лимит повышен");
  });

  /* Init */
  applyTheme();
  if (sessionStorage.getItem("novapay-session")) {
    showApp();
  }
})();
