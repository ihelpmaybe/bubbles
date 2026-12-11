/* Bubbles adapter registry — one PackSurface, many data faces. */
(function (global) {
  const registry = Object.create(null);

  /**
   * Adapter contract (every mode / embed):
   *   load() -> Promise<bundle>
   *   bundle: {
   *     mode, rows, sizeOptions, colorOptions, filterOptions, windowOptions?,
   *     defaults: { size, color, window, filter }, fetchedAt
   *   }
   *   row: {
   *     id, kind, shape ("circle"|"hex"), label, name?, imageUrl?, href?,
   *     pin?, + metric fields the size/color fns read
   *   }
   *   sizeValue(row, sizeKey, windowKey, cohort?)
   *   colorValue(row, colorKey, windowKey)
   *   filterRows(rows, filterKey, windowKey)
   *   searchMatch(row, q)
   *   hoverText(row, windowKey)
   *   inspect(row, windowKey) -> { title, sub, imageUrl, href, sparkline?, stats[], _pairAddress? }
   *   movers(rows, windowKey, n)
   *   legend?(sizeKey, windowKey, bundle)
   *   badgeText?(row)  // hex status band; optional
   *   WINDOW_OPTIONS? optional static list
   */
  function register(id, adapter) {
    if (!id || !adapter || typeof adapter.load !== "function") {
      throw new Error("BubblesAdapter.register: need id + load()");
    }
    registry[id] = adapter;
    return adapter;
  }

  function get(id) {
    return registry[id] || null;
  }

  function list() {
    return Object.keys(registry);
  }

  function requireAdapter(id) {
    const a = get(id);
    if (!a) throw new Error("BubblesAdapter: unknown mode " + id);
    return a;
  }

  global.BubblesAdapter = {
    register: register,
    get: get,
    list: list,
    require: requireAdapter,
  };
})(window);
