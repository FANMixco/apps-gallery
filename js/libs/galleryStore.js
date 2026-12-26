// Editions sharing a gallery container also share one display order.
const galleryStores = {
    android: { supported: 'playStore', unsupported: 'unsupportedAndroidPlayStore' },
    android_amazon: { supported: 'amazonStore' },
    android_huawei: { supported: 'huaweiStore', unsupported: 'unsupportedAndroidHuawei' },
    android_samsung: { supported: 'samsungStore', unsupported: 'unsupportedAndroidSamsung' },
    windows11: { supported: 'msStore' },
    web: { supported: 'webStore', unsupported: 'unsupportedWeb' },
    github: { supported: 'githubStore' },
    android_github: { supported: 'androidGithubStore' },
    windows11_github: { supported: 'windowsGithubStore' },
    nuget: { supported: 'nugetsStore', unsupported: 'unsupportedNuget' },
    js_lib: { supported: 'jsLibStore', unsupported: 'unsupportedGithubLibStore' },
    out_lib: { supported: 'outLibStore', unsupported: 'unsupportedOutLibStore' },
    windows8: { unsupported: 'unsupportedWindows8' },
    windows10: { unsupported: 'unsupportedWindows10' },
    windows10Mobile: { unsupported: 'unsupportedWindows10Mobile' },
    windowsPhone: { unsupported: 'unsupportedWindowsPhone' },
    windowsXP: { unsupported: 'unsupportedVB' },
    xamarin_forms: { unsupported: 'unsupportedXamarinForms' },
    uwp_lib: { unsupported: 'unsupportedGithubLibStore' }
};

function galleryStore(edition) {
    const status = edition.isSupported ? 'supported' : 'unsupported';
    return galleryStores[edition.mainTech]?.[status] || edition.mainTech;
}

const behanceGallery = "www.behance.net/gallery/";

function compactPreview(value) {
    return value.trim().replace(/^https?:\/\//i, "")
        .replace(/^(?:www\.)?behance\.net\/gallery\/(?=\d+\/)/i, "");
}

function previewLink(value) {
    return /^\d+\//.test(value) ? behanceGallery + value : value;
}

function githubProject(repository = "") {
    const match = typeof repository === "string" && repository.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w-]+)\/([\w.-]+)(?:[/?#]|$)/i);
    if (!match) return "";
    const repo = match[2].replace(/\.git$/i, "");
    return repo && !/^\.+$/.test(repo) ? match[1] + "/" + repo : "";
}

function licenseLink(repository, url, compact = false) {
    const project = githubProject(repository);
    if (!project || !url) return url;
    const base = "https://github.com/" + project;
    if (compact) return url.startsWith(base + "/blob/") ? url.slice(base.length) : url;
    return url.startsWith("/blob/") ? base + url : url;
}

if (typeof module !== 'undefined') {
    module.exports = galleryStore;
    module.exports.licenseLink = licenseLink;
    module.exports.compactPreview = compactPreview;
    module.exports.previewLink = previewLink;
}
