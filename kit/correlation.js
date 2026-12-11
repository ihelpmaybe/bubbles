/* BubblesCorrelation — local full-bleed returns matrix (no TradeCanvas stretch bugs). */
(function (global) {
  function pricesToReturns(prices) {
    const out = [];
    if (!prices || prices.length < 3) return out;
    for (let i = 1; i < prices.length; i++) {
      const a = Number(prices[i - 1]);
      const b = Number(prices[i]);
      // Keep slot even if bad — so series stay index-aligned
      if (!(a > 0) || !(b > 0) || !Number.isFinite(a) || !Number.isFinite(b)) {
        out.push(NaN);
      } else {
        out.push((b - a) / a);
      }
    }
    return out;
  }

  function pearson(a, b, minK) {
    const need = minK != null ? minK : 12;
    const n = Math.min(a.length, b.length);
    if (n < need) return { r: NaN, k: 0 };
    // Pair overlap only — one thin series must not blank the whole matrix
    const aa = a.length === n ? a : a.slice(a.length - n);
    const bb = b.length === n ? b : b.slice(b.length - n);
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const x = aa[i];
      const y = bb[i];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      sx += x;
      sy += y;
      sxx += x * x;
      syy += y * y;
      sxy += x * y;
      k += 1;
    }
    if (k < need) return { r: NaN, k: k };
    const cov = sxy - (sx * sy) / k;
    const vx = sxx - (sx * sx) / k;
    const vy = syy - (sy * sy) / k;
    if (vx <= 1e-18 || vy <= 1e-18) return { r: NaN, k: k };
    const r = cov / Math.sqrt(vx * vy);
    if (!Number.isFinite(r)) return { r: NaN, k: k };
    return { r: Math.max(-1, Math.min(1, r)), k: k };
  }

  function correlationMatrix(seriesList, minK) {
    const n = seriesList.length;
    const values = [];
    const samples = [];
    for (let i = 0; i < n; i++) {
      values[i] = [];
      samples[i] = [];
      for (let j = 0; j < n; j++) {
        if (i === j) {
          values[i][j] = 1;
          samples[i][j] = (seriesList[i] || []).filter(Number.isFinite).length;
        } else {
          const got = pearson(seriesList[i] || [], seriesList[j] || [], minK);
          values[i][j] = got.r;
          samples[i][j] = got.k;
        }
      }
    }
    return { values: values, samples: samples };
  }

  /** Keep premiereRank rows first (stable watch pack), then the sort mode's order. */
  function pinPremierePrefix(packed, order) {
    const pins = [];
    packed.forEach(function (d, i) {
      const rank = Number(d && d.row && d.row.premiereRank);
      if (Number.isFinite(rank) && rank >= 0) pins.push({ i: i, rank: rank });
    });
    if (!pins.length) return order;
    pins.sort(function (a, b) {
      return a.rank - b.rank;
    });
    const pinSet = new Set(
      pins.map(function (p) {
        return p.i;
      })
    );
    const rest = (order || []).filter(function (i) {
      return !pinSet.has(i);
    });
    return pins
      .map(function (p) {
        return p.i;
      })
      .concat(rest);
  }

  function shortLabel(row) {
    let raw = String(row.symbol || row.name || "").replace(/\s+/g, "").trim();
    if (!raw && row.id) {
      raw = String(row.id)
        .replace(/^(pt|cg):/i, "")
        .slice(0, 8);
    }
    if (!raw) return "?";
    return raw.length > 8 ? raw.slice(0, 7) + "…" : raw;
  }

  /** Original Bubbles matrix scale — keep this. Ends at rgb(6,228,18) when r=1. */
  function corrColor(v) {
    if (!Number.isFinite(v)) return "#141820";
    const t = Math.max(-1, Math.min(1, v));
    if (t >= 0) {
      const g = Math.round(18 + 210 * t);
      const r = Math.round(6 + 10 * (1 - t));
      const b = Math.round(18 + 40 * (1 - t));
      return "rgb(" + r + "," + g + "," + b + ")";
    }
    const mag = -t;
    return (
      "rgb(" +
      Math.round(40 + 195 * mag) +
      "," +
      Math.round(12 + 8 * (1 - mag)) +
      "," +
      Math.round(18 + 20 * (1 - mag)) +
      ")"
    );
  }

  /** Greedy order: put high-|corr| neighbors near each other (readability). */
  function clusterOrder(values) {
    const n = values.length;
    if (n <= 2) {
      return Array.from({ length: n }, function (_, i) {
        return i;
      });
    }
    const left = new Set();
    for (let i = 0; i < n; i++) left.add(i);
    let seed = 0;
    let best = -1;
    for (let i = 0; i < n; i++) {
      let s = 0;
      let c = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const v = values[i][j];
        if (Number.isFinite(v)) {
          s += Math.abs(v);
          c += 1;
        }
      }
      const avg = c ? s / c : 0;
      if (avg > best) {
        best = avg;
        seed = i;
      }
    }
    const order = [seed];
    left.delete(seed);
    while (left.size) {
      const last = order[order.length - 1];
      let pick = null;
      let pickScore = -1;
      left.forEach(function (i) {
        const v = values[last][i];
        const score = Number.isFinite(v) ? Math.abs(v) : -1;
        if (score > pickScore) {
          pickScore = score;
          pick = i;
        }
      });
      if (pick == null) break;
      order.push(pick);
      left.delete(pick);
    }
    return order;
  }

  /** Higher = more “look here”: opposite moves + independence. High +r clones score low. */
  function opportunityScore(r) {
    if (!Number.isFinite(r)) return 0;
    if (r >= 0.7) return 0.05 * (1 - r); // near-perfect clones — mute
    if (r >= 0.45) return 0.15 * (1 - r);
    // Independence bonus near 0, plus extra weight on negatives
    const indep = Math.max(0, 0.4 - Math.abs(r)) / 0.4;
    const anti = r < 0 ? Math.min(1, -r) : 0;
    return indep * 0.55 + anti * 0.9;
  }

  /** Sort by average |r| (tight movers) or average r (anti = most opposite). */
  function scoreOrder(values, mode) {
    const n = values.length;
    const scored = [];
    for (let i = 0; i < n; i++) {
      let s = 0;
      let c = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const v = values[i][j];
        if (!Number.isFinite(v)) continue;
        if (mode === "anti") s += -v;
        else if (mode === "linked") s += v;
        else if (mode === "opps") s += opportunityScore(v);
        else s += Math.abs(v);
        c += 1;
      }
      scored.push({ i: i, score: c ? s / c : -Infinity });
    }
    scored.sort(function (a, b) {
      return b.score - a.score;
    });
    return scored.map(function (d) {
      return d.i;
    });
  }

  function vsAnchorOrder(values, packed, anchorTest) {
    const n = packed.length;
    let anchor = -1;
    for (let i = 0; i < n; i++) {
      if (anchorTest(packed[i].row)) {
        anchor = i;
        break;
      }
    }
    if (anchor < 0) return clusterOrder(values);
    const scored = [];
    for (let i = 0; i < n; i++) {
      if (i === anchor) continue;
      const v = values[anchor][i];
      scored.push({ i: i, score: Number.isFinite(v) ? v : -Infinity });
    }
    scored.sort(function (a, b) {
      return b.score - a.score;
    });
    return [anchor].concat(
      scored.map(function (d) {
        return d.i;
      })
    );
  }

  function extremePairs(values, names, limit) {
    const n = values.length;
    const pairs = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const v = values[i][j];
        if (!Number.isFinite(v)) continue;
        pairs.push({
          a: names[i],
          b: names[j],
          i: i,
          j: j,
          r: v,
          opp: opportunityScore(v),
        });
      }
    }
    const lim = limit || 6;
    // Clones = non-opportunity (high +r) — shown muted / last
    const hi = pairs
      .slice()
      .sort(function (x, y) {
        return y.r - x.r;
      })
      .slice(0, Math.min(4, lim));
    const lo = pairs
      .slice()
      .sort(function (x, y) {
        return x.r - y.r;
      })
      .slice(0, lim);
    const mid = pairs
      .filter(function (p) {
        return Math.abs(p.r) <= 0.35;
      })
      .sort(function (x, y) {
        return Math.abs(x.r) - Math.abs(y.r);
      })
      .slice(0, lim);
    const opps = pairs
      .slice()
      .sort(function (x, y) {
        return y.opp - x.opp;
      })
      .slice(0, lim);
    return { hi: hi, lo: lo, mid: mid, opps: opps };
  }

  function reorderSquare(mat, order) {
    return order.map(function (i) {
      return order.map(function (j) {
        return mat[i][j];
      });
    });
  }

  function BubblesCorrelation(opts) {
    this.host = typeof opts.host === "string" ? document.querySelector(opts.host) : opts.host;
    this.onHover = opts.onHover || function () {};
    this.onPairHover = opts.onPairHover || function () {};
    this.onOpen = opts.onOpen || function () {};
    this.onExtremes = opts.onExtremes || function () {};
    this.focusId = null;
    this.orderMode = "opps";
    this.shown = [];
    this._names = [];
    this._rowsByName = Object.create(null);
    this._pending = null;
    this._tip = null;
    this._ro = null;
    this._paintGen = 0;
    this._samples = null;
    if (!this.host) throw new Error("BubblesCorrelation: host required");
  }

  BubblesCorrelation.prototype.clear = function () {
    this.shown = [];
    this.focusId = null;
    this._names = [];
    this._rowsByName = Object.create(null);
    this._samples = null;
    this._avgBars = 0;
    if (this._ro) {
      try {
        this._ro.disconnect();
      } catch (_) {}
      this._ro = null;
    }
    try {
      this.host.innerHTML = "";
    } catch (_) {}
    this._tip = null;
  };

  BubblesCorrelation.prototype.setFocus = function (id) {
    this.focusId = id || null;
  };

  BubblesCorrelation.prototype.setOrderMode = function (mode) {
    this.orderMode = mode || "cluster";
  };

  /** Min finite daily returns needed (Corr never uses sub-day steps). */
  function minReturnsForWindow(windowKey) {
    const w = windowKey || "d7";
    if (w === "d1") return 8;
    if (w === "d7") return 6;
    if (w === "d30") return 12;
    return 6;
  }

  /**
   * Corr floor = one close per day. Hourly desk caches (~24× denser) get stepped;
   * short / already-daily series pass through.
   */
  function toDailyCloses(prices) {
    const list = prices || [];
    if (list.length < 3) return list.slice();
    // Already daily-ish (Gecko day fallback, thin caches)
    if (list.length <= 90) return list.slice();
    const out = [];
    const start = (list.length - 1) % 24;
    for (let i = start; i < list.length; i += 24) {
      const n = Number(list[i]);
      if (Number.isFinite(n) && n > 0) out.push(n);
    }
    // Always keep the latest close as the last daily point
    const last = Number(list[list.length - 1]);
    if (Number.isFinite(last) && last > 0) {
      if (!out.length || out[out.length - 1] !== last) out.push(last);
    }
    return out.length >= 3 ? out : list.slice();
  }

  /** Daily / Weekly / Monthly lookback on daily closes — never hourly returns. */
  function slicePricesForWindow(prices, windowKey) {
    if (!prices || !prices.length) return prices || [];
    const daily = toDailyCloses(prices);
    const w = windowKey || "d7";
    if (w === "d1") {
      // Short daily-return window (~3 weeks) — still ≥ one day per step
      return daily.slice(-Math.min(daily.length, 21));
    }
    if (w === "d30") {
      return daily.slice(-Math.min(daily.length, 30));
    }
    // Weekly — keep ~14 daily closes so pearson has room (label stays Weekly)
    return daily.slice(-Math.min(daily.length, 14));
  }

  BubblesCorrelation.prototype.setWindow = function (windowKey) {
    this.windowKey = windowKey || "d7";
  };

  BubblesCorrelation.prototype.resize = function () {
    if (this._pending) {
      this.setSeries(this._pending.rows, this._pending.seriesById, {
        windowKey: this.windowKey,
      });
    }
  };

  BubblesCorrelation.prototype.setSeries = async function (rows, seriesById, opts) {
    const self = this;
    opts = opts || {};
    if (opts.windowKey) this.windowKey = opts.windowKey;
    const windowKey = this.windowKey || "d7";
    const paintGen = ++this._paintGen;
    this._pending = { rows: rows, seriesById: seriesById };

    const needR = minReturnsForWindow(windowKey);
    const packed = (rows || [])
      .map(function (row) {
        const raw = seriesById && seriesById[row.id];
        const prices = slicePricesForWindow(raw, windowKey);
        const returns = pricesToReturns(prices);
        return { row: row, returns: returns, bars: (prices && prices.length) || 0 };
      })
      .filter(function (d) {
        return d.returns.filter(Number.isFinite).length >= needR;
      });

    if (paintGen !== this._paintGen) return [];

    this.clear();
    if (paintGen !== this._paintGen) return [];

    if (!packed.length) {
      this.host.innerHTML =
        '<p class="corr-empty">Need real price history (hourly bars) for enough tokens. Wait for paths to load, or try again after the cache fills.</p>';
      this.onExtremes({ hi: [], lo: [] });
      return [];
    }

    let mat = correlationMatrix(
      packed.map(function (d) {
        return d.returns;
      }),
      needR
    );

    let order;
    if (this.orderMode === "opps") order = scoreOrder(mat.values, "opps");
    else if (this.orderMode === "wild") order = scoreOrder(mat.values, "abs");
    else if (this.orderMode === "linked") order = scoreOrder(mat.values, "linked");
    else if (this.orderMode === "anti") order = scoreOrder(mat.values, "anti");
    else if (this.orderMode === "btc") {
      order = vsAnchorOrder(mat.values, packed, function (row) {
        const sym = String(row.symbol || "").toUpperCase();
        const id = String(row.id || "").toLowerCase();
        return (
          sym === "BTC" ||
          sym === "WBTC" ||
          sym === "EWBTC" ||
          id === "cg:bitcoin" ||
          /bitcoin/i.test(row.name || "")
        );
      });
    } else if (this.orderMode === "eth") {
      order = vsAnchorOrder(mat.values, packed, function (row) {
        const sym = String(row.symbol || "").toUpperCase();
        const id = String(row.id || "").toLowerCase();
        return (
          sym === "ETH" ||
          sym === "WETH" ||
          sym === "EWETH" ||
          id === "cg:ethereum" ||
          /ethereum/i.test(row.name || "")
        );
      });
    } else order = clusterOrder(mat.values);

    // Premiere cohort locks top-left (Pump launch pack); sort mode only shuffles the rest
    order = pinPremierePrefix(packed, order);

    const ordered = order.map(function (i) {
      return packed[i];
    });
    mat = {
      values: reorderSquare(mat.values, order),
      samples: reorderSquare(mat.samples, order),
    };

    const used = Object.create(null);
    this.shown = ordered.map(function (d) {
      return d.row;
    });
    this._names = ordered.map(function (d) {
      let label = shortLabel(d.row);
      let n = 2;
      const base = label;
      while (used[label]) {
        label = base.replace(/…$/, "") + "·" + n;
        n += 1;
      }
      used[label] = true;
      return label;
    });
    this._rowsByName = Object.create(null);
    this._names.forEach(function (name, i) {
      self._rowsByName[name] = ordered[i].row;
    });
    this._samples = mat.samples;
    this._avgBars = packed.length
      ? Math.round(
          packed.reduce(function (s, d) {
            return s + (d.bars || 0);
          }, 0) / packed.length
        )
      : 0;

    if (paintGen !== this._paintGen) return [];
    this._paint(mat.values, paintGen);
    this.onExtremes(extremePairs(mat.values, this._names, 8));
    return this.shown;
  };

  BubblesCorrelation.prototype._paint = function (values, paintGen) {
    const self = this;
    if (paintGen != null && paintGen !== this._paintGen) return;
    const names = this._names;
    const samples = this._samples;
    const n = names.length;
    const box = this.host.getBoundingClientRect();
    const W = Math.max(320, Math.floor(box.width) || 640);
    const H = Math.max(320, Math.floor(box.height) || 640);

    const maxChars = names.reduce(function (m, s) {
      return Math.max(m, s.length);
    }, 1);
    const labelPad = Math.max(52, Math.min(110, 10 + maxChars * 7));
    const legendH = 48;
    // Hard floor so r-values stay screenshot-readable; scroll if the set is large
    const fitN = Math.max(Math.min(n, n > 48 ? 36 : 28), 1);
    const fit = Math.floor(
      Math.min(W - labelPad - 8, H - labelPad - legendH - 8) / fitN
    );
    const cell = Math.max(n > 48 ? 22 : 26, Math.min(36, fit || 26));
    const grid = n * cell;
    const w = Math.max(W, labelPad + grid + 12);
    const h = Math.max(H, labelPad + grid + legendH + 8);

    function fmtR(v) {
      if (!Number.isFinite(v)) return "";
      if (Math.abs(v - 1) < 1e-6) return "1";
      if (Math.abs(v + 1) < 1e-6) return "-1";
      const s = v.toFixed(2);
      // Compact: .85 / -.42
      return s.replace(/^(-?)0\./, "$1.");
    }

    function labelFill(v) {
      // Light text on dark reds/greens so numbers survive screenshots
      if (!Number.isFinite(v)) return "#9aa3b5";
      if (Math.abs(v) >= 0.35) return "#f4f7fb";
      return "#dce3ee";
    }

    const wrap = document.createElement("div");
    wrap.className = "corr-wrap";
    this.host.appendChild(wrap);

    const svg = global.d3
      .select(wrap)
      .append("svg")
      .attr("class", "corr-fallback")
      .attr("viewBox", "0 0 " + w + " " + h)
      .attr("width", w)
      .attr("height", h)
      .attr("role", "img")
      .attr("aria-label", "Correlation matrix of " + n + " coins");

    const tip = document.createElement("div");
    tip.className = "corr-tip";
    tip.hidden = true;
    wrap.appendChild(tip);
    this._tip = tip;

    function tipTag(v) {
      if (!Number.isFinite(v)) return "n/a";
      if (v >= 0.7) return "clone · skip hop";
      if (v >= 0.45) return "linked";
      if (v <= -0.35) return "opposite · look";
      if (Math.abs(v) <= 0.35) return "independent · look";
      return "mixed";
    }

    function showTip(i, j, evt) {
      const a = names[i];
      const b = names[j];
      const v = values[i][j];
      const k = samples && samples[i] ? samples[i][j] : 0;
      const row = self._rowsByName[a];
      const rowB = self._rowsByName[b];
      const tag = tipTag(v);
      tip.hidden = false;
      tip.textContent =
        a +
        " × " +
        b +
        "  ·  r = " +
        (Number.isFinite(v) ? v.toFixed(2) : "n/a") +
        (k ? "  ·  n=" + k : "") +
        "  ·  " +
        tag;
      const rect = wrap.getBoundingClientRect();
      const x = (evt && evt.clientX != null ? evt.clientX : 0) - rect.left + 12;
      const y = (evt && evt.clientY != null ? evt.clientY : 0) - rect.top + 12;
      tip.style.left = Math.min(x, Math.max(8, rect.width - 220)) + "px";
      tip.style.top = Math.min(y, rect.height - 36) + "px";
      self.onHover(row || null);
      self.onPairHover({
        a: a,
        b: b,
        r: v,
        n: k,
        tag: tag,
        rowA: row || null,
        rowB: rowB || null,
      });
    }

    function hideTip() {
      tip.hidden = true;
      self.onHover(null);
      self.onPairHover(null);
    }

    const g = svg.append("g").attr("transform", "translate(" + labelPad + "," + labelPad + ")");

    const emphasizeOpps = self.orderMode === "opps" || self.orderMode === "anti";

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = values[i][j];
        const fill = corrColor(v);
        const opp = opportunityScore(v);
        // Dim high-+r clones so eyes land on independent / opposite cells
        let opacity = 1;
        if (emphasizeOpps && i !== j && Number.isFinite(v)) {
          if (v >= 0.7) opacity = 0.28;
          else if (v >= 0.45) opacity = 0.5;
          else opacity = 0.55 + 0.45 * Math.min(1, opp);
        }
        const cellG = g
          .append("g")
          .attr("class", "corr-cell")
          .style("cursor", "pointer")
          .style("opacity", opacity);
        cellG
          .append("rect")
          .attr("x", j * cell)
          .attr("y", i * cell)
          .attr("width", cell - 1)
          .attr("height", cell - 1)
          .attr("rx", 2)
          .attr("fill", fill);
        if (Number.isFinite(v)) {
          cellG
            .append("text")
            .attr("x", j * cell + cell / 2 - 0.5)
            .attr("y", i * cell + cell / 2 + Math.max(3, cell * 0.12))
            .attr("text-anchor", "middle")
            .attr("class", "corr-cell-label")
            .attr("fill", labelFill(v))
            .style("font-size", Math.max(8, Math.min(11, cell * 0.38)) + "px")
            .style("font-weight", "700")
            .text(fmtR(v));
        }
        cellG
          .on("pointerenter", function (evt) {
            showTip(i, j, evt);
          })
          .on("pointermove", function (evt) {
            showTip(i, j, evt);
          })
          .on("pointerleave", hideTip)
          .on("click", function () {
            const row = self._rowsByName[names[i]];
            if (row) {
              self.focusId = row.id;
              self.onOpen(row);
            }
          });
      }
    }

    svg
      .selectAll("text.corr-row")
      .data(names)
      .enter()
      .append("text")
      .attr("class", "corr-row")
      .attr("x", labelPad - 6)
      .attr("y", function (_d, i) {
        return labelPad + i * cell + cell / 2 + 3;
      })
      .attr("text-anchor", "end")
      .style("font-size", Math.max(9, Math.min(12, cell * 0.55)) + "px")
      .text(function (d) {
        return d;
      });

    svg
      .selectAll("text.corr-col")
      .data(names)
      .enter()
      .append("text")
      .attr("class", "corr-col")
      .attr("transform", function (_d, i) {
        const x = labelPad + i * cell + cell / 2;
        const y = labelPad - 8;
        return "translate(" + x + "," + y + ") rotate(-60)";
      })
      .attr("text-anchor", "start")
      .style("font-size", Math.max(9, Math.min(12, cell * 0.55)) + "px")
      .text(function (d) {
        return d;
      });

    const lg = svg.append("g").attr("transform", "translate(" + labelPad + "," + (labelPad + grid + 10) + ")");
    const stops = [-1, -0.5, 0, 0.5, 1];
    const lw = Math.min(grid, 280);
    const seg = lw / (stops.length - 1);
    stops.forEach(function (t, i) {
      const x0 = i * seg;
      if (i < stops.length - 1) {
        lg.append("rect")
          .attr("x", x0)
          .attr("y", 0)
          .attr("width", seg + 0.5)
          .attr("height", 8)
          .attr("fill", corrColor(t));
      }
      lg.append("text")
        .attr("x", x0)
        .attr("y", 20)
        .attr("text-anchor", i === 0 ? "start" : i === stops.length - 1 ? "end" : "middle")
        .attr("class", "corr-legend")
        .text(t.toFixed(1));
    });
    const barHint = self._avgBars || 0;
    const winKey = self.windowKey || "d7";
    const winTag =
      winKey === "d1" ? "Daily" : winKey === "d30" ? "Monthly" : "Weekly";
    // Own row under the scale — never beside the green end stop
    lg.append("text")
      .attr("x", 0)
      .attr("y", 36)
      .attr("class", "corr-legend")
      .text(
        winTag +
          " · ~" +
          barHint +
          " daily bars · " +
          (emphasizeOpps ? "look = dark/red" : "r scale")
      );

    this._lastBox = { w: W, h: H };
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(function () {
        if (!self._pending) return;
        if (paintGen != null && paintGen !== self._paintGen) return;
        const b = self.host.getBoundingClientRect();
        const nw = Math.floor(b.width);
        const nh = Math.floor(b.height);
        if (
          self._lastBox &&
          Math.abs(nw - self._lastBox.w) < 8 &&
          Math.abs(nh - self._lastBox.h) < 8
        ) {
          return;
        }
        clearTimeout(self._resizeTimer);
        self._resizeTimer = setTimeout(function () {
          if (paintGen != null && paintGen !== self._paintGen) return;
          self.resize();
        }, 160);
      });
      this._ro.observe(this.host);
    }
  };

  global.BubblesCorrelation = BubblesCorrelation;
  global.BubblesCorrelation.pricesToReturns = pricesToReturns;
  global.BubblesCorrelation.extremePairs = extremePairs;
})(window);
