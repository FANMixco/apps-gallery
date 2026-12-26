/*This code is Federico Navarrete's property and for any commercial use he must be contacted. Also, this part of code cannot be removed.*/

let technologiesById, apps, panesOptions, tabsOptions;

window.addEventListener('DOMContentLoaded', () => {
    fetchData('js/i18n/en-us/apps.min.json?v=behance-2')
        .then(data => {
            technologiesById = new Map(data.technologies.map(tech => [tech.id, tech]));
            apps = data.apps;
            panesOptions = data.panesOptions;
            tabsOptions = data.tabsOptions;
            load();
        }).catch((e) => { console.error(e); });
});

function setupGalleryTabs() {
    const tabs = document.querySelector('#galleryApps .nav-tabs');
    // Use rendered cards so empty stores and technology summaries don't count.
    for (const link of tabs.querySelectorAll('.nav-link')) {
        const pane = document.getElementById(link.hash.slice(1));
        if (!pane?.querySelector('.card')) link.closest('.nav-item').remove();
    }

    const selected = tabs.querySelector('.nav-link.active') || tabs.querySelector('.nav-link');
    for (const pane of document.querySelectorAll('#galleryApps .tab-pane')) {
        pane.classList.toggle('active', selected?.hash === '#' + pane.id);
    }
    if (!selected) {
        tabs.remove();
        return;
    }
    for (const link of tabs.querySelectorAll('.nav-link')) {
        link.classList.toggle('active', link === selected);
        link.setAttribute('aria-selected', String(link === selected));
    }

    const picker = document.getElementById('platformSelect');
    const links = Array.from(tabs.querySelectorAll('.nav-link'));
    for (const link of links) {
        const label = link.textContent.trim().replace(/\s+(\d+)$/, ' ($1)');
        picker.add(new Option(label, link.hash, false, link === selected));
    }
    const allPlatforms = new Option('All platforms', '');
    allPlatforms.disabled = true;
    picker.add(allPlatforms);
    picker.addEventListener('change', () => {
        const search = document.getElementById('gallerySearch');
        if (search.value) {
            search.value = '';
            search.dispatchEvent(new Event('input'));
        }
        bootstrap.Tab.getOrCreateInstance(links[picker.selectedIndex]).show();
        const content = document.querySelector('#galleryApps .tab-content');
        const toolbar = document.getElementById('galleryTools');
        if (content.getBoundingClientRect().top < toolbar.offsetHeight)
            window.scrollBy(0, content.getBoundingClientRect().top - toolbar.offsetHeight);
    });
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
    tabs.addEventListener('shown.bs.tab', event => {
        picker.value = event.target.hash;
        revealTab();
        if (getComputedStyle(tabs).position === 'sticky') {
            const pane = document.querySelector('#galleryApps .tab-content');
            if (pane.getBoundingClientRect().top < tabs.offsetHeight)
                window.scrollBy(0, pane.getBoundingClientRect().top - tabs.offsetHeight);
        }
    });
    window.addEventListener('resize', fitTabs);
    if (window.ResizeObserver) new ResizeObserver(fitTabs).observe(tabs);
    document.fonts.ready.then(fitTabs);
    fitTabs();
}

