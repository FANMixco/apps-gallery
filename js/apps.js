/*This code is Federico Navarrete's property and for any commercial use he must be contacted. Also, this part of code cannot be removed.*/

let apps, panesOptions, tabsOptions;

window.addEventListener('DOMContentLoaded', () => {
    fetchData('js/i18n/en-us/apps.min.json')
        .then(data => {
            apps = data.apps;
            panesOptions = data.panesOptions;
            tabsOptions = data.tabsOptions;
            load();
        }).catch((e) => { console.error(e); });
});

function setupGalleryTabs() {
    const tabs = document.querySelector('#galleryApps .nav-tabs');
    const mobile = window.matchMedia('(max-width: 767.98px)');

    function updateEdges() {
        tabs.classList.toggle('has-left', tabs.scrollLeft > 1);
        tabs.classList.toggle('has-right', tabs.scrollWidth - tabs.clientWidth - tabs.scrollLeft > 1);
    }

    function revealTab() {
        const active = tabs.querySelector('.nav-link.active');
        if (!tabs.classList.contains('compact') || !active) return;
        const row = tabs.getBoundingClientRect();
        const link = active.getBoundingClientRect();
        const offset = link.left - row.left + (link.width - row.width) / 2;
        tabs.scrollLeft += offset;
        updateEdges();
    }

    function fitTabs() {
        // Measure with desktop padding so switching styles cannot change the decision.
        tabs.classList.remove('compact');
        tabs.classList.toggle('compact', mobile.matches || tabs.scrollWidth > tabs.clientWidth);
        revealTab();
    }

    tabs.addEventListener('scroll', updateEdges, { passive: true });
    tabs.addEventListener('shown.bs.tab', revealTab);
    window.addEventListener('resize', fitTabs);
    if (window.ResizeObserver) new ResizeObserver(fitTabs).observe(tabs);
    document.fonts.ready.then(fitTabs);
    fitTabs();
}

