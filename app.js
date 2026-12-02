(() => {
  const {
    MEALS,
    TASTES,
    CUSTOM_EMOJIS,
    TAG_DESCRIPTIONS,
    DISHES,
    PALETTES,
    drawDishPortrait
  } = window.EAT_DATA;

  const STORAGE_KEY = "what_to_eat_100b_v1";

  const LEVEL_TITLES = [
    "干饭新人",
    "点菜熟手",
    "寻味食客",
    "碳水鉴赏家",
    "深夜食堂主",
    "干饭大宗师"
  ];

  function detectCurrentMealId() {
    const h = new Date().getHours();
    if (h >= 5 && h < 10) return "breakfast";
    if (h >= 10 && h < 15) return "lunch";
    if (h >= 15 && h < 22) return "dinner";
    return "supper";
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  const saved = loadSavedState();
  const realTimeMeal = detectCurrentMealId();

  const state = {
    tab: "draw",
    meal: MEALS.some((m) => m.id === saved.meal) ? saved.meal : realTimeMeal,
    taste: TASTES.some((t) => t.id === saved.taste) ? saved.taste : "any",
    drawsCount: Number(saved.drawsCount) || 0,
    exp: Number(saved.exp) || 0,
    level: Number(saved.level) || 1,
    favorites: Array.isArray(saved.favorites) ? saved.favorites : [],
    blacklist: Array.isArray(saved.blacklist) ? saved.blacklist : [],
    customDishes: Array.isArray(saved.customDishes) ? saved.customDishes : [],
    history: Array.isArray(saved.history) ? saved.history : [],
    soundEnabled: saved.soundEnabled !== false,
    currentDish: null,
    currentAccepted: false,
    pendingSharedDish: null,
    isDrawing: false,
    binderScope: "all",
    binderMeal: "ALL",
    binderRarity: "ALL",
    binderQuery: "",
    selectedEmoji: CUSTOM_EMOJIS[0],
    customMeals: [realTimeMeal],
    customTastes: [],
    editingCustomId: null,
    shakeEnabled: false,
    lastShakeAt: 0
  };

  state.customMeals = [state.meal];

  function persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          meal: state.meal,
          taste: state.taste,
          drawsCount: state.drawsCount,
          exp: state.exp,
          level: state.level,
          favorites: state.favorites,
          blacklist: state.blacklist,
          customDishes: state.customDishes,
          history: state.history.slice(0, 30),
          soundEnabled: state.soundEnabled
        })
      );
    } catch {
      // 忽略隐私模式存储异常
    }
  }

  // ===== Web Audio 触感微音效合成 =====
  let audioCtx = null;
  function getAudioCtx() {
    if (!state.soundEnabled) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      try {
        audioCtx = new Ctx();
      } catch {
        return null;
      }
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(ctx, freq, startOffset, duration, type = "sine", peak = 0.06) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(peak, ctx.currentTime + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + startOffset);
    osc.stop(ctx.currentTime + startOffset + duration + 0.02);
  }

  function playSfx(kind, rarity = "N") {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      if (kind === "tear") {
        const bufferSize = Math.floor(ctx.sampleRate * 0.11);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 1800;
        const gain = ctx.createGain();
        gain.gain.value = 0.08;
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start();
      } else if (kind === "reveal") {
        if (rarity === "SSR" || rarity === "UR") {
          playTone(ctx, 523.25, 0, 0.22, "triangle", 0.07);
          playTone(ctx, 659.25, 0.07, 0.24, "triangle", 0.07);
          playTone(ctx, 783.99, 0.14, 0.28, "triangle", 0.075);
          playTone(ctx, 1046.5, 0.22, 0.36, "sine", 0.08);
        } else {
          playTone(ctx, 587.33, 0, 0.15, "triangle", 0.055);
          playTone(ctx, 880, 0.08, 0.22, "sine", 0.055);
        }
      } else if (kind === "accept") {
        playTone(ctx, 523.25, 0, 0.14, "sine", 0.06);
        playTone(ctx, 783.99, 0.09, 0.24, "sine", 0.07);
      }
    } catch {
      // 静默兜底
    }
  }

  // ===== UTF-8 URL-safe Base64 编码（用于自定义菜品分享 & 菜单导出） =====
  function encodeBase64Url(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeBase64Url(str) {
    let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  // DOM 引用
  const $ = (id) => document.getElementById(id);
  const els = {
    body: document.body,
    levelLabel: $("level-label"),
    expPips: $("exp-pips"),
    btnChest: $("btn-chest"),
    btnOdds: $("btn-odds"),
    btnAbout: $("btn-about"),
    btnSound: $("btn-sound"),
    btnShake: $("btn-shake"),
    totalDraws: $("total-draws"),

    btnOpenFilter: $("btn-open-filter"),
    filterLiveDot: $("filter-live-dot"),
    filterSummaryText: $("filter-summary-text"),
    filterCountText: $("filter-count-text"),
    filterHintText: $("filter-hint-text"),

    packStage: $("pack-stage"),
    pouch: $("pouch"),
    pouchSeal: $("pouch-seal"),
    pouchBadge: $("pouch-badge"),

    resultStage: $("result-stage"),
    sharedSaveBar: $("shared-save-bar"),
    btnSaveShared: $("btn-save-shared"),
    resultCard: $("result-card"),
    dishCanvas: $("dish-canvas"),
    cardNo: $("card-no"),
    cardMealBadge: $("card-meal-badge"),
    btnFav: $("btn-fav"),
    cardRarity: $("card-rarity"),
    cardName: $("card-name"),
    cardScore: $("card-score"),
    cardMeta: $("card-meta"),
    statSatisfy: $("stat-satisfy"),
    statSpeed: $("stat-speed"),
    statValue: $("stat-value"),
    satisfyFill: $("satisfy-fill"),
    satisfyKnob: $("satisfy-knob"),
    cardQuote: $("card-quote"),
    cardFortune: $("card-fortune"),
    cardTags: $("card-tags"),

    btnReroll: $("btn-reroll"),
    btnAccept: $("btn-accept"),
    btnShare: $("btn-share"),
    btnBan: $("btn-ban"),

    binderCount: $("binder-count"),
    binderSearch: $("binder-search"),
    binderGrid: $("binder-grid"),

    customCount: $("custom-count"),
    customForm: $("custom-form"),
    customName: $("custom-name"),
    customPrice: $("custom-price"),
    customQuote: $("custom-quote"),
    emojiGrid: $("emoji-grid"),
    customMeals: $("custom-meals"),
    customTastes: $("custom-tastes"),
    formError: $("form-error"),
    btnSubmitCustom: $("btn-submit-custom"),
    btnCancelEdit: $("btn-cancel-edit"),
    btnClearCustom: $("btn-clear-custom"),
    btnExportCustom: $("btn-export-custom"),
    btnImportCustom: $("btn-import-custom"),
    customList: $("custom-list"),

    historyCount: $("history-count"),
    historyList: $("history-list"),
    btnClearHistory: $("btn-clear-history"),

    banCount: $("ban-count"),
    banList: $("ban-list"),

    dialogFilter: $("dialog-filter"),
    filterMeals: $("filter-meals"),
    filterTastes: $("filter-tastes"),
    dlgPoolInfo: $("dlg-pool-info"),
    dialogInfo: $("dialog-info"),
    dialogDetail: $("dialog-detail"),
    detailContent: $("detail-content")
  };

  function getAllDishes() {
    return [...DISHES, ...state.customDishes];
  }

  function getMealLabel(id) {
    return (MEALS.find((m) => m.id === id) || {}).label || "午餐";
  }

  function getTasteLabel(id) {
    return (TASTES.find((t) => t.id === id) || {}).label || "随缘";
  }

  function getCandidatePool(mealId = state.meal, tasteId = state.taste) {
    const all = getAllDishes().filter((d) => !state.blacklist.includes(d.id));
    const byMeal = all.filter((d) => d.meals.includes(mealId));
    if (tasteId === "any") {
      return { pool: byMeal, fallbackUsed: false };
    }
    const exact = byMeal.filter((d) => d.tastes.includes(tasteId));
    if (exact.length > 0) {
      return { pool: exact, fallbackUsed: false };
    }
    return { pool: byMeal, fallbackUsed: byMeal.length > 0 };
  }

  function renderSoundToggle() {
    els.btnSound.setAttribute("aria-pressed", String(state.soundEnabled));
    els.btnSound.textContent = state.soundEnabled ? "🔊 音效" : "🔇 静音";
  }

  function renderHeaderProgress() {
    if (state.drawsCount > 0 || state.tab !== "draw") {
      els.body.classList.remove("fresh");
    }
    const title = LEVEL_TITLES[Math.min(state.level - 1, LEVEL_TITLES.length - 1)];
    els.levelLabel.textContent = `Lv.${state.level} ${title}`;
    els.totalDraws.textContent = String(state.drawsCount);

    const pipCount = Math.min(state.exp, 10);
    els.expPips.setAttribute("aria-valuenow", String(pipCount));
    els.expPips.innerHTML = "";
    for (let i = 0; i < 10; i++) {
      const pip = document.createElement("span");
      pip.className = "exp-pip" + (i < pipCount ? " filled" : "");
      els.expPips.appendChild(pip);
    }

    const chestReady = state.exp >= 10;
    els.btnChest.disabled = !chestReady;
    els.btnChest.title = chestReady ? "点击开启必出 SSR/UR 豪华大餐！" : `再抽 ${10 - pipCount} 签可开启豪华宝箱`;
  }

  function renderFilterSummary(extraNotice = "") {
    const nowMeal = detectCurrentMealId();
    const isNow = state.meal === nowMeal;
    const mealLabel = getMealLabel(state.meal);
    const tasteLabel = getTasteLabel(state.taste);
    const { pool, fallbackUsed } = getCandidatePool();

    els.filterLiveDot.classList.toggle("inactive", !isNow);
    els.filterSummaryText.textContent = `${mealLabel} · ${tasteLabel}`;
    els.filterCountText.textContent = `${pool.length} 道可选`;
    els.dlgPoolInfo.textContent = fallbackUsed
      ? `「${tasteLabel}」暂无可选项，将按「${mealLabel}」全部 ${pool.length} 道抽`
      : `当前共 ${pool.length} 道可选`;

    const isResultShown = !els.resultStage.classList.contains("hidden");
    if (extraNotice) {
      els.filterHintText.textContent = extraNotice;
      els.filterHintText.classList.remove("hidden");
    } else if (fallbackUsed) {
      els.filterHintText.textContent = `「${mealLabel}·${tasteLabel}」均在黑名单中，自动按「${mealLabel}」全量抽取`;
      els.filterHintText.classList.remove("hidden");
    } else if (isResultShown) {
      els.filterHintText.textContent = "";
      els.filterHintText.classList.add("hidden");
    } else if (isNow) {
      els.filterHintText.textContent = `当前为「${mealLabel}」时段，已自动匹配`;
      els.filterHintText.classList.remove("hidden");
    } else {
      els.filterHintText.textContent = `当前实际为「${getMealLabel(nowMeal)}」，已手动切换至「${mealLabel}」`;
      els.filterHintText.classList.remove("hidden");
    }

    const remainingToChest = Math.max(1, 10 - state.exp);
    els.pouchBadge.textContent = state.exp >= 10 ? "🎁" : `${remainingToChest}/10`;
  }

  function renderFilterDialog() {
    const nowMeal = detectCurrentMealId();
    els.filterMeals.innerHTML = "";
    MEALS.forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "opt-btn" + (state.meal === m.id ? " active" : "");
      const dot = m.id === nowMeal ? `<span class="opt-now-dot" title="当前时段"></span>` : "";
      const timeDesc = m.id === nowMeal ? `${m.hours} · 现在` : m.hours;
      btn.innerHTML = `<span>${dot}${m.label}</span><small>${timeDesc}</small>`;
      btn.addEventListener("click", () => {
        state.meal = m.id;
        if (!state.editingCustomId && state.customMeals.length <= 1) {
          state.customMeals = [m.id];
          renderCustomFormPills();
        }
        persist();
        renderFilterDialog();
        renderFilterSummary();
      });
      els.filterMeals.appendChild(btn);
    });

    els.filterTastes.innerHTML = "";
    TASTES.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "opt-btn" + (state.taste === t.id ? " active" : "");
      btn.innerHTML = `<span>${t.label}</span><small>${t.desc}</small>`;
      btn.addEventListener("click", () => {
        state.taste = t.id;
        persist();
        renderFilterDialog();
        renderFilterSummary();
      });
      els.filterTastes.appendChild(btn);
    });
  }

  // 加权随机抽签（近 2 天内吃过的菜品权重 ×0.35 降低重复）
  function pickWeightedDish(pool, forceHighRarity = false) {
    let candidates = pool;
    if (forceHighRarity) {
      const high = pool.filter((d) => d.rarity === "SSR" || d.rarity === "UR");
      if (high.length > 0) candidates = high;
    }

    if (candidates.length > 1 && state.currentDish) {
      const withoutCurrent = candidates.filter((d) => d.id !== state.currentDish.id);
      if (withoutCurrent.length > 0) candidates = withoutCurrent;
    }

    const twoDaysAgo = Date.now() - 2 * 86400000;
    const recentIds = new Set(
      state.history.filter((h) => Number(h.ts) >= twoDaysAgo).map((h) => h.dishId)
    );

    const weights = { N: 50, R: 30, SR: 14, SSR: 5, UR: 1 };
    const getW = (d) => (weights[d.rarity] || 30) * (recentIds.has(d.id) ? 0.35 : 1);

    const totalWeight = candidates.reduce((sum, d) => sum + getW(d), 0);
    let r = Math.random() * totalWeight;
    for (const dish of candidates) {
      r -= getW(dish);
      if (r <= 0) return dish;
    }
    return candidates[0];
  }

  function setDrawingLock(locked) {
    state.isDrawing = locked;
    els.btnReroll.disabled = locked;
    els.btnAccept.disabled = locked;
    els.btnShare.disabled = locked;
    els.btnBan.disabled = locked;
  }

  function triggerDraw(options = {}) {
    const { forceHighRarity = false, presetDish = null, isSharedPreview = false } = options;
    if (state.isDrawing) return;

    let chosen = presetDish;
    if (!chosen) {
      const { pool } = getCandidatePool();
      if (pool.length === 0) {
        renderFilterSummary("当前时段菜品已全部拉黑，请到「我的」恢复后再抽");
        return;
      }
      chosen = pickWeightedDish(pool, forceHighRarity);
    }

    setDrawingLock(true);
    els.body.classList.remove("fresh");

    if (!presetDish) {
      state.drawsCount += 1;
      if (forceHighRarity) {
        state.exp = 0;
        state.level += 1;
      } else {
        state.exp = Math.min(10, state.exp + 1);
      }
      persist();
    }

    const isFromPack = !els.packStage.classList.contains("hidden");
    if (isFromPack) {
      els.packStage.classList.add("opening");
      playSfx("tear");
    }

    setTimeout(() => {
      els.packStage.classList.add("hidden");
      els.packStage.classList.remove("opening");
      els.resultStage.classList.remove("hidden");

      state.pendingSharedDish = isSharedPreview ? chosen : null;
      els.sharedSaveBar.classList.toggle("hidden", !isSharedPreview);
      els.btnSaveShared.disabled = false;
      els.btnSaveShared.textContent = "+ 存入我的菜单";

      renderResultCard(chosen);
      renderHeaderProgress();
      if (!isSharedPreview) {
        renderFilterSummary(forceHighRarity ? "🎁 豪华宝箱开启！天意钦定大餐！" : "");
      }

      playSfx("reveal", chosen.rarity || "N");

      els.resultCard.classList.remove("reveal");
      void els.resultCard.offsetWidth;
      els.resultCard.classList.add("reveal");

      setTimeout(() => {
        setDrawingLock(false);
      }, 320);
    }, isFromPack ? 320 : 140);
  }

  function renderResultCard(dish) {
    state.currentDish = dish;
    state.currentAccepted = false;
    els.resultCard.setAttribute("data-rarity", dish.rarity || "N");

    els.btnAccept.classList.remove("accepted");
    els.btnAccept.textContent = "就吃它！🍚";
    els.btnShare.classList.remove("copied");
    els.btnShare.textContent = "分享给饭搭子";

    drawDishPortrait(els.dishCanvas, dish);

    const indexNum = DISHES.findIndex((d) => d.id === dish.id);
    els.cardNo.textContent = indexNum >= 0 ? `NO. ${String(indexNum + 1).padStart(3, "0")}` : "CUSTOM";
    els.cardMealBadge.textContent = getMealLabel(state.meal);

    const isFav = state.favorites.includes(dish.id);
    els.btnFav.setAttribute("aria-pressed", String(isFav));

    els.cardRarity.textContent = dish.rarity || "N";
    els.cardRarity.setAttribute("data-r", dish.rarity || "N");
    els.cardName.textContent = dish.name;
    els.cardScore.textContent = String(dish.score || 88);
    els.cardMeta.textContent = `${dish.cuisine || "私房自定"} · 约 ${dish.prepTime || "15分钟"} · 人均 ${dish.price || "¥25"}`;

    const stats = dish.stats || { satisfy: 88, speed: 85, value: 86 };
    els.statSatisfy.textContent = String(stats.satisfy);
    els.statSpeed.textContent = String(stats.speed);
    els.statValue.textContent = String(stats.value);
    els.satisfyFill.style.width = `${stats.satisfy}%`;
    els.satisfyKnob.style.left = `${stats.satisfy}%`;

    els.cardQuote.textContent = dish.quote || "自己点名的美味，怎么吃都开心！";

    const tastes = dish.tastes && dish.tastes.length > 0 ? dish.tastes : ["solo"];
    const yiText = tastes.includes("spicy")
      ? "配冰饮解辣"
      : tastes.includes("light")
      ? "细嚼慢咽"
      : tastes.includes("treat")
      ? "加个小料犒劳"
      : "趁热大口吃";
    const jiText = dish.rarity === "UR" || dish.rarity === "SSR" ? "临时加班错过" : "边刷手机边凉掉";
    els.cardFortune.innerHTML = `<span><em class="ft-yi">宜</em> ${yiText}</span><span><em class="ft-ji">忌</em> ${jiText}</span>`;

    els.cardTags.innerHTML = "";
    tastes.slice(0, 3).forEach((tasteId) => {
      const info = TAG_DESCRIPTIONS[tasteId] || { r: "N", title: getTasteLabel(tasteId), desc: "今日份专属风味。" };
      const tagBtn = document.createElement("button");
      tagBtn.type = "button";
      tagBtn.className = "ability-tag";
      tagBtn.setAttribute("data-r", info.r);
      tagBtn.innerHTML = `<span class="ab-badge">${info.r}</span><span>${info.title}</span>`;
      tagBtn.addEventListener("click", () => openTagDetail(info));
      els.cardTags.appendChild(tagBtn);
    });
  }

  function openTagDetail(info) {
    $("dlg-detail-title").textContent = `${info.r} · ${info.title}`;
    els.detailContent.innerHTML = `
      <p class="dlg-copy">${info.desc}</p>
      <p class="dlg-copy muted">点击卡片右上角 ❤️ 可收藏常吃菜品，随时在「图鉴」里查阅。</p>
    `;
    els.dialogDetail.showModal();
  }

  // 图鉴点击缩略卡弹出完整详情（不直接覆盖当前抽签结果）
  function openDishDetailModal(dish) {
    const isFav = state.favorites.includes(dish.id);
    const isBanned = state.blacklist.includes(dish.id);
    $("dlg-detail-title").textContent = `${dish.rarity || "N"} · ${dish.name}`;

    els.detailContent.innerHTML = "";
    const preview = document.createElement("div");
    preview.className = "detail-preview-banner";
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 270;
    drawDishPortrait(c, dish);
    preview.appendChild(c);
    els.detailContent.appendChild(preview);

    const meta = document.createElement("p");
    meta.className = "dlg-copy muted";
    meta.textContent = `${dish.cuisine || "私房自定"} · 适用时段：${dish.meals.map(getMealLabel).join(" / ")} · 人均 ${dish.price || "¥25"}`;
    els.detailContent.appendChild(meta);

    const quote = document.createElement("p");
    quote.className = "dlg-copy";
    quote.textContent = `“${dish.quote || "自己点名的美味，怎么吃都开心！"}”`;
    els.detailContent.appendChild(quote);

    const actions = document.createElement("div");
    actions.className = "detail-actions";

    const useBtn = document.createElement("button");
    useBtn.type = "button";
    useBtn.className = "btn-primary-dark btn-sm";
    useBtn.textContent = "在抽签页展示 🎴";
    useBtn.addEventListener("click", () => {
      els.dialogDetail.close();
      switchTab("draw");
      triggerDraw({ presetDish: dish });
    });

    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = "btn-secondary-card btn-sm";
    favBtn.textContent = isFav ? "♥ 已收藏" : "♡ 收藏";
    favBtn.addEventListener("click", () => {
      toggleFavorite(dish.id);
      openDishDetailModal(dish);
    });

    const banBtn = document.createElement("button");
    banBtn.type = "button";
    banBtn.className = "btn-secondary-card btn-sm" + (isBanned ? "" : " btn-danger-soft");
    banBtn.textContent = isBanned ? "↩ 移出黑名单" : "拉黑";
    banBtn.addEventListener("click", () => {
      if (isBanned) {
        state.blacklist = state.blacklist.filter((id) => id !== dish.id);
      } else {
        state.blacklist.push(dish.id);
      }
      persist();
      renderBinder();
      renderFilterSummary();
      openDishDetailModal(dish);
    });

    actions.appendChild(useBtn);
    actions.appendChild(favBtn);
    actions.appendChild(banBtn);
    els.detailContent.appendChild(actions);

    els.dialogDetail.showModal();
  }

  // 菜单导出/导入弹窗
  function openExportModal() {
    $("dlg-detail-title").textContent = "导出自定义菜单口令";
    if (state.customDishes.length === 0) {
      els.detailContent.innerHTML = `<p class="dlg-copy muted">当前还没有自定义菜品，先添加几道再来导出吧！</p>`;
      els.dialogDetail.showModal();
      return;
    }
    const payload = state.customDishes.map((d) => ({
      n: d.name,
      e: d.emoji,
      p: d.price,
      q: d.quote,
      m: d.meals,
      t: d.tastes
    }));
    const token = `EATPACK:${encodeBase64Url(payload)}`;
    els.detailContent.innerHTML = `
      <p class="dlg-copy">复制下方口令发给同事或室友，对方点击「导入菜单」即可直接合并你的私人菜单：</p>
      <textarea class="io-textarea" readonly id="export-box">${token}</textarea>
      <div class="detail-actions">
        <button type="button" class="btn-primary-dark btn-sm" id="btn-copy-pack">复制口令</button>
      </div>
    `;
    $("btn-copy-pack").addEventListener("click", async (e) => {
      try {
        await navigator.clipboard.writeText(token);
      } catch {
        $("export-box").select();
        document.execCommand("copy");
      }
      e.target.textContent = "已复制 ✓";
    });
    els.dialogDetail.showModal();
  }

  function openImportModal() {
    $("dlg-detail-title").textContent = "导入自定义菜单";
    els.detailContent.innerHTML = `
      <p class="dlg-copy">粘贴朋友分享的 <code>EATPACK:...</code> 口令：</p>
      <textarea class="io-textarea" id="import-box" placeholder="EATPACK:..."></textarea>
      <p class="form-error" id="import-err"></p>
      <div class="detail-actions">
        <button type="button" class="btn-primary-dark btn-sm" id="btn-confirm-import">确认导入</button>
      </div>
    `;
    $("btn-confirm-import").addEventListener("click", () => {
      const raw = $("import-box").value.trim();
      if (!raw.startsWith("EATPACK:")) {
        $("import-err").textContent = "口令格式不正确，请检查是否完整复制（需以 EATPACK: 开头）";
        return;
      }
      try {
        const items = decodeBase64Url(raw.slice(8));
        if (!Array.isArray(items) || items.length === 0) throw new Error("empty");
        const existingNames = new Set(state.customDishes.map((d) => d.name));
        let added = 0;
        items.forEach((it, idx) => {
          if (!it || !it.n || existingNames.has(it.n)) return;
          existingNames.add(it.n);
          state.customDishes.push({
            id: `custom_${Date.now()}_${idx}`,
            name: String(it.n).slice(0, 40),
            emoji: it.e || "🍚",
            rarity: "R",
            score: 92,
            cuisine: "好友安利",
            prepTime: "随心",
            price: it.p || "丰俭由人",
            meals: Array.isArray(it.m) && it.m.length ? it.m : ["lunch", "dinner"],
            tastes: Array.isArray(it.t) && it.t.length ? it.t : ["solo"],
            stats: { satisfy: 94, speed: 88, value: 90 },
            quote: it.q || "来自饭搭子的私藏菜单推荐！",
            palette: PALETTES.warmSoup
          });
          added += 1;
        });
        persist();
        renderCustomAndBlacklist();
        renderFilterSummary(added > 0 ? `✅ 成功导入 ${added} 道新菜品` : "菜单里已有这些菜品啦");
        els.dialogDetail.close();
      } catch {
        $("import-err").textContent = "口令解析失败，可能已被截断或损坏";
      }
    });
    els.dialogDetail.showModal();
  }

  // 3D 指针倾斜与高光跟踪（仅非触屏）
  function setupCardTilt() {
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (coarse) return;

    els.resultCard.addEventListener("pointermove", (e) => {
      const rect = els.resultCard.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const ry = (px - 0.5) * 10;
      const rx = (0.5 - py) * 8;
      els.resultCard.classList.add("tilting");
      els.resultCard.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      els.resultCard.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      els.resultCard.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      els.resultCard.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    });

    els.resultCard.addEventListener("pointerleave", () => {
      els.resultCard.classList.remove("tilting");
      els.resultCard.style.setProperty("--ry", "0deg");
      els.resultCard.style.setProperty("--rx", "0deg");
    });
  }

  function setupPouchGesture() {
    let startX = null;
    let moved = false;

    els.pouch.addEventListener("pointerdown", (e) => {
      startX = e.clientX;
      moved = false;
    });

    els.pouch.addEventListener("pointermove", (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      if (dx > 12) {
        moved = true;
        els.pouchSeal.style.transform = `translateX(${Math.min(dx * 0.45, 50)}px)`;
      }
      if (dx > 58) {
        startX = null;
        els.pouchSeal.style.transform = "";
        triggerDraw();
      }
    });

    const resetSwipe = () => {
      startX = null;
      els.pouchSeal.style.transform = "";
    };
    els.pouch.addEventListener("pointerup", () => {
      if (!moved) triggerDraw();
      resetSwipe();
    });
    els.pouch.addEventListener("pointercancel", resetSwipe);
    els.pouch.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerDraw();
      }
    });
  }

  function spawnCelebration() {
    const emojis = ["🍚", "🍜", "🍗", "🥟", "🍲", "✨", state.currentDish ? state.currentDish.emoji : "🍱"];
    for (let i = 0; i < 18; i++) {
      const span = document.createElement("span");
      span.className = "confetti-piece";
      span.textContent = emojis[i % emojis.length];
      span.style.left = `${Math.random() * 94 + 3}%`;
      span.style.setProperty("--dur", `${1.4 + Math.random() * 1.1}s`);
      span.style.setProperty("--rot", `${(Math.random() - 0.5) * 420}deg`);
      span.style.animationDelay = `${Math.random() * 0.35}s`;
      span.addEventListener("animationend", () => span.remove(), { once: true });
      document.body.appendChild(span);
    }
  }

  function recordAcceptedMeal(dish) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const dateLabel = `${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    state.history.unshift({
      ts: now.getTime(),
      dishId: dish.id,
      name: dish.name,
      emoji: dish.emoji || "🍚",
      rarity: dish.rarity || "N",
      meal: state.meal,
      dateLabel
    });
    state.history = state.history.slice(0, 30);
    persist();
  }

  function toggleFavorite(dishId) {
    const idx = state.favorites.indexOf(dishId);
    if (idx >= 0) {
      state.favorites.splice(idx, 1);
    } else {
      state.favorites.push(dishId);
    }
    persist();
    if (state.currentDish && state.currentDish.id === dishId) {
      els.btnFav.setAttribute("aria-pressed", String(state.favorites.includes(dishId)));
    }
    if (state.tab === "binder") {
      renderBinder();
    }
  }

  function renderBinder() {
    const all = getAllDishes();
    const favCount = all.filter((d) => state.favorites.includes(d.id)).length;
    els.binderCount.textContent = `${favCount} 收藏 / ${all.length} 道`;

    const q = state.binderQuery.trim().toLowerCase();
    const filtered = all.filter((d) => {
      if (state.binderScope === "fav" && !state.favorites.includes(d.id)) return false;
      if (state.binderMeal !== "ALL" && !d.meals.includes(state.binderMeal)) return false;
      if (state.binderRarity !== "ALL" && d.rarity !== state.binderRarity) return false;
      if (q) {
        const hay = `${d.name} ${d.cuisine || ""} ${d.quote || ""} ${(d.tastes || []).map(getTasteLabel).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    els.binderGrid.innerHTML = "";
    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-dashed";
      empty.textContent = state.binderScope === "fav" ? "还没有收藏符合条件的菜品 ❤️" : "没有找到匹配的菜品，试试换个关键词或筛选条件";
      els.binderGrid.appendChild(empty);
      return;
    }

    filtered.forEach((dish, idx) => {
      const card = document.createElement("div");
      card.className = "binder-card";
      const isFav = state.favorites.includes(dish.id);
      const isBanned = state.blacklist.includes(dish.id);

      const thumb = document.createElement("div");
      thumb.className = "binder-thumb";
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 180;
      drawDishPortrait(canvas, dish);
      thumb.appendChild(canvas);

      const no = document.createElement("span");
      no.className = "binder-no";
      no.textContent = dish.id.startsWith("custom_") ? "自定" : `#${String(idx + 1).padStart(2, "0")}`;
      thumb.appendChild(no);

      const rp = document.createElement("span");
      rp.className = "binder-rp rarity-pill";
      rp.setAttribute("data-r", dish.rarity || "N");
      rp.textContent = `${dish.rarity || "N"} ${dish.score || 88}`;
      thumb.appendChild(rp);

      const info = document.createElement("div");
      info.className = "binder-info";
      info.innerHTML = `
        <div style="min-width:0;flex:1;">
          <div class="binder-name">${dish.name}${isBanned ? "（已拉黑）" : ""}</div>
          <div class="binder-sub">${dish.meals.map(getMealLabel).join("·")} · ${dish.price || "¥25"}</div>
        </div>
      `;

      const favBtn = document.createElement("button");
      favBtn.type = "button";
      favBtn.className = "binder-fav-mini" + (isFav ? " on" : "");
      favBtn.setAttribute("aria-label", isFav ? "取消收藏" : "收藏");
      favBtn.textContent = isFav ? "♥" : "♡";
      favBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleFavorite(dish.id);
      });
      info.appendChild(favBtn);

      card.appendChild(thumb);
      card.appendChild(info);

      card.addEventListener("click", () => openDishDetailModal(dish));
      els.binderGrid.appendChild(card);
    });
  }

  function renderCustomFormPills() {
    els.emojiGrid.innerHTML = "";
    CUSTOM_EMOJIS.forEach((em) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emoji-btn" + (state.selectedEmoji === em ? " active" : "");
      btn.textContent = em;
      btn.addEventListener("click", () => {
        state.selectedEmoji = em;
        renderCustomFormPills();
      });
      els.emojiGrid.appendChild(btn);
    });

    els.customMeals.querySelectorAll(".check-pill").forEach((btn) => {
      btn.classList.toggle("active", state.customMeals.includes(btn.dataset.meal));
    });

    els.customTastes.querySelectorAll(".check-pill").forEach((btn) => {
      btn.classList.toggle("active", state.customTastes.includes(btn.dataset.taste));
    });

    const isEditing = Boolean(state.editingCustomId);
    els.btnSubmitCustom.textContent = isEditing ? "保存修改" : "+ 加入菜单";
    els.btnCancelEdit.classList.toggle("hidden", !isEditing);
  }

  function resetCustomForm() {
    state.editingCustomId = null;
    els.customName.value = "";
    els.customPrice.value = "";
    els.customQuote.value = "";
    state.selectedEmoji = CUSTOM_EMOJIS[0];
    state.customMeals = [state.meal];
    state.customTastes = [];
    els.formError.textContent = "";
    renderCustomFormPills();
  }

  function startEditingCustom(dish) {
    state.editingCustomId = dish.id;
    els.customName.value = dish.name;
    els.customPrice.value = dish.price === "丰俭由人" ? "" : (dish.price || "");
    els.customQuote.value = dish.quote || "";
    state.selectedEmoji = dish.emoji || CUSTOM_EMOJIS[0];
    state.customMeals = [...(dish.meals || [state.meal])];
    state.customTastes = [...(dish.tastes || [])];
    els.formError.textContent = "";
    renderCustomFormPills();
    els.customName.focus();
  }

  function renderCustomAndBlacklist() {
    els.customCount.textContent = `${state.customDishes.length} 道`;
    els.btnClearCustom.disabled = state.customDishes.length === 0;

    els.customList.innerHTML = "";
    if (state.customDishes.length === 0) {
      els.customList.innerHTML = `<span class="muted-empty">还没有自定义菜品，把楼下常去的宝藏小店加进来吧～</span>`;
    } else {
      state.customDishes.forEach((dish) => {
        const chip = document.createElement("span");
        chip.className = "chip-item";

        const labelBtn = document.createElement("span");
        labelBtn.className = "chip-edit-text";
        labelBtn.title = "点击修改";
        labelBtn.textContent = `${dish.emoji} ${dish.name}`;
        labelBtn.addEventListener("click", () => startEditingCustom(dish));
        chip.appendChild(labelBtn);

        const del = document.createElement("button");
        del.type = "button";
        del.className = "chip-remove";
        del.setAttribute("aria-label", `删除 ${dish.name}`);
        del.textContent = "×";
        del.addEventListener("click", () => {
          if (state.editingCustomId === dish.id) resetCustomForm();
          state.customDishes = state.customDishes.filter((d) => d.id !== dish.id);
          persist();
          renderCustomAndBlacklist();
          renderFilterSummary();
        });
        chip.appendChild(del);
        els.customList.appendChild(chip);
      });
    }

    // 干饭历史渲染
    els.historyCount.textContent = `${state.history.length} 条`;
    els.btnClearHistory.hidden = state.history.length === 0;
    els.historyList.innerHTML = "";
    if (state.history.length === 0) {
      els.historyList.innerHTML = `<span class="muted-empty">暂未记录干饭选择，抽中后点「就吃它！🍚」就会记在这里。</span>`;
    } else {
      state.history.slice(0, 8).forEach((item) => {
        const row = document.createElement("div");
        row.className = "history-row";
        row.innerHTML = `
          <div class="history-left">
            <span class="rarity-pill" data-r="${item.rarity || "N"}">${item.rarity || "N"}</span>
            <span>${item.emoji}</span>
            <span class="history-name">${item.name}</span>
          </div>
          <span class="history-time">${getMealLabel(item.meal)} · ${item.dateLabel}</span>
        `;
        els.historyList.appendChild(row);
      });
    }

    // 黑名单渲染
    const bannedDishes = getAllDishes().filter((d) => state.blacklist.includes(d.id));
    els.banCount.textContent = `${bannedDishes.length} 道`;
    els.banList.innerHTML = "";
    if (bannedDishes.length === 0) {
      els.banList.innerHTML = `<span class="muted-empty">空空如也，今天什么都能吃 😋</span>`;
    } else {
      bannedDishes.forEach((dish) => {
        const chip = document.createElement("span");
        chip.className = "chip-item";
        chip.innerHTML = `<span>${dish.emoji} ${dish.name}</span>`;
        const restore = document.createElement("button");
        restore.type = "button";
        restore.className = "chip-restore";
        restore.textContent = "↩ 恢复";
        restore.addEventListener("click", () => {
          state.blacklist = state.blacklist.filter((id) => id !== dish.id);
          persist();
          renderCustomAndBlacklist();
          renderFilterSummary();
        });
        chip.appendChild(restore);
        els.banList.appendChild(chip);
      });
    }
  }

  function switchTab(nextTab) {
    state.tab = nextTab;
    els.body.classList.remove("fresh");
    els.formError.textContent = "";

    document.querySelectorAll(".dock-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === nextTab);
    });

    $("view-draw").classList.toggle("active", nextTab === "draw");
    $("view-binder").classList.toggle("active", nextTab === "binder");
    $("view-custom").classList.toggle("active", nextTab === "custom");

    if (nextTab === "binder") renderBinder();
    if (nextTab === "custom") {
      renderCustomFormPills();
      renderCustomAndBlacklist();
    }
  }

  function bindEvents() {
    document.querySelectorAll(".dock-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dlg = $(btn.dataset.close);
        if (dlg) dlg.close();
      });
    });

    [els.dialogFilter, els.dialogInfo, els.dialogDetail].forEach((dlg) => {
      dlg.addEventListener("click", (e) => {
        if (e.target === dlg) dlg.close();
      });
    });

    els.btnOpenFilter.addEventListener("click", () => {
      renderFilterDialog();
      els.dialogFilter.showModal();
    });

    els.btnOdds.addEventListener("click", () => els.dialogInfo.showModal());
    els.btnAbout.addEventListener("click", () => els.dialogInfo.showModal());

    els.btnSound.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      persist();
      renderSoundToggle();
      if (state.soundEnabled) playSfx("accept");
    });

    els.btnChest.addEventListener("click", () => {
      if (state.exp >= 10) {
        switchTab("draw");
        triggerDraw({ forceHighRarity: true });
      }
    });

    els.btnReroll.addEventListener("click", () => triggerDraw());
    els.btnFav.addEventListener("click", () => {
      if (state.currentDish) toggleFavorite(state.currentDish.id);
    });

    els.btnAccept.addEventListener("click", () => {
      if (!state.currentDish) return;
      els.btnAccept.classList.add("accepted");
      els.btnAccept.textContent = "签文应验！干饭去";
      playSfx("accept");
      spawnCelebration();
      if (!state.currentAccepted) {
        state.currentAccepted = true;
        recordAcceptedMeal(state.currentDish);
      }
    });

    els.btnSaveShared.addEventListener("click", () => {
      const dish = state.pendingSharedDish;
      if (!dish) return;
      if (!state.customDishes.some((d) => d.name === dish.name)) {
        state.customDishes.unshift({
          ...dish,
          id: `custom_${Date.now()}`
        });
        persist();
      }
      els.btnSaveShared.disabled = true;
      els.btnSaveShared.textContent = "已存入菜单 ✓";
      renderFilterSummary(`✅ 已将「${dish.name}」保存到你的自定义菜单`);
    });

    els.btnShare.addEventListener("click", async () => {
      if (!state.currentDish) return;
      const url = new URL(window.location.href);
      url.searchParams.delete("dish");
      url.searchParams.delete("cdish");

      if (state.currentDish.id.startsWith("custom_")) {
        const packed = encodeBase64Url({
          n: state.currentDish.name,
          e: state.currentDish.emoji,
          p: state.currentDish.price,
          q: state.currentDish.quote,
          m: state.currentDish.meals,
          t: state.currentDish.tastes
        });
        url.searchParams.set("cdish", packed);
      } else {
        url.searchParams.set("dish", state.currentDish.id);
      }

      const text = `今日干饭签 · [${state.currentDish.rarity}] 宜食「${state.currentDish.name}」—— ${state.currentDish.quote} ${url.toString()}`;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      els.btnShare.classList.add("copied");
      els.btnShare.textContent = "已复制 ✓";
      setTimeout(() => {
        if (els.btnShare) {
          els.btnShare.classList.remove("copied");
          els.btnShare.textContent = "分享给饭搭子";
        }
      }, 2000);
    });

    els.btnBan.addEventListener("click", () => {
      if (!state.currentDish || state.isDrawing) return;
      const id = state.currentDish.id;
      if (!state.blacklist.includes(id)) {
        state.blacklist.push(id);
        persist();
      }
      triggerDraw();
    });

    // 图鉴控制
    document.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.binderScope = btn.dataset.scope;
        document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderBinder();
      });
    });

    document.querySelectorAll(".mf-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.binderMeal = btn.dataset.m;
        document.querySelectorAll(".mf-chip").forEach((b) => b.classList.toggle("active", b === btn));
        renderBinder();
      });
    });

    document.querySelectorAll(".rf-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.binderRarity = btn.dataset.r;
        document.querySelectorAll(".rf-chip").forEach((b) => b.classList.toggle("active", b === btn));
        renderBinder();
      });
    });

    els.binderSearch.addEventListener("input", () => {
      state.binderQuery = els.binderSearch.value;
      renderBinder();
    });

    // 自定义表单交互与严格校验
    els.customName.addEventListener("input", () => {
      if (els.formError.textContent) els.formError.textContent = "";
    });

    els.customMeals.addEventListener("click", (e) => {
      const btn = e.target.closest(".check-pill");
      if (!btn) return;
      const m = btn.dataset.meal;
      const idx = state.customMeals.indexOf(m);
      if (idx >= 0) state.customMeals.splice(idx, 1);
      else state.customMeals.push(m);
      els.formError.textContent = "";
      renderCustomFormPills();
    });

    els.customTastes.addEventListener("click", (e) => {
      const btn = e.target.closest(".check-pill");
      if (!btn) return;
      const t = btn.dataset.taste;
      const idx = state.customTastes.indexOf(t);
      if (idx >= 0) state.customTastes.splice(idx, 1);
      else state.customTastes.push(t);
      els.formError.textContent = "";
      renderCustomFormPills();
    });

    els.customForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = els.customName.value.trim();
      if (!name) {
        els.formError.textContent = "先写个菜名或店名哦";
        els.customName.focus();
        return;
      }
      if (state.customMeals.length === 0) {
        els.formError.textContent = "请至少选择一个用餐时段";
        return;
      }

      const priceText = els.customPrice.value.trim();
      const quoteText = els.customQuote.value.trim();
      const normalizedPrice = priceText
        ? (/^\d+$/.test(priceText) ? `¥${priceText}` : priceText)
        : "丰俭由人";

      if (state.editingCustomId) {
        const target = state.customDishes.find((d) => d.id === state.editingCustomId);
        if (target) {
          target.name = name;
          target.emoji = state.selectedEmoji;
          target.price = normalizedPrice;
          target.quote = quoteText || "自己钦点的心头好，今天必须吃上这一口！";
          target.meals = [...state.customMeals];
          target.tastes = state.customTastes.length > 0 ? [...state.customTastes] : ["solo"];
        }
        resetCustomForm();
        persist();
        renderCustomAndBlacklist();
        renderFilterSummary(`✏️ 已保存「${name}」的修改`);
        return;
      }

      const newDish = {
        id: `custom_${Date.now()}`,
        name,
        emoji: state.selectedEmoji,
        rarity: "R",
        score: 92,
        cuisine: "私藏自定",
        prepTime: "随心",
        price: normalizedPrice,
        meals: [...state.customMeals],
        tastes: state.customTastes.length > 0 ? [...state.customTastes] : ["solo"],
        stats: { satisfy: 95, speed: 88, value: 90 },
        quote: quoteText || "自己钦点的心头好，今天必须吃上这一口！",
        palette: PALETTES.warmSoup
      };

      state.customDishes.unshift(newDish);
      resetCustomForm();
      persist();
      renderCustomAndBlacklist();
      renderFilterSummary(`✅ 已将「${name}」加入菜单`);
    });

    els.btnCancelEdit.addEventListener("click", resetCustomForm);

    els.btnClearCustom.addEventListener("click", () => {
      if (state.customDishes.length === 0) return;
      if (window.confirm("确定清空全部自定义菜品吗？")) {
        state.customDishes = [];
        resetCustomForm();
        persist();
        renderCustomAndBlacklist();
        renderFilterSummary();
      }
    });

    els.btnExportCustom.addEventListener("click", openExportModal);
    els.btnImportCustom.addEventListener("click", openImportModal);

    els.btnClearHistory.addEventListener("click", () => {
      state.history = [];
      persist();
      renderCustomAndBlacklist();
    });

    // 桌面端 Space 快捷抽签
    window.addEventListener("keydown", (e) => {
      if (e.code !== "Space" || state.tab !== "draw") return;
      if (document.querySelector("dialog[open]")) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(tag)) return;
      e.preventDefault();
      triggerDraw();
    });

    // 仅在移动触屏且支持加速度传感器时展示摇一摇入口
    const isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (isTouch && "DeviceMotionEvent" in window) {
      els.btnShake.hidden = false;
      els.btnShake.addEventListener("click", async () => {
        if (typeof DeviceMotionEvent.requestPermission === "function") {
          try {
            const res = await DeviceMotionEvent.requestPermission();
            if (res !== "granted") return;
          } catch {
            return;
          }
        }
        state.shakeEnabled = !state.shakeEnabled;
        els.btnShake.textContent = state.shakeEnabled ? "摇一摇已开启" : "摇一摇抽签";
      });

      window.addEventListener("devicemotion", (event) => {
        if (!state.shakeEnabled || state.tab !== "draw" || state.isDrawing) return;
        const acc = event.accelerationIncludingGravity;
        if (!acc) return;
        const force = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
        const now = Date.now();
        if (force > 34 && now - state.lastShakeAt > 1200) {
          state.lastShakeAt = now;
          triggerDraw();
        }
      });
    }
  }

  // 检查分享链接 ?dish=... 或 ?cdish=...
  function checkSharedUrl() {
    const params = new URLSearchParams(window.location.search);
    const cdishRaw = params.get("cdish");
    if (cdishRaw) {
      try {
        const it = decodeBase64Url(cdishRaw);
        if (it && it.n) {
          const sharedCustom = {
            id: `shared_${Date.now()}`,
            name: String(it.n).slice(0, 40),
            emoji: it.e || "🍚",
            rarity: "R",
            score: 92,
            cuisine: "饭搭子安利",
            prepTime: "随心",
            price: it.p || "丰俭由人",
            meals: Array.isArray(it.m) && it.m.length ? it.m : ["lunch", "dinner"],
            tastes: Array.isArray(it.t) && it.t.length ? it.t : ["solo"],
            stats: { satisfy: 95, speed: 88, value: 90 },
            quote: it.q || "来自饭搭子的定制私房菜分享！",
            palette: PALETTES.warmSoup
          };
          triggerDraw({ presetDish: sharedCustom, isSharedPreview: true });
          renderFilterSummary(`来自饭搭子的定制分享 · 「${sharedCustom.name}」`);
          return;
        }
      } catch {
        // 忽略损坏的 cdish 参数
      }
    }

    const sharedDishId = params.get("dish");
    if (sharedDishId) {
      const found = getAllDishes().find((d) => d.id === sharedDishId);
      if (found) {
        triggerDraw({ presetDish: found });
        renderFilterSummary(`来自饭搭子的分享签 · 「${found.name}」`);
      }
    }
  }

  function init() {
    renderSoundToggle();
    renderHeaderProgress();
    renderFilterSummary();
    renderCustomFormPills();
    setupCardTilt();
    setupPouchGesture();
    bindEvents();
    checkSharedUrl();
  }

  init();
})();