function load() {
    const editions = [];
    const cardTemplate = `<div class="card border-0 transform-on-hover px-0" data-edition="{0}">
        <img src="img/apps/{1}.png" alt="" loading="lazy" class="card-img-top">
        <div class="card-body">
            <h6><button type="button" class="app-name">{2}</button></h6>
            <p class="card-text">{3}<button type="button" class="popMore btn btn-warning btn-circle text-white"><i class="fas fa-ellipsis-h"></i></button></p>
        </div></div>`;

    const galleryTitle = 'Federico Navarrete<span class="title-divider"> — </span>';
    const https = 'https://';

    const galleryFooter = `Some icons were created by <a href="${https}www.flaticon.com/authors/freepik" title="Freepik" target="_blank" rel="noreferrer">Freepik</a> - <a href="${https}www.flaticon.com/" title="Flaticon" target="_blank" rel="noreferrer">www.flaticon.com</a>. &copy; <a class="text-warning" href="${https}federiconavarrete.com" target="_blank">Federico Navarrete</a> &amp; <a class="text-warning" href="${https}supernovaic.com" target="_blank">Supernova IC</a> {0}.`;

    const iconSpan = "<span class='oneLineIcon' style='width: auto;' {0}>{1}</span>";

    document.getElementById('galleryApps').innerHTML += createTabs() + createPanes();

    let cYear = new Date().getFullYear();

    cYear === 2019 ? `${cYear}` : `2019 - ${cYear}`;

    document.getElementById('galleryFooter').innerHTML += galleryFooter.format(cYear);

    const techsByContainer = new Map();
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
        setApps(appBuckets[bucket].apps.sort(sortByProperty('order')), appBuckets[bucket].control, appBuckets[bucket].techsUsed);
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

    for (const [container, techs] of techsByContainer)
        setTechUsed(techs, container);

    setupGalleryTabs();
    function tintIcons(container) {
        if (!container || !CSS.supports('mask-image', 'url("")')) return;
        container.querySelectorAll('img.icons').forEach(image => {
            const icon = document.createElement('span');
            icon.className = 'tinted-icon';
            icon.style.maskImage = `url("${image.src}")`;
            image.replaceWith(icon);
        });
    }

    const gallery = document.getElementById('galleryApps');
    const sheet = document.getElementById('appDetails');
    const mobile = matchMedia('(max-width: 767.98px), (pointer: coarse), (max-height: 500px), (horizontal-viewport-segments: 2)');
    tintIcons(gallery);

    function techName(tech) {
        const label = tech.tooltip || tech.text || tech.icon || tech.id;
        return label.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
    }

    gallery.querySelectorAll('.tech-grid button').forEach(icon => {
        const name = icon.querySelector('.oneLineIcon').title;
        icon.querySelector('.oneLineIcon').removeAttribute('title');
        const count = icon.querySelector('.uses').textContent.slice(1);
        icon.setAttribute('aria-label', name + ', ' + count + (count === '1' ? ' use' : ' uses'));
        icon.title = name;
        const tip = new bootstrap.Tooltip(icon, { trigger: 'manual' });
        icon.addEventListener('click', () => {
            icon.focus({ preventScroll: true });
            tip.show();
        });
        icon.addEventListener('blur', () => tip.hide());
        icon.addEventListener('keydown', event => { if (event.key === 'Escape') tip.hide(); });
        icon.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') tip.show(); });
        icon.addEventListener('pointerleave', () => tip.hide());
    });

    function detailLink(url, label, className) {
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = className;
        link.textContent = label;
        return link;
    }

    function detailLinks(edition) {
        const links = document.createElement('div');
        links.className = 'detail-links';
        if (edition.repository)
            links.append(detailLink(https + edition.repository, 'Repository', 'repository-link'));
        if (edition.license || edition.licenseUrl) {
            const row = document.createElement('div');
            row.className = 'license-info';
            row.title = 'License';
            if (/^https?:\/\//i.test(edition.licenseUrl))
                row.append(detailLink(edition.licenseUrl, edition.license || 'License terms', 'license-link'));
            else row.append(edition.license);
            links.append(row);
        }
        return links;
    }

    function showSheet(edition) {
        document.getElementById('detailTitle').textContent = edition.app;
        const body = document.getElementById('detailBody');
        body.replaceChildren();
        function add(tag, text) {
            const node = document.createElement(tag);
            node.textContent = text;
            body.append(node);
        }
        add('p', edition.years);
        add('p', edition.description);
        if (edition.count) add('p', 'Downloads: ' + edition.count);
        body.append(detailLinks(edition));
        if (edition.technologies.length) {
            add('h3', 'Technologies');
            for (const id of edition.technologies) add('span', techName(technologiesById.get(id)));
        }
        sheet.showModal();
        body.scrollTop = 0;
    }

    async function dismissSheet(event) {
        event.preventDefault();
        if (sheet.classList.contains('closing')) return;
        sheet.classList.add('closing');
        const animations = sheet.getAnimations();
        await Promise.allSettled(animations.map(animation => animation.finished));
        sheet.close();
        sheet.classList.remove('closing');
    }

    sheet.addEventListener('submit', dismissSheet);
    sheet.addEventListener('cancel', dismissSheet);
    sheet.addEventListener('click', event => {
        if (event.target !== sheet) return;
        const bounds = sheet.getBoundingClientRect();
        if (event.clientY < bounds.top || event.clientX < bounds.left || event.clientX > bounds.right)
            dismissSheet(event);
    });
    let popover;
    let popoverButton;
    function activeLinks() {
        const id = popoverButton?.getAttribute('aria-describedby');
        return Array.from(document.getElementById(id)?.querySelectorAll('.detail-links a') || []);
    }
    function closePopover() {
        popover?.dispose();
        popover = null;
        popoverButton = null;
    }
    mobile.addEventListener('change', closePopover);
    gallery.addEventListener('click', event => {
        const button = event.target.closest('.app-name, .popMore');
        if (!button) return;
        const edition = editions[button.closest('.card').dataset.edition];
        if (mobile.matches) {
            const rect = button.getBoundingClientRect();
            sheet.classList.toggle('right-panel', rect.left + rect.width / 2 > innerWidth / 2);
            return showSheet(edition);
        }
        if (popover) return closePopover();
        button.focus({ preventScroll: true });
        popoverButton = button;
        popover = new bootstrap.Popover(button, {
            title: edition.app, content: edition.tooltip, html: true,
            trigger: 'manual', placement: 'top', container: 'body'
        });
        popover.show();
        tintIcons(document.getElementById(button.getAttribute('aria-describedby')));
    });
    document.addEventListener('focusout', event => {
        if (!popover) return;
        if (event.relatedTarget === popoverButton || activeLinks().includes(event.relatedTarget)) return;
        closePopover();
    });
    document.addEventListener('keydown', event => {
        if (!popover) return;
        if (event.key === 'Escape') {
            popoverButton.focus({ preventScroll: true });
            closePopover();
        } else if (event.key === 'Tab') {
            const targets = [popoverButton, ...activeLinks()];
            const index = targets.indexOf(event.target);
            const next = targets[index + (event.shiftKey ? -1 : 1)];
            if (next) {
                event.preventDefault();
                next.focus({ preventScroll: true });
            } else if (index > 0) popoverButton.focus({ preventScroll: true });
        }
    });

    const search = document.getElementById('gallerySearch');
    const results = document.getElementById('galleryResults');
    const tabs = gallery.querySelector('.nav-tabs');
    const panes = gallery.querySelector('.tab-content');
    const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const entries = Array.from(panes.querySelectorAll('.card'), card => {
        const edition = editions[card.dataset.edition];
        const platform = tabsOptions.find(tab => tab.id === card.closest('.tab-pane').id)?.name;
        const names = edition.technologies.map(id => techName(technologiesById.get(id)));
        return { card, platform, text: normalize([edition.app, ...names].join(' ')) };
    });
    search.addEventListener('input', () => {
        const query = normalize(search.value.trim());
        tabs.hidden = panes.hidden = Boolean(query);
        const picker = document.getElementById('platformSelect');
        picker.value = query ? '' : tabs.querySelector('.active')?.hash;
        results.hidden = !query;
        results.replaceChildren();
        const status = document.getElementById('searchCount');
        status.textContent = '';
        if (!query) {
            window.dispatchEvent(new Event('resize'));
            return;
        }
        const terms = query.split(/\s+/);
        for (const { card, platform, text } of entries) {
            if (!terms.every(term => text.includes(term))) continue;
            const copy = card.cloneNode(true);
            const label = document.createElement('small');
            label.textContent = platform;
            copy.querySelector('.card-body').prepend(label);
            results.append(copy);
        }
        const count = results.childElementCount;
        status.textContent = count ? count + (count === 1 ? ' edition' : ' editions') : 'No matching apps';
    });
    const top = document.getElementById('backTop');
    const updateTop = () => { top.hidden = scrollY < innerHeight; };
    window.addEventListener('scroll', updateTop, { passive: true });
    updateTop();
    top.addEventListener('click', () => {
        window.scrollTo(0, 0);
        if (!mobile.matches) search.focus({ preventScroll: true });
    });

    function setTechUsed(techs, container) {
        const result = Object.create(null)

        for (let i = 0; i < techs.length; i++) result[techs[i]] = (result[techs[i]] || 0) + 1;

        let sortable = [];

        for (let item in result) sortable.push([item, result[item]]);

        sortable.sort(function (a, b) {
            return b[1] - a[1];
        });

        let conclusions = "";

        for (const [id, count] of sortable) {
            const tech = technologiesById.get(id);
            conclusions += `<button type="button">${getTechPrint(tech, "")}<span class="uses">×${count}</span></button>`;
        }

        const section = document.getElementById(container);
        if (!section) return;
        section.innerHTML += `<div class="tech-grid">${conclusions}</div>`;
        section.querySelector('.gallery-count').textContent = sortable.length;
    }

    function getTechPrint(tech, extra, noSpaces = -1) {
        let totalSpaces = "";
        for (let i = 0; i <= noSpaces; i++)
            totalSpaces += "&nbsp;";

        if (!tech) return "";
        let tooltip = "";
        if (techName(tech))
            tooltip = `data-bs-toggle="tooltip" title="${techName(tech)}"`;

        switch (tech.type) {
            case "text":
                if (!tech.text) return "";
                return `${iconSpan.format(tooltip, `<span class='storeIcon'>${tech.text}</span>${extra}`)}${totalSpaces}`;
            case "mix-left-icon":
                return `${iconSpan.format(tooltip, `<i class="${tech.icon}"></i><span class='storeIcon'>${tech.text}</span>${extra}`)}${totalSpaces}`;
            case "mix-right-icon":
                return `${iconSpan.format(tooltip, `<span class='storeIcon'>${tech.text}</span><i class="${tech.icon}"></i>${extra}`)}${totalSpaces}`;
            case "mix-left-img":
                return `${iconSpan.format(tooltip, `<img class='icons' src='img/icons/${tech.icon}' alt='icon' /><span class='storeIcon'>${tech.text}</span>${extra}`)}${totalSpaces}`;
            case "mix-right-img":
                return `${iconSpan.format(tooltip, `<span class='storeIcon'>${tech.text}</span><img class='icons' src='img/icons/${tech.icon}' alt='icon' />${extra}`)}${totalSpaces}`;
            case "img":
                return `${iconSpan.format(tooltip, `<img class='icons' src='img/icons/${tech.icon}' alt='icon' />${extra}`)}${totalSpaces}`;
            case "icon":
                return `${iconSpan.format(tooltip, `<i class="${tech.icon}"></i>${extra}`)}${totalSpaces}`;
            default:
                return "";
        }
    }

    function setApps(appCollection, control, techs) {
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
            const downloads = appCollection[item].downloads;
            const count = typeof downloads === 'string' ? downloads.trim()
                : Number.isSafeInteger(downloads) && downloads >= 0 ? downloads.toLocaleString('en-US') : '';
            if (count) {

                const text = count.replace(/[&<>"'$]/g, char => `&#${char.charCodeAt(0)};`);
                tooltip += `<br><br><b>Downloads:</b> ${text}`;
            }

            const links = detailLinks(appCollection[item]);
            if (links.childElementCount) tooltip += links.outerHTML;

            let technologies = '';
            for (const id of appCollection[item].technologies) {
                technologies += getTechPrint(technologiesById.get(id), '', 1);
                addTech(techs, id);
            }
            tooltip += `<div class="tech-heading"><b>Technologies:</b></div><div class='iconsDiv'>${technologies.replaceAll('"', "'")}</div>`;

            const edition = appCollection[item];
            const index = editions.push({ ...edition, years, count, tooltip }) - 1;
            const container = document.getElementById(control);
            container.insertAdjacentHTML('beforeend', cardTemplate.format(index, edition.logo, edition.app, content));
            const card = container.lastElementChild;
            const actions = { 'fa-download': 'Download', 'fa-globe': 'Visit website for', 'fa-images': 'Preview', 'fa-ellipsis-h': 'Details for' };
            for (const action of card.querySelectorAll('.btn-circle')) {
                const type = action.firstElementChild.classList[1];
                action.setAttribute('aria-label', actions[type] + ' ' + edition.app);
            }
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
            const techsUsed = [];
            if (pane.techsInvolvedId) techsByContainer.set(pane.techsInvolvedId, techsUsed);
            pane.divs.forEach(div => {
                div.stores.forEach(store => {
                    const route = { control: store.id, techsUsed };
                    generatedRoutes[store.id] = store.id.startsWith('unsupported')
                        ? { unsupported: route }
                        : { supported: route };
                });
            });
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
        let route = routes[galleryStore(edition)];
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
            preview: previewLink(edition.preview),
            storeLink: edition.storeLink,
            yearStart: edition.yearStart,
            yearEnd: edition.yearEnd,
            technologies: edition.technologies,
            isSupported: edition.isSupported,
            secondaryLink: edition.link,
            downloads: edition.downloads,
            repository: edition.repository,
            license: edition.license,
            licenseUrl: licenseLink(edition.repository, edition.licenseUrl),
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
if (window.google?.translate?.TranslateElement) googleTranslateElementInit();
