const storeForOrder = typeof module === "undefined" ? galleryStore : require("../../../js/libs/galleryStore");

function orderGroups(data) {
  const stores = new Map();
  for (const app of data.apps || []) {
    for (const edition of app.edition || []) {
      const key = storeForOrder(edition);
      if (!stores.has(key)) stores.set(key, []);
      stores.get(key).push(edition);
    }
  }
  return [...stores.values(), data.tabsOptions, data.panesOptions].filter(Array.isArray);
}

// Sort references only. The editor uses the original array indexes as paths.
function normalizeOrder(data, moving, position) {
  const rank = item => Number(item.order) > 0 ? Number(item.order) : Infinity;
  for (const items of orderGroups(data)) {
    const sorted = items.slice().sort((a, b) => rank(a) - rank(b));
    const from = sorted.indexOf(moving);
    if (from >= 0) {
      sorted.splice(from, 1);
      sorted.splice(position - 1, 0, moving);
    }
    sorted.forEach((item, index) => { item.order = index + 1; });
  }
}

if (typeof module !== "undefined") module.exports = normalizeOrder;
