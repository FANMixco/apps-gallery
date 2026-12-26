const sharedFile = "Shared/technologies.json";
const state = {
  overview: { languages: [], files: [] },
  lang: "",
  file: "",
  parsed: null,
  raw: "",
  rawMode: false,
  dirty: false,
  viewPath: null,
  nestedArrayKey: null,
  nestedArrayIndex: 0,
  childArrayKey: null,
  childArrayIndex: 0,
  techCatalog: [],
  techById: new Map(),
  sortAppsByName: true
};

const els = {
  languages: document.querySelector("#languages"),
  files: document.querySelector("#files"),
  fileCount: document.querySelector("#fileCount"),
  languageForm: document.querySelector("#languageForm"),
  languageInput: document.querySelector("#languageInput"),
  fileForm: document.querySelector("#fileForm"),
  fileInput: document.querySelector("#fileInput"),
  refreshButton: document.querySelector("#refreshButton"),
  fileTitle: document.querySelector("#fileTitle"),
  filePath: document.querySelector("#filePath"),
  rawButton: document.querySelector("#rawButton"),
  validateButton: document.querySelector("#validateButton"),
  minifyLanguageButton: document.querySelector("#minifyLanguageButton"),
  minifyAllButton: document.querySelector("#minifyAllButton"),
  saveButton: document.querySelector("#saveButton"),
  addFieldButton: document.querySelector("#addFieldButton"),
  rootMeta: document.querySelector("#rootMeta"),
  navigator: document.querySelector("#navigator"),
  fields: document.querySelector("#fields"),
  rawView: document.querySelector("#rawView"),
  treeView: document.querySelector("#treeView"),
  rawEditor: document.querySelector("#rawEditor"),
  status: document.querySelector("#status")
};

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.classList.toggle("error", isError);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

function markDirty() {
  state.dirty = true;
  els.saveButton.disabled = !state.file;
}

function renderLists() {
  els.languages.innerHTML = "";
  state.overview.languages.forEach(language => {
    const button = document.createElement("button");
    button.className = `list-button${language.name === state.lang ? " active" : ""}`;
    button.innerHTML = `<span>${language.name}</span><span class="count">${language.fileCount}</span>`;
    button.addEventListener("click", () => selectLanguage(language.name));
    els.languages.append(button);
  });

  els.files.innerHTML = "";
  els.fileCount.textContent = `${state.overview.files.length + 1} JSON`;
  [...state.overview.files, sharedFile].forEach(file => {
    const button = document.createElement("button");
    button.className = `list-button${file === state.file ? " active" : ""}`;
    button.textContent = file === sharedFile ? "technologies.json (shared)" : file;
    button.addEventListener("click", () => loadFile(state.lang, file));
    els.files.append(button);
  });
}

function selectLanguage(lang) {
  state.lang = lang;
  renderLists();
  if (state.file) {
    loadFile(lang, state.file);
    return;
  }

  const firstFile = state.overview.files[0];
  if (firstFile) {
    loadFile(lang, firstFile);
  }
}

function getAtPath(root, path) {
  return path.reduce((value, segment) => value[segment], root);
}

function setAtPath(root, path, nextValue) {
  const parent = getAtPath(root, path.slice(0, -1));
  parent[path[path.length - 1]] = nextValue;
}

function formatPath(path) {
  return path.reduce((result, segment) => {
    if (typeof segment === "number") {
      return `${result}[${segment}]`;
    }
    return result ? `${result}.${segment}` : segment;
  }, "");
}

function collectEditableLeaves(value, path = [], rows = []) {
  if (value === null || typeof value !== "object") {
    rows.push({ path, value });
    return rows;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => collectEditableLeaves(item, [...path, index], rows));
    return rows;
  }

  Object.keys(value).forEach(key => collectEditableLeaves(value[key], [...path, key], rows));
  return rows;
}

function collectEditableLeavesSkippingArrays(value, path = [], rows = []) {
  if (value === null || typeof value !== "object") {
    rows.push({ path, value });
    return rows;
  }

  if (Array.isArray(value)) {
    return rows;
  }

  Object.keys(value).forEach(key => collectEditableLeavesSkippingArrays(value[key], [...path, key], rows));
  return rows;
}

function rootMeta(value) {
  if (Array.isArray(value)) {
    return `Array - ${value.length} items`;
  }
  if (value && typeof value === "object") {
    return `Object - ${Object.keys(value).length} items`;
  }
  return typeof value;
}

function topLevelArrays() {
  if (!state.parsed || Array.isArray(state.parsed) || typeof state.parsed !== "object") {
    return [];
  }

  return Object.keys(state.parsed).filter(key => Array.isArray(state.parsed[key]));
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value));
}

function itemLabel(item, index) {
  if (typeof item === "string") {
    return `${index + 1}. ${item}`;
  }

  if (Array.isArray(item)) {
    const first = item[0];
    if (first && typeof first === "object" && !Array.isArray(first)) {
      const type = first.type || "object";
      const label = first.tooltip || first.text || first.icon || first.id || type;
      return `${index + 1}. ${type}: ${String(label).replace(/<[^>]*>/g, "").trim()}`;
    }
    return `${index + 1}. Array (${item.length})`;
  }

  if (item && typeof item === "object" && !Array.isArray(item)) {
    const label = item.tooltip || item.text || item.app || item.name || item.title || item.id || item.mainTitle || item.subTitle;
    if (label) {
      return `${index + 1}. ${String(label).replace(/<[^>]*>/g, "").trim() || "(blank)"}`;
    }
    if ("yearStart" in item || "mainTech" in item) {
      const years = item.yearStart === item.yearEnd && item.yearStart != null
        ? item.yearStart : `${item.yearStart ?? "?"}–${item.yearEnd ?? "now"}`;
      return `${editionStoreName(item)} · ${years}`;
    }
  }

  if (item === null) {
    return `${index + 1}. null`;
  }

  return `${index + 1}. ${Array.isArray(item) ? "Array" : typeof item}`;
}

function makeTopLevelItemTemplate(collection) {
  if (collection === "technologies") return { id: "", type: "icon", icon: "", tooltip: "", text: "" };
  if (collection === "apps") {
    return {
      app: "New app",
      link: "",
      description: "",
      logo: "",
      edition: [
        {
          yearStart: new Date().getFullYear(),
          yearEnd: null,
          mainTech: "web",
          isSupported: true,
          storeLink: "",
          preview: "",
          technologies: []
        }
      ]
    };
  }

  if (collection === "tabsOptions") {
    return {
      id: "new-tab",
      name: "New tab",
      isVisible: true,
      isActive: false
    };
  }

  if (collection === "panesOptions") {
    return {
      id: "new-pane",
      mainTitle: "",
      divs: [],
      techsInvolvedId: "",
      isActive: false
    };
  }

  return {};
}

function topLevelItemName(collection) {
  if (collection === "technologies") return "technology";
  if (collection === "apps") {
    return "app";
  }
  if (collection === "tabsOptions") {
    return "tab";
  }
  if (collection === "panesOptions") {
    return "pane";
  }
  return "item";
}

function appendTopLevelItem(collection) {
  const items = state.parsed?.[collection];
  if (!Array.isArray(items)) {
    setStatus(`${collection} is not an array.`, true);
    return;
  }

  const item = makeTopLevelItemTemplate(collection);
  if (collection === "tabsOptions") {
    const name = prompt("Tab name, for example Apple")?.trim();
    if (!name) return;
    const id = uniquePaneStoreId("tab " + name);
    Object.assign(item, { name, id, isActive: !items.length });
    state.parsed.panesOptions ??= [];
    state.parsed.panesOptions.push({
      ...makeTopLevelItemTemplate("panesOptions"), id, isActive: item.isActive,
      techsInvolvedId: uniquePaneStoreId("techs " + name),
      divs: [{ divsTitle: "", stores: [] }]
    });
  }
  items.push(item);
  state.viewPath = [collection, items.length - 1];
  state.nestedArrayKey = null;
  state.nestedArrayIndex = 0;
  state.childArrayKey = null;
  state.childArrayIndex = 0;
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus(`Added ${topLevelItemName(collection)}. Save when you are ready.`);
}

function confirmTopLevelRemoval(collection, item, stores) {
  const dialog = document.getElementById("removalDialog");
  const kind = topLevelItemName(collection);
  const name = item.app || item.name || item.id || "Untitled";
  document.getElementById("removalTitle").textContent = `Remove ${kind} “${name}”?`;
  document.getElementById("confirmRemove").textContent = `Remove ${kind}`;
  const impact = document.getElementById("removalImpact");
  if (collection === "apps") {
    const count = item.edition?.length || 0;
    impact.textContent = `This deletes the app and ${count === 1 ? "its only edition" : "all " + count + " editions"} from this language file, including their links and technology lists.`;
  } else {
    const count = assignedEditions(stores).length;
    impact.textContent = `This removes the tab and ${stores.length} ${stores.length === 1 ? "store" : "stores"}. ` +
      (count ? `${count} assigned ${count === 1 ? "edition will disappear" : "editions will disappear"} from the gallery until reassigned. ` : "") +
      "App data is kept. To hide this tab temporarily, switch off isVisible instead.";
  }
  dialog.returnValue = "";
  return new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "remove"), { once: true });
    dialog.showModal();
  });
}

