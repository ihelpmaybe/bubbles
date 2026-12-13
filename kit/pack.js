/* PackSurface core — sim, layout, drag, pop. Paint: kit/pack-paint.js */
(function (global) {
  const PAD = 2;
  const MAX_NODES = 160;
  const MIN_R = 14;
  const MAX_R = 72;
  const SQRT3_2 = Math.sin(Math.PI / 3);
  // Soft spring for squash/stretch (floofy jiggle — not marble bounce)
  const SQ_K = 0.08;
  const SQ_DAMP = 0.18;
  // Always-on soft self-org (not frozen red-light/green-light; not dizzy swirl)
  const AMBIENT_ALPHA = 0.008;
  const IDLE_DECAY = 0.55;
  const DRAG_DECAY = 0.48;

  function PackSurface(opts) {
    opts = opts || {};
    // svg: element, d3 selection, or CSS selector — embed-friendly
    this.svg = d3.select(opts.svg);
    this.stage = opts.stage || (this.svg.node() && this.svg.node().parentElement);
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.root = this.svg.append("g").attr("class", "pack-root");
    this.defs = this.svg.select("defs").empty()
      ? this.svg.insert("defs", ":first-child")
      : this.svg.select("defs");
    this.ensureFilters();
    this.nodeSel = this.root.selectAll("g.node");
    this.sim = null;
    this.shown = [];
    this._box = { w: 800, h: 600 };
    this.onHover = opts.onHover || function () {};
    this.onOpen = opts.onOpen || function () {};
    this.onStatus = opts.onStatus || function () {};
    this.onPop = opts.onPop || function () {};
    // Optional hex badge resolver (creators adapter); paint stays pack-owned
    this.badgeText = opts.badgeText || null;
    // false = click opens chart; true = click pops bubble
    this.popArmed = !!opts.popArmed;
    this.focusId = null;
  }

  PackSurface.prototype.setPopArmed = function (on) {
    this.popArmed = !!on;
    if (this.stage) this.stage.classList.toggle("is-pop", this.popArmed);
  };

  PackSurface.prototype.ensureFilters = function () {
    if (!this.defs.select("#bubbleGlow").empty()) return;

    const glow = this.defs.append("filter").attr("id", "bubbleGlow").attr("x", "-35%").attr("y", "-35%").attr("width", "170%").attr("height", "170%");
    glow.append("feGaussianBlur").attr("in", "SourceGraphic").attr("stdDeviation", "1.4").attr("result", "blur");
    glow.append("feMerge").selectAll("feMergeNode").data(["blur", "SourceGraphic"]).enter().append("feMergeNode").attr("in", function (d) { return d; });

    const soft = this.defs.append("filter").attr("id", "softShadow").attr("x", "-50%").attr("y", "-50%").attr("width", "200%").attr("height", "200%");
    soft.append("feDropShadow").attr("dx", "0").attr("dy", "3").attr("stdDeviation", "4").attr("flood-color", "#000").attr("flood-opacity", "0.55");
  };

  PackSurface.prototype.size = function () {
    this._box = {
      w: this.stage.clientWidth || 800,
      h: this.stage.clientHeight || 600,
    };
    return this._box;
  };

  PackSurface.prototype.hexPoints = function (r) {
    let s = "";
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      s += (i ? " " : "") + (r * Math.cos(a)).toFixed(2) + "," + (r * Math.sin(a)).toFixed(2);
    }
    return s;
  };

  PackSurface.prototype.fitRadii = function (nodes, metricFn) {
    const box = this.size();
    const values = nodes.map(metricFn);
    const max = d3.max(values) || 1;
    // Allow bigger orbs on tall stages so the pack can own the viewport
    const maxR = Math.max(MAX_R, Math.min(110, Math.floor(Math.min(box.w, box.h) * 0.16)));
    const minR = Math.max(14, Math.min(MIN_R, Math.floor(maxR * 0.22)));
    const scale = d3.scaleSqrt().domain([0, max]).range([minR, maxR]);
    nodes.forEach(function (d, i) {
      d.r = Math.max(minR, scale(values[i] || 0));
      if (d.pin && d.r < minR + 10) d.r = minR + 10;
    });
    const area = nodes.reduce(function (s, d) { return s + Math.PI * d.r * d.r; }, 0);
    // Target ~58% of stage area so the map reads full-screen, not a center clump
    const budget = Math.max(1, box.w * box.h * 0.58);
    if (area > 0) {
      const k = Math.sqrt(budget / area);
      nodes.forEach(function (d) {
        d.r = Math.max(minR * 0.85, Math.min(maxR * 1.15, d.r * k));
      });
    }
  };

  // Gentle pillow walls — no bounce chaos.
  PackSurface.prototype.wallForce = function () {
    const self = this;
    let nodes = [];
    function force() {
      const box = self._box;
      for (let i = 0; i < nodes.length; i++) {
        const d = nodes[i];
        if (d.fx != null) continue;
        const m = d.r + 10;
        if (d.x < m) d.vx += (m - d.x) * 0.06;
        if (d.x > box.w - m) d.vx -= (d.x - (box.w - m)) * 0.06;
        if (d.y < m) d.vy += (m - d.y) * 0.06;
        if (d.y > box.h - m) d.vy -= (d.y - (box.h - m)) * 0.06;
      }
    }
    force.initialize = function (arr) { nodes = arr; };
    return force;
  };

  // Soft idle simmer — pack keeps gently self-organizing when hands-off.
  PackSurface.prototype.restAmbient = function (opts) {
    opts = opts || {};
    if (!this.sim) return;
    clearTimeout(this._ambientTimer);
    const decay = opts.decay != null ? opts.decay : IDLE_DECAY;
    const kick = opts.kick != null ? opts.kick : 0;
    const floor = this.calm ? 0.004 : AMBIENT_ALPHA;
    this.sim.velocityDecay(decay);
    if (kick > 0) this.sim.alpha(Math.max(this.sim.alpha(), kick));
    this.sim.alphaTarget(floor).restart();
  };

  // Keep a bubble fully on-stage (used while dragging + as a hard clamp).
  PackSurface.prototype.clampToStage = function (d) {
    const box = this._box || this.size();
    const m = (d.r || MIN_R) + 4;
    const x = Math.max(m, Math.min(box.w - m, d.x));
    const y = Math.max(m, Math.min(box.h - m, d.y));
    d.x = x;
    d.y = y;
    if (d.fx != null) d.fx = x;
    if (d.fy != null) d.fy = y;
    return d;
  };

  // Soft squash — only when impact is meaningful.
  PackSurface.prototype.pokeSquash = function (d, nx, ny, amount) {
    const a = Math.min(0.12, Math.max(0, amount || 0));
    if (a < 0.025) return; // ignore tiny pokes
    d._sqX = 1 - Math.abs(nx) * a + Math.abs(ny) * a * 0.5;
    d._sqY = 1 - Math.abs(ny) * a + Math.abs(nx) * a * 0.5;
    d._sqVx = (d._sqVx || 0) - nx * a * 0.25;
    d._sqVy = (d._sqVy || 0) - ny * a * 0.25;
  };

  /**
   * Contact while dragging. `speed` = pointer speed this frame (px).
   * Small moves → sticky cling, almost no squash.
   * Big moves → stronger part + squash. Same overlap ≠ same reaction.
   */
  PackSurface.prototype.softPart = function (src, speed) {
    if (!this.sim) return;
    const spd = Math.max(0, speed || 0);
    // Dead zone: tiny wiggles don't fight contacts
    if (spd < 1.2) return;

    // 0 at gentle, 1 at ~28px/frame shove
    const impact = Math.min(1, (spd - 1.2) / 26);
    const nodes = this.sim.nodes();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n === src || n.fx != null) continue;
      const dx = n.x - src.x;
      const dy = n.y - src.y;
      const dist = Math.hypot(dx, dy) || 1;
      // Slight sticky shell — they cling a couple px before parting
      const stick = 3.5 * (1 - impact * 0.7);
      const min = src.r + n.r + PAD - stick;
      if (dist >= min + 1) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = min - dist;
      if (overlap <= 0) {
        // Inside sticky band but not deep — light cling toward each other
        if (impact < 0.35) {
          n.vx -= nx * 0.015;
          n.vy -= ny * 0.015;
        }
        continue;
      }
      // Part strength scales with how hard you moved
      const part = overlap * (0.012 + impact * 0.07);
      n.vx += nx * part;
      n.vy += ny * part;
      const squashAmt = impact * Math.min(0.11, overlap / 55);
      this.pokeSquash(n, nx, ny, squashAmt);
      this.pokeSquash(src, -nx, -ny, squashAmt * 0.85);
    }
  };

  // Paint lives in kit/pack-paint.js (load after this file)

  PackSurface.prototype.draw = function (nodes) {
    const self = this;
    const sel = this.root.selectAll("g.node").data(nodes, function (d) { return d.id; });
    sel.exit().remove();

    const enter = sel
      .enter()
      .append("g")
      .attr("class", function (d) { return "node shape-" + (d.shape || "circle"); })
      .call(this.dragBehavior());

    enter.append("circle").attr("class", "shadow").attr("pointer-events", "none");
    enter.append("circle").attr("class", "glass");
    enter.append("circle").attr("class", "orbit").attr("pointer-events", "none");
    enter.append("circle").attr("class", "shine").attr("pointer-events", "none");
    enter.append("circle").attr("class", "ring-hit");
    enter.append("polygon").attr("class", "hex-body");
    enter.append("clipPath").attr("clipPathUnits", "userSpaceOnUse");
    enter.each(function (d) {
      const g = d3.select(this);
      const cp = g.select("clipPath");
      if (d.shape === "hex") cp.append("polygon");
      else cp.append("circle");
    });
    const pic = enter.append("g").attr("class", "pic");
    pic.append("image").attr("class", "logo").attr("preserveAspectRatio", "xMidYMid slice");
    pic.append("rect").attr("class", "band");
    enter.append("text").attr("class", "letter").attr("text-anchor", "middle").attr("dominant-baseline", "central");
    enter.append("text").attr("class", "sym");
    enter.append("text").attr("class", "pct");
    enter.append("text").attr("class", "badge").attr("x", 0);
    enter.append("polygon").attr("class", "hex-ring").attr("fill", "none").attr("stroke-width", 3);
    enter.append("title");

    // Image error → letter / avatar fallback — never leave a blank hex
    enter.select("image.logo").on("error", function (event, d) {
      if (d.kind === "coin" && window.BubblesCoins && BubblesCoins.letterAvatar) {
        d.imageUrl = BubblesCoins.letterAvatar(d.symbol || d.label, "#334155");
      } else {
        d.imageUrl = "";
      }
      const g = d3.select(this.parentNode.parentNode);
      if (d.shape === "hex") self.paintHex(g, d);
      else self.paintCoin(g, d);
    });

    this.nodeSel = enter.merge(sel);
    this.nodeSel.each(function (d) {
      const g = d3.select(this);
      g.attr("class", "node shape-" + (d.shape || "circle") + (d._hover ? " is-hover" : ""));
      const isHex = d.shape === "hex";
      g.select("circle.shadow").attr("display", isHex ? "none" : null);
      g.select("circle.glass").attr("display", isHex ? "none" : null);
      g.select("circle.shine").attr("display", isHex ? "none" : null);
      // orbit reused as overlap shade for coins; hidden for hex
      if (isHex) g.select("circle.orbit").attr("display", "none");
      g.select("circle.ring-hit").attr("display", isHex ? "none" : null);
      g.select("polygon.hex-body").attr("display", isHex ? null : "none");
      g.select("polygon.hex-ring").attr("display", isHex && (d.live || d.upcoming) ? null : "none");
      // paintHex / paintCoin own label visibility
      if (!isHex) {
        g.select("rect.band").attr("display", "none");
        g.select("text.badge").attr("display", "none");
      }
      if (isHex) self.paintHex(g, d);
      else self.paintCoin(g, d);
    });

    this.nodeSel
      .on("mouseenter", function (event, d) {
        d._hover = true;
        d3.select(this).classed("is-hover", true);
        // Labels only — never full repaint (repaint + sibling dim felt like bouncing)
        self.revealLabels(d3.select(this), d, true);
        self.onHover(d);
      })
      .on("mouseleave", function (event, d) {
        d._hover = false;
        d3.select(this).classed("is-hover", false);
        self.revealLabels(d3.select(this), d, false);
        self.onHover(null);
      });
  };

  // Toggle ticker / % without rewriting radii or filters
  PackSurface.prototype.revealLabels = function (g, d, on) {
    if (d.shape === "hex") return;
    const F = global.BubblesFormat;
    const showSym = on || d.r >= 18;
    const showPct = on || d.r >= 24;
    g.select("text.sym")
      .attr("y", showPct ? -d.r * 0.06 : 0)
      .attr("display", showSym ? null : "none")
      .text(showSym ? d.label || "" : "");
    g.select("text.pct")
      .attr("y", d.r * (showSym ? 0.28 : 0.08))
      .attr("display", showPct ? null : "none")
      .text(showPct && F ? F.pct(d._color) : "");
  };

  PackSurface.prototype.setFocus = function (id) {
    const prev = this.focusId;
    this.focusId = id || null;
    if (!this.nodeSel) return;
    const self = this;
    this.nodeSel.each(function (d) {
      const on = !!id && d.id === id;
      const g = d3.select(this);
      g.classed("is-focus", on);
      if (d.id === id || d.id === prev) {
        if (d.shape === "hex") self.paintHex(g, d);
        else self.paintCoin(g, d);
      }
    });
  };

  PackSurface.prototype.dragBehavior = function () {
    const self = this;
    return d3
      .drag()
      .container(function () {
        return self.svg.node();
      })
      .subject(function (event, d) {
        return { x: d.x, y: d.y };
      })
      .on("start", function (event, d) {
        if (d._popping) {
          event.on("drag", null).on("end", null);
          return;
        }
        d._md = 0;
        d.fx = d.x;
        d.fy = d.y;
        d._px = event.x;
        d._py = event.y;
        d.vx = 0;
        d.vy = 0;
        d._sqX = 0.985;
        d._sqY = 0.985;
        if (self.sim) {
          self.sim.velocityDecay(DRAG_DECAY);
          self.sim.alpha(0.28).alphaTarget(0.1).restart();
        }
      })
      .on("drag", function (event, d) {
        if (d._popping) return;
        const dx = event.x - d._px;
        const dy = event.y - d._py;
        const speed = Math.hypot(dx, dy);
        d._md += speed;
        d.x = event.x;
        d.y = event.y;
        d.fx = event.x;
        d.fy = event.y;
        self.clampToStage(d);
        d.vx = dx * 0.2;
        d.vy = dy * 0.2;
        d._px = d.x;
        d._py = d.y;
        if (d._md > 3) self.softPart(d, speed);
        if (self.sim) self.sim.alpha(Math.max(self.sim.alpha(), 0.15));
      })
      .on("end", function (event, d) {
        if (d._popping) return;
        const moved = d._md >= 5;
        self.clampToStage(d);
        if (moved) {
          d.vx = (d.vx || 0) * 0.85;
          d.vy = (d.vy || 0) * 0.85;
        }
        d.fx = null;
        d.fy = null;
        if (moved && d._md > 40) {
          d._sqX = 1.04;
          d._sqY = 1.04;
          d._sqVx = 0.012;
          d._sqVy = 0.012;
        }
        if (self.sim) {
          self.sim.velocityDecay(0.48);
          self.sim.alpha(Math.max(0.18, self.sim.alpha())).alphaTarget(0.04).restart();
          clearTimeout(self._ambientTimer);
          self._ambientTimer = setTimeout(function () {
            self.restAmbient({ decay: IDLE_DECAY });
          }, 500);
        }
        if (moved) return;
        if (self.popArmed) {
          self.pop(d.id);
          self.onHover(null);
          return;
        }
        // Tap pins inspector; tap again clears. Chart opens from the panel link.
        if (self.focusId === d.id) {
          self.setFocus(null);
          self.onHover(null);
          return;
        }
        self.setFocus(d.id);
        self.onHover(d);
      });
  };

  PackSurface.prototype.pop = function (id) {
    const self = this;
    const node = this.shown.find(function (d) { return d.id === id; });
    if (!node || node._popping) return;
    node._popping = true;
    node.fx = node.x;
    node.fy = node.y;

    const sel = this.root.selectAll("g.node").filter(function (d) { return d.id === id; });
    // Soft shove neighbors as it bursts
    this.softPart(node, 18);
    this.onStatus("Popped " + (node.label || node.name || ""));

    if (this.calm) {
      this.finishPop(id);
      return;
    }

    sel
      .transition()
      .duration(220)
      .ease(d3.easeBackIn.overshoot(1.4))
      .attr("transform", function (d) {
        return "translate(" + d.x + "," + d.y + ") scale(1.45)";
      })
      .style("opacity", 0)
      .on("end", function () {
        self.finishPop(id);
      });
  };

  PackSurface.prototype.finishPop = function (id) {
    const next = this.shown.filter(function (d) { return d.id !== id; });
    this.shown = next;
    if (this.sim) {
      this.sim.nodes(next);
      this.restAmbient({ kick: 0.35, decay: 0.4 });
    }
    this.draw(next);
    this.onStatus(next.length ? next.length + " left" : "Empty — hit refresh");
    try {
      this.onPop(id);
    } catch (_) {}
  };

  PackSurface.prototype.updateOverlapDepth = function () {
    const nodes = this.shown;
    const n = nodes.length;
    for (let i = 0; i < n; i++) nodes[i]._shade = 0;
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < n; j++) {
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const min = a.r + b.r - 2;
        if (dist >= min) continue;
        const overlap = Math.min(1, (min - dist) / Math.min(a.r, b.r));
        // Behind = higher on screen (smaller y) gets the shade
        if (a.y < b.y) a._shade = Math.min(0.4, (a._shade || 0) + overlap * 0.22);
        else b._shade = Math.min(0.4, (b._shade || 0) + overlap * 0.22);
      }
    }
    // Paint order: lower on screen draws later (in front)
    this.nodeSel.sort(function (a, b) {
      return (a.y || 0) - (b.y || 0);
    });
  };

  PackSurface.prototype.ticked = function () {
    const self = this;
    this.updateOverlapDepth();
    this.nodeSel.each(function (d) {
      if (d.fx == null) self.clampToStage(d);
      // Soft shade refresh (coins only)
      if (d.shape !== "hex") {
        const shade = Math.min(0.42, d._shade || 0);
        const orbit = d3.select(this).select("circle.orbit");
        orbit
          .attr("r", d.r)
          .attr("fill", "rgba(0,0,0," + shade + ")")
          .attr("display", shade > 0.02 ? null : "none");
        // Specular drift with velocity
        const sx = -d.r * 0.3 + Math.max(-d.r * 0.12, Math.min(d.r * 0.12, (d.vx || 0) * 1.8));
        const sy = -d.r * 0.34 + Math.max(-d.r * 0.1, Math.min(d.r * 0.1, (d.vy || 0) * 1.8));
        d3.select(this).select("circle.shine").attr("cx", sx).attr("cy", sy);
      }
    });
    this.nodeSel.attr("transform", function (d) {
      let sx = d._sqX == null ? 1 : d._sqX;
      let sy = d._sqY == null ? 1 : d._sqY;
      let vx = d._sqVx || 0;
      let vy = d._sqVy || 0;
      vx += (1 - sx) * SQ_K - vx * SQ_DAMP;
      vy += (1 - sy) * SQ_K - vy * SQ_DAMP;
      sx += vx;
      sy += vy;
      if (Math.abs(sx - 1) < 0.002 && Math.abs(vx) < 0.002) {
        sx = 1;
        vx = 0;
      }
      if (Math.abs(sy - 1) < 0.002 && Math.abs(vy) < 0.002) {
        sy = 1;
        vy = 0;
      }
      d._sqX = sx;
      d._sqY = sy;
      d._sqVx = vx;
      d._sqVy = vy;
      if (sx === 1 && sy === 1) {
        return "translate(" + d.x + "," + d.y + ")";
      }
      return "translate(" + d.x + "," + d.y + ") scale(" + sx + "," + sy + ")";
    });
  };

  PackSurface.prototype.layout = function (nodes) {
    const self = this;
    const box = this.size();
    this.svg.attr("viewBox", "0 0 " + box.w + " " + box.h);
    const prev = new Map((this.sim ? this.sim.nodes() : []).map(function (d) { return [d.id, d]; }));

    nodes.forEach(function (d, i) {
      const old = prev.get(d.id);
      if (old && Number.isFinite(old.x)) {
        d.x = old.x;
        d.y = old.y;
        d.vx = 0;
        d.vy = 0;
      } else {
        // Seed across the stage (not a tight center seed) so collide expands into the frame
        const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length * (box.w / Math.max(box.h, 1)))));
        const rows = Math.max(1, Math.ceil(nodes.length / cols));
        const col = i % cols;
        const row = Math.floor(i / cols);
        const padX = box.w * 0.08;
        const padY = box.h * 0.08;
        d.x = padX + ((col + 0.5) / cols) * (box.w - padX * 2);
        d.y = padY + ((row + 0.5) / rows) * (box.h - padY * 2);
        d.vx = 0;
        d.vy = 0;
      }
    });

    if (this.sim) this.sim.stop();

    // Soft collide owns the layout; center pull stays faint so the pack can fill the stage
    this.sim = d3
      .forceSimulation(nodes)
      .force(
        "collision",
        d3
          .forceCollide()
          .radius(function (d) { return d.r + PAD; })
          .strength(0.7)
          .iterations(4)
      )
      .force("x", d3.forceX(box.w / 2).strength(0.004))
      .force("y", d3.forceY(box.h / 2).strength(0.004))
      .force("wall", this.wallForce())
      .alpha(1)
      .alphaDecay(0.016)
      .alphaTarget(AMBIENT_ALPHA)
      .velocityDecay(IDLE_DECAY)
      .on("tick", function () { self.ticked(); });

    this.draw(nodes);
  };

  PackSurface.prototype.setNodes = function (rows, metricFn, colorFn) {
    const box = this.size();
    this._metricFn = metricFn;
    this._colorFn = colorFn;
    const pinned = rows.filter(function (r) { return r.pin; });
    const rest = rows.filter(function (r) { return !r.pin; });
    const room = Math.max(pinned.length, Math.min(MAX_NODES, rows.length));
    const picked = pinned.concat(rest).slice(0, room).map(function (r) {
      return Object.assign({}, r);
    });
    picked.forEach(function (d) {
      d._color = colorFn(d);
    });
    this.fitRadii(picked, metricFn);

    // Same set of ids (order may change on refresh) → soft update, keep places
    const byId = new Map(this.shown.map(function (d) { return [d.id, d]; }));
    const sameSet =
      this.shown.length === picked.length &&
      this.sim &&
      picked.every(function (n) { return byId.has(n.id); });

    if (sameSet) {
      // Keep current spatial order; only refresh metrics / paint fields
      const freshById = new Map(picked.map(function (n) { return [n.id, n]; }));
      this.shown.forEach(function (old) {
        const fresh = freshById.get(old.id);
        if (!fresh) return;
        Object.keys(fresh).forEach(function (k) {
          if (k === "x" || k === "y" || k === "vx" || k === "vy" || k === "fx" || k === "fy") return;
          old[k] = fresh[k];
        });
      });
      this.fitRadii(this.shown, metricFn);
      this.sim.force("x", d3.forceX(box.w / 2).strength(this.calm ? 0.02 : 0.004));
      this.sim.force("y", d3.forceY(box.h / 2).strength(this.calm ? 0.02 : 0.004));
      this.sim.force(
        "collision",
        d3.forceCollide().radius(function (d) { return d.r + PAD; }).strength(0.7).iterations(4)
      );
      this.draw(this.shown);
      this.restAmbient({ kick: 0.22 });
      return this.shown;
    }

    this.shown = picked;
    this.layout(this.shown);
    return this.shown;
  };

  PackSurface.prototype.resize = function () {
    if (!this.shown.length) return;
    const prev = this._box || { w: 0, h: 0 };
    const box = this.size();
    this.svg.attr("viewBox", "0 0 " + box.w + " " + box.h);
    if (!this.sim) return;
    const changed =
      Math.abs(box.w - (prev.w || 0)) > 8 || Math.abs(box.h - (prev.h || 0)) > 8;
    if (changed && this._metricFn) {
      this.fitRadii(this.shown, this._metricFn);
      this.draw(this.shown);
      this.sim.force(
        "collision",
        d3.forceCollide().radius(function (d) { return d.r + PAD; }).strength(0.7).iterations(4)
      );
    }
    this.sim.force("x", d3.forceX(box.w / 2).strength(0.004));
    this.sim.force("y", d3.forceY(box.h / 2).strength(0.004));
    this.restAmbient({ kick: changed ? 0.6 : 0.2 });
  };

  global.BubblesPack = PackSurface;
})(window);
