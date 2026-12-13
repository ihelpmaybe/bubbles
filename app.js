/* Bubbles — Pack / Heat / Corr over Pulse, Pump, Global, Creators. */
(function () {
  if (!window.d3) {
    document.getElementById("status").textContent = "Layout library failed to load.";
    return;
  }
  if (!window.BubblesHeatmap || !window.BubblesCorrelation) {
    document.getElementById("status").textContent = "Heat / correlation kit failed to load.";
    return;
  }

  const F = window.BubblesFormat;
  const Coins = window.BubblesCoins;
  const PumpTires = window.BubblesPumpTires;
  const Global = window.BubblesGlobal;
  const Creators = window.BubblesCreators;

  const els = {
    legend: document.getElementById("legend"),
    status: document.getElementById("status"),
    size: document.getElementById("sizeMetric"),
    color: document.getElementById("colorMetric"),
    window: document.getElementById("changeWindow"),
    filter: document.getElementById("filter"),
    windowWrap: document.getElementById("windowWrap"),
    colorWrap: document.getElementById("colorWrap"),
    q: document.getElementById("q"),
    empty: document.getElementById("empty"),
    heatEmpty: document.getElementById("heatEmpty"),
    corrEmpty: document.getElementById("corrEmpty"),
    stage: document.getElementById("stage"),
    heatStage: document.getElementById("heatStage"),
    corrStage: document.getElementById("corrStage"),
    refresh: document.getElementById("refresh"),
    popToggle: document.getElementById("popToggle"),
    faceTitle: document.querySelector(".face-title"),
    inspEmpty: document.querySelector(".insp-empty"),
    inspBody: document.querySelector(".insp-body"),
    inspClose: document.getElementById("inspClose"),
    inspHide: document.getElementById("inspHide"),
    inspImg: document.getElementById("inspImg"),
    inspTitle: document.getElementById("inspTitle"),
    inspSub: document.getElementById("inspSub"),
    inspSpark: document.getElementById("inspSpark"),
    inspStats: document.getElementById("inspStats"),
    inspLink: document.getElementById("inspLink"),
    inspector: document.getElementById("inspector"),
    boardRestore: document.getElementById("boardRestore"),
    breadth: document.getElementById("breadth"),
    windowSeg: document.getElementById("windowSeg"),
    workspace: document.querySelector(".workspace"),
    modeBlurb: document.getElementById("modeBlurb"),
    corrBar: document.getElementById("corrBar"),
    corrPicks: document.getElementById("corrPicks"),
    corrRestore: document.getElementById("corrRestore"),
    corrSort: document.getElementById("corrSort"),
    corrExtremes: document.getElementById("corrExtremes"),
    corrScope: document.getElementById("corrScope"),
    corrLookback: document.getElementById("corrLookback"),
    windowLabel: document.getElementById("windowLabel"),
    corrHover: document.getElementById("corrHover"),
    corrHoverEmpty: document.querySelector("#corrHover .corr-hover-empty"),
    corrHoverBody: document.querySelector("#corrHover .corr-hover-body"),
    corrHoverPair: document.getElementById("corrHoverPair"),
    corrHoverR: document.getElementById("corrHoverR"),
    corrHoverTag: document.getElementById("corrHoverTag"),
    corrSettingsSlot: document.getElementById("corrSettingsSlot"),
    corrSettings: document.getElementById("corrSettings"),
    corrSettingsBtn: document.getElementById("corrSettingsBtn"),
    corrSettingsClose: document.getElementById("corrSettingsClose"),
    corrLoad: document.getElementById("corrLoad"),
    corrLoadTitle: document.getElementById("corrLoadTitle"),
    corrLoadBar: document.getElementById("corrLoadBar"),
    corrLoadMeta: document.getElementById("corrLoadMeta"),
  };

  function setCorrSettingsOpen(open) {
    if (!els.corrSettings) return;
    const on = !!open;
    els.corrSettings.hidden = !on;
    if (els.corrSettingsBtn) {
      els.corrSettingsBtn.setAttribute("aria-expanded", on ? "true" : "false");
    }
  }

  let mode = "coins";
  let layout = "bubbles";
  let bundle = null;
  let query = "";
  let searchTimer = 0;
  let refreshTimer = 0;
  let hoverLine = "";
  let loadGen = 0;
  let corrGen = 0;
  let corrPack = null;
  let corrLookback = "d7";
  let corrRefillBusy = false;
  let corrRefillQueued = null;
  const CORR_HIDE_KEY = "bubbles-corr-hide-v2";
  const CORR_HIDE_LEGACY = "bubbles-corr-hide";
  const CORR_FILTER_KEY = "bubbles-corr-filter-v1";
  const CORR_PACK_KEY = "bubbles-corr-pack-v3"; // bust old 10-coin cache
  const CORR_PACK_TTL = 24 * 60 * 60 * 1000;
  let corrHidden = new Set();
  const modeCache = Object.create(null);
  const MODE_TTL = {
    coins: 60 * 1000,
    pumptires: 75 * 1000,
    global: 90 * 1000,
    creators: 5 * 60 * 1000,
  };

  function adapterFor(m) {
    if (window.BubblesAdapter && BubblesAdapter.get(m)) return BubblesAdapter.get(m);
    if (m === "pumptires") return PumpTires;
    if (m === "global") return Global;
    if (m === "creators") return Creators;
    return Coins;
  }

  function modeLabel(m) {
    if (m === "pumptires") return "Pump Tires";
    if (m === "global") return "Global";
    if (m === "creators") return "HEX · Pulse creators";
    return "Pulse";
  }

  function layoutLabel(l) {
    if (l === "heatmap") return "Heat map";
    if (l === "correlation") return "Correlation";
    return "Bubbles";
  }

  function activeSurface() {
    if (layout === "heatmap") return heat;
    if (layout === "correlation") return corr;
    return pack;
  }

  /** Narrow layout: inspector overlays the map. Hover must not open it or the panel
   * steals the pointer → leave → close → flash. Wide layout keeps a side panel. */
  function inspectorOverlaysMap() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 899px)").matches
    );
  }

  function onMapHover(row) {
    if (!row || !bundle) {
      hoverLine = "";
      const surf = activeSurface();
      if (!surf.focusId) {
        // Hover never pins on overlay; no focus → panel must be closed (Close / retap / empty tap).
        clearInspector();
      } else {
        const keep =
          (surf.shown || []).find(function (d) {
            return d.id === surf.focusId;
          }) ||
          (bundle.rows || []).find(function (d) {
            return d.id === surf.focusId;
          });
        if (keep) paintInspector(adapterFor(mode).inspect(keep, els.window.value));
      }
      showStatus();
      return;
    }
    const adapter = adapterFor(mode);
    hoverLine = adapter.hoverText(row, els.window.value);
    // Overlay: status + bubble glow only. Click pins the inspector (focusId).
    if (!inspectorOverlaysMap() || activeSurface().focusId === row.id) {
      paintInspector(adapter.inspect(row, els.window.value));
    }
    showStatus();
  }

  function onMapOpen(row) {
    if (!row) return;
    // Pin details only — Dex/Gecko opens from the inspector link (auto-tabs fight focus).
    paintInspector(adapterFor(mode).inspect(row, els.window.value));
  }

  function hideBoardId(id, opts) {
    const key = String(id || "");
    if (!key) return;
    corrHidden.add(key);
    saveCorrHidden();
    syncBoardRestore();
    if (!(opts && opts.skipApply)) apply();
    dismissInspector();
  }

  function syncBoardRestore() {
    const n = corrHidden.size;
    if (els.boardRestore) {
      els.boardRestore.hidden = n < 1;
      els.boardRestore.textContent = n ? "Restore " + n : "Restore";
    }
  }

  const pack = new window.BubblesPack({
    svg: document.getElementById("field"),
    stage: els.stage,
    badgeText: function (d) {
      return Creators && Creators.badgeText ? Creators.badgeText(d) : d.badge || "";
    },
    onHover: onMapHover,
    onOpen: onMapOpen,
    onPop: function (id) {
      // Pop removes for good on this device (same list as Corr ×)
      hideBoardId(id, { skipApply: true });
      setStatus("Removed — Restore " + corrHidden.size + " in the top bar");
    },
    onStatus: function (text) {
      els.status.textContent = text;
    },
  });

  const heat = new window.BubblesHeatmap({
    host: document.getElementById("heatHost"),
    onHover: onMapHover,
    onOpen: onMapOpen,
  });

  const corr = new window.BubblesCorrelation({
    host: document.getElementById("corrHost"),
    onHover: onMapHover,
    onPairHover: paintCorrHover,
    onOpen: onMapOpen,
    onExtremes: paintCorrExtremes,
  });

  function paintCorrHover(pair) {
    if (!els.corrHover) return;
    els.corrHover.hidden = false;
    if (!pair) {
      if (els.corrHoverEmpty) els.corrHoverEmpty.hidden = false;
      if (els.corrHoverBody) els.corrHoverBody.hidden = true;
      return;
    }
    if (els.corrHoverEmpty) els.corrHoverEmpty.hidden = true;
    if (els.corrHoverBody) els.corrHoverBody.hidden = false;
    if (els.corrHoverPair) {
      els.corrHoverPair.textContent = (pair.a || "?") + " × " + (pair.b || "?");
    }
    if (els.corrHoverR) {
      els.corrHoverR.textContent = Number.isFinite(pair.r)
        ? (pair.r >= 0 ? "+" : "") + pair.r.toFixed(2)
        : "n/a";
    }
    if (els.corrHoverTag) {
      const bits = [];
      if (pair.tag) bits.push(pair.tag);
      if (pair.n) bits.push("n=" + pair.n);
      els.corrHoverTag.textContent = bits.join(" · ");
    }
  }

  function paintCorrExtremes(pack) {
    if (!els.corrExtremes) return;
    const lo = (pack && pack.lo) || [];
    const mid = (pack && pack.mid) || [];
    const hi = (pack && pack.hi) || [];
    if (!lo.length && !mid.length && !hi.length) {
      els.corrExtremes.hidden = true;
      els.corrExtremes.innerHTML = "";
      return;
    }
    function chip(p, kind, label) {
      return (
        '<div class="corr-extreme is-' +
        kind +
        '" role="listitem" title="' +
        F.esc((label ? label + " · " : "") + p.a + " × " + p.b) +
        '"><span class="corr-extreme-tag">' +
        F.esc(label || "") +
        '</span><span class="corr-extreme-pair">' +
        F.esc(p.a) +
        " × " +
        F.esc(p.b) +
        '</span><span class="r">' +
        (Number.isFinite(p.r) ? (p.r >= 0 ? "+" : "") + p.r.toFixed(2) : "n/a") +
        "</span></div>"
      );
    }
    // Opportunities first (opposite + independent); clones last and muted
    const look =
      lo
        .slice(0, 5)
        .map(function (p) {
          return chip(p, "lo", "look");
        })
        .join("") +
      mid
        .slice(0, 4)
        .map(function (p) {
          return chip(p, "mid", "look");
        })
        .join("");
    const skip = hi
      .slice(0, 3)
      .map(function (p) {
        return chip(p, "hi", "skip");
      })
      .join("");
    els.corrExtremes.hidden = false;
    els.corrExtremes.innerHTML =
      (look
        ? '<div class="corr-extremes-head">Opportunities</div>' + look
        : "") +
      (skip
        ? '<div class="corr-extremes-head is-mute">Clones · skip</div>' + skip
        : "");
  }

  function setStatus(text) {
    els.status.textContent = text;
  }

  let matchedCount = 0;

  function showStatus() {
    if (hoverLine) {
      setStatus(hoverLine);
      return;
    }
    if (!bundle) {
      setStatus("Loading…");
      return;
    }
    const n = (activeSurface().shown || []).length;
    let cap;
    if (layout === "correlation" && corrPack) {
      const total = corrPack.ranked.length;
      const hid = corrHidden.size;
      const lim = corrPack.cap ? " · cap " + corrPack.cap : "";
      cap =
        n +
        " of " +
        total +
        " with price path" +
        lim +
        (hid ? " · " + hid + " removed" : "");
    } else {
      const total = matchedCount || n;
      const hid = corrHidden.size;
      cap =
        (total > n ? "Showing " + n + " of " + total + " (largest by size metric)" : String(n)) +
        (hid ? " · " + hid + " removed" : "");
    }
    const when = bundle.fetchedAt
      ? " · " + new Date(bundle.fetchedAt).toLocaleTimeString()
      : "";
    setStatus(cap + " · " + modeLabel(mode) + " · " + layoutLabel(layout) + when);
  }

  function modeBlurb(m) {
    if (m === "pumptires") return "Pump.tires on DexScreener — size by liquidity or volume.";
    if (m === "global") return "Global top markets (CoinGecko) — size by market cap.";
    if (m === "creators") return "Pulse / HEX streamers — hex size by subs or live priority.";
    return "PulseChain via DexScreener — size by pool · color = performance. Not advice.";
  }

  function layoutBlurb(l) {
    if (l === "heatmap") return "Heat map — tile size = liquidity · color = performance.";
    if (l === "correlation") {
      return "Corr lookback Daily / Weekly / Monthly (daily returns) — look = dark/red, skip = clones. Not advice.";
    }
    return modeBlurb(mode);
  }

  function paintLegend() {
    if (!els.legend) return;
    if (!bundle) {
      els.legend.hidden = true;
      els.legend.textContent = "";
      return;
    }
    const adapter = adapterFor(mode);
    let text =
      (adapter.legend && adapter.legend(els.size.value, els.window.value, bundle)) ||
      modeBlurb(mode);
    if (layout === "heatmap") text = "Heat map · " + text;
    if (layout === "correlation") {
      const n = corr && corr.shown ? corr.shown.length : 0;
      const hid = corrHidden.size;
      text =
        "Corr · " +
        modeLabel(mode) +
        " only · lookback " +
        (els.window.value || "d7") +
        (mode === "global" ? "" : " · DexScreener pairs") +
        " · look = dark/red · skip = clones" +
        (n ? " · " + n + " on matrix" : "") +
        (hid ? " · " + hid + " hidden" : "");
    }
    els.legend.hidden = false;
    els.legend.setAttribute("aria-hidden", "false");
    els.legend.textContent = text;
  }

  // Corr = higher timeframe only (weekly/monthly first). Daily is optional leftover.
  // Bubbles/Heat use a different pool (Pi pulse-tokens / h24 board snaps) — not this list.
  const CORR_WINDOWS = [
    { value: "d7", label: "Weekly" },
    { value: "d30", label: "Monthly" },
    { value: "d1", label: "Daily" },
  ];

  function rebuildWindowSeg(options, value) {
    const opts = options && options.length ? options : [{ value: "h24", label: "24h" }];
    const pick = opts.some(function (o) {
      return o.value === value;
    })
      ? value
      : opts[0].value;
    els.window.innerHTML = opts
      .map(function (o) {
        return '<option value="' + F.esc(o.value) + '">' + F.esc(o.label) + "</option>";
      })
      .join("");
    els.window.value = pick;
    if (els.windowSeg) {
      els.windowSeg.innerHTML = opts
        .map(function (o) {
          const on = o.value === pick;
          return (
            '<button type="button" class="seg-btn' +
            (on ? " is-on" : "") +
            '" data-w="' +
            F.esc(o.value) +
            '" aria-pressed="' +
            (on ? "true" : "false") +
            '">' +
            F.esc(o.label) +
            "</button>"
          );
        })
        .join("");
    }
  }

  function windowOptionsForFace() {
    if (layout === "correlation") {
      // Pump/Pulse Corr: weekly + monthly. Daily stays off the primary path.
      if (mode === "pumptires" || mode === "coins") {
        return CORR_WINDOWS.filter(function (o) {
          return o.value !== "d1";
        });
      }
      // Global CG sparks are ~7d — Monthly (d30) cannot fill enough daily returns.
      if (mode === "global") {
        return CORR_WINDOWS.filter(function (o) {
          return o.value === "d7";
        });
      }
      return CORR_WINDOWS;
    }
    if (!bundle) return CORR_WINDOWS;
    return bundle.windowOptions || adapterFor(mode).WINDOW_OPTIONS || CORR_WINDOWS;
  }

  function defaultWindowForFace() {
    if (layout === "correlation") {
      if (mode === "global" && (corrLookback === "d30" || (els.window && els.window.value === "d30"))) {
        return "d7";
      }
      return "d7";
    }
    return (bundle && bundle.defaults && bundle.defaults.window) || "h24";
  }

  /** Pulse/Pump rows only have m5/h1/h6/h24 — don't use corr lookback keys for % filters. */
  function changeWindowKey() {
    const w = els.window.value || "h24";
    if (layout !== "correlation") return w;
    if (mode === "global") {
      if (w === "d1") return "h24";
      if (w === "d7") return "d7";
      if (w === "d30") return "d30";
      return "d7";
    }
    return "h24";
  }

  function paintSpark(points) {
    if (!els.inspSpark) return;
    if (!points || points.length < 2) {
      els.inspSpark.setAttribute("hidden", "");
      els.inspSpark.innerHTML = "";
      return;
    }
    const w = 120;
    const h = 36;
    const min = Math.min.apply(null, points);
    const max = Math.max.apply(null, points);
    const span = max - min || 1;
    const step = (w - 2) / (points.length - 1);
    let d = "";
    points.forEach(function (p, i) {
      const x = 1 + i * step;
      const y = h - 2 - ((p - min) / span) * (h - 4);
      d += (i ? " L " : "M ") + x.toFixed(1) + " " + y.toFixed(1);
    });
    const up = points[points.length - 1] >= points[0];
    els.inspSpark.removeAttribute("hidden");
    els.inspSpark.innerHTML =
      '<path d="' +
      d +
      '" fill="none" stroke="' +
      (up ? "#52c98f" : "#d9707e") +
      '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>';
  }

  function fillSelect(sel, options, value) {
    sel.innerHTML = options
      .map(function (o) {
        return '<option value="' + F.esc(o.value) + '">' + F.esc(o.label) + "</option>";
      })
      .join("");
    if (value) sel.value = value;
  }

  // Bubbles → abs % move · Heat → liquidity (or mcap/volume if no liq)
  function preferredSizeForLayout() {
    if (!bundle || !bundle.sizeOptions) return null;
    const opts = bundle.sizeOptions.map(function (o) {
      return o.value;
    });
    function has(v) {
      return opts.indexOf(v) >= 0;
    }
    if (layout === "heatmap") {
      if (has("liquidity")) return "liquidity";
      if (has("mcap")) return "mcap";
      if (has("volume")) return "volume";
    }
    if (layout === "bubbles" && has("change")) return "change";
    return bundle.defaults && bundle.defaults.size;
  }

  function syncControls() {
    if (!bundle) return;
    fillSelect(els.size, bundle.sizeOptions, preferredSizeForLayout() || bundle.defaults.size);
    fillSelect(els.color, bundle.colorOptions, bundle.defaults.color);
    const filterWant =
      layout === "correlation"
        ? loadCorrFilterPref(mode) || bundle.defaults.filter
        : bundle.defaults.filter;
    fillSelect(els.filter, bundle.filterOptions, filterWant);
    els.windowWrap.hidden = mode === "creators";
    if (els.colorWrap) {
      els.colorWrap.hidden = !bundle.colorOptions || bundle.colorOptions.length < 2;
    }
    const opts = windowOptionsForFace();
    const cur = els.window && els.window.value;
    const keep = opts.some(function (o) {
      return o.value === cur;
    })
      ? cur
      : defaultWindowForFace();
    rebuildWindowSeg(opts, keep);
  }

  function clearInspector() {
    els.inspEmpty.hidden = false;
    els.inspBody.hidden = true;
    if (els.inspClose) els.inspClose.hidden = true;
    paintSpark(null);
    if (els.workspace) els.workspace.classList.remove("has-pick");
  }

  function dismissInspector() {
    pack.setFocus(null);
    if (heat && heat.setFocus) heat.setFocus(null);
    if (corr && corr.setFocus) corr.setFocus(null);
    hoverLine = "";
    clearInspector();
    showStatus();
  }

  let sparkGen = 0;

  function paintInspector(info) {
    if (!info) {
      clearInspector();
      return;
    }
    els.inspEmpty.hidden = true;
    els.inspBody.hidden = false;
    if (els.inspClose) els.inspClose.hidden = false;
    if (els.workspace) els.workspace.classList.add("has-pick");
    els.inspTitle.textContent = info.title || "";
    els.inspSub.textContent = info.sub || "";
    if (info.imageUrl) {
      els.inspImg.hidden = false;
      els.inspImg.src = info.imageUrl;
      els.inspImg.onerror = function () {
        els.inspImg.hidden = true;
      };
    } else {
      els.inspImg.hidden = true;
    }
    paintSpark(info.sparkline);
    els.inspStats.innerHTML = (info.stats || [])
      .map(function (s) {
        return (
          "<dt>" +
          F.esc(s.k) +
          '</dt><dd class="' +
          F.esc(s.cls || "") +
          '">' +
          F.esc(s.v) +
          "</dd>"
        );
      })
      .join("");
    els.inspLink.href = info.href || "#";
    els.inspLink.textContent = info.linkLabel || "Open chart ↗";
    els.inspLink.hidden = !info.href;

    const pair = info._pairAddress;
    const needsReal =
      pair &&
      Coins.fetchPoolSpark &&
      (!info.sparkline || info.sparkline.length < 8 || info.sparkline._approx);
    if (needsReal) {
      const gen = ++sparkGen;
      Coins.fetchPoolSpark(pair, {
        token: info._token || "",
        priceUsd: info._priceUsd || 0,
        allowToken: mode === "pumptires" || mode === "coins",
      }).then(function (pts) {
        if (!pts || gen !== sparkGen) return;
        paintSpark(pts);
      });
    }
  }

  function syncWindowSeg(value) {
    if (!els.windowSeg) return;
    els.windowSeg.querySelectorAll(".seg-btn").forEach(function (btn) {
      const on = btn.getAttribute("data-w") === value;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function paintBreadth(rows, windowKey) {
    if (!els.breadth) return;
    if (!rows.length) {
      els.breadth.hidden = true;
      els.breadth.innerHTML = "";
      return;
    }
    if (mode === "creators") {
      const live = rows.filter(function (r) {
        return r.live;
      }).length;
      const soon = rows.filter(function (r) {
        return r.upcoming && !r.live;
      }).length;
      els.breadth.hidden = false;
      els.breadth.innerHTML =
        '<span class="up">' +
        live +
        " live</span>" +
        (soon ? ' <span class="med">' + soon + " upcoming</span>" : "") +
        ' <span class="hint">· ' +
        rows.length +
        " shown</span>";
      return;
    }
    let up = 0;
    let down = 0;
    const changes = [];
    rows.forEach(function (r) {
      const ch = Number(r.change && r.change[windowKey]) || 0;
      changes.push(ch);
      if (ch > 0.15) up += 1;
      else if (ch < -0.15) down += 1;
    });
    changes.sort(function (a, b) {
      return a - b;
    });
    const mid = changes.length ? changes[Math.floor(changes.length / 2)] : 0;
    els.breadth.hidden = false;
    els.breadth.innerHTML =
      '<span class="up">' +
      up +
      " up</span>" +
      ' <span class="down">' +
      down +
      " down</span>" +
      ' <span class="med">median ' +
      F.esc(F.pct(mid)) +
      "</span>" +
      ' <span class="hint">· ' +
      F.esc(layoutLabel(layout)) +
      "</span>";
  }

  function sizeFnFor(adapter, sizeKey, windowKey, cohort) {
    return function (d) {
      // Heat = true treemap areas (big top-left → tiny bottom-right).
      // Pack keeps soft-compress so one whale doesn't erase the bubble board.
      if (layout === "heatmap" && typeof adapter.rawMetric === "function") {
        return Math.max(0, Number(adapter.rawMetric(d, sizeKey, windowKey)) || 0);
      }
      return mode === "coins"
        ? adapter.sizeValue(d, sizeKey, windowKey, cohort)
        : adapter.sizeValue(d, sizeKey, windowKey);
    };
  }

  function colorFnFor(adapter, windowKey) {
    return function (d) {
      return adapter.colorValue(d, els.color.value, windowKey);
    };
  }

  function setEmpty(el, on, text) {
    if (!el) return;
    if (on) {
      el.removeAttribute("hidden");
      if (text) el.textContent = text;
    } else {
      el.setAttribute("hidden", "");
    }
  }

  function loadCorrHiddenBag() {
    try {
      const raw = localStorage.getItem(CORR_HIDE_KEY);
      const bag = raw ? JSON.parse(raw) : {};
      return bag && typeof bag === "object" ? bag : {};
    } catch (_) {
      return {};
    }
  }

  function loadCorrHiddenFor(m) {
    const bag = loadCorrHiddenBag();
    let arr = bag[m];
    // One-time migrate: old tab-only hide list → current mode
    if (!arr) {
      try {
        const legacy = sessionStorage.getItem(CORR_HIDE_LEGACY);
        if (legacy) {
          const old = JSON.parse(legacy);
          if (Array.isArray(old) && old.length) {
            arr = old;
            bag[m] = old.map(String);
            localStorage.setItem(CORR_HIDE_KEY, JSON.stringify(bag));
            sessionStorage.removeItem(CORR_HIDE_LEGACY);
          }
        }
      } catch (_) {}
    }
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  }

  function reloadCorrHidden() {
    corrHidden = loadCorrHiddenFor(mode);
    syncBoardRestore();
  }

  function saveCorrHidden() {
    try {
      const bag = loadCorrHiddenBag();
      bag[mode] = Array.from(corrHidden);
      localStorage.setItem(CORR_HIDE_KEY, JSON.stringify(bag));
    } catch (_) {}
  }

  reloadCorrHidden();

  function defaultCorrFilterFor(m) {
    if (m === "pumptires") return "premiere";
    if (m === "coins") return "cores";
    return null;
  }

  function loadCorrFilterPref(m) {
    try {
      const bag = JSON.parse(localStorage.getItem(CORR_FILTER_KEY) || "{}");
      if (bag && bag[m]) return String(bag[m]);
    } catch (_) {}
    return defaultCorrFilterFor(m);
  }

  function saveCorrFilterPref() {
    if (layout !== "correlation" || !els.filter) return;
    try {
      const bag = JSON.parse(localStorage.getItem(CORR_FILTER_KEY) || "{}");
      bag[mode] = els.filter.value;
      localStorage.setItem(CORR_FILTER_KEY, JSON.stringify(bag));
    } catch (_) {}
  }

  /** Corr should open on the tight set (Premiere / Cores), not the whole junk drawer. */
  function applyCorrFilterPref() {
    if (layout !== "correlation" || !els.filter) return;
    const want = loadCorrFilterPref(mode);
    if (!want) return;
    const ok = Array.prototype.some.call(els.filter.options || [], function (o) {
      return o.value === want;
    });
    if (ok && els.filter.value !== want) els.filter.value = want;
  }

  function slimCorrRow(r) {
    if (!r || !r.id) return null;
    return {
      id: r.id,
      symbol: r.symbol,
      name: r.name,
      pairAddress: r.pairAddress,
      address: r.address,
      altPairs: r.altPairs,
      priceUsd: r.priceUsd,
      change: r.change,
      liquidity: r.liquidity,
      mcap: r.mcap,
      volume: r.volume,
      pin: !!r.pin,
      tier: r.tier || "",
      premiereRank: Number.isFinite(Number(r.premiereRank)) ? Number(r.premiereRank) : -1,
    };
  }

  function readCorrPackBag() {
    try {
      const raw = localStorage.getItem(CORR_PACK_KEY);
      if (!raw) return Object.create(null);
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : Object.create(null);
    } catch (_) {
      return Object.create(null);
    }
  }

  function writeCorrPackBag(bag) {
    try {
      localStorage.setItem(CORR_PACK_KEY, JSON.stringify(bag));
    } catch (_) {
      try {
        const keys = Object.keys(bag || {});
        const slim = Object.create(null);
        keys.slice(0, 4).forEach(function (k) {
          slim[k] = bag[k];
        });
        localStorage.setItem(CORR_PACK_KEY, JSON.stringify(slim));
      } catch (_) {}
    }
  }

  function saveCorrPack(pack) {
    if (!pack || !pack.mode || !(pack.ranked && pack.ranked.length)) return;
    const series = Object.create(null);
    const ranked = [];
    pack.ranked.forEach(function (r) {
      if (!r || !r.id || rowIsQuiet(r)) return;
      const pts = pack.seriesById && pack.seriesById[r.id];
      if (!(pts && pts.length >= 12)) return;
      const slim = slimCorrRow(r);
      if (!slim) return;
      ranked.push(slim);
      series[r.id] = pts;
    });
    if (ranked.length < 4) return;
    const bag = readCorrPackBag();
    bag[pack.mode] = {
      at: Date.now(),
      buildKey: pack.buildKey || "",
      cap: pack.cap || ranked.length,
      ranked: ranked,
      seriesById: series,
    };
    writeCorrPackBag(bag);
  }

  function loadSavedCorrPack(m, buildKey) {
    const bag = readCorrPackBag();
    const hit = bag && bag[m];
    if (!hit || !hit.at || Date.now() - hit.at > CORR_PACK_TTL) return null;
    if (!(hit.ranked && hit.ranked.length >= 4 && hit.seriesById)) return null;
    // Exact filter/size/search only — wrong cohort is worse than a short blank.
    if (buildKey && hit.buildKey !== buildKey) return null;
    const ranked = scrubQuietRows(hit.ranked);
    if (ranked.length < 4) return null;
    const series = Object.create(null);
    ranked.forEach(function (r) {
      if (hit.seriesById && hit.seriesById[r.id]) series[r.id] = hit.seriesById[r.id];
    });
    return {
      ranked: ranked,
      seriesById: series,
      cap: hit.cap || ranked.length,
      tried: ranked.length,
      mode: m,
      buildKey: buildKey || hit.buildKey || "",
      fromCache: true,
    };
  }

  function hydrateRowsForCorr(rows) {
    if (Coins && Coins.hydrateSparks) return Coins.hydrateSparks(rows) || 0;
    return 0;
  }

  async function hydrateRowsForCorrDeep(rows) {
    let n = hydrateRowsForCorr(rows);
    if (Coins && Coins.hydrateFromDeskDisk) {
      try {
        n += (await Coins.hydrateFromDeskDisk(rows)) || 0;
      } catch (_) {}
    }
    return n;
  }

  function rowIsQuiet(row) {
    if (!row) return true;
    const keys = window.BubblesFaceKeys;
    if (!keys || !keys.quiet) return false;
    if (keys.quiet(row.address)) return true;
    const id = String(row.id || "");
    if (id.indexOf("pt:") === 0 && keys.quiet(id.slice(3))) return true;
    if (id.indexOf("0x") === 0 && keys.quiet(id)) return true;
    return false;
  }

  function scrubQuietRows(rows) {
    return (rows || []).filter(function (r) {
      return r && r.id && !rowIsQuiet(r);
    });
  }

  function visibleBoardRows(rows) {
    return scrubQuietRows(rows).filter(function (r) {
      return r && r.id && !corrHidden.has(String(r.id));
    });
  }

  function visibleCorrRows(ranked) {
    return visibleBoardRows(ranked);
  }

  function paintCorrPicks(shown) {
    if (!els.corrPicks || !els.corrBar) return;
    const list = shown || [];
    const hasHide = corrHidden.size > 0;
    els.corrBar.hidden = !list.length && !hasHide;
    if (els.corrScope) {
      els.corrScope.hidden = !list.length;
      els.corrScope.textContent = modeLabel(mode) + " · " + list.length;
    }
    if (els.corrRestore) {
      els.corrRestore.hidden = !hasHide;
      els.corrRestore.textContent = hasHide
        ? "Restore " + corrHidden.size + " dropped"
        : "Restore all";
    }
    const hint =
      '<p class="corr-picks-hint">× drops a coin (saved). Filter → Premiere keeps the launch set.</p>';
    els.corrPicks.innerHTML =
      hint +
      list
        .map(function (r) {
          const label = F.esc(r.symbol || r.name || r.id);
          return (
            '<span class="corr-chip" role="listitem" title="' +
            label +
            '"><span>' +
            label +
            '</span><button type="button" data-corr-drop="' +
            F.esc(r.id) +
            '" aria-label="Remove ' +
            label +
            '">×</button></span>'
          );
        })
        .join("");
  }

  function corrLookbackLabel(w) {
    if (w === "d1") return "Daily";
    if (w === "d30") return "Monthly";
    return "Weekly";
  }

  /** Hourly cache depth needed so daily resampling has enough closes. */
  function barsWantedForLookback(w) {
    if (w === "d1") return 21 * 24;
    if (w === "d30") return 30 * 24;
    return 14 * 24;
  }

  function packSeriesDepth(pack) {
    const series = (pack && pack.seriesById) || {};
    const lens = Object.keys(series).map(function (id) {
      return (series[id] && series[id].length) || 0;
    });
    if (!lens.length) return 0;
    lens.sort(function (a, b) {
      return a - b;
    });
    return lens[Math.floor(lens.length / 2)] || 0;
  }

  function paintCorrLookbackBadge(extra) {
    if (!els.corrLookback) return;
    if (layout !== "correlation") {
      els.corrLookback.hidden = true;
      return;
    }
    const w = corrLookback || "d7";
    const depth = packSeriesDepth(corrPack);
    const want = barsWantedForLookback(w);
    els.corrLookback.hidden = false;
    els.corrLookback.innerHTML =
      "Lookback <strong>" +
      corrLookbackLabel(w) +
      "</strong>" +
      (depth
        ? '<span class="muted">~' +
          depth +
          " hourly bars cached" +
          (depth < want
            ? Coins.sparkLiveOk && !Coins.sparkLiveOk()
              ? " · Pi pack depth"
              : " · refilling toward " + want + "…"
            : "") +
          "</span>"
        : '<span class="muted">waiting on Pi chart pack</span>') +
      (extra ? '<span class="muted">' + F.esc(extra) + "</span>" : "");
  }

  function setCorrLookback(w) {
    const next = w === "d1" || w === "d30" || w === "d7" ? w : "d7";
    corrLookback = next;
    if (els.window) {
      const opts = CORR_WINDOWS;
      const has = opts.some(function (o) {
        return o.value === next;
      });
      if (!has || !els.window.querySelector('option[value="' + next + '"]')) {
        rebuildWindowSeg(opts, next);
      } else {
        els.window.value = next;
      }
    }
    syncWindowSeg(next);
    paintCorrLookbackBadge();
  }

  async function refillCorrSeriesIfThin(pack, lookback, gen) {
    if (!pack || !pack.ranked || !Coins.fetchPoolSpark) return pack;
    // Public Pages: Pi pack only — do not open a live Gecko/Dex refill crawl.
    if (Coins.sparkLiveOk && !Coins.sparkLiveOk()) {
      try {
        if (Coins.hydrateFromSnapshotPack) await Coins.hydrateFromSnapshotPack(pack.ranked);
      } catch (_) {}
      paintCorrLookbackBadge();
      return pack;
    }
    if (corrRefillBusy) {
      corrRefillQueued = { pack: pack, lookback: lookback, gen: gen };
      return pack;
    }
    const want = barsWantedForLookback(lookback);
    const ranked = pack.ranked.slice();
    const thin = ranked.filter(function (r) {
      return !((pack.seriesById[r.id] || []).length >= want);
    });
    if (!thin.length) return pack;
    corrRefillBusy = true;
    paintCorrLookbackBadge("fetching longer charts…");
    try {
      const chunk = 6;
      for (let i = 0; i < thin.length; i += chunk) {
        if (gen != null && gen !== corrGen) return pack;
        const batch = thin.slice(i, i + chunk);
        await Promise.all(
          batch.map(async function (row) {
            const pts = await Coins.fetchPoolSpark(row.pairAddress || row.address, {
              token: row.address,
              priceUsd: row.priceUsd,
              altPairs: row.altPairs || [],
              allowToken: pack.mode === "pumptires" || pack.mode === "coins",
            });
            if (pts && pts.length >= 12) {
              pack.seriesById[row.id] = pts;
              row.sparkline = pts;
            }
          })
        );
        if (i === 0 || i + chunk >= thin.length) {
          saveCorrPack(pack);
          if (gen == null || gen === corrGen) paintCorrLookbackBadge();
        }
      }
      saveCorrPack(pack);
    } finally {
      corrRefillBusy = false;
      const q = corrRefillQueued;
      corrRefillQueued = null;
      if (q && (q.gen == null || q.gen === corrGen)) {
        refillCorrSeriesIfThin(q.pack, q.lookback, q.gen);
      }
    }
    return pack;
  }

  function renderCorrFromPack(gen) {
    if (!corrPack) return;
    // Never paint another board's matrix under this tab
    if (corrPack.mode && corrPack.mode !== mode) return;
    const ranked = visibleCorrRows(rowsScopedToMode(mode, corrPack.ranked));
    const lookback = corrLookback || els.window.value || "d7";
    paintCorrPicks([]);
    paintCorrLookbackBadge();
    if (els.corrSort) corr.setOrderMode(els.corrSort.value || "opps");
    corr.setWindow(lookback);
    corr
      .setSeries(ranked, corrPack.seriesById, { windowKey: lookback })
      .then(function (shown) {
        if (gen != null && gen !== corrGen) return;
        if (layout !== "correlation") return;
        if (corrPack && corrPack.mode && corrPack.mode !== mode) return;
        // Drop any leaked id that snuck past
        const clean = (shown || []).filter(function (r) {
          return rowsScopedToMode(mode, [r]).length;
        });
        paintCorrPicks(clean);
        paintCorrLookbackBadge();
        setEmpty(
          els.corrEmpty,
          !clean.length,
          lookback === "d30"
            ? "1m needs a deeper Pi chart pack — deliver fresh snapshots, then reload"
            : "Need Pi-delivered hourly paths for " +
                modeLabel(mode) +
                " — deliver the Bubbles pack, then reload"
        );
        setEmpty(els.empty, false);
        setEmpty(els.heatEmpty, false);
        paintLegend();
        setStatus(
          modeLabel(mode) +
            " corr · " +
            clean.length +
            " · lookback " +
            corrLookbackLabel(lookback) +
            " · ~" +
            packSeriesDepth(corrPack) +
            " bars"
        );
        showStatus();
      })
      .catch(function (err) {
        if (gen != null && gen !== corrGen) return;
        console.error(err);
        setStatus("Correlation paint hiccup — click Corr again");
      });
  }

  function corrCapForMode(m) {
    // No artificial drip ceiling — seat every coin that has a real Pi path.
    if (m === "global") return 80;
    if (m === "pumptires") return 80;
    return 80;
  }

  /** Belt: never let another board's rows into this mode's matrix. */
  function rowsScopedToMode(m, rows) {
    return (rows || []).filter(function (r) {
      if (!r || !r.id) return false;
      const id = String(r.id);
      if (m === "pumptires") return id.indexOf("pt:") === 0;
      if (m === "global") return id.indexOf("cg:") === 0;
      if (m === "coins") return id.indexOf("pt:") !== 0 && id.indexOf("cg:") !== 0;
      return true;
    });
  }

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function setCorrLoad(opts) {
    if (!els.corrLoad) return;
    const on = !!(opts && opts.on);
    els.corrLoad.hidden = !on;
    if (!on) return;
    const have = Math.max(0, Number(opts.have) || 0);
    const want = Math.max(1, Number(opts.want) || 1);
    const pct = Math.max(2, Math.min(100, Math.round((100 * have) / want)));
    if (els.corrLoadTitle) {
      els.corrLoadTitle.textContent =
        opts.title || "Loading " + modeLabel(mode) + " correlation…";
    }
    if (els.corrLoadBar) els.corrLoadBar.style.width = pct + "%";
    if (els.corrLoadMeta) {
      els.corrLoadMeta.textContent =
        opts.meta ||
        have +
          " / " +
          want +
          " paths" +
          (opts.showing ? " · showing " + opts.showing + " now" : " · matrix updates live");
    }
  }

  function clearCorrFace(msg) {
    try {
      corr.clear();
    } catch (_) {}
    corrPack = null;
    if (els.corrExtremes) {
      els.corrExtremes.hidden = true;
      els.corrExtremes.innerHTML = "";
    }
    if (els.corrBar) els.corrBar.hidden = true;
    paintCorrPicks([]);
    setCorrLoad({
      on: true,
      have: 0,
      want: corrCapForMode(mode),
      title: msg || "Loading " + modeLabel(mode) + " correlation…",
      meta: "Loading Pi chart pack…",
    });
    // Keep empty hidden — loading strip + host placeholder carry the wait
    setEmpty(els.corrEmpty, false);
  }

  function packFromSeries(pool, seriesById, cap, m, tried) {
    const ranked = pool
      .filter(function (r) {
        return seriesById[r.id] && seriesById[r.id].length >= 12;
      })
      .slice(0, cap);
    return {
      ranked: ranked,
      seriesById: seriesById,
      cap: cap,
      tried: tried != null ? tried : pool.length,
      mode: m,
    };
  }

  async function gatherSeries(rows, adapter, sizeKey, windowKey, cohort, wantMode, onProgress) {
    const m = wantMode || mode;
    const scoped = scrubQuietRows(rowsScopedToMode(m, rows));
    const sz = sizeFnFor(adapter, sizeKey, windowKey, cohort);
    const bySize = scoped.slice().sort(function (a, b) {
      // Pump premiere cohort leads Corr so launch names stay on the matrix
      if (m === "pumptires" && !!a.pin !== !!b.pin) return a.pin ? -1 : 1;
      return sz(b) - sz(a);
    });
    const packOnly = Coins && Coins.sparkLiveOk && !Coins.sparkLiveOk();
    // Cap = every row we can seat — never a fake “10 coins” first paint.
    let cap = Math.max(corrCapForMode(m), bySize.length);
    const firstPaint = 1;
    const stepPaint = packOnly ? 8 : 4;
    // Prefer ready sparklines + pairs, then size — Pump needs the full board, not a thin slice
    const withPath = [];
    const withPair = [];
    const rest = [];
    bySize.forEach(function (r) {
      if (r.sparkline && r.sparkline.length >= 12 && !r.sparkline._approx) withPath.push(r);
      else if (r.pairAddress) withPair.push(r);
      else rest.push(r);
    });
    const poolLimit = m === "pumptires" ? Math.max(cap * 3, bySize.length) : Math.max(cap * 2, cap);
    const pool = withPath.concat(withPair).concat(rest).slice(0, poolLimit);

    // Pi/desk pack warm — zero live crawl on Pages
    if (Coins && Coins.hydrateFromDeskDisk) {
      try {
        await Coins.hydrateFromDeskDisk(pool);
      } catch (_) {}
      withPath.length = 0;
      withPair.length = 0;
      rest.length = 0;
      pool.forEach(function (r) {
        if (r.sparkline && r.sparkline.length >= 12 && !r.sparkline._approx) withPath.push(r);
        else if (r.pairAddress || r.address) withPair.push(r);
        else rest.push(r);
      });
      pool.length = 0;
      withPath.concat(withPair).concat(rest).forEach(function (r) {
        pool.push(r);
      });
    }
    cap = Math.max(cap, withPath.length, pool.length);

    const seriesById = Object.create(null);
    let painted = 0;
    let progressTimer = 0;
    // After Pi hydrate: seat every ready path immediately (no 10-coin theater).
    withPath.forEach(function (row) {
      if (row && row.id && row.sparkline && row.sparkline.length >= 12 && !row.sparkline._approx) {
        seriesById[row.id] = row.sparkline;
      }
    });
    const chunkSize = packOnly ? 32 : m === "global" ? 16 : m === "pumptires" ? 12 : 8;

    function maybeProgress(force) {
      const n = Object.keys(seriesById).length;
      // Big overlay only until the first matrix paints — after that, status line only
      setCorrLoad({
        on: painted < 1 && n < firstPaint,
        have: n,
        want: Math.min(pool.length, cap),
        showing: painted > 0 ? Math.min(painted, cap) : 0,
        title: "Loading " + modeLabel(m) + " correlation…",
      });
      if (painted >= 1 && n < cap) {
        setStatus(
          modeLabel(m) + " corr · " + n + "/" + Math.min(pool.length, cap) + " paths (saved locally)"
        );
      }
      if (!onProgress || n < 1) return;
      if (!force && n < firstPaint) return;
      if (!force && n - painted < stepPaint && n < cap) return;
      painted = n;
      onProgress(packFromSeries(pool, seriesById, cap, m));
    }

    function scheduleProgress() {
      clearTimeout(progressTimer);
      progressTimer = setTimeout(function () {
        maybeProgress(false);
      }, 60);
    }

    for (let i = 0; i < pool.length; i += chunkSize) {
      if (mode !== m) {
        return { ranked: [], seriesById: seriesById, cap: cap, tried: 0, mode: m, aborted: true };
      }
      if (Object.keys(seriesById).length >= cap) break;
      const chunk = pool.slice(i, i + chunkSize);
      setStatus(
        "Building " +
          modeLabel(m) +
          " corr… " +
          Object.keys(seriesById).length +
          "/" +
          Math.min(pool.length, cap) +
          " paths (cached paths reuse on refresh)"
      );
      await Promise.all(
        chunk.map(async function (row) {
          if (seriesById[row.id]) return;
          if (Object.keys(seriesById).length >= cap) return;
          // Real OHLCV / CoinGecko sparks only — approx window paths poison correlation
          if (row.sparkline && row.sparkline.length >= 12 && !row.sparkline._approx) {
            seriesById[row.id] = row.sparkline;
            scheduleProgress();
            return;
          }
          if ((row.pairAddress || row.address) && Coins.fetchPoolSpark) {
            if (packOnly) {
              // Public face: pack miss → queue want for Pi. No live API.
              if (Coins.requestChart) {
                Coins.requestChart({
                  address: row.address,
                  pairAddress: row.pairAddress,
                  symbol: row.symbol || "",
                });
              }
              return;
            }
            const pts = await Coins.fetchPoolSpark(row.pairAddress || row.address, {
              token: row.address,
              priceUsd: row.priceUsd,
              altPairs: row.altPairs || [],
              allowToken: m === "pumptires" || m === "coins",
            });
            if (pts && pts.length >= 12) {
              seriesById[row.id] = pts;
              scheduleProgress();
            } else if (Coins.requestChart) {
              Coins.requestChart({
                address: row.address,
                pairAddress: row.pairAddress,
                symbol: row.symbol || "",
              });
            }
          }
        })
      );
      maybeProgress(false);
    }

    clearTimeout(progressTimer);
    const finalPack = packFromSeries(pool, seriesById, cap, m);
    maybeProgress(true);
    setCorrLoad({ on: false });
    return finalPack;
  }

  function apply() {
    if (!bundle) return;
    const adapter = adapterFor(mode);
    const windowKey = changeWindowKey();
    const corrWindow = layout === "correlation" ? corrLookback || els.window.value || "d7" : null;
    const sizeKey = els.size.value;
    const filterKey = els.filter.value;
    let rows = adapter.filterRows(bundle.rows, filterKey, windowKey);
    const q = query.trim();
    if (q)
      rows = rows.filter(function (r) {
        return adapter.searchMatch(r, q);
      });
    matchedCount = rows.length;
    rows = visibleBoardRows(rows);
    syncBoardRestore();
    paintBreadth(rows, windowKey);
    paintLegend();

    const cohort = mode === "coins" ? Coins.cohortMax(rows, sizeKey, windowKey) : null;
    const sz = sizeFnFor(adapter, sizeKey, windowKey, cohort);
    const col = colorFnFor(adapter, windowKey);

    if (layout === "heatmap") {
      const shown = heat.setNodes(rows, sz, col);
      setEmpty(els.heatEmpty, !shown.length, "No matches");
      setEmpty(els.empty, false);
      setEmpty(els.corrEmpty, false);
      showStatus();
      return;
    }

    if (layout === "correlation") {
      const wantMode = mode;
      const scoped = scrubQuietRows(rowsScopedToMode(wantMode, rows));
      if (corrPack && corrPack.ranked) {
        corrPack.ranked = scrubQuietRows(corrPack.ranked);
      }
      const buildKey =
        wantMode + "|" + sizeKey + "|" + filterKey + "|" + query.trim().toLowerCase();
      // Lookback (1d/1w/1m) only re-slices cached paths — don't blank the screen
      // Under-cap packs (e.g. old 36 after Pulse raised to 64) keep growing
      if (
        corrPack &&
        corrPack.mode === wantMode &&
        corrPack.buildKey === buildKey &&
        corrPack.ranked &&
        corrPack.ranked.length &&
        corrPack.ranked.length >= corrCapForMode(wantMode)
      ) {
        const gen = ++corrGen;
        renderCorrFromPack(gen);
        setCorrLoad({ on: false });
        setStatus(
          modeLabel(wantMode) +
            " corr · " +
            (corr.shown || []).length +
            " · lookback " +
            (corrWindow || "d7")
        );
        return;
      }
      const gen = ++corrGen;
      // Deep hydrate is async (desk disk); kick gather immediately with localStorage warm
      const hydrated = hydrateRowsForCorr(scoped);
      hydrateRowsForCorrDeep(scoped).then(function (deepN) {
        if (gen !== corrGen || layout !== "correlation" || mode !== wantMode) return;
        if (deepN > hydrated) {
          setStatus(
            modeLabel(wantMode) +
              " corr · warming " +
              deepN +
              " cached paths…"
          );
        }
      });
      const saved = loadSavedCorrPack(wantMode, buildKey);
      // Never seed from an in-memory pack built under a different filter/size/search.
      const seedPack =
        corrPack &&
        corrPack.mode === wantMode &&
        corrPack.buildKey === buildKey &&
        corrPack.ranked &&
        corrPack.ranked.length
          ? corrPack
          : saved;
      let paintedFromCache = false;
      if (seedPack && seedPack.ranked && seedPack.ranked.length) {
        corrPack = seedPack;
        renderCorrFromPack(gen);
        paintedFromCache = true;
        setCorrLoad({ on: false });
        setStatus(
          modeLabel(wantMode) +
            " corr · " +
            (corr.shown || []).length +
            (seedPack.ranked.length < corrCapForMode(wantMode)
              ? " · growing to " + corrCapForMode(wantMode)
              : " · from saved paths") +
            (hydrated ? " · +" + hydrated + " warm" : "")
        );
      } else if (hydrated >= 4) {
        // Enough local OHLCV to start — don't blank the face
        setCorrLoad({
          on: true,
          have: hydrated,
          want: corrCapForMode(wantMode),
          title: "Building " + modeLabel(wantMode) + " from saved charts…",
          meta: hydrated + " paths already on disk",
        });
        setStatus("Building " + modeLabel(wantMode) + " corr from saved charts…");
      } else {
        // Wipe prior board immediately — don't leave Global's 48 up under Pump
        clearCorrFace("Building " + modeLabel(wantMode) + " correlation…");
        setStatus("Building " + modeLabel(wantMode) + " corr…");
      }
      function acceptPack(packSeries, partial) {
        if (gen !== corrGen || layout !== "correlation" || mode !== wantMode) return;
        if (!packSeries || packSeries.aborted) return;
        if (!(packSeries.ranked && packSeries.ranked.length)) return;
        packSeries.buildKey = buildKey;
        corrPack = packSeries;
        renderCorrFromPack(gen);
        saveCorrPack(packSeries);
        if (partial) {
          setCorrLoad({ on: false });
          setStatus(
            modeLabel(wantMode) +
              " corr · " +
              packSeries.ranked.length +
              "/" +
              packSeries.cap +
              " — updating live…"
          );
        } else {
          setCorrLoad({ on: false });
          setStatus(
            modeLabel(wantMode) +
              " corr · " +
              (corr.shown || []).length +
              (paintedFromCache ? " · refreshed" : " · saved locally")
          );
        }
      }
      gatherSeries(scoped, adapter, sizeKey, windowKey, cohort, wantMode, function (partial) {
        acceptPack(partial, true);
      }).then(function (packSeries) {
        if (gen !== corrGen || mode !== wantMode) return;
        if (!packSeries || packSeries.aborted) {
          setCorrLoad({ on: false });
          return;
        }
        acceptPack(packSeries, false);
        if (!(packSeries.ranked && packSeries.ranked.length) && !paintedFromCache) {
          setEmpty(
            els.corrEmpty,
            true,
            "Need real hourly price paths for " + modeLabel(wantMode) + " — try refresh"
          );
        }
      });
      return;
    }

    const shown = pack.setNodes(rows, sz, col);
    setEmpty(els.empty, !shown.length, "No matches");
    setEmpty(els.heatEmpty, false);
    setEmpty(els.corrEmpty, false);
    showStatus();
  }

  function cacheAge(entry) {
    return entry && entry.fetchedAt ? Date.now() - entry.fetchedAt : Infinity;
  }

  function paintModeBundle(b) {
    // Ignore a late response from another board
    if (b && b.mode && b.mode !== mode) return;
    bundle = b;
    if (b && b.rows && Coins && Coins.hydrateSparks) {
      Coins.hydrateSparks(b.rows);
    }
    syncControls();
    apply();
    // Prefetch price paths while they browse bubbles so Corr opens warm
    if (
      b &&
      b.rows &&
      Coins &&
      Coins.warmSparks &&
      (mode === "coins" || mode === "pumptires") &&
      layout !== "correlation"
    ) {
      Coins.warmSparks(rowsScopedToMode(mode, b.rows), corrCapForMode(mode) + 8);
    }
  }

  const MODE_HASH = {
    coins: "pulse",
    pumptires: "pumptires",
    global: "global",
    creators: "creators",
  };

  const LAYOUT_HASH = {
    bubbles: "",
    heatmap: "heat",
    correlation: "corr",
  };

  function parseHash() {
    const raw = String(location.hash || "")
      .replace(/^#/, "")
      .toLowerCase();
    const parts = raw.split("/").filter(Boolean);
    const head = parts[0] || "";
    let nextMode = "coins";
    if (head === "pulse" || head === "coins") nextMode = "coins";
    else if (head === "pumptires" || head === "pump" || head === "tires") nextMode = "pumptires";
    else if (head === "global") nextMode = "global";
    else if (head === "creators" || head === "hex" || head === "hex-creators") nextMode = "creators";

    let nextLayout = "bubbles";
    const lay = parts[1] || "";
    if (lay === "heat" || lay === "heatmap") nextLayout = "heatmap";
    else if (lay === "corr" || lay === "correlation") nextLayout = "correlation";
    if (nextMode === "creators" && nextLayout !== "bubbles") nextLayout = "bubbles";

    return { mode: nextMode, layout: nextLayout };
  }

  function writeHash(m, l) {
    const tag = MODE_HASH[m] || "pulse";
    const lay = LAYOUT_HASH[l] || "";
    const next = "#" + tag + (lay ? "/" + lay : "");
    if (location.hash === next) return;
    try {
      history.replaceState(null, "", next);
    } catch (e) {
      location.hash = tag + (lay ? "/" + lay : "");
    }
  }

  // Creators = live hex pack only — no heat / correlation chart
  function layoutOkForMode(m, l) {
    if (m === "creators" && l !== "bubbles") return false;
    return true;
  }

  function syncModeTabs() {
    document.querySelectorAll(".mode").forEach(function (btn) {
      const m = btn.getAttribute("data-mode");
      const on = m === mode;
      const blocked = m === "creators" && layout !== "bubbles";
      btn.classList.toggle("is-on", on);
      btn.classList.toggle("is-blocked", blocked);
      btn.disabled = blocked;
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.title = blocked
        ? "Creators only works on Bubbles view"
        : btn.getAttribute("data-title") || m;
    });
  }

  function syncLayoutTabs() {
    document.querySelectorAll(".layout").forEach(function (btn) {
      const l = btn.getAttribute("data-layout");
      const on = l === layout;
      const blocked = mode === "creators" && l !== "bubbles";
      btn.classList.toggle("is-on", on);
      btn.classList.toggle("is-blocked", blocked);
      btn.disabled = blocked;
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.title = blocked
        ? "Heat / Corr need coin markets — not Creators"
        : btn.getAttribute("data-title") || l;
    });
    document.body.classList.toggle("is-layout-heatmap", layout === "heatmap");
    document.body.classList.toggle("is-layout-correlation", layout === "correlation");
    document.body.classList.toggle("is-layout-bubbles", layout === "bubbles");

    if (els.stage) els.stage.hidden = layout !== "bubbles";
    if (els.heatStage) els.heatStage.hidden = layout !== "heatmap";
    if (els.corrStage) els.corrStage.hidden = layout !== "correlation";
    if (layout !== "correlation") setCorrLoad({ on: false });
    // Corr face always owns Daily/Weekly/Monthly — never leave Dex 5m/1h/6h on this layout
    if (els.windowLabel) {
      els.windowLabel.textContent = layout === "correlation" ? "Lookback" : "Window";
    }
    if (els.corrSettingsSlot) {
      els.corrSettingsSlot.hidden = layout !== "correlation";
    }
    if (layout === "correlation") {
      setCorrLookback(corrLookback || "d7");
      if (els.corrHover) {
        els.corrHover.hidden = false;
        paintCorrHover(null);
      }
    } else {
      setCorrSettingsOpen(false);
      if (els.corrHover) els.corrHover.hidden = true;
    }
    if (layout !== "correlation" && bundle) {
      const opts = windowOptionsForFace();
      const cur = els.window && els.window.value;
      const keep = opts.some(function (o) {
        return o.value === cur;
      })
        ? cur
        : defaultWindowForFace();
      rebuildWindowSeg(opts, keep);
      if (els.corrLookback) els.corrLookback.hidden = true;
    }

    if (els.faceTitle) els.faceTitle.textContent = layoutLabel(layout);
    if (els.modeBlurb) els.modeBlurb.textContent = layoutBlurb(layout);
    if (els.inspEmpty) {
      els.inspEmpty.textContent =
        layout === "correlation" ? "Pick a cell" : layout === "heatmap" ? "Pick a tile" : "Pick a bubble";
    }
  }

  let layoutBusy = false;
  let modeBusy = false;

  function setLayout(next, opts) {
    const force = opts && opts.force;
    if (!layoutOkForMode(mode, next)) {
      setStatus("Creators only maps on Bubbles — Heat / Corr need coin markets");
      return;
    }
    if (!force && next === layout) return;
    if (layoutBusy && !force) return;
    layoutBusy = true;
    try {
      layout = next;
      writeHash(mode, layout);
      syncLayoutTabs();
      syncModeTabs();
      if (next === "correlation") {
        setCorrLookback(corrLookback || "d7");
        applyCorrFilterPref();
      } else {
        if (els.corrLookback) els.corrLookback.hidden = true;
        rebuildWindowSeg(windowOptionsForFace(), defaultWindowForFace());
      }
      const pref = preferredSizeForLayout();
      if (pref && els.size) els.size.value = pref;
      pack.setFocus(null);
      heat.setFocus(null);
      corr.setFocus(null);
      clearInspector();
      if (els.corrExtremes) {
        els.corrExtremes.hidden = true;
        els.corrExtremes.innerHTML = "";
      }
      apply();
    } catch (err) {
      console.error(err);
      setStatus("View switch failed — try again");
    } finally {
      setTimeout(function () {
        layoutBusy = false;
      }, 120);
    }
  }

  async function loadMode(next, force) {
    // Stacked refresh: let the new gen win; don't hard-block force
    if (modeBusy && !force && next !== mode) return;
    modeBusy = true;
    const switching = next !== mode;
    const gen = ++loadGen;
    mode = next;
    reloadCorrHidden();
    // Creators + heat/corr is nonsense — snap back to bubbles
    if (!layoutOkForMode(mode, layout)) {
      layout = "bubbles";
      syncLayoutTabs();
      const pref = preferredSizeForLayout();
      if (pref && els.size) els.size.value = pref;
    }
    writeHash(mode, layout);
    syncModeTabs();
    syncLayoutTabs();
    if (layout === "correlation") applyCorrFilterPref();
    // Keep Corr on 1d/1w/1m even after data refresh
    if (bundle) {
      const opts = windowOptionsForFace();
      const cur = els.window && els.window.value;
      const keep = opts.some(function (o) {
        return o.value === cur;
      })
        ? cur
        : defaultWindowForFace();
      rebuildWindowSeg(opts, keep);
    }
    if (els.modeBlurb && layout === "bubbles") els.modeBlurb.textContent = modeBlurb(mode);

    if (switching) {
      pack.setFocus(null);
      heat.setFocus(null);
      corr.setFocus(null);
      clearInspector();
      setEmpty(els.empty, false);
      corrPack = null;
      if (els.corrExtremes) {
        els.corrExtremes.hidden = true;
        els.corrExtremes.innerHTML = "";
      }
    }

    const cached = modeCache[mode];
    const ttl = MODE_TTL[mode] || 60 * 1000;
    const fresh = !force && cached && cacheAge(cached) < ttl;

    try {
      if (cached) {
        paintModeBundle(cached);
        scheduleRefresh();
        if (fresh) {
          if (gen === loadGen) {
            setStatus((activeSurface().shown || []).length + " · " + modeLabel(mode) + " · cached");
          }
          return;
        }
        if (gen === loadGen) {
          setStatus(force ? "Refreshing " + modeLabel(mode) + "…" : "Updating " + modeLabel(mode) + "…");
        }
      } else if (gen === loadGen) {
        setStatus("Loading " + modeLabel(mode) + "…");
      }

      const want = mode;
      const b = await Promise.race([
        adapterFor(want).load(),
        sleep(40000).then(function () {
          throw new Error("load-timeout");
        }),
      ]);
      if (gen !== loadGen || mode !== want) return;
      modeCache[want] = b;
      paintModeBundle(b);
      scheduleRefresh();
      setStatus(
        (activeSurface().shown || []).length +
          " · " +
          modeLabel(want) +
          (force ? " · refreshed" : "")
      );
    } catch (err) {
      if (gen !== loadGen) return;
      console.error(err);
      if (!cached) {
        setEmpty(els.empty, true, "Couldn’t load " + modeLabel(mode).toLowerCase());
        setStatus(err && err.message === "load-timeout" ? "Load timed out — hit refresh" : "Load failed — hit refresh");
      } else {
        setStatus(
          err && err.message === "load-timeout"
            ? "Refresh timed out — showing last good " + modeLabel(mode)
            : "Update failed — showing last good " + modeLabel(mode)
        );
        paintModeBundle(cached);
      }
    } finally {
      if (gen === loadGen) modeBusy = false;
    }
  }

  function scheduleRefresh() {
    clearInterval(refreshTimer);
    const ms = MODE_TTL[mode] || 60000;
    refreshTimer = setInterval(function () {
      const want = mode;
      const gen = loadGen;
      adapterFor(want)
        .load()
        .then(function (b) {
          if (!b || b.mode !== want || mode !== want) return;
          if (gen !== loadGen) return;
          modeCache[want] = b;
          bundle = b;
          apply();
        })
        .catch(function () {
          /* keep prior */
        });
    }, ms);
  }

  document.querySelectorAll(".mode").forEach(function (btn) {
    btn.addEventListener("click", function () {
      try {
        const next = btn.getAttribute("data-mode");
        if (!next || next === mode) return;
        if (modeBusy) {
          setStatus("Still loading " + modeLabel(mode) + "…");
          return;
        }
        loadMode(next);
      } catch (err) {
        console.error(err);
        setStatus("Mode switch failed — try again");
      }
    });
  });

  document.querySelectorAll(".layout").forEach(function (btn) {
    btn.addEventListener("click", function () {
      try {
        const next = btn.getAttribute("data-layout");
        if (next) setLayout(next);
      } catch (err) {
        console.error(err);
        setStatus("View switch failed — try again");
      }
    });
  });

  if (els.corrSettingsBtn) {
    els.corrSettingsBtn.addEventListener("click", function () {
      const open = els.corrSettings && els.corrSettings.hidden;
      setCorrSettingsOpen(open);
    });
  }
  if (els.corrSettingsClose) {
    els.corrSettingsClose.addEventListener("click", function () {
      setCorrSettingsOpen(false);
    });
  }
  document.addEventListener("click", function (e) {
    if (!els.corrSettings || els.corrSettings.hidden) return;
    if (layout !== "correlation") return;
    const t = e.target;
    if (els.corrSettings.contains(t)) return;
    if (els.corrSettingsBtn && els.corrSettingsBtn.contains(t)) return;
    setCorrSettingsOpen(false);
  });

  if (els.corrSort) {
    els.corrSort.addEventListener("change", function () {
      if (layout !== "correlation" || !corrPack) return;
      const gen = ++corrGen;
      renderCorrFromPack(gen);
    });
  }

  if (els.corrPicks) {
    els.corrPicks.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-corr-drop]");
      if (!btn) return;
      const id = btn.getAttribute("data-corr-drop");
      if (!id) return;
      hideBoardId(id);
    });
  }

  function restoreBoardHidden() {
    corrHidden.clear();
    saveCorrHidden();
    syncBoardRestore();
    apply();
  }

  if (els.corrRestore) {
    els.corrRestore.addEventListener("click", restoreBoardHidden);
  }
  if (els.boardRestore) {
    els.boardRestore.addEventListener("click", restoreBoardHidden);
  }
  if (els.inspHide) {
    els.inspHide.addEventListener("click", function () {
      const surf = activeSurface();
      const id = surf && surf.focusId;
      if (!id) return;
      hideBoardId(id);
      setStatus("Removed — use Restore in the top bar to bring it back");
    });
  }

  ["size", "color", "window", "filter"].forEach(function (key) {
    els[key].addEventListener("change", function () {
      if (key === "filter") saveCorrFilterPref();
      apply();
    });
  });

  if (els.windowSeg) {
    els.windowSeg.addEventListener("click", function (e) {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      const w = btn.getAttribute("data-w");
      if (!w) return;

      // Corr lookback is its own state — don't trust the hidden <select> alone
      if (layout === "correlation") {
        setCorrLookback(w);
        const gen = ++corrGen;
        if (!corrPack) {
          apply();
          return;
        }
        renderCorrFromPack(gen);
        refillCorrSeriesIfThin(corrPack, w, gen).then(function () {
          if (gen !== corrGen || layout !== "correlation") return;
          renderCorrFromPack(gen);
        });
        return;
      }

      if (w === els.window.value) return;
      els.window.value = w;
      syncWindowSeg(w);
      apply();
    });
  }

  els.q.addEventListener("input", function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      query = els.q.value || "";
      apply();
    }, 200);
  });

  els.refresh.addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();
    // Data only — does not pull new JS. After a deploy: hard-reload the page once.
    loadMode(mode, true);
  });

  window.addEventListener("hashchange", function () {
    const parsed = parseHash();
    if (parsed.mode !== mode) loadMode(parsed.mode);
    if (parsed.layout !== layout) setLayout(parsed.layout, { force: true });
  });

  els.popToggle.addEventListener("click", function () {
    const on = els.popToggle.getAttribute("aria-pressed") !== "true";
    els.popToggle.setAttribute("aria-pressed", on ? "true" : "false");
    pack.setPopArmed(on);
    if (!hoverLine) {
      setStatus(on ? "Pop on — click a bubble to burst it" : "Pop off — click opens the chart");
    }
  });

  if (els.inspClose) {
    els.inspClose.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      dismissInspector();
    });
  }

  // Mobile sheet: tap empty map (not a bubble) to put the panel away.
  if (els.stage) {
    els.stage.addEventListener(
      "pointerdown",
      function (e) {
        if (!inspectorOverlaysMap()) return;
        if (!els.workspace || !els.workspace.classList.contains("has-pick")) return;
        if (e.target.closest && e.target.closest("g.node")) return;
        dismissInspector();
      },
      true
    );
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (els.corrSettings && !els.corrSettings.hidden) {
        setCorrSettingsOpen(false);
        return;
      }
      if (els.workspace && els.workspace.classList.contains("has-pick")) {
        dismissInspector();
        return;
      }
    }
    if (e.key === "/" && document.activeElement !== els.q) {
      e.preventDefault();
      els.q.focus();
      els.q.select();
    }
  });

  new ResizeObserver(function () {
    if (layout === "bubbles") pack.resize();
    else if (layout === "heatmap") heat.resize();
    else corr.resize();
  }).observe(els.workspace || els.stage);

  setInterval(function () {
    if (mode !== "creators" || layout !== "bubbles" || !pack.nodeSel) return;
    pack.nodeSel.each(function (d) {
      if (d.shape !== "hex" || (!d.live && !d.upcoming)) return;
      const g = d3.select(this);
      const next = Creators.badgeText(d);
      const badge = g.select("text.badge");
      if (badge.text() !== next) badge.text(next);
    });
  }, 1000);

  const boot = parseHash();
  layout = boot.layout;
  syncLayoutTabs();
  loadMode(boot.mode);
})();