async function removeTopLevelItem(collection, index) {
  const items = state.parsed?.[collection];
  if (!Array.isArray(items) || !items.length) {
    return;
  }

  const item = items[index];
  const pane = collection === "tabsOptions" && state.parsed.panesOptions?.find(p => p.id === items[index].id);
  const stores = pane ? pane.divs.flatMap(section => section.stores) : [];
  const confirmed = collection === "apps" || collection === "tabsOptions"
    ? await confirmTopLevelRemoval(collection, item, stores)
    : confirmRemoval(itemLabel(item, index), stores);
  if (!confirmed || state.parsed?.[collection]?.[index] !== item) {
    return;
  }

  items.splice(index, 1);
  if (pane) {
    state.parsed.panesOptions.splice(state.parsed.panesOptions.indexOf(pane), 1);
    if (!items.some(tab => tab.isActive)) {
      const next = items.filter(tab => tab.isVisible).sort((a,b) => a.order - b.order)[0];
      if (next) next.isActive = true;
    }
  }
  state.viewPath = items.length ? [collection, Math.max(0, Math.min(index, items.length - 1))] : [collection];
  state.nestedArrayKey = null;
  state.nestedArrayIndex = 0;
  state.childArrayKey = null;
  state.childArrayIndex = 0;
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus("Removed item. Save when you are ready.");
}

function normalizeViewPath() {
  if (!state.parsed) {
    state.viewPath = null;
    return;
  }

  if (state.viewPath === null) {
    const arrays = topLevelArrays();
    state.viewPath = arrays.length ? [arrays[0], 0] : [];
    return;
  }

  const [collection, index] = state.viewPath;
  if (!collection || !Array.isArray(state.parsed[collection])) {
    state.viewPath = [];
    return;
  }

  const collectionItems = state.parsed[collection];
  const nextIndex = Math.max(0, Math.min(Number(index) || 0, collectionItems.length - 1));
  state.viewPath = collectionItems.length ? [collection, nextIndex] : [collection];
}

function currentView() {
  normalizeViewPath();
  const value = state.viewPath.length ? getAtPath(state.parsed, state.viewPath) : state.parsed;
  return { path: state.viewPath, value };
}

function selectView(path, editionIndex = 0, technologyIndex = 0) {
  state.viewPath = path;
  state.nestedArrayKey = "edition";
  state.nestedArrayIndex = editionIndex;
  state.childArrayKey = "technologies";
  state.childArrayIndex = technologyIndex;
  renderTree();
}

const finder = document.querySelector("#appFinder");
const search = document.querySelector("#findApps");
const results = document.querySelector("#appMatches");
const summary = document.querySelector("#matchSummary");

function searchText(value) {
  return stripHtml(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const iconNames = new Map([
  ["mdi mdi-language-csharp", "C#"], ["fab fa-js-square", "JavaScript"],
  ["mdi mdi-nodejs", "Node.js"], ["fab fa-css3-alt", "CSS3"],
  ["fab fa-html5", "HTML5"], ["mdi mdi-github", "GitHub"],
  ["mdi mdi-jquery", "jQuery"], ["mdi mdi-language-typescript", "TypeScript"]
]);

function iconSearchLabel(icon) {
  return iconNames.get(icon) || icon.replace(/^\w+ (?:fa|mdi)-(?:language-)?/, "")
    .replaceAll("-", " ").replace(/\b\w/g, char => char.toUpperCase());
}

function findApps() {
  const scrollTop = results.scrollTop;
  results.replaceChildren();
  summary.textContent = "";
  const query = searchText(search.value);
  if (!query || !Array.isArray(state.parsed?.apps)) return;
  const terms = query.split(/\s+/);
  const matches = document.createDocumentFragment();
  let count = 0;
  state.parsed.apps.forEach((app, index) => {
    const name = searchText(app.app);
    const description = searchText(app.description);
    const missing = terms.filter(term => !name.includes(term) && !description.includes(term));
    const editions = app.edition || [];
    let found = false;
    for (const [editionIndex, edition] of editions.entries()) {
      const technologies = (edition.technologies || []).map(entry => {
        const tech = state.techById.get(entry);
        const label = stripHtml(tech?.tooltip || tech?.text || iconSearchLabel(tech?.icon || String(entry)));
        const text = searchText([label, tech?.id, tech?.text, tech?.icon, typeof entry === "string" ? entry : ""].join(" "));
        return { label, text };
      });
      if (!missing.every(term => technologies.some(tech => tech.text.includes(term)))) continue;
      const hits = technologies.filter(tech => terms.some(term => tech.text.includes(term)));
      if (!missing.length && !hits.length) continue;
      const detail = hits.map(tech => tech.label).join(", ");
      addResult(`${itemLabel(edition, editionIndex)} · ${detail}`, editionIndex, technologies.indexOf(hits[0]));
      found = true;
    }
    if (!found && !missing.length) {
      addResult(terms.every(term => name.includes(term)) ? "App name" : stripHtml(app.description));
      found = true;
    }
    if (found) count++;

    function addResult(detail, editionIndex, technologyIndex) {
      const button = document.createElement("button");
      const title = document.createElement("strong");
      title.textContent = app.app || "Untitled app";
      const context = document.createElement("span");
      context.textContent = detail;
      button.append(title, context);
      button.addEventListener("click", () => {
        selectView(["apps", index], editionIndex, technologyIndex);
        els.navigator.scrollIntoView({ block: "start" });
      });
      matches.append(button);
    }
  });
  summary.textContent = count ? `${count} matching ${count === 1 ? "app" : "apps"}` : "No matching apps";
  results.append(matches);
  results.scrollTop = scrollTop;
}

search.addEventListener("input", () => {
  results.scrollTop = 0;
  findApps();
});
els.fields.addEventListener("change", () => {
  if (search.value) findApps();
});
search.addEventListener("focus", findApps);
search.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing) results.firstElementChild?.click();
});

function directArrays(value) {
  if (!value || Array.isArray(value) || typeof value !== "object") {
    return [];
  }

  return Object.keys(value).filter(key => Array.isArray(value[key]));
}

function normalizeNestedArray(viewValue) {
  const arrays = directArrays(viewValue);
  if (!arrays.length) {
    state.nestedArrayKey = null;
    state.nestedArrayIndex = 0;
    return null;
  }

  if (!state.nestedArrayKey || !arrays.includes(state.nestedArrayKey)) {
    state.nestedArrayKey = arrays[0];
    state.nestedArrayIndex = 0;
  }

  const items = viewValue[state.nestedArrayKey];
  state.nestedArrayIndex = Math.max(0, Math.min(state.nestedArrayIndex, items.length - 1));
  return {
    arrays,
    key: state.nestedArrayKey,
    index: state.nestedArrayIndex,
    items
  };
}

function normalizeChildArray(value) {
  const arrays = directArrays(value);
  if (!arrays.length) {
    state.childArrayKey = null;
    state.childArrayIndex = 0;
    return null;
  }

  if (!state.childArrayKey || !arrays.includes(state.childArrayKey)) {
    state.childArrayKey = arrays[0];
    state.childArrayIndex = 0;
  }

  const items = value[state.childArrayKey];
  state.childArrayIndex = Math.max(0, Math.min(state.childArrayIndex, items.length - 1));
  return {
    arrays,
    key: state.childArrayKey,
    index: state.childArrayIndex,
    items
  };
}

