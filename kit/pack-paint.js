/* PackSurface paint — coin soap + creator hex. Load after kit/pack.js */
(function (global) {
  const PackSurface = global.BubblesPack;
  if (!PackSurface) {
    console.error("BubblesPack missing — load kit/pack.js first");
    return;
  }
  const SQRT3_2 = Math.sin(Math.PI / 3);

  // Banter market hues only — our transparent jelly body stays
  const BANTER_UP = "#00ea3e";
  const BANTER_DOWN = "#eb1212";
  const BANTER_FLAT = "#7a8498";

  PackSurface.prototype.tone = function (d) {
    const ch = Number(d._color) || 0;
    if (d.shape === "hex") {
      if (d.live) return d.platform === "twitch" ? "#c4b5fd" : "#f9a8b4";
      if (d.upcoming) return BANTER_UP;
      return BANTER_FLAT;
    }
    if (Math.abs(ch) < 0.15) return BANTER_FLAT;
    // Film tint = Banter hue (opacity in ensureGrad keeps it glass, not filled)
    return ch > 0 ? BANTER_UP : BANTER_DOWN;
  };

  PackSurface.prototype.rimTone = function (d) {
    if (d.shape === "hex") return this.tone(d);
    const ch = Number(d._color) || 0;
    if (Math.abs(ch) < 0.15) return "#9aa6b8";
    return ch > 0 ? BANTER_UP : BANTER_DOWN;
  };

  PackSurface.prototype.rimStrength = function (d) {
    if (d.shape === "hex") return d.live || d.upcoming ? 0.75 : 0.25;
    const mag = Math.min(1, Math.abs(Number(d._color) || 0) / 12);
    return 0.35 + mag * 0.5;
  };

  PackSurface.prototype.iriTone = function (rimHex, ch) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(rimHex || "");
    if (!m) return rimHex;
    let r = parseInt(m[1], 16);
    let g = parseInt(m[2], 16);
    let b = parseInt(m[3], 16);
    if (ch > 0) {
      g = Math.min(255, g + 18);
      b = Math.min(255, b + 10);
      r = Math.max(0, r - 8);
    } else if (ch < 0) {
      r = Math.min(255, r + 18);
      b = Math.min(255, b + 8);
      g = Math.max(0, g - 10);
    } else {
      b = Math.min(255, b + 10);
      r = Math.min(255, r + 6);
    }
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  };

  PackSurface.prototype.ensureGrad = function (id, fillTone, rim, rimOp, iri) {
    let g = this.defs.select("#" + id);
    const edge = 0.32 + (rimOp || 0.4) * 0.4;
    if (g.empty()) {
      g = this.defs
        .append("radialGradient")
        .attr("id", id)
        .attr("cx", "34%")
        .attr("cy", "28%")
        .attr("r", "72%");
      g.append("stop").attr("class", "s0").attr("offset", "0%");
      g.append("stop").attr("class", "s1").attr("offset", "16%");
      g.append("stop").attr("class", "s2").attr("offset", "46%");
      g.append("stop").attr("class", "s3").attr("offset", "76%");
      g.append("stop").attr("class", "s4").attr("offset", "90%");
      g.append("stop").attr("class", "s5").attr("offset", "100%");
    }
    // Our jelly: clear body + light Banter film + loud rim — not solid fill
    g.select("stop.s0").attr("stop-color", "#ffffff").attr("stop-opacity", 0.48);
    g.select("stop.s1").attr("stop-color", fillTone).attr("stop-opacity", 0.18);
    g.select("stop.s2").attr("stop-color", fillTone).attr("stop-opacity", 0.07);
    g.select("stop.s3").attr("stop-color", iri || rim).attr("stop-opacity", 0.16 + edge * 0.12);
    g.select("stop.s4").attr("stop-color", rim).attr("stop-opacity", 0.3 + edge * 0.28);
    g.select("stop.s5").attr("stop-color", rim).attr("stop-opacity", Math.min(0.92, edge));
  };

  // Soft shared bloom — colors only, don't turn orbs into solid lamps
  PackSurface.prototype.ensureMarketGlows = function () {
    if (!this.defs.select("#glowUp").empty()) return;
    [
      ["glowUp", BANTER_UP, "0.35"],
      ["glowDown", BANTER_DOWN, "0.35"],
      ["glowFlat", BANTER_FLAT, "0.2"],
    ].forEach(function (row) {
      const f = this.defs
        .append("filter")
        .attr("id", row[0])
        .attr("x", "-35%")
        .attr("y", "-35%")
        .attr("width", "170%")
        .attr("height", "170%");
      f.append("feDropShadow")
        .attr("dx", "0")
        .attr("dy", "0")
        .attr("stdDeviation", "1.8")
        .attr("flood-color", row[1])
        .attr("flood-opacity", row[2]);
    }, this);
  };

  PackSurface.prototype.glowFor = function (d) {
    const ch = Number(d._color) || 0;
    if (Math.abs(ch) < 0.15) return "url(#glowFlat)";
    return ch > 0 ? "url(#glowUp)" : "url(#glowDown)";
  };

  PackSurface.prototype.paintCoin = function (g, d) {
    this.ensureMarketGlows();
    const fillTone = this.tone(d);
    const rim = this.rimTone(d);
    const rimOp = this.rimStrength(d);
    const ch = Number(d._color) || 0;
    const iri = this.iriTone(rim, ch);
    const safe = String(d.id || "x").replace(/[^a-zA-Z0-9_-]/g, "_");
    const gid = "grad-" + safe;
    this.ensureGrad(gid, fillTone, rim, rimOp, iri);
    const clipId = "clip-" + safe;
    const shade = Math.min(0.42, d._shade || 0);
    const F = global.BubblesFormat;
    const forced = !!(d._hover || (this.focusId && d.id === this.focusId));

    g.select("circle.shadow")
      .attr("cx", 1)
      .attr("cy", 3)
      .attr("r", d.r * 0.96)
      .attr("fill", "rgba(0,0,0," + (0.16 + shade * 0.22) + ")");

    g.select("circle.glass")
      .attr("r", d.r)
      .attr("fill", "url(#" + gid + ")")
      .attr("stroke", rim)
      .attr("stroke-width", Math.max(1.5, d.r * 0.045))
      .attr("stroke-opacity", 0.4 + rimOp * 0.45)
      .attr("filter", this.glowFor(d))
      .style("pointer-events", "all");

    g.select("circle.orbit")
      .attr("r", d.r)
      .attr("fill", "rgba(0,0,0," + Math.min(0.28, shade * 0.65) + ")")
      .attr("stroke", "none")
      .attr("display", shade > 0.02 ? null : "none")
      .style("pointer-events", "none");

    const sx = -d.r * 0.3 + Math.max(-d.r * 0.12, Math.min(d.r * 0.12, (d.vx || 0) * 1.8));
    const sy = -d.r * 0.34 + Math.max(-d.r * 0.1, Math.min(d.r * 0.1, (d.vy || 0) * 1.8));
    g.select("circle.shine")
      .attr("cx", sx)
      .attr("cy", sy)
      .attr("r", Math.max(3.5, d.r * 0.17))
      .attr("fill", "rgba(255,255,255,0.42)")
      .attr("display", null)
      .style("pointer-events", "none");

    g.select("circle.ring-hit")
      .attr("r", d.r + 4)
      .attr("fill", "transparent")
      .attr("stroke", "none")
      .style("pointer-events", "all");

    g.select("clipPath").attr("id", clipId).select("circle").attr("r", Math.max(1, d.r - 2));
    g.select("g.pic").attr("clip-path", "url(#" + clipId + ")");

    const logoR = Math.max(10, d.r * 0.36);
    const logoY = -d.r * 0.28;
    const img = g.select("image.logo");
    const logo = d.imageUrl || "";
    if (logo) {
      img
        .attr("href", logo)
        .attr("x", -logoR)
        .attr("y", logoY - logoR)
        .attr("width", logoR * 2)
        .attr("height", logoR * 2)
        .attr("clip-path", null)
        .attr("opacity", 1)
        .attr("display", null);
    } else {
      img.attr("display", "none").attr("clip-path", null);
    }

    const letter = g.select("text.letter");
    if (!logo) {
      letter
        .attr("y", logoY)
        .attr("font-size", Math.max(12, d.r * 0.4))
        .attr("fill", rim)
        .attr("display", null)
        .text((d.label || "?").slice(0, 1).toUpperCase());
    } else {
      letter.attr("display", "none");
    }

    const showSym = forced || d.r >= 20;
    const showPct = forced || d.r >= 26;
    const symSize = Math.max(9, Math.min(18, d.r * 0.3));
    const pctSize = Math.max(8, Math.min(13, d.r * 0.22));
    g.select("text.sym")
      .attr("y", d.r * 0.22)
      .attr("font-size", symSize)
      .attr("fill", "#fff")
      .attr("display", showSym ? null : "none")
      .text(showSym ? d.label || "" : "");

    g.select("text.pct")
      .attr("y", d.r * 0.5)
      .attr("font-size", pctSize)
      .attr("fill", "#fff")
      .attr("fill-opacity", 0.95)
      .attr("display", showPct ? null : "none")
      .text(showPct && F ? F.pct(ch) : "");

    g.select("title").text(
      (d.label || "") + (Number.isFinite(ch) && F ? " · " + F.pct(ch) : "")
    );
  };

  function shortCreatorName(raw) {
    const name = String(raw || "").trim();
    if (!name) return "";
    if (name.length <= 10) return name;
    const first = name.split(/\s+/)[0];
    if (first.length <= 10) return first;
    return first.slice(0, 9) + "…";
  }

  PackSurface.prototype.paintHex = function (g, d) {
    const F = global.BubblesFormat;
    const stroke = this.tone(d);
    const pts = this.hexPoints(d.r);
    const safe = d.id.replace(/[^a-zA-Z0-9_-]/g, "_");
    const clipId = "hclip-" + safe;
    const hue = hashHue(d.id);
    const face = "hsl(" + hue + " 44% 17%)";
    const badge =
      (typeof this.badgeText === "function" && this.badgeText(d)) ||
      (d.badge != null ? d.badge : "") ||
      (global.BubblesCreators && BubblesCreators.badgeText
        ? BubblesCreators.badgeText(d)
        : "") ||
      "";
    const hot = !!(badge);
    const bottom = d.r * SQRT3_2;

    g.select("polygon.hex-body")
      .attr("points", pts)
      .attr("fill", face)
      .attr("stroke", stroke)
      .attr("stroke-width", hot ? 3.4 : 2.1)
      .attr("filter", "url(#softShadow)");

    g.select("clipPath").attr("id", clipId).select("polygon").attr("points", pts);
    g.select("g.pic").attr("clip-path", "url(#" + clipId + ")");

    // Compact circular avatar up top — name + meta own the lower third
    const avatarR = Math.max(9, d.r * (hot ? 0.4 : 0.36));
    const avatarY = -d.r * 0.32;
    const initial = (d.name || d.label || "?")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 1)
      .toUpperCase() || "?";
    const safeClip = "hav-" + safe;
    let avClip = this.defs.select("#" + safeClip);
    if (avClip.empty()) {
      avClip = this.defs.append("clipPath").attr("id", safeClip).attr("clipPathUnits", "userSpaceOnUse");
      avClip.append("circle");
    }
    avClip.select("circle").attr("cx", 0).attr("cy", avatarY).attr("r", avatarR);

    if (d.imageUrl) {
      g.select("image.logo")
        .attr("href", d.imageUrl)
        .attr("x", -avatarR)
        .attr("y", avatarY - avatarR)
        .attr("width", avatarR * 2)
        .attr("height", avatarR * 2)
        .attr("clip-path", "url(#" + safeClip + ")")
        .attr("opacity", 1)
        .attr("display", null);
      g.select("text.letter").attr("display", "none");
    } else {
      g.select("image.logo").attr("display", "none").attr("href", "").attr("clip-path", null);
      g.select("text.letter")
        .attr("display", null)
        .attr("y", avatarY)
        .attr("font-size", Math.max(13, d.r * 0.38))
        .attr("fill", "#eef3fb")
        .text(initial);
    }

    const short = shortCreatorName(d.name || d.label);
    const showName = d.r >= 20 && short;
    // Live: name sits above the status band; offline: name then subs
    const nameY = hot ? d.r * 0.08 : d.r * 0.18;
    g.select("text.sym")
      .attr("display", showName ? null : "none")
      .attr("y", nameY)
      .attr("font-size", Math.max(9, Math.min(12, d.r * 0.26)))
      .attr("fill", "#fff")
      .text(showName ? short : "");

    if (badge) {
      const bandY = Math.max(nameY + d.r * 0.16, d.r * 0.28);
      const bandH = Math.max(11, bottom - bandY - 1);
      g.select("rect.band")
        .attr("display", null)
        .attr("x", -d.r * 0.9)
        .attr("y", bandY)
        .attr("width", d.r * 1.8)
        .attr("height", bandH)
        .attr("rx", 2)
        .attr(
          "fill",
          d.live
            ? d.platform === "twitch"
              ? "rgba(169,112,255,0.9)"
              : "rgba(220,40,70,0.92)"
            : "rgba(245, 158, 11, 0.92)" // upcoming = amber, not fake-LIVE red
        );
      g.select("text.badge")
        .attr("display", null)
        .attr("y", bandY + bandH * 0.58)
        .attr("font-size", Math.max(8, Math.min(11, d.r * 0.22)))
        .attr("fill", "#fff")
        .text(badge);
      g.select("text.pct").attr("display", "none").text("");
    } else {
      // No empty transparent slab — hide the band entirely
      g.select("rect.band").attr("display", "none").attr("fill", "none").attr("height", 0);
      g.select("text.badge").attr("display", "none").text("");
      const subs = F && F.compact ? F.compact(d.subscribers) : "";
      const showSubs = d.r >= 24 && subs && subs !== "—";
      g.select("text.pct")
        .attr("display", showSubs ? null : "none")
        .attr("y", d.r * 0.42)
        .attr("font-size", Math.max(8, Math.min(11, d.r * 0.2)))
        .attr("fill", "#b0bccf")
        .text(showSubs ? subs : "");
    }

    g.select("polygon.hex-ring")
      .attr("points", this.hexPoints(d.r + 6))
      .attr("stroke", stroke)
      .attr("stroke-dasharray", null)
      .attr("stroke-width", d.live ? 3 : 2)
      .attr("stroke-opacity", hot ? 0.9 : 0)
      .attr("display", hot ? null : "none");

    const subTip = d.subscribers && F && F.compact ? F.compact(d.subscribers) + " subs" : "";
    g.select("title").text([d.name || "", subTip].filter(Boolean).join(" · "));
  };

  function hashHue(id) {
    let h = 0;
    const s = String(id || "");
    for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) % 360;
    return h;
  }


})(window);