function load() {
    const cardTemplate = `<div class="card border-0 transform-on-hover" style="padding-right: 0px; padding-left: 0px;"><img src="img/apps/{0}.png" alt="{1}" loading="lazy" class="card-img-top"><div class="card-body"><h6><a href="#" class="text-decoration-none">{2}</a></h6><p class="card-text">{3}<a tabindex="0" data-bs-trigger="focus" data-bs-html="true" data-bs-placement="top" data-bs-toggle="popover" data-bs-container="body" title="{4}" data-bs-content="{5}" role="button" class="popMore btn btn-warning btn-circle text-white"><i class="fas fa-ellipsis-h"></i></a></p></div></div>`;

    const galleryTitle = 'Federico Navarrete<span class="title-divider"> — </span>';
    const https = 'https://';

    const galleryFooter = `Some icons were created by <a href="${https}www.flaticon.com/authors/freepik" title="Freepik" target="_blank" rel="noreferrer">Freepik</a> - <a href="${https}www.flaticon.com/" title="Flaticon" target="_blank" rel="noreferrer">www.flaticon.com</a>. &copy; <a class="text-warning" href="${https}federiconavarrete.com" target="_blank">Federico Navarrete</a> &amp; <a class="text-warning" href="${https}supernovaic.com" target="_blank">Supernova IC</a> {0}.`;

    const iconSpan = "<span class='oneLineIcon' style='width: auto;' {0}>{1}</span>";

    document.getElementById('galleryApps').innerHTML += createTabs() + createPanes();

    let cYear = new Date().getFullYear();

    cYear === 2019 ? `${cYear}` : `2019 - ${cYear}`;

    document.getElementById('galleryFooter').innerHTML += galleryFooter.format(cYear);

    let androidSupportedTechs = [];
    let w11SupportedTechs = [];
    let appleSupportedTechs = [];
    let webSupportedTechs = [];
    let libsSupportedTechs = [];

    let unsupportedTechs = [];

    let customIconsArray = [];
    const techsByContainer = {
        techsPlayStore: androidSupportedTechs,
        techsMSStore: w11SupportedTechs,
        techsAppleStore: appleSupportedTechs,
        techsWebStore: webSupportedTechs,
        techsLibsStore: libsSupportedTechs,
        techsOldStore: unsupportedTechs
    };
    const routes = buildRoutes();
    const appBuckets = [];
    const appBucketsByControl = {};
    const activeSectionControls = {};

    if (!new URLSearchParams(window.location.search).get('isIframe')) {
        const h = document.getElementById('header');
        h.style.display = "block";
        h.classList.add("pt-4");

        [...document.getElementsByClassName('.gallery-block')].forEach((element) => {
            element.style.paddingTop = '60px';
        });
    }

    for (let item in apps)
        addAppToBucket(apps[item]);

    for (let bucket in appBuckets) {
        ensureControl(appBuckets[bucket]);
        setApps(appBuckets[bucket].apps.sort(sortByProperty('order')), appBuckets[bucket].control, appBuckets[bucket].techsUsed, customIconsArray);
    }
    hideEmptyControls(getRouteControls());
    cleanupSectionControls();

    let galleryTotal = 0;
    document.querySelectorAll('#galleryApps .gallery-count[data-count-for]').forEach(badge => {
        const container = document.getElementById(badge.dataset.countFor);
        const count = container?.querySelectorAll('.card').length ?? 0;
        badge.textContent = count;
        if (container?.classList.contains('tab-pane'))
            galleryTotal += count;
    });
    document.getElementById('galleryTitle').innerHTML = `${galleryTitle}<span class="title-projects">Projects Gallery <span class="gallery-count">${galleryTotal}</span></span>`;

    setTechUsed(androidSupportedTechs, "techsPlayStore", customIconsArray);
    setTechUsed(w11SupportedTechs, "techsMSStore", customIconsArray);
    setTechUsed(appleSupportedTechs, "techsAppleStore", customIconsArray);
    setTechUsed(webSupportedTechs, "techsWebStore", customIconsArray);
    setTechUsed(unsupportedTechs, "techsOldStore", customIconsArray);
    setTechUsed(libsSupportedTechs, "techsLibsStore", customIconsArray);

    setupGalleryTabs();
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'))
    tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl)
    });

    function tintIcons(container) {
        if (!container || !CSS.supports('mask-image', 'url("")')) return;
        container.querySelectorAll('img.icons').forEach(image => {
            const icon = document.createElement('span');
            icon.className = 'tinted-icon';
            icon.style.maskImage = `url("${image.src}")`;
            image.replaceWith(icon);
        });
    }

    tintIcons(document.getElementById('galleryApps'));
    const popoverTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="popover"]'))
    popoverTriggerList.map(function (popoverTriggerEl) {
        // Bootstrap creates fresh, sanitized markup each time the popover opens.
        popoverTriggerEl.addEventListener('inserted.bs.popover', () => {
            tintIcons(document.getElementById(popoverTriggerEl.getAttribute('aria-describedby')));
        });
        return new bootstrap.Popover(popoverTriggerEl)
    });

    function setTechUsed(techs, container, customIcons) {
        const result = {}

        for (let i = 0; i < techs.length; i++) result[techs[i]] = (result[techs[i]] || 0) + 1;

        let sortable = [];

        for (let item in result) sortable.push([item, result[item]]);

        sortable.sort(function (a, b) {
            return b[1] - a[1];
        });

        let conclusions = "";

        for (const [id, count] of sortable) {
            const tech = id.includes("id_") ? customIcons.filter(x => x.id === id) : id;
            conclusions += getTechPrint(tech, `×${count}`);
        }

        const section = document.getElementById(container);
        section.innerHTML += `<div class="tech-grid">${conclusions}</div>`;
        section.querySelector('.gallery-count').textContent = sortable.length;
    }

    function getTechPrint(tech, extra, noSpaces = -1) {
        let totalSpaces = "";
        for (let i = 0; i <= noSpaces; i++)
            totalSpaces += "&nbsp;";

        if (!Array.isArray(tech))
            return `${iconSpan.format("", `<i class="${tech}"></i>${extra}`)}${totalSpaces}`;
        else {
            if (!tech[0] || (tech[0].type === "img" && !tech[0].icon)) return "";
            let tooltip = '';
            if (tech[0].tooltip)
                tooltip = `data-bs-toggle="tooltip" title="${tech[0].tooltip}"`;

            switch (tech[0].type) {
                case "text":
                    if (!tech[0].text) return "";
                    return `${iconSpan.format(tooltip, `<span class='storeIcon'>${tech[0].text}</span>${extra}`)}${totalSpaces}`;
                case "mix-left-icon":
                    return `${iconSpan.format(tooltip, `<i class="${tech[0].icon}"></i><span class='storeIcon'>${tech[0].text}</span>${extra}`)}${totalSpaces}`;
                case "mix-right-icon":
                    return `${iconSpan.format(tooltip, `<span class='storeIcon'>${tech[0].text}</span><i class="${tech[0].icon}"></i>${extra}`)}${totalSpaces}`;
                case "mix-left-img":
                    return `${iconSpan.format(tooltip, `<img class='icons' src='img/icons/${tech[0].icon}' alt='icon' /><span class='storeIcon'>${tech[0].text}</span>${extra}`)}${totalSpaces}`;
                case "mix-right-img":
                    return `${iconSpan.format(tooltip, `<span class='storeIcon'>${tech[0].text}</span><img class='icons' src='img/icons/${tech[0].icon}' alt='icon' />${extra}`)}${totalSpaces}`;
                case "img":
                    return `${iconSpan.format(tooltip, `<img class='icons' src='img/icons/${tech[0].icon}' alt='icon' />${extra}`)}${totalSpaces}`;
                case "icon":
                    return `${iconSpan.format(tooltip, `<i class="${tech[0].icon}"></i>${extra}`)}${totalSpaces}`;
                default:
                    return "";
            }
        }
    }

    function setApps(appCollection, control, techs, customIcons) {
        for (let item in appCollection) {
            let content = '';
            if (appCollection[item].storeLink !== '')
                content += `<a href="${https}${appCollection[item].storeLink}" class="btn btn-info btn-circle text-white" target="_blank"><i class="fas fa-download"></i></a>`;
            if (appCollection[item].link !== '' && appCollection[item].isSupported)
                content += `<a href="${https}${appCollection[item].link}" class="btn btn-success btn-circle text-white" target="_blank"><i class="fas fa-globe"></i></a>`;
            else if (appCollection[item].secondaryLink !== undefined && !appCollection[item].isSupported)
                if (appCollection[item].secondaryLink !== '')
                    content += `<a href="${https}${appCollection[item].secondaryLink}" class="btn btn-secondary btn-circle text-white" target="_blank"><i class="fas fa-globe"></i></a>`;
            if (appCollection[item].preview !== '')
                content += `<a href="${https}${appCollection[item].preview}" class="btn btn-danger btn-circle text-white" target="_blank"><i class="fas fa-images"></i></a>`;

            let years = appCollection[item].yearStart;

            if (appCollection[item].yearStart !== appCollection[item].yearEnd) {
                years += appCollection[item].yearEnd !== null ? ` - ${appCollection[item].yearEnd}` : " - now";
            }

            let tooltip = `${years}<br><br>${appCollection[item].description}`;

            let technologies = '';
            for (let technology in appCollection[item].technologies) {
                if (!Array.isArray(appCollection[item].technologies[technology])) {
                    technologies += getTechPrint(appCollection[item].technologies[technology], '', 1);
                    addTech(techs, appCollection[item].technologies[technology]);
                }
                else {
                    technologies += getTechPrint(appCollection[item].technologies[technology], '', 1);
                    addTech(techs, appCollection[item].technologies[technology][0].id);

                    if (customIcons !== undefined)
                        if (_.findWhere(customIcons, appCollection[item].technologies[technology][0]) == null)
                            customIcons.push(appCollection[item].technologies[technology][0]);
                }
            }

            tooltip += `<br><br><b>Technologies:<b><br><br><div class='iconsDiv'>${technologies.replaceAll('"', "'")}</div>`;

            document.getElementById(`${control}`).innerHTML += cardTemplate.format(appCollection[item].logo, appCollection[item].app, appCollection[item].app, content, appCollection[item].app, tooltip);
        }
    }

    function ensureControl(group) {
        let control = document.getElementById(group.control);
        ensureSectionControl(group);

        if (control !== null)
            return;

        if (group.apps.length === 0 || group.title === undefined)
            return;

        let html = `<div class="row row-container full-width"><h4 class="text-center full-width mt-3">${group.title}</h4></div><div id="${group.control}" class="row row-container justify-content-center"></div>`;
        let targetControl = document.getElementById(group.beforeControl);
        let techsContainer = document.getElementById('techsOldStore');

        if (targetControl !== null && targetControl.previousElementSibling !== null)
            targetControl.previousElementSibling.insertAdjacentHTML('beforebegin', html);
        else if (techsContainer !== null)
            techsContainer.insertAdjacentHTML('beforebegin', html);
    }

    function ensureSectionControl(group) {
        if (group.sectionControl === undefined || group.apps.length === 0)
            return;

        activeSectionControls[group.sectionControl] = true;
        let sectionControl = document.getElementById(group.sectionControl);
        if (sectionControl === null)
            return;

        sectionControl.style.display = 'none';
    }

    function hideEmptyControls(groups) {
        for (let group in groups) {
            let control = document.getElementById(groups[group].control);
            if (control === null || control.children.length > 0)
                continue;

            control.style.display = 'none';

            let heading = control.previousElementSibling;
            if (heading !== null && heading.classList.contains('row-container'))
                heading.style.display = 'none';
        }
    }

    function cleanupSectionControls() {
        cleanupSectionControl('unsupportedAndroid');
    }

    function buildRoutes() {
        const generatedRoutes = {};

        panesOptions.forEach(pane => {
            const techsUsed = techsByContainer[pane.techsInvolvedId] || unsupportedTechs;
            pane.divs.forEach(div => {
                div.stores.forEach(store => {
                    const route = { control: store.id, techsUsed };
                    generatedRoutes[store.id] = store.id.startsWith('unsupported')
                        ? { unsupported: route }
                        : { supported: route };
                });
            });
        });

        Object.assign(generatedRoutes, {
            android: {
                supported: generatedRoutes.playStore?.supported,
                unsupported: generatedRoutes.unsupportedAndroidPlayStore?.unsupported
            },
            android_amazon: {
                supported: generatedRoutes.amazonStore?.supported
            },
            android_huawei: {
                supported: generatedRoutes.huaweiStore?.supported,
                unsupported: generatedRoutes.unsupportedAndroidHuawei?.unsupported
            },
            android_samsung: {
                supported: generatedRoutes.samsungStore?.supported,
                unsupported: generatedRoutes.unsupportedAndroidSamsung?.unsupported
            },
            windows11: {
                supported: generatedRoutes.msStore?.supported
            },
            web: {
                supported: generatedRoutes.webStore?.supported,
                unsupported: generatedRoutes.unsupportedWeb?.unsupported
            },
            github: {
                supported: generatedRoutes.githubStore?.supported
            },
            android_github: {
                supported: generatedRoutes.androidGithubStore?.supported
            },
            windows11_github: {
                supported: generatedRoutes.windowsGithubStore?.supported
            },
            nuget: {
                supported: generatedRoutes.nugetsStore?.supported,
                unsupported: generatedRoutes.unsupportedNuget?.unsupported
            },
            js_lib: {
                supported: generatedRoutes.jsLibStore?.supported,
                unsupported: generatedRoutes.unsupportedGithubLibStore?.unsupported
            },
            out_lib: {
                supported: generatedRoutes.outLibStore?.supported,
                unsupported: generatedRoutes.unsupportedOutLibStore?.unsupported
            },
            windows8: {
                unsupported: generatedRoutes.unsupportedWindows8?.unsupported
            },
            windows10: {
                unsupported: generatedRoutes.unsupportedWindows10?.unsupported
            },
            windows10Mobile: {
                unsupported: generatedRoutes.unsupportedWindows10Mobile?.unsupported
            },
            windowsPhone: {
                unsupported: generatedRoutes.unsupportedWindowsPhone?.unsupported
            },
            windowsXP: {
                unsupported: generatedRoutes.unsupportedVB?.unsupported
            },
            xamarin_forms: {
                unsupported: generatedRoutes.unsupportedXamarinForms?.unsupported
            },
            uwp_lib: {
                unsupported: generatedRoutes.unsupportedGithubLibStore?.unsupported
            }
        });

        return generatedRoutes;
    }

    function cleanupSectionControl(controlId) {
        let control = document.getElementById(controlId);
        if (control === null)
            return;

        control.style.display = 'none';
        if (activeSectionControls[controlId])
            return;

        let heading = control.previousElementSibling;
        if (heading !== null && heading.classList.contains('row-container'))
            heading.style.display = 'none';
    }

    function getRouteControls() {
        let controls = [];
        let controlsById = {};

        for (let route in routes) {
            addRouteControl(controls, controlsById, routes[route].supported);
            addRouteControl(controls, controlsById, routes[route].unsupported);
        }

        return controls;
    }

    function addRouteControl(controls, controlsById, route) {
        if (route === undefined || controlsById[route.control] !== undefined)
            return;

        controlsById[route.control] = true;
        controls.push(route);
    }

    function addTech(techs, tech) {
        if (techs !== undefined)
            techs.push((!Array.isArray(techs)) ? tech.replaceAll(" ", "_").replaceAll("-", "__") : tech);
    }

    function addAppToBucket(item) {
        for (let edition in item.edition) {
            let route = getEditionRoute(item.edition[edition]);
            if (route !== undefined)
                getBucket(route).apps.push(createElem(item, item.edition[edition]));
        }
    }

    function getEditionRoute(edition) {
        let route = routes[edition.mainTech];
        if (route === undefined)
            return undefined;

        return edition.isSupported ? route.supported : route.unsupported;
    }

    function getBucket(route) {
        let bucket = appBucketsByControl[route.control];
        if (bucket === undefined) {
            bucket = Object.assign({ apps: [] }, route);
            appBucketsByControl[route.control] = bucket;
            appBuckets.push(bucket);
        }

        return bucket;
    }

    function createElem(item, edition) {
        return {
            app: item.app,
            link: edition.link || item.link,
            description: item.description,
            logo: item.logo,
            preview: edition.preview,
            storeLink: edition.storeLink,
            technologies: edition.technologies,
            yearStart: edition.yearStart,
            yearEnd: edition.yearEnd,
            technologies: edition.technologies,
            isSupported: edition.isSupported,
            secondaryLink: edition.link,
            order: edition.order
        };
    }
}

function gAnalytics() {
    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    gtag('js', new Date());

    gtag('config', 'G-WQKJ9Y00XJ');
}

function googleTranslateElementInit() {
    new google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'es,nl,de,fr,it,en,pt', autoDisplay: false, layout: google.translate.TranslateElement.InlineLayout.SIMPLE }, 'google_translate_element');
}

gAnalytics();
googleTranslateElementInit();
