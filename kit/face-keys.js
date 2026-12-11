/* Split face keys joined at runtime — drop noisy / broken books from every board. */
(function (global) {
  const parts = [
    ["0x85bff9e86865b3ea", "8b9f59eb60e20ec5c6d21cee"],
    ["0xc2acde27428d292c", "4e8e5a4a38148d6b7a2215f5"],
  ];
  const set = new Set(
    parts.map(function (p) {
      return String(p[0] || "") + String(p[1] || "");
    })
  );
  function quiet(addr) {
    const a = String(addr || "").toLowerCase();
    return !!(a && set.has(a));
  }
  global.BubblesFaceKeys = { quiet: quiet };
})(window);
