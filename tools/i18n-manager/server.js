const http = require("http");
const fs = require("fs");
const path = require("path");
const normalizeOrder = require("./public/order");
const { licenseLink, compactPreview, previewLink } = require("../../js/libs/galleryStore");

const rootDir = path.resolve(__dirname, "..", "..");
const i18nDir = path.join(rootDir, "js", "i18n");
const technologyCatalogPath = path.join(i18nDir, "technologies.json");
const publicDir = path.join(__dirname, "public");
const port = Number(process.env.PORT || 4173);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  if (Buffer.isBuffer(body) || typeof body === "string") {
    res.end(body);
    return;
  }

  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 10 * 1024 * 1024) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function isLanguageName(value) {
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(value || "");
}

function isJsonFileName(value) {
  return /^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.json$/.test(value || "") && !value.endsWith(".min.json");
}

function languagePath(lang) {
  if (!isLanguageName(lang)) {
    throw new Error("Invalid language name.");
  }

  const target = path.resolve(i18nDir, lang);
  if (!target.startsWith(i18nDir + path.sep)) {
    throw new Error("Invalid language path.");
  }

  return target;
}

function sourceFilePath(lang, file) {
  if (!isJsonFileName(file)) {
    throw new Error("Invalid JSON file name.");
  }

  const target = path.resolve(languagePath(lang), file);
  if (!target.startsWith(languagePath(lang) + path.sep)) {
    throw new Error("Invalid JSON file path.");
  }

  return target;
}

function minFilePath(lang, file) {
  return sourceFilePath(lang, file).replace(/\.json$/i, ".min.json");
}

function ensureI18nDir() {
  fs.mkdirSync(i18nDir, { recursive: true });
}

function listJsonFiles(lang) {
  const dir = languagePath(lang);
  if (!fs.existsSync(dir)) {
    return [];
  }

  return fs.readdirSync(dir)
    .filter(file => isJsonFileName(file))
    .sort((a, b) => a.localeCompare(b));
}

