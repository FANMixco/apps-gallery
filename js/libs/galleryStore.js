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

if (typeof module !== 'undefined') module.exports = galleryStore;