function searchPicker(select, label, key) {
  const picker = document.createElement("div");
  picker.className = "search-picker";
  const input = document.createElement("input");
  input.type = "search";
  input.autocomplete = "off";
  input.placeholder = label;
  input.disabled = select.disabled || !select.options.length;
  input.id = "picker-" + key;
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-label", label);
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", input.id + "-results");
  const list = document.createElement("div");
  list.id = input.id + "-results";
  list.setAttribute("role", "listbox");
  picker.append(input, list);

  const normalize = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const options = Array.from(select.options).filter(option => !option.disabled && (option.value !== "" || select.dataset.allowEmpty));
  select.addEventListener("refresh-label", close);
  let matches = [];
  let active = -1;

  function close() {
    input.value = select.selectedOptions[0]?.textContent || "";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    list.hidden = true;
  }

  function highlight(index) {
    list.children[active]?.setAttribute("aria-selected", "false");
    active = index;
    const row = list.children[index];
    if (!row) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    row.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", row.id);
    row.scrollIntoView({ block: "nearest" });
  }

  function choose(option) {
    select.value = option.value;
    close();
    select.dispatchEvent(new Event("input"));
    select.dispatchEvent(new Event("change"));
    document.getElementById(input.id)?.focus({ preventScroll: true });
  }

  function filter() {
    const query = normalize(input.value.trim());
    matches = options.filter(option => normalize(option.textContent).includes(query));
    list.replaceChildren();
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    for (const option of matches) {
      const row = document.createElement("div");
      row.id = list.id + "-" + option.index;
      row.setAttribute("role", "option");
      row.textContent = option.textContent;
      row.addEventListener("click", () => choose(option));
      list.append(row);
    }
    if (!matches.length) list.textContent = "No matches";
    highlight(query ? (matches.length ? 0 : -1) : matches.indexOf(select.selectedOptions[0]));
  }

  function open() {
    if (!list.hidden) return;
    input.value = "";
    filter();
  }

  list.addEventListener("mousedown", event => event.preventDefault());
  input.addEventListener("click", open);
  input.addEventListener("focus", () => input.select());
  input.addEventListener("input", filter);
  input.addEventListener("blur", close);
  input.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      input.select();
    } else if (event.key === "Enter" && !list.hidden) {
      event.preventDefault();
      if (matches[active]) choose(matches[active]);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (list.hidden) open();
      else if (matches.length) highlight(Math.max(0, Math.min(matches.length - 1,
        active + (event.key === "ArrowDown" ? 1 : -1))));
    }
  });
  close();
  return picker;
}

function renderNavigator(view) {
  els.navigator.innerHTML = "";

  if (!state.parsed) {
    return;
  }

  const arrays = topLevelArrays();
  if (!arrays.length) {
    return;
  }

  const collectionTabs = document.createElement("div");
  collectionTabs.className = "collection-tabs";

  const rootButton = document.createElement("button");
  rootButton.textContent = "Root";
  rootButton.className = view.path.length ? "" : "active";
  rootButton.addEventListener("click", () => selectView([]));
  collectionTabs.append(rootButton);

  arrays.forEach(collection => {
    if (collection === "panesOptions" && arrays.includes("tabsOptions")) return;
    const button = document.createElement("button");
    const items = state.parsed[collection];
    const title = collection === "tabsOptions" ? "Tabs & stores" : collection;
    button.textContent = `${title} (${items.length})`;
    button.className = view.path[0] === collection ? "active" : "";
    button.addEventListener("click", () => selectView(items.length ? [collection, 0] : [collection]));
    collectionTabs.append(button);
  });

  els.navigator.append(collectionTabs);

  const [collection, index] = view.path;
  const items = state.parsed[collection];
  if (!Array.isArray(items)) {
    return;
  }
  const selectedIndex = Number.isInteger(index) ? index : 0;
  const order = items.map((_, i) => i);
  if (collection === "apps" && state.sortAppsByName) {
    const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
    order.sort((a, b) => collator.compare(items[a]?.app || "", items[b]?.app || ""));
  }
  const cursor = order.indexOf(selectedIndex);

  const toolbar = document.createElement("div");
  toolbar.className = "item-toolbar";

  const previous = document.createElement("button");
  previous.textContent = "Previous";
  previous.disabled = cursor <= 0;
  previous.addEventListener("click", () => selectView([collection, order[cursor - 1]]));

  const select = document.createElement("select");
  order.forEach(itemIndex => {
    const item = items[itemIndex];
    const option = document.createElement("option");
    option.value = String(itemIndex);
    option.textContent = collection === "apps" ? (item?.app || "Untitled app") : item?.name || itemLabel(item, itemIndex);
    select.append(option);
  });
  select.disabled = !items.length;
  select.value = String(selectedIndex);
  select.addEventListener("change", () => selectView([collection, Number(select.value)]));

  const next = document.createElement("button");
  next.textContent = "Next";
  next.disabled = cursor >= items.length - 1;
  next.addEventListener("click", () => selectView([collection, order[cursor + 1]]));

  const position = document.createElement("span");
  position.className = "item-position";
  position.textContent = `${cursor + 1} / ${items.length}`;

  const addButton = document.createElement("button");
  addButton.textContent = `Add ${topLevelItemName(collection)}`;
  addButton.addEventListener("click", () => appendTopLevelItem(collection));

  const removeButton = document.createElement("button");
  removeButton.textContent = collection === "tabsOptions" ? "Remove tab" : collection === "apps" ? "Remove app" : "Remove selected";
  removeButton.className = "danger-button";
  removeButton.disabled = !items.length;
  removeButton.addEventListener("click", () => removeTopLevelItem(collection, selectedIndex));

  const picker = searchPicker(select, collection === "tabsOptions" ? "Search tabs" : `Search ${collection}`, "collection");
  toolbar.append(previous, picker, next, position);
  if (collection === "apps") {
    const sort = document.createElement("button");
    sort.textContent = "A-Z";
    sort.title = state.sortAppsByName ? "Restore JSON order" : "Sort apps by name";
    sort.setAttribute("aria-label", "Sort apps by name");
    sort.setAttribute("aria-pressed", String(state.sortAppsByName));
    sort.addEventListener("click", () => {
      state.sortAppsByName = !state.sortAppsByName;
      renderNavigator(view);
    });
    toolbar.append(sort);
  }
  toolbar.append(addButton, removeButton);
  els.navigator.append(toolbar);
}

function normalizeGalleryLink(key, value) {
  if (key === "preview" && typeof value === "string") return compactPreview(value);
  if (typeof value !== "string" || !["storeLink", "link", "preview", "repository"].includes(key)) return value;
  return value.replace(/^\s*(?:https?:\/\/)+/i, "");
}

function storeTitle(store) {
  const text = document.createElement("textarea");
  text.innerHTML = stripHtml(store.subTitle) || store.id;
  return text.value;
}

function storeName(store, pane) {
  const name = storeTitle(store);
  const duplicate = state.parsed.panesOptions.some(other => other !== pane &&
    other.divs.some(section => section.stores.some(candidate =>
      candidate.id.startsWith("unsupported") === store.id.startsWith("unsupported") &&
      storeTitle(candidate) === name)));
  const tab = state.parsed.tabsOptions?.find(tab => tab.id === pane.id);
  return duplicate && tab ? `${name} (${tab.name})` : name;
}

function editionStoreName(edition) {
  const id = galleryStore(edition);
  const fallback = galleryStores[edition.mainTech]?.supported;
  for (const target of [id, fallback]) {
    if (!target) continue;
    for (const pane of state.parsed.panesOptions || []) {
      for (const section of pane.divs) {
        const store = section.stores.find(store => store.id === target);
        if (store) return storeName(store, pane);
      }
    }
  }
  return id || "Unassigned";
}

function storePicker(edition) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Store");
  const current = galleryStore(edition);
  for (const pane of state.parsed.panesOptions) {
    const group = document.createElement("optgroup");
    group.label = state.parsed.tabsOptions.find(tab => tab.id === pane.id)?.name || pane.id;
    for (const section of pane.divs) {
      for (const store of section.stores) {
        if (store.id.startsWith("unsupported") === edition.isSupported) continue;
        const status = edition.isSupported ? "supported" : "unsupported";
        const alias = Object.keys(galleryStores).find(key => galleryStores[key][status] === store.id);
        const value = current === store.id ? edition.mainTech : alias || store.id;
        group.append(new Option(storeName(store, pane), value));
      }
    }
    if (group.children.length) select.append(group);
  }
  if (![...select.options].some(option => option.value === edition.mainTech)) {
    select.add(new Option(`Unassigned (${edition.mainTech})`, edition.mainTech));
  }
  select.value = edition.mainTech;
  return select;
}

const licensePresets = new Map([
  ["MIT", "mit"], ["Apache 2.0", "apache-2.0"], ["BSD 2-Clause", "bsd-2-clause"],
  ["BSD 3-Clause", "bsd-3-clause"], ["GNU GPL v2.0", "gpl-2.0"], ["GNU GPL v3.0", "gpl-3.0"],
  ["GNU LGPL v3.0", "lgpl-3.0"], ["GNU AGPL v3.0", "agpl-3.0"],
  ["Mozilla Public License 2.0", "mpl-2.0"], ["ISC", "isc"], ["The Unlicense", "unlicense"],
  ["Proprietary", ""], ["All rights reserved", ""]
]);

function presetUrl(label) {
  const slug = licensePresets.get(label);
  return slug ? `https://choosealicense.com/licenses/${slug}/` : "";
}

let pendingLicense;