function getOverview() {
  ensureI18nDir();
  const languages = fs.readdirSync(i18nDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && isLanguageName(entry.name))
    .map(entry => {
      const files = listJsonFiles(entry.name);
      return { name: entry.name, fileCount: files.length };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const fileSet = new Set();
  languages.forEach(language => listJsonFiles(language.name).forEach(file => fileSet.add(file)));

  return {
    languages,
    files: Array.from(fileSet).sort((a, b) => a.localeCompare(b))
  };
}

function parseJson(raw) {
  return JSON.parse(raw);
}

function readJsonFile(filePath) {
  return parseJson(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
}

function imageIssue(tech) {
  if (!tech.id?.trim() || !tech.icon?.trim()) return "Image requires an ID and filename.";
  if (path.basename(tech.icon) !== tech.icon ||
      !fs.statSync(path.join(rootDir, "img", "icons", tech.icon), { throwIfNoEntry: false })?.isFile()) {
    return "Missing icon file: " + tech.icon;
  }
}

function isImage(tech) {
  return ["img", "mix-left-img", "mix-right-img"].includes(tech?.type);
}

function catalogIndex(data = readJsonFile(technologyCatalogPath)) {
  if (!Array.isArray(data?.technologies)) throw new Error("Expected a technologies array.");
  const index = new Map();
  for (const tech of data.technologies) {
    if (!tech?.id?.trim() || index.has(tech.id)) throw new Error("Missing or duplicate technology ID: " + tech?.id);
    if (!/^(text|icon|img|mix-(left|right)-(icon|img))$/.test(tech.type)) throw new Error("Invalid type for " + tech.id);
    if (tech.type !== "text" && !tech.icon?.trim()) throw new Error("Missing icon for " + tech.id);
    if ((tech.type === "text" || tech.type.startsWith("mix-")) && !tech.text?.trim()) throw new Error("Missing text for " + tech.id);
    const issue = isImage(tech) && imageIssue(tech);
    if (issue) throw new Error(tech.id + ": " + issue);
    index.set(tech.id, tech);
  }
  return index;
}

function bundleApps(data, index = catalogIndex()) {
  const used = new Map();
  for (const app of data.apps || []) {
    for (const [editionIndex, edition] of (app.edition || []).entries()) {
      const seen = new Set();
      const location = `${app.app}, edition ${editionIndex + 1}`;
      if (typeof edition.preview === "string") edition.preview = compactPreview(edition.preview);
      if (edition.downloads != null && typeof edition.downloads !== "string" &&
          !(Number.isSafeInteger(edition.downloads) && edition.downloads >= 0)) {
        throw new Error(`${location}: Downloads must be text or a non-negative whole number.`);
      }
      if (edition.license != null && typeof edition.license !== "string") {
        throw new Error(location + ": License must be text.");
      }
      if (edition.licenseUrl != null && edition.licenseUrl !== "") {
        const raw = typeof edition.licenseUrl === "string" && edition.licenseUrl.trim();
        const url = raw && (raw.startsWith("/") ? licenseLink(edition.repository, raw)
          : /^https?:\/\//i.test(raw) ? raw : "https://" + raw);
        if (!url || !/^https?:\/\/[^\s/@:?#\\]+(?::\d+)?(?:[/?#]\S*)?$/i.test(url) || !URL.canParse(url)) {
          throw new Error(location + ": Enter a valid HTTP or HTTPS license URL.");
        }
        edition.licenseUrl = licenseLink(edition.repository, url, true);
      }
      if (edition.repository != null && edition.repository !== "") {
        const path = typeof edition.repository === "string" && edition.repository.trim().replace(/^https?:\/\//i, "");
        if (!path || !/^[^\s/:@?#\\]+(?:\:\d+)?\/[^\s]+$/.test(path) || !URL.canParse("https://" + path)) {
          throw new Error(location + ": Enter a repository URL including the host and project path.");
        }
        edition.repository = path;
      }
      if (!Array.isArray(edition.technologies)) throw new Error(location + ": Expected a technology list.");
      for (const id of edition.technologies) {
        if (!index.has(id)) throw new Error(location + ": Unknown technology " + id);
        if (seen.has(id)) throw new Error(location + ": Duplicate technology " + id);
        seen.add(id);
        used.set(id, index.get(id));
      }
    }
  }
  normalizeOrder(data);
  // Keep the editable source compact. Older gallery scripts prepend https://
  // directly, so a numeric project ID in the bundle would become an IPv4 host.
  return JSON.stringify({ ...data, technologies: Array.from(used.values()) },
    (key, value) => key === "preview" ? previewLink(value) : value);
}

function saveCatalog(data) {
  const index = catalogIndex(data);
  const outputs = [];
  // Check every language before changing the catalog or any gallery bundle.
  for (const { name } of getOverview().languages) {
    for (const file of listJsonFiles(name)) {
      const source = readJsonFile(sourceFilePath(name, file));
      if (Array.isArray(source?.apps)) outputs.push([minFilePath(name, file), bundleApps(source, index)]);
    }
  }
  fs.writeFileSync(technologyCatalogPath, JSON.stringify(data, null, 2) + "\n");
  for (const [file, content] of outputs) fs.writeFileSync(file, content);
}

function minifyFile(lang, file) {
  const sourcePath = sourceFilePath(lang, file);
  const data = readJsonFile(sourcePath);
  const minified = Array.isArray(data?.apps) ? bundleApps(data) : JSON.stringify(data);
  const outputPath = minFilePath(lang, file);
  fs.writeFileSync(outputPath, minified, "utf8");
  return {
    source: path.relative(rootDir, sourcePath).replace(/\\/g, "/"),
    output: path.relative(rootDir, outputPath).replace(/\\/g, "/"),
    bytes: Buffer.byteLength(minified, "utf8")
  };
}

function minifyLanguage(lang) {
  return listJsonFiles(lang).map(file => minifyFile(lang, file));
}

function minifyAll() {
  return getOverview().languages.flatMap(language => minifyLanguage(language.name));
}

async function handleApi(req, res, pathname, query) {
  try {
    if (req.method === "GET" && pathname === "/api/i18n") {
      send(res, 200, getOverview());
      return;
    }

    if (req.method === "GET" && pathname === "/api/technologies") {
      send(res, 200, readJsonFile(technologyCatalogPath));
      return;
    }

    if (req.method === "POST" && pathname === "/api/technologies") {
      saveCatalog(JSON.parse(await readBody(req)));
      send(res, 200, { ok: true, path: "js/i18n/technologies.json" });
      return;
    }

    if (req.method === "GET" && pathname === "/api/file") {
      const filePath = sourceFilePath(query.lang, query.file);
      if (!fs.existsSync(filePath)) {
        send(res, 404, { error: "File not found." });
        return;
      }

      const raw = fs.readFileSync(filePath, "utf8");
      send(res, 200, {
        lang: query.lang,
        file: query.file,
        path: path.relative(rootDir, filePath).replace(/\\/g, "/"),
        minPath: path.relative(rootDir, minFilePath(query.lang, query.file)).replace(/\\/g, "/"),
        raw,
        parsed: parseJson(raw)
      });
      return;
    }

    if (req.method === "POST" && pathname === "/api/file") {
      const payload = JSON.parse(await readBody(req));
      const filePath = sourceFilePath(payload.lang, payload.file);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      const data = parseJson(payload.content || "");
      const bundle = Array.isArray(data?.apps) && bundleApps(data);
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
      if (Array.isArray(data?.apps)) {
        fs.writeFileSync(minFilePath(payload.lang, payload.file), bundle, "utf8");
      }
      send(res, 200, { ok: true, path: path.relative(rootDir, filePath).replace(/\\/g, "/") });
      return;
    }

    if (req.method === "POST" && pathname === "/api/language") {
      const payload = JSON.parse(await readBody(req));
      const targetDir = languagePath(payload.lang);
      if (fs.existsSync(targetDir)) {
        send(res, 409, { error: "Language already exists." });
        return;
      }

      fs.mkdirSync(targetDir, { recursive: true });
      if (payload.copyFrom) {
        listJsonFiles(payload.copyFrom).forEach(file => {
          fs.copyFileSync(sourceFilePath(payload.copyFrom, file), sourceFilePath(payload.lang, file));
        });
      }

      send(res, 200, { ok: true, lang: payload.lang });
      return;
    }

    if (req.method === "POST" && pathname === "/api/file/create") {
      const payload = JSON.parse(await readBody(req));
      const filePath = sourceFilePath(payload.lang, payload.file);
      if (fs.existsSync(filePath)) {
        send(res, 409, { error: "File already exists." });
        return;
      }

      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, "{\n}\n", "utf8");
      send(res, 200, { ok: true, file: payload.file });
      return;
    }

    if (req.method === "POST" && pathname === "/api/minify") {
      const payload = JSON.parse(await readBody(req));
      const files = payload.all ? minifyAll() : payload.file ? [minifyFile(payload.lang, payload.file)] : minifyLanguage(payload.lang);
      send(res, 200, { ok: true, files });
      return;
    }

    send(res, 404, { error: "Unknown API route." });
  } catch (error) {
    send(res, 400, { error: error.message });
  }
}

function serveStatic(req, res, pathname) {
  if (pathname === "/galleryStore.js") {
    send(res, 200, fs.readFileSync(path.join(rootDir, "js/libs/galleryStore.js")), mimeTypes[".js"]);
    return;
  }
  const fileName = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = path.resolve(publicDir, fileName);

  if (!filePath.startsWith(publicDir + path.sep) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    send(res, 404, "Not found", "text/plain; charset=utf-8");
    return;
  }

  send(res, 200, fs.readFileSync(filePath), mimeTypes[path.extname(filePath)] || "application/octet-stream");
}

const server = http.createServer((req, res) => {
  const parsed = new URL(req.url || "/", `http://${req.headers.host || `localhost:${port}`}`);
  const query = Object.fromEntries(parsed.searchParams.entries());

  if (parsed.pathname.startsWith("/api/")) {
    handleApi(req, res, parsed.pathname, query);
    return;
  }

  serveStatic(req, res, parsed.pathname);
});

server.listen(port, () => {
  console.log(`i18n Manager running at http://localhost:${port}`);
});
