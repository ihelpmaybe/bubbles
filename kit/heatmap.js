/* BubblesHeatmap — dark squarified treemap over the same adapter rows as BubblesPack. */
(function (global) {
  function BubblesHeatmap(opts) {
    this.host = typeof opts.host === "string" ? document.querySelector(opts.host) : opts.host;
    this.onHover = opts.onHover || function () {};
    this.onOpen = opts.onOpen || function () {};
    this.focusId = null;
    this.shown = [];
    this._root = null;
    this._svg = null;
    this._layer = null;
    if (!this.host) throw new Error("BubblesHeatmap: host required");
    this.host.innerHTML = "";
    this._svg = global.d3
      .select(this.host)
      .append("svg")
      .attr("class", "heat-svg")
      .attr("role", "img")
      .attr("aria-label", "Heat map");
    this._layer = this._svg.append("g").attr("class", "heat-layer");
  }

  BubblesHeatmap.prototype.size = function () {
    const r = this.host.getBoundingClientRect();
    return { w: Math.max(40, r.width), h: Math.max(40, r.height) };
  };

  BubblesHeatmap.prototype.setFocus = function (id) {
    this.focusId = id || null;
    this._paintFocus();
  };

  BubblesHeatmap.prototype._paintFocus = function () {
    const id = this.focusId;
    this._layer.selectAll("g.tile").classed("is-focus", function (d) {
      return !!(id && d.data && d.data.id === id);
    });
  };

  BubblesHeatmap.prototype.clear = function () {
    this.shown = [];
    this.focusId = null;
    this._layer.selectAll("*").remove();
  };

  BubblesHeatmap.prototype.resize = function () {
    if (this._last) this.setNodes(this._last.rows, this._last.sizeFn, this._last.colorFn);
  };

  BubblesHeatmap.prototype.setNodes = function (rows, sizeFn, colorFn) {
    const self = this;
    const box = this.size();
    this._last = { rows: rows, sizeFn: sizeFn, colorFn: colorFn };
    this._svg.attr("viewBox", "0 0 " + box.w + " " + box.h).attr("width", box.w).attr("height", box.h);

    const leaves = (rows || [])
      .map(function (row) {
        const v = Math.max(0, Number(sizeFn(row)) || 0);
        return { row: row, value: v };
      })
      .filter(function (d) {
        return d.value > 0;
      })
      .sort(function (a, b) {
        return b.value - a.value;
      })
      .slice(0, 100);

    if (!leaves.length) {
      this.clear();
      return [];
    }

    // Soft-cap the #1 tile so it can't eat the whole board, but keep strong
    // rank contrast (pack uses heavy compress; heat must stay hierarchical).
    const peak = leaves[0].value || 1;
    const cap = peak * 0.42;
    leaves.forEach(function (d) {
      const raw = d.value;
      const capped = Math.min(raw, cap);
      // Blend a little raw back so #1 still clearly wins over #2
      d.value = capped * 0.78 + raw * 0.22;
    });

    const root = global.d3
      .hierarchy({ children: leaves })
      .sum(function (d) {
        return d.value || 0;
      })
      .sort(function (a, b) {
        return (b.value || 0) - (a.value || 0);
      });

    global.d3
      .treemap()
      .tile(global.d3.treemapSquarify.ratio(1.6))
      .size([box.w, box.h])
      .paddingInner(2)
      .paddingOuter(2)
      .round(true)(root);

    const nodes = root.leaves();
    this.shown = nodes.map(function (n) {
      return n.data.row;
    });
    this._root = root;

    const sel = this._layer.selectAll("g.tile").data(nodes, function (d) {
      return d.data.row.id;
    });
    sel.exit().remove();

    const enter = sel
      .enter()
      .append("g")
      .attr("class", "tile")
      .style("cursor", "pointer")
      .on("pointerenter", function (_e, d) {
        self.onHover(d.data.row);
      })
      .on("pointerleave", function () {
        self.onHover(null);
      })
      .on("click", function (_e, d) {
        self.focusId = d.data.row.id;
        self._paintFocus();
        self.onOpen(d.data.row);
      });

    enter.append("rect").attr("class", "tile-fill");
    enter.append("text").attr("class", "tile-sym").attr("pointer-events", "none");
    enter.append("text").attr("class", "tile-pct").attr("pointer-events", "none");

    const merged = enter.merge(sel);
    merged.attr("transform", function (d) {
      return "translate(" + d.x0 + "," + d.y0 + ")";
    });
    merged
      .select("rect.tile-fill")
      .attr("width", function (d) {
        return Math.max(0, d.x1 - d.x0);
      })
      .attr("height", function (d) {
        return Math.max(0, d.y1 - d.y0);
      })
      .attr("fill", function (d) {
        return heatColor(colorFn(d.data.row));
      });

    merged
      .select("text.tile-sym")
      .attr("x", 6)
      .attr("y", 16)
      .text(function (d) {
        const w = d.x1 - d.x0;
        const h = d.y1 - d.y0;
        if (w < 36 || h < 22) return "";
        const sym = d.data.row.symbol || "";
        return w < 64 && sym.length > 5 ? sym.slice(0, 4) + "…" : sym;
      });

    merged
      .select("text.tile-pct")
      .attr("x", 6)
      .attr("y", 30)
      .text(function (d) {
        const w = d.x1 - d.x0;
        const h = d.y1 - d.y0;
        if (w < 44 || h < 36) return "";
        const ch = Number(colorFn(d.data.row)) || 0;
        const F = global.BubblesFormat;
        return F && F.pct ? F.pct(ch) : ch.toFixed(1) + "%";
      });

    this._paintFocus();
    return this.shown;
  };

  function heatColor(change) {
    const ch = Number(change) || 0;
    const t = Math.max(-1, Math.min(1, ch / 12));
    if (t >= 0) {
      const g = Math.round(40 + 140 * t);
      return "rgb(12," + g + "," + Math.round(40 + 40 * t) + ")";
    }
    const mag = -t;
    const r = Math.round(60 + 160 * mag);
    return "rgb(" + r + "," + Math.round(18 + 20 * (1 - mag)) + "," + Math.round(28 + 20 * (1 - mag)) + ")";
  }

  global.BubblesHeatmap = BubblesHeatmap;
})(window);