function licenseEditor(edition) {
  const controls = document.createElement("div");
  controls.className = "license-editor";
  const select = document.createElement("select");
  select.dataset.allowEmpty = "true";
  select.setAttribute("aria-label", "License");
  select.add(new Option("Not displayed", ""));
  for (const name of licensePresets.keys()) select.add(new Option(name, name));
  select.add(new Option("Custom…", "custom"));
  select.value = licensePresets.has(edition.license) ? edition.license
    : edition.license || edition.licenseUrl ? "custom" : "";
  const name = document.createElement("input");
  name.setAttribute("aria-label", "Custom license name");
  name.placeholder = "Custom name (optional for a link)";
  name.value = select.value === "custom" ? edition.license || "" : "";
  const url = document.createElement("input");
  url.inputMode = "url";
  url.setAttribute("aria-label", "License URL");
  url.placeholder = "Optional license URL, e.g. https://example.com/terms";
  url.value = licenseLink(edition.repository, edition.licenseUrl) || "";
  const detect = document.createElement("button");
  detect.type = "button";
  detect.textContent = "Detect from GitHub";
  const message = document.createElement("small");
  message.setAttribute("role", "status");
  let project = githubProject(edition.repository);
  let manual = Boolean(url.value && url.value !== presetUrl(select.value));
  let revision = 0;
  detect.hidden = !project;

  async function lookup(explicit) {
    const request = ++revision;
    const repo = project;
    message.textContent = "Checking GitHub…";
    try {
      const response = await fetch(`https://api.github.com/repos/${repo}/license`, {
        signal: AbortSignal.timeout(6000),
        referrerPolicy: "no-referrer"
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (request !== revision || !controls.isConnected || repo !== githubProject(edition.repository)) return;
      const id = data.license?.spdx_id?.toLowerCase().replace(/-only$/, "");
      const match = [...licensePresets].find(([, slug]) => slug && slug === id);
      if (!match || !data.html_url?.startsWith("https://github.com/")) {
        message.textContent = "GitHub could not identify a supported license. Check the file or enter custom terms.";
        return;
      }
      const [label] = match;
      if (!explicit && select.value !== label) {
        message.textContent = `GitHub reports ${label}. Kept ${select.value}. Choose Detect from GitHub to use ${label}.`;
        return;
      }
      select.value = label;
      select.dispatchEvent(new Event("refresh-label"));
      if (!manual) url.value = data.html_url;
      update();
      message.textContent = manual ? "GitHub license detected. Kept your URL." : "Linked to the license on GitHub’s default branch.";
    } catch {
      if (request === revision) message.textContent = "GitHub license unavailable. Kept the current license and URL.";
    }
  }

  function checkRepository() {
    revision++;
    message.textContent = "";
    if (edition.licenseUrl?.startsWith("/blob/")) {
      if (githubProject(edition.repository)) {
        url.value = licenseLink(edition.repository, edition.licenseUrl);
      } else {
        edition.licenseUrl = url.value;
        updateRawFromParsed();
      }
    }
    project = githubProject(edition.repository);
    detect.hidden = !project;
    if (project && presetUrl(select.value) && !manual) pendingLicense = lookup(false);
  }
  controls.addEventListener("repository-change", checkRepository);
  detect.addEventListener("click", () => { pendingLicense = lookup(true); });
  function update() {
    name.hidden = select.value !== "custom";
    url.hidden = !select.value;
    const label = name.hidden ? select.value : name.value.trim();
    if (label) edition.license = label;
    else delete edition.license;
    if (select.value && url.value.trim()) edition.licenseUrl = licenseLink(edition.repository, url.value.trim(), true);
    else delete edition.licenseUrl;
    updateRawFromParsed();
    markDirty();
  }
  name.hidden = select.value !== "custom";
  url.hidden = !select.value;
  select.addEventListener("change", () => {
    if (!select.value) manual = false;
    if (!manual) url.value = presetUrl(select.value);
    update();
    checkRepository();
  });
  for (const field of [name, url]) field.addEventListener("input", () => {
    revision++;
    message.textContent = "";
    if (field === url) manual = Boolean(url.value.trim());
    update();
  });
  controls.append(searchPicker(select, "License", "license"), name, url, detect, message);
  return controls;
}

function createFieldRow(row) {
  const wrapper = document.createElement("div");
  wrapper.className = "field-row";

  const key = document.createElement("div");
  key.className = "field-key";
  const label = row.path[row.path.length - 1] ?? "value";
  key.innerHTML = `<strong>${label}</strong><code>${formatPath(row.path)}</code>`;

  const value = document.createElement("div");
  let input;
  const isEdition = row.path.at(-3) === "edition";
  const changesStore = isEdition && ["mainTech", "isSupported"].includes(label);
  const isEndYear = label === "yearEnd" && isEdition;
  const isDownloads = label === "downloads" && isEdition;
  const isRepository = label === "repository" && isEdition;
  const parent = getAtPath(state.parsed, row.path.slice(0, -1));
  if (isEdition && label === "license") {
    key.querySelector("strong").textContent = "License";
    wrapper.append(key, licenseEditor(parent));
    return wrapper;
  }
  const group = label === "order" && orderGroups(state.parsed).find(items => items.includes(parent));
  if (isEdition && label === "mainTech" && state.parsed.panesOptions) {
    key.querySelector("strong").textContent = "Store";
    input = storePicker(parent);
  } else if (group) {
    input = document.createElement("select");
    const names = new Map((state.parsed.apps || []).flatMap(app => (app.edition || []).map(e => [e, app.app])));
    group.slice().sort((a, b) => a.order - b.order).forEach((item, index) => {
      input.add(new Option(`${index + 1}. ${names.get(item) || item.name || item.id}`, index + 1));
    });
    input.value = parent.order;
    input.title = "Choose a position. Other entries shift automatically.";
  } else if (isDownloads || isRepository) {
    input = document.createElement("input");
    input.type = "text";
    input.placeholder = isRepository ? "Optional, e.g. github.com/owner/project" : "Optional, e.g. 25k+";
    if (isRepository) {
      key.querySelector("strong").textContent = "Repository";
      input.setAttribute("aria-label", "Repository");
      input.inputMode = "url";
      input.addEventListener("change", () => {
        wrapper.parentElement?.querySelector(".license-editor")?.dispatchEvent(new Event("repository-change"));
      });
    }
    input.value = row.value ?? "";
  } else if (isEndYear) {
    input = document.createElement("input");
    input.type = "number";
    input.placeholder = "Ongoing";
    input.value = row.value ?? "";
  } else if (typeof row.value === "boolean") {
    input = document.createElement("input");
    input.type = "checkbox";
    input.checked = row.value;
    input.id = "switch-" + row.path.join("-");
    input.setAttribute("role", "switch");
    input.setAttribute("aria-label", label);
  } else if (typeof row.value === "number") {
    input = document.createElement("input");
    input.type = "number";
    input.value = row.value;
  } else {
    input = document.createElement("textarea");
    input.value = row.value === null ? "null" : row.value;
  }

  if (row.path[0] === "tabsOptions" && label === "id") input.readOnly = true;
  if (isEdition && label === "preview") {
    input.value = previewLink(row.value || "");
    input.placeholder = "Behance gallery URL or another preview link";
  }
  input.addEventListener(changesStore ? "change" : "input", () => {
    try {
      const normalized = normalizeGalleryLink(label, input.value);
      if (label !== "preview" && normalized !== input.value) {
        input.setRangeText("", 0, input.value.length - normalized.length, "preserve");
      }
      if (group) {
        normalizeOrder(state.parsed, parent, Number(input.value));
      } else if (isDownloads || isRepository) {
        if (input.value.trim()) parent[label] = input.value.trim();
        else delete parent[label];
      } else {
        const next = isEndYear
          ? (input.value === "" ? null : input.valueAsNumber)
          : input.type === "checkbox" ? input.checked : coerceValue(normalized, row.value);
        const previousStore = changesStore && galleryStore(parent);
        setAtPath(state.parsed, row.path, next);
        if (row.path[0] === "tabsOptions" && label === "isActive" && next) {
          for (const tab of state.parsed.tabsOptions) tab.isActive = tab === parent;
        }
        if (changesStore && galleryStore(parent) !== previousStore) delete parent.order;
      }
      updateRawFromParsed();
      markDirty();
      if (group || changesStore) {
        const restoreFocus = input.type === "checkbox" && document.activeElement === input;
        renderTree();
        if (restoreFocus) document.getElementById(input.id)?.focus({ preventScroll: true });
      }
      setStatus("Edited. Save when you are ready.");
    } catch (error) {
      setStatus(error.message, true);
    }
  });

  if (input.type === "checkbox") {
    const toggle = document.createElement("label");
    toggle.className = "boolean-switch";
    const status = document.createElement("span");
    status.textContent = String(input.checked);
    input.addEventListener("input", () => { status.textContent = String(input.checked); });
    toggle.append(input, status);
    value.append(toggle);
  } else if (input.tagName === "SELECT") {
    const title = input.getAttribute("aria-label") || label;
    value.append(searchPicker(input, title, row.path.join("-")));
  } else {
    value.append(input);
  }
  wrapper.append(key, value);
  return wrapper;
}

function appendRows(container, rows, emptyMessage) {
  if (!rows.length) {
    const empty = document.createElement("div");
    empty.className = "empty compact";
    empty.textContent = emptyMessage;
    container.append(empty);
    return;
  }

  rows.forEach(row => container.append(createFieldRow(row)));
}

function isPaneOptionsView(view) {
  return view.path[0] === "panesOptions" && view.value && typeof view.value === "object" && !Array.isArray(view.value);
}

function stripHtml(value) {
  return String(value || "").replace(/<[^>]*>/g, "").trim();
}

function slugifyId(value) {
  return stripHtml(value)
    .replace(/&amp;/g, "and")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .replace(/\s+(.)/g, (_, char) => char.toUpperCase())
    .replace(/^(.)/, (_, char) => char.toLowerCase()) || "store";
}

function collectPaneStoreIds(excludedPath = null) {
  const ids = new Set([...Object.keys(galleryStores), "galleryApps", "galleryTitle", "header", "galleryFooter", "darkMode"]);
  const panes = state.parsed?.panesOptions;
  if (!Array.isArray(panes)) {
    return ids;
  }

  panes.forEach((pane, paneIndex) => {
    ids.add(pane.id);
    ids.add(pane.techsInvolvedId);
    (pane.divs || []).forEach((section, sectionIndex) => {
      (section.stores || []).forEach((store, storeIndex) => {
        const path = ["panesOptions", paneIndex, "divs", sectionIndex, "stores", storeIndex, "id"];
        if (excludedPath && formatPath(path) === formatPath(excludedPath)) {
          return;
        }
        if (store.id) {
          ids.add(store.id);
        }
      });
    });
  });

  return ids;
}

function uniquePaneStoreId(base, excludedPath = null) {
  const ids = collectPaneStoreIds(excludedPath);
  const cleanBase = slugifyId(base);
  let candidate = cleanBase;
  let suffix = 2;
  while (ids.has(candidate)) {
    candidate = `${cleanBase}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function updatePaneValue(path, value) {
  setAtPath(state.parsed, path, value);
  updateRawFromParsed();
  markDirty();
}

function appendPaneSection(panePath) {
  const pane = getAtPath(state.parsed, panePath);
  if (!Array.isArray(pane.divs)) {
    pane.divs = [];
  }

  pane.divs.push({ divsTitle: "New section", stores: [] });
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus("Added section. Save when you are ready.");
}

function assignedEditions(stores) {
  const ids = new Set(stores.map(store => store.id));
  return (state.parsed.apps || []).flatMap(app => app.edition || []).filter(e => ids.has(galleryStore(e)));
}

function confirmRemoval(label, stores) {
  const count = assignedEditions(stores).length;
  const warning = count ? `\n${count} assigned editions will disappear from the gallery. Their data will be kept. You can reassign them in Apps.` : "";
  return confirm(`Remove ${label}?${warning}`);
}

function removePaneSection(panePath, sectionIndex) {
  const pane = getAtPath(state.parsed, panePath);
  if (!Array.isArray(pane.divs) || !pane.divs.length) {
    return;
  }

  const section = pane.divs[sectionIndex];
  const label = stripHtml(section.divsTitle) || `section ${sectionIndex + 1}`;
  if (!confirmRemoval(`${label} and its stores`, section.stores)) {
    return;
  }

  pane.divs.splice(sectionIndex, 1);
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus("Removed section. Save when you are ready.");
}

function appendPaneStore(panePath, sectionIndex) {
  const pane = getAtPath(state.parsed, panePath);
  const section = pane.divs?.[sectionIndex];
  if (!section) {
    setStatus("Select a section before adding a store.", true);
    return;
  }

  if (!Array.isArray(section.stores)) {
    section.stores = [];
  }

  const name = prompt("Store name, for example F-Droid")?.trim();
  if (!name) return;
  const prefix = pane.id === "others" ? "unsupported" : pane.id;
  section.stores.push({
    id: uniquePaneStoreId(`${prefix} ${name} Store`),
    subTitle: name
  });
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus("Added store. Choose it in an app edition’s Store field to show it in the gallery.");
}

function removePaneStore(panePath, sectionIndex, storeIndex) {
  const pane = getAtPath(state.parsed, panePath);
  const stores = pane.divs?.[sectionIndex]?.stores;
  if (!Array.isArray(stores) || !stores.length) {
    return;
  }

  const label = stripHtml(stores[storeIndex].subTitle) || stores[storeIndex].id || `store ${storeIndex + 1}`;
  if (!confirmRemoval(label, [stores[storeIndex]])) {
    return;
  }

  stores.splice(storeIndex, 1);
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus("Removed store. Save when you are ready.");
}

function renderPaneStructureEditor(parent, view) {
  const pane = view.value;
  if (!Array.isArray(pane.divs)) {
    pane.divs = [];
  }

  const shell = document.createElement("section");
  shell.className = "pane-structure-editor";

  const header = document.createElement("div");
  header.className = "pane-structure-header";
  const title = document.createElement("h3");
  title.textContent = "Stores and sections";
  const addSection = document.createElement("button");
  addSection.textContent = "Add section";
  addSection.addEventListener("click", () => appendPaneSection(view.path));
  header.append(title, addSection);
  shell.append(header);

  if (!pane.divs.length) {
    const empty = document.createElement("div");
    empty.className = "empty compact";
    empty.textContent = "This pane has no sections yet.";
    shell.append(empty);
    parent.append(shell);
    return;
  }

  pane.divs.forEach((section, sectionIndex) => {
    if (!Array.isArray(section.stores)) {
      section.stores = [];
    }

    const sectionCard = document.createElement("div");
    sectionCard.className = "pane-section-card";

    const sectionHeader = document.createElement("div");
    sectionHeader.className = "pane-section-header";

    const sectionTitle = document.createElement("label");
    sectionTitle.innerHTML = `<span>Section title</span>`;
    const sectionInput = document.createElement("input");
    sectionInput.value = section.divsTitle || "";
    sectionInput.placeholder = "Leave blank when the store title is enough";
    sectionInput.addEventListener("input", () => {
      updatePaneValue([...view.path, "divs", sectionIndex, "divsTitle"], sectionInput.value);
      setStatus("Edited section. Save when you are ready.");
    });
    sectionTitle.append(sectionInput);

    const sectionActions = document.createElement("div");
    sectionActions.className = "pane-section-actions";
    const addStore = document.createElement("button");
    addStore.textContent = "Add store";
    addStore.addEventListener("click", () => appendPaneStore(view.path, sectionIndex));
    const removeSection = document.createElement("button");
    removeSection.textContent = "Remove section";
    removeSection.className = "danger-button";
    removeSection.addEventListener("click", () => removePaneSection(view.path, sectionIndex));
    sectionActions.append(addStore, removeSection);

    sectionHeader.append(sectionTitle, sectionActions);
    sectionCard.append(sectionHeader);

    const stores = document.createElement("div");
    stores.className = "pane-store-list";
    if (!section.stores.length) {
      const empty = document.createElement("div");
      empty.className = "empty compact";
      empty.textContent = "This section has no stores yet.";
      stores.append(empty);
    }

    section.stores.forEach((store, storeIndex) => {
      const storePath = [...view.path, "divs", sectionIndex, "stores", storeIndex];
      const row = document.createElement("div");
      row.className = "pane-store-row";

      const idLabel = document.createElement("label");
      idLabel.innerHTML = "<span>Store ID</span>";
      const idInput = document.createElement("input");
      idInput.value = store.id || "";
      idInput.readOnly = assignedEditions([store]).length > 0;
      idInput.addEventListener("input", () => {
        const nextId = idInput.value.trim();
        const idPath = [...storePath, "id"];
        if (!nextId) {
          idInput.classList.add("invalid");
          setStatus("Store ID cannot be empty.", true);
          return;
        }
        if (collectPaneStoreIds(idPath).has(nextId)) {
          idInput.classList.add("invalid");
          setStatus(`Store ID "${nextId}" is already used.`, true);
          return;
        }
        idInput.classList.remove("invalid");
        updatePaneValue(idPath, nextId);
        setStatus("Edited store ID. Save when you are ready.");
      });
      idLabel.append(idInput);

      const titleLabel = document.createElement("label");
      titleLabel.innerHTML = "<span>Store title</span>";
      const titleInput = document.createElement("input");
      titleInput.value = store.subTitle || "";
      titleInput.addEventListener("input", () => {
        updatePaneValue([...storePath, "subTitle"], titleInput.value);
        setStatus("Edited store title. Save when you are ready.");
      });
      titleLabel.append(titleInput);

      const actions = document.createElement("div");
      actions.className = "pane-store-actions";
      const regenerate = document.createElement("button");
      regenerate.textContent = "Unique ID";
      regenerate.disabled = idInput.readOnly;
      regenerate.addEventListener("click", () => {
        const idPath = [...storePath, "id"];
        const nextId = uniquePaneStoreId(store.subTitle || store.id || pane.id, idPath);
        updatePaneValue(idPath, nextId);
        renderTree();
        setStatus("Generated a unique store ID. Save when you are ready.");
      });
      const removeStore = document.createElement("button");
      removeStore.textContent = "Remove";
      removeStore.className = "danger-button";
      removeStore.addEventListener("click", () => removePaneStore(view.path, sectionIndex, storeIndex));
      actions.append(regenerate, removeStore);

      row.append(idLabel, titleLabel, actions);
      stores.append(row);
    });

    sectionCard.append(stores);
    shell.append(sectionCard);
  });

  parent.append(shell);
}

function nestedItemName(key) {
  if (key === "edition") {
    return "edition";
  }
  return "item";
}

function makeNestedItemTemplate(key, items) {
  if (key === "edition") {
    const first = items[0] || {};
    return {
      yearStart: new Date().getFullYear(),
      yearEnd: null,
      mainTech: first.mainTech || "web",
      isSupported: true,
      storeLink: "",
      link: "",
      preview: "",
      technologies: []
    };
  }

  return {};
}

function appendNestedArrayItem(arrayPath, key) {
  const array = getAtPath(state.parsed, arrayPath);
  array.push(makeNestedItemTemplate(key, array));
  state.nestedArrayIndex = array.length - 1;
  state.childArrayKey = null;
  state.childArrayIndex = 0;
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus(`Added ${nestedItemName(key)}. Save when you are ready.`);
}

function duplicateNestedArrayItem(arrayPath, key, index) {
  const array = getAtPath(state.parsed, arrayPath);
  if (!array.length) {
    return;
  }

  const copy = cloneValue(array[index]);
  if (key === "edition") {
    delete copy.order;
    delete copy.downloads;
  }
  array.splice(index + 1, 0, copy);
  state.nestedArrayIndex = index + 1;
  state.childArrayKey = null;
  state.childArrayIndex = 0;
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus(`Duplicated ${nestedItemName(key)}. Save when you are ready.`);
}

function removeNestedArrayItem(arrayPath, key, index) {
  const array = getAtPath(state.parsed, arrayPath);
  if (!array.length) {
    return;
  }

  if (!confirm(`Remove ${nestedItemName(key)} ${index + 1}?`)) {
    return;
  }

  array.splice(index, 1);
  state.nestedArrayIndex = Math.max(0, Math.min(index, array.length - 1));
  state.childArrayKey = null;
  state.childArrayIndex = 0;
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus(`Removed ${nestedItemName(key)}. Save when you are ready.`);
}

function copyTechnologiesFromFirstEdition(arrayPath, index) {
  const editions = getAtPath(state.parsed, arrayPath);
  if (!editions.length || index === 0) {
    return;
  }

  const source = editions[0]?.technologies;
  if (!Array.isArray(source)) {
    setStatus("The first edition does not have technologies to copy.", true);
    return;
  }

  editions[index].technologies = cloneValue(source);
  state.childArrayKey = "technologies";
  state.childArrayIndex = 0;
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus("Copied technologies from the first edition. Save when you are ready.");
}

function renderNestedArrays(view) {
  const nested = normalizeNestedArray(view.value);
  if (!nested) {
    return;
  }

  const shell = document.createElement("section");
  shell.className = "nested-editor";

  const tabs = document.createElement("div");
  tabs.className = "nested-tabs";
  nested.arrays.forEach(key => {
    const button = document.createElement("button");
    button.textContent = `${key} (${view.value[key].length})`;
    button.className = key === nested.key ? "active" : "";
    button.addEventListener("click", () => {
      state.nestedArrayKey = key;
      state.nestedArrayIndex = 0;
      renderTree();
    });
    tabs.append(button);
  });

  const toolbar = document.createElement("div");
  toolbar.className = "item-toolbar nested-toolbar";

  const previous = document.createElement("button");
  previous.textContent = "Previous";
  previous.disabled = nested.index <= 0;
  previous.addEventListener("click", () => {
    state.nestedArrayIndex -= 1;
    renderTree();
  });

  const select = document.createElement("select");
  nested.items.forEach((item, itemIndex) => {
    const option = document.createElement("option");
    option.value = String(itemIndex);
    option.textContent = itemLabel(item, itemIndex);
    select.append(option);
  });
  select.value = String(nested.index);
  select.addEventListener("change", () => {
    state.nestedArrayIndex = Number(select.value);
    renderTree();
  });

  const next = document.createElement("button");
  next.textContent = "Next";
  next.disabled = nested.index >= nested.items.length - 1;
  next.addEventListener("click", () => {
    state.nestedArrayIndex += 1;
    renderTree();
  });

  const position = document.createElement("span");
  position.className = "item-position";
  position.textContent = nested.items.length ? `${nested.index + 1} / ${nested.items.length}` : "0 / 0";

  const arrayPath = [...view.path, nested.key];
  const actionBar = document.createElement("div");
  actionBar.className = "add-bar nested-action-bar";

  const addButton = document.createElement("button");
  addButton.textContent = `Add ${nestedItemName(nested.key)}`;
  addButton.addEventListener("click", () => appendNestedArrayItem(arrayPath, nested.key));
  actionBar.append(addButton);

  const duplicateButton = document.createElement("button");
  duplicateButton.textContent = `Duplicate ${nestedItemName(nested.key)}`;
  duplicateButton.disabled = !nested.items.length;
  duplicateButton.addEventListener("click", () => duplicateNestedArrayItem(arrayPath, nested.key, nested.index));
  actionBar.append(duplicateButton);

  if (nested.key === "edition") {
    const copyTechsButton = document.createElement("button");
    copyTechsButton.textContent = "Copy techs from first";
    copyTechsButton.disabled = nested.index === 0 || nested.items.length < 2;
    copyTechsButton.addEventListener("click", () => copyTechnologiesFromFirstEdition(arrayPath, nested.index));
    actionBar.append(copyTechsButton);
  }

  const removeButton = document.createElement("button");
  removeButton.textContent = "Remove selected";
  removeButton.className = "danger-button";
  removeButton.disabled = !nested.items.length;
  removeButton.addEventListener("click", () => removeNestedArrayItem(arrayPath, nested.key, nested.index));
  actionBar.append(removeButton);

  const title = document.createElement("h3");
  title.textContent = `${nested.key}[${nested.index}]`;

  let rows = nested.items.length
    ? collectEditableLeavesSkippingArrays(nested.items[nested.index], [...view.path, nested.key, nested.index]).slice(0, 500)
    : [];

  toolbar.append(previous, searchPicker(select, nested.key === "edition" ? "Search editions" : "Search items", "nested"), next, position);
  if (nested.key === "edition" && nested.items.length) {
    shell.addEventListener("input", event => {
      if (event.target.type !== "number") return;
      select.options[nested.index].textContent = itemLabel(nested.items[nested.index], nested.index);
      select.dispatchEvent(new Event("refresh-label"));
    });
  }
  shell.append(tabs, toolbar, actionBar, title);
  if (nested.key === "edition" && nested.items.length) {
    const edition = nested.items[nested.index];
    const fields = ["downloads", "repository", "license"];
    rows = rows.filter(row => !fields.includes(row.path.at(-1)) && row.path.at(-1) !== "licenseUrl");
    for (const field of fields) {
      rows.push({ path: [...arrayPath, nested.index, field], value: edition[field] ?? null });
    }
  }
  appendRows(shell, rows, "This nested item has no editable fields yet.");
  if (nested.items.length) {
    renderChildArrays(shell, nested.items[nested.index], [...view.path, nested.key, nested.index]);
  }
  els.fields.append(shell);
}

function setTechnologyCatalog(catalog) {
  state.techById = new Map(catalog.technologies.map(tech => [tech.id, tech]));
  state.techCatalog = catalog.technologies.map(tech => ({
    value: tech.id, kind: tech.type, tech,
    label: tech.tooltip || tech.text || tech.icon || tech.id
  }));
}

async function loadTechnologyCatalog() {
  setTechnologyCatalog(await api("/api/technologies"));
}

function appendTechnologyOption(arrayPath, option) {
  appendTechnologyItem(arrayPath, cloneValue(option.value));
}

function hasTechnology(arrayPath, item) {
  const array = getAtPath(state.parsed, arrayPath);
  return array.includes(item);
}

function appendTechnologyItem(arrayPath, item) {
  if (hasTechnology(arrayPath, item)) {
    setStatus("That technology is already in this edition.", true);
    return;
  }

  appendArrayItem(arrayPath, item);
}

function renderTechnologyPicker(arrayPath) {
  const wrapper = document.createElement("div");
  wrapper.className = "tech-picker";

  const header = document.createElement("div");
  header.className = "tech-picker-header";

  const title = document.createElement("strong");
  title.textContent = `Available technologies (${state.techCatalog.length})`;

  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Filter technologies";
  search.autocomplete = "off";

  const chips = document.createElement("div");
  chips.className = "tech-chip-list";

  function renderChips() {
    const query = search.value.trim().toLowerCase();
    const matches = state.techCatalog
      .filter(option => {
        const haystack = `${option.label} ${option.kind} ${JSON.stringify(option.tech)}`.toLowerCase();
        return !query || haystack.includes(query);
      });

    chips.innerHTML = "";
    if (!matches.length) {
      const empty = document.createElement("span");
      empty.className = "tech-empty";
      empty.textContent = "No technologies found.";
      chips.append(empty);
      return;
    }

    const selectedIds = new Set(getAtPath(state.parsed, arrayPath));
    matches.forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tech-chip";
      const selected = selectedIds.has(option.value);
      const label = document.createElement("span");
      label.textContent = stripHtml(option.label);
      const kind = document.createElement("small");
      kind.textContent = option.kind;
      button.append(label, kind);
      if (selected) {
        button.classList.add("selected");
        button.title = `Remove ${label.textContent} from this edition`;
        button.setAttribute("aria-label", button.title);
        const close = document.createElement("span");
        close.textContent = "\u00d7";
        close.className = "tech-remove";
        button.append(close);
      }
      button.addEventListener("click", () => {
        const scrollTop = chips.scrollTop;
        const position = Array.from(chips.children).indexOf(button);
        if (selected) {
          const items = getAtPath(state.parsed, arrayPath);
          removeArrayItem(arrayPath, items.indexOf(option.value));
        } else {
          appendTechnologyOption(arrayPath, option);
        }

        // The array edit rebuilds the picker. Restore the filtered list and focus.
        const picker = els.fields.querySelector(".tech-picker");
        const filter = picker.querySelector("input");
        filter.value = search.value;
        filter.dispatchEvent(new Event("input"));
        const list = picker.querySelector(".tech-chip-list");
        list.scrollTop = scrollTop;
        list.children[position]?.focus({ preventScroll: true });
      });
      chips.append(button);
    });
  }

  search.addEventListener("input", renderChips);
  header.append(title, search);
  wrapper.append(header, chips);
  renderChips();
  return wrapper;
}

function appendArrayItem(arrayPath, item) {
  const array = getAtPath(state.parsed, arrayPath);
  array.push(item);
  state.childArrayIndex = array.length - 1;
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus("Added item. Save when you are ready.");
}

function moveTechnology(items, from, to) {
  if (to === from || to < 0 || to >= items.length) return;
  const [item] = items.splice(from, 1);
  items.splice(to, 0, item);
  state.childArrayIndex = to;
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus(`Moved technology to position ${to + 1}. Save when you are ready.`);
}

function removeArrayItem(arrayPath, index = state.childArrayIndex) {
  const array = getAtPath(state.parsed, arrayPath);
  if (index < 0 || index >= array.length) {
    return;
  }

  array.splice(index, 1);
  if (index < state.childArrayIndex) state.childArrayIndex -= 1;
  state.childArrayIndex = Math.max(0, Math.min(state.childArrayIndex, array.length - 1));
  updateRawFromParsed();
  markDirty();
  renderTree();
  setStatus("Removed item. Save when you are ready.");
}

function renderChildArrays(parent, value, basePath) {
  const child = normalizeChildArray(value);
  if (!child) {
    return;
  }

  const shell = document.createElement("section");
  shell.className = "child-array-editor";

  const tabs = document.createElement("div");
  tabs.className = "nested-tabs";
  child.arrays.forEach(key => {
    const button = document.createElement("button");
    button.textContent = `${key} (${value[key].length})`;
    button.className = key === child.key ? "active" : "";
    button.addEventListener("click", () => {
      state.childArrayKey = key;
      state.childArrayIndex = 0;
      renderTree();
    });
    tabs.append(button);
  });

  const toolbar = document.createElement("div");
  toolbar.className = "item-toolbar nested-toolbar";

  const previous = document.createElement("button");
  previous.textContent = "Previous";
  previous.disabled = child.index <= 0;
  previous.addEventListener("click", () => {
    state.childArrayIndex -= 1;
    renderTree();
  });

  const select = document.createElement("select");
  child.items.forEach((item, itemIndex) => {
    const option = document.createElement("option");
    option.value = String(itemIndex);
    option.textContent = itemLabel(item, itemIndex);
    select.append(option);
  });
  select.value = String(child.index);
  select.addEventListener("change", () => {
    state.childArrayIndex = Number(select.value);
    renderTree();
  });

  const next = document.createElement("button");
  next.textContent = "Next";
  next.disabled = child.index >= child.items.length - 1;
  next.addEventListener("click", () => {
    state.childArrayIndex += 1;
    renderTree();
  });

  const position = document.createElement("span");
  position.className = "item-position";
  position.textContent = child.items.length ? `${child.index + 1} / ${child.items.length}` : "0 / 0";

  toolbar.append(previous, searchPicker(select, "Search " + child.key, "child"), next, position);

  const addBar = document.createElement("div");
  addBar.className = "add-bar";
  const arrayPath = [...basePath, child.key];
  let picker = null;
  if (child.key === "technologies") {
    const move = document.createElement("select");
    move.setAttribute("aria-label", "Move technology to position");
    move.add(new Option("Move to position", ""));
    child.items.forEach((item, index) => {
      const option = new Option(itemLabel(item, index), String(index));
      option.disabled = index === child.index;
      move.add(option);
    });
    move.disabled = child.items.length < 2;
    move.addEventListener("change", () => {
      if (move.value !== "") moveTechnology(child.items, child.index, Number(move.value));
    });
    const arrows = document.createElement("div");
    arrows.className = "technology-arrows";
    const moves = [
      ["to first position", 0, "\u21c8"],
      ["up", child.index - 1, "\u2191"],
      ["down", child.index + 1, "\u2193"],
      ["to last position", child.items.length - 1, "\u21ca"]
    ];
    for (const [direction, target, icon] of moves) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "icon-button";
      button.textContent = icon;
      button.title = `Move technology ${direction}`;
      button.setAttribute("aria-label", button.title);
      button.dataset.direction = direction;
      button.disabled = target === child.index || target < 0 || target >= child.items.length;
      button.addEventListener("click", () => {
        moveTechnology(child.items, child.index, target);
        const group = els.fields.querySelector(".technology-arrows");
        const next = group.querySelector(`[data-direction="${direction}"]:enabled`) || group.querySelector(":enabled");
        next?.focus({ preventScroll: true });
      });
      arrows.append(button);
    }
    addBar.append(arrows, searchPicker(move, "Move technology to position", "move"));
    const removeButton = document.createElement("button");
    removeButton.textContent = "Remove selected";
    removeButton.className = "danger-button";
    removeButton.disabled = !child.items.length;
    removeButton.addEventListener("click", () => removeArrayItem(arrayPath));
    addBar.append(removeButton);
    picker = renderTechnologyPicker(arrayPath);
  } else {
    const button = document.createElement("button");
    button.textContent = "Add item";
    button.addEventListener("click", () => appendArrayItem(arrayPath, {}));
    addBar.append(button);
  }

  const title = document.createElement("h4");
  title.textContent = `${child.key}[${child.index}]`;

  const currentItem = child.items[child.index];
  const itemPath = [...arrayPath, child.index];
  let rows = [];
  if (!child.items.length) {
    rows = [];
  } else if (Array.isArray(currentItem)) {
    rows = collectEditableLeaves(currentItem, itemPath).slice(0, 500);
  } else if (currentItem && typeof currentItem === "object") {
    rows = collectEditableLeavesSkippingArrays(currentItem, itemPath).slice(0, 500);
  } else {
    rows = [{ path: itemPath, value: currentItem }];
  }

  shell.append(tabs, toolbar, addBar);
  if (picker) {
    shell.append(picker);
  }
  shell.append(title);
  appendRows(shell, rows, "This item has no editable fields yet.");
  parent.append(shell);
}

function updateRawFromParsed() {
  if (Array.isArray(state.parsed?.apps)) normalizeOrder(state.parsed);
  for (const tab of state.parsed?.tabsOptions || []) {
    const pane = state.parsed.panesOptions?.find(p => p.id === tab.id);
    if (pane) {
      pane.order = tab.order;
      pane.isActive = tab.isActive;
    }
  }
  state.raw = `${JSON.stringify(state.parsed, null, 2)}\n`;
  els.rawEditor.value = state.raw;
}

function coerceValue(raw, original) {
  if (typeof original === "number") {
    const number = Number(raw);
    if (Number.isNaN(number)) {
      throw new Error("Expected a number.");
    }
    return number;
  }
  if (original === null) {
    return raw === "" ? null : JSON.parse(raw);
  }
  return raw;
}

function renderTree() {
  const view = currentView();
  finder.hidden = !Array.isArray(state.parsed?.apps);
  findApps();
  const viewLabel = view.path.length ? formatPath(view.path) : "Root";

  document.querySelector("#rootLabel").textContent = viewLabel;
  els.rootMeta.textContent = state.parsed === null ? "" : rootMeta(view.value);
  els.addFieldButton.textContent = "Add field";
  renderNavigator(view);
  els.fields.innerHTML = "";

  if (state.parsed === null) {
    els.fields.innerHTML = "<div class=\"empty\">Select a JSON file to begin.</div>";
    return;
  }

  const nested = directArrays(view.value);
  const rows = nested.length
    ? collectEditableLeavesSkippingArrays(view.value, view.path).slice(0, 500)
    : collectEditableLeaves(view.value, view.path).slice(0, 500);

  if (!rows.length) {
    els.fields.innerHTML = "<div class=\"empty\">This item has no direct primitive fields.</div>";
  } else {
    const section = document.createElement("section");
    section.className = "field-section";
    if (nested.length) {
      const title = document.createElement("h3");
      title.textContent = "Fields";
      section.append(title);
    }
    appendRows(section, rows, "This item has no direct primitive fields.");
    els.fields.append(section);
  }

  if (view.path[0] === "tabsOptions" && view.path.length === 2) {
    const index = state.parsed.panesOptions?.findIndex(pane => pane.id === view.value.id);
    if (index >= 0) {
      const path = ["panesOptions", index];
      const pane = state.parsed.panesOptions[index];
      renderPaneStructureEditor(els.fields, { path, value: pane });
      appendRows(els.fields, ["mainTitle", "techsInvolvedId"].map(key => ({ path: [...path, key], value: pane[key] })));
    }
  } else if (isPaneOptionsView(view)) {
    renderPaneStructureEditor(els.fields, view);
  } else {
    renderNestedArrays(view);
  }

  if (!isPaneOptionsView(view) && !nested.length && collectEditableLeaves(view.value, view.path).length > rows.length) {
    const note = document.createElement("div");
    note.className = "empty";
    note.textContent = "Showing the first 500 editable values in this item. Use Raw JSON for the full file.";
    els.fields.append(note);
  }
}

function setRawMode(enabled) {
  state.rawMode = enabled;
  els.rawView.classList.toggle("hidden", !enabled);
  els.treeView.classList.toggle("hidden", enabled);
  els.rawButton.textContent = enabled ? "Tree view" : "Raw JSON";
}

async function refresh(keepSelection = true) {
  state.overview = await api("/api/i18n");
  if (!keepSelection || !state.overview.languages.some(language => language.name === state.lang)) {
    state.lang = state.overview.languages[0]?.name || "";
  }
  if (!keepSelection || (state.file !== sharedFile && !state.overview.files.includes(state.file))) {
    state.file = state.overview.files[0] || "";
  }
  renderLists();
  if (state.lang && state.file) {
    await loadFile(state.lang, state.file);
  } else {
    renderTree();
  }
}

async function loadFile(lang, file) {
  search.value = "";
  try {
    const data = file === sharedFile
      ? { parsed: await api("/api/technologies"), path: "js/i18n/technologies.json" }
      : await api(`/api/file?lang=${encodeURIComponent(lang)}&file=${encodeURIComponent(file)}`);
    state.lang = lang;
    state.file = file;
    state.parsed = data.parsed;
    if (Array.isArray(state.parsed?.apps)) normalizeOrder(state.parsed);
    state.raw = data.raw ?? JSON.stringify(data.parsed, null, 2);
    state.dirty = false;
    state.viewPath = null;
    state.nestedArrayKey = null;
    state.nestedArrayIndex = 0;
    state.childArrayKey = null;
    state.childArrayIndex = 0;
    els.fileTitle.textContent = file === sharedFile ? "technologies.json (shared)" : file;
    els.filePath.textContent = data.path;
    els.rawEditor.value = state.raw;
    els.saveButton.disabled = false;
    renderLists();
    renderTree();
    setStatus(`Loaded ${data.path}.`);
  } catch (error) {
    state.file = file;
    state.parsed = {};
    state.viewPath = null;
    state.nestedArrayKey = null;
    state.nestedArrayIndex = 0;
    state.childArrayKey = null;
    state.childArrayIndex = 0;
    updateRawFromParsed();
    renderTree();
    markDirty();
    setStatus(`${file} does not exist for ${lang}; saving will create it.`, true);
  }
}

function validateRaw() {
  const raw = state.rawMode ? els.rawEditor.value : JSON.stringify(state.parsed);
  const parsed = JSON.parse(raw, normalizeGalleryLink);
  state.parsed = parsed;
  updateRawFromParsed();
  renderTree();
  return parsed;
}

els.rawEditor.addEventListener("input", () => {
  state.raw = els.rawEditor.value;
  markDirty();
});

els.rawButton.addEventListener("click", () => {
  if (state.rawMode) {
    try {
      validateRaw();
      setRawMode(false);
      setStatus("Raw JSON is valid.");
    } catch (error) {
      setStatus(error.message, true);
    }
  } else {
    updateRawFromParsed();
    setRawMode(true);
  }
});

els.validateButton.addEventListener("click", () => {
  try {
    validateRaw();
    setStatus("JSON is valid.");
  } catch (error) {
    setStatus(error.message, true);
  }
});

els.saveButton.addEventListener("click", async () => {
  try {
    const { lang, file } = state;
    if (state.rawMode) validateRaw();
    else if (document.querySelector(".field-row input:invalid")?.reportValidity() === false) {
      throw new Error("Correct invalid numeric fields before saving.");
    }
    if (pendingLicense) await pendingLicense;
    if (lang !== state.lang || file !== state.file) return;
    const content = JSON.stringify(state.parsed, null, 2);
    const savedRaw = state.raw;
    const result = await api(file === sharedFile ? "/api/technologies" : "/api/file", {
      method: "POST",
      body: file === sharedFile ? content : JSON.stringify({ lang, file, content })
    });
    if (file === sharedFile) setTechnologyCatalog(JSON.parse(content));
    if (state.lang !== lang || state.file !== file || state.raw !== savedRaw) return;
    state.dirty = false;
    setStatus(`Saved ${result.path}.`);
  } catch (error) {
    setStatus(error.message, true);
  }
});

els.minifyLanguageButton.addEventListener("click", async () => {
  try {
    const result = await api("/api/minify", {
      method: "POST",
      body: JSON.stringify({ lang: state.lang })
    });
    setStatus(`Generated ${result.files.length} minified file(s) for ${state.lang}.`);
  } catch (error) {
    setStatus(error.message, true);
  }
});

els.minifyAllButton.addEventListener("click", async () => {
  try {
    const result = await api("/api/minify", {
      method: "POST",
      body: JSON.stringify({ all: true })
    });
    setStatus(`Generated ${result.files.length} minified file(s).`);
  } catch (error) {
    setStatus(error.message, true);
  }
});

els.addFieldButton.addEventListener("click", () => {
  const view = currentView();

  if (!view.value || Array.isArray(view.value) || typeof view.value !== "object") {
    setStatus("Add field is available for objects.", true);
    return;
  }

  const key = prompt("Field name");
  if (!key) {
    return;
  }
  if (Object.prototype.hasOwnProperty.call(view.value, key)) {
    setStatus("That field already exists.", true);
    return;
  }

  view.value[key] = "";
  updateRawFromParsed();
  renderTree();
  markDirty();
  setStatus(`Added ${key}.`);
});

els.languageForm.addEventListener("submit", async event => {
  event.preventDefault();
  const lang = els.languageInput.value.trim();
  if (!lang) {
    return;
  }

  try {
    await api("/api/language", {
      method: "POST",
      body: JSON.stringify({ lang, copyFrom: state.lang || undefined })
    });
    els.languageInput.value = "";
    state.lang = lang;
    await refresh(true);
    setStatus(`Created ${lang}.`);
  } catch (error) {
    setStatus(error.message, true);
  }
});

els.fileForm.addEventListener("submit", async event => {
  event.preventDefault();
  const file = els.fileInput.value.trim();
  if (!file) {
    return;
  }

  try {
    await api("/api/file/create", {
      method: "POST",
      body: JSON.stringify({ lang: state.lang, file })
    });
    els.fileInput.value = "";
    state.file = file;
    await refresh(true);
    setStatus(`Created ${file}.`);
  } catch (error) {
    setStatus(error.message, true);
  }
});

els.refreshButton.addEventListener("click", () => refresh(true).catch(error => setStatus(error.message, true)));

loadTechnologyCatalog()
  .then(() => refresh(false))
  .catch(error => setStatus(error.message, true));
