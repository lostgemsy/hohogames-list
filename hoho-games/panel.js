document.addEventListener("DOMContentLoaded", function () {

    /* =========================================================
       DEFAULTS & CONSTANTS
       ========================================================= */

    const DEFAULT_IGNORE_DOMAINS = [
        "google-analytics.com", "googletagmanager.com", "doubleclick.net",
        "googlesyndication.com", "adservice.google.com", "facebook.net",
        "connect.facebook.net", "hotjar.com", "sentry.io",
        "cloudflareinsights.com", "cdn.segment.com", "scorecardresearch.com",
        "quantserve.com", "clarity.ms", "amazon-adsystem.com",
        "bam.nr-data.net", "newrelic.com"
    ];

    const DEFAULT_SETTINGS = {
        smartScan: true,
        engines: {
            unity: true,
            godot: true,
            construct: true,
            gamemaker: true,
            defold: true,
            phaser: true,
            cocos: true,
            playcanvas: true,
            rpgmaker: true,
            renpy: true,
            scratch: true,
            flash: true,
            twine: true,
            generic: true
        },
        sdks: {
            yandex: true,
            crazygames: true,
            poki: true,
            gamedistribution: true,
            gamemonetize: true,
            y8: true
        },
        customPatterns: "",
        customSdkPatterns: "",
        ignoreDomains: DEFAULT_IGNORE_DOMAINS.join("\n"),
        onlyGet: true,
        onlySuccess: true,
        autoClearOnNavigate: true,
        includeCore: true,
        folderMode: "smart", // smart | flat | full
        addHtmlExt: false,
        beautify: false,
        minSizeKB: 0,
        maxFiles: 0,
        theme: "noir",
        retryAttempts: 1,
        concurrency: 6,
        multiGameDetect: true,
        zipCompression: "auto" // auto | deflate | store
    };

    // Already-compressed / binary extensions that gain nothing from being
    // deflated again — storing them as-is makes zipping noticeably faster
    // ("better zipper") without changing the resulting file size much.
    const PRECOMPRESSED_EXTENSIONS = [
        "wasm", "data", "br", "gz", "unityweb", "pck", "zip", "7z", "rar",
        "png", "jpg", "jpeg", "webp", "gif", "mp3", "ogg", "oga", "wav",
        "mp4", "webm", "m4a", "woff", "woff2", "ttf", "otf"
    ];

    const FALLBACK_TEXT_EXTENSIONS = [
        "html", "htm", "xhtml", "css", "scss", "sass", "less", "js", "mjs",
        "cjs", "ts", "jsx", "tsx", "json", "xml", "txt", "md", "svg",
        "webmanifest", "map", "csv", "yml", "yaml", "glsl", "vert", "frag"
    ];

    // Engine detection rules. Each rule can match on filename/path patterns
    // and/or a mimeType test. Rules run in order; first match wins.
    const ENGINE_RULES = [
        {
            id: "unity",
            label: "Unity WebGL",
            patterns: [
                /\.data(\.unityweb)?(\.(gz|br))?(\?.*)?$/i,
                /\.wasm(\.unityweb)?(\.(gz|br))?(\?.*)?$/i,
                /\.framework\.js(\.(gz|br))?(\?.*)?$/i,
                /\.loader\.js(\?.*)?$/i,
                /unityloader\.js/i,
                /\.unity3d(\?.*)?$/i,
                /\.unityweb(\?.*)?$/i,
                /\.mem(\.(gz|br))?(\?.*)?$/i,
                /\/streamingassets\//i,
                /buildconfig\.json(\?.*)?$/i,
                /\.symbols\.json(\?.*)?$/i,
                /\/build\/[^/?]+\.(data|wasm|json)(\?.*)?$/i
            ]
        },
        {
            id: "godot",
            label: "Godot",
            patterns: [
                /\.pck(\.(gz|br))?(\?.*)?$/i,
                /godot[^/]*\.(wasm|js)(\?.*)?$/i,
                /\.gdnative(\?.*)?$/i,
                /\.gdextension(\?.*)?$/i
            ]
        },
        {
            id: "construct",
            label: "Construct 2/3",
            patterns: [
                /c2runtime\.js(\?.*)?$/i,
                /c3runtime\.js(\?.*)?$/i,
                /\.c3p(\?.*)?$/i,
                /\.caproj(\?.*)?$/i,
                /offlinemanifest\.js(\?.*)?$/i
            ]
        },
        {
            id: "gamemaker",
            label: "GameMaker HTML5",
            patterns: [
                /\.yyz(\?.*)?$/i,
                /html5game\//i,
                /gamemaker[^/]*\.js(\?.*)?$/i
            ]
        },
        {
            id: "defold",
            label: "Defold",
            patterns: [
                /defold[^/]*\.(wasm|js)(\?.*)?$/i,
                /\.dmanifest(\?.*)?$/i
            ]
        },
        {
            id: "phaser",
            label: "Phaser / Generic Engine Assets",
            patterns: [
                /phaser(\.min)?\.js(\?.*)?$/i,
                /pixi(\.min)?\.js(\?.*)?$/i,
                /\/assets\/.*\.(atlas|tmx|tsx)(\?.*)?$/i,
                /spritesheet[^/]*\.(json|png)(\?.*)?$/i,
                /texturepacker/i
            ]
        },
        {
            id: "cocos",
            label: "Cocos2d-x / Cocos Creator",
            patterns: [
                /cocos2d[^/]*\.js(\?.*)?$/i,
                /cocos-?creator[^/]*\.js(\?.*)?$/i,
                /\/res\/import\/.*\.json(\?.*)?$/i,
                /project\.json(\?.*)?$/i,
                /\.ccon(\?.*)?$/i,
                /\.cconb(\?.*)?$/i
            ]
        },
        {
            id: "playcanvas",
            label: "PlayCanvas",
            patterns: [
                /playcanvas-?(stable|min)?\.js(\?.*)?$/i,
                /\.dae(\?.*)?$/i,
                /config\.json\?.*preload/i,
                /playcanvas\.min\.js/i
            ]
        },
        {
            id: "rpgmaker",
            label: "RPG Maker MV/MZ",
            patterns: [
                /\/www\/js\/rmmz_(core|managers|objects|scenes|sprites|windows)\.js(\?.*)?$/i,
                /\/www\/js\/rpg_(core|managers|objects|scenes|sprites|windows)\.js(\?.*)?$/i,
                /\/js\/plugins\.js(\?.*)?$/i,
                /\/data\/(actors|classes|items|map\d+|system)\.json(\?.*)?$/i
            ]
        },
        {
            id: "renpy",
            label: "Ren'Py Web",
            patterns: [
                /renpy\.js(\?.*)?$/i,
                /\.rpyc(\?.*)?$/i,
                /\/game\/.*\.rpa(\?.*)?$/i
            ]
        },
        {
            id: "scratch",
            label: "Scratch",
            patterns: [
                /\.sb3(\?.*)?$/i,
                /scratch-vm[^/]*\.js(\?.*)?$/i,
                /scratch-render[^/]*\.js(\?.*)?$/i
            ]
        },
        {
            id: "flash",
            label: "Flash / Ruffle",
            patterns: [
                /\.swf(\?.*)?$/i,
                /ruffle[^/]*\.js(\?.*)?$/i,
                /ruffle[^/]*\.wasm(\?.*)?$/i
            ]
        },
        {
            id: "twine",
            label: "Twine Story",
            patterns: [
                /harlowe[^/]*\.js(\?.*)?$/i,
                /sugarcube[^/]*\.js(\?.*)?$/i,
                /format\.js\?.*twine/i,
                /\btwine\b/i
            ]
        },
        {
            id: "generic",
            label: "Generic Binary / WASM",
            patterns: [
                /\.wasm(\?.*)?$/i
            ],
            mimeTest: (mime, size) => {
                if (mime === "application/wasm") return true;
                if (mime === "application/octet-stream" && size > 51200) return true;
                return false;
            }
        }
    ];

    // Platform SDKs — checked before engine rules so a matched file is
    // routed into its own Game/sdk/<id>/ folder instead of being mixed
    // into the engine folders or dropped as an unrelated third-party host.
    const SDK_RULES = [
        {
            id: "yandex",
            label: "Yandex Games SDK",
            patterns: [
                /yastatic\.net\/s3\/games-sdk/i,
                /games\.s3\.yandex\.net/i,
                /ysdk(\.min)?\.js/i,
                /yandexgamessdk/i,
                /sdk\.games\.yandex/i,
                /yandex\.ru\/games\//i
            ]
        },
        {
            id: "crazygames",
            label: "CrazyGames SDK",
            patterns: [/sdk\.crazygames\.com/i, /games-cdn\.crazygames\.com/i]
        },
        {
            id: "poki",
            label: "Poki SDK",
            patterns: [/poki-gdn\.com/i, /pokisdk/i, /poki\.com\/.*sdk/i]
        },
        {
            id: "gamedistribution",
            label: "GameDistribution SDK",
            patterns: [/gamedistribution\.com/i, /html5\.api\.gamedistribution\.com/i]
        },
        {
            id: "gamemonetize",
            label: "GameMonetize SDK",
            patterns: [/gamemonetize\.(com|co)/i]
        },
        {
            id: "y8",
            label: "Y8 SDK",
            patterns: [/cdn\.y8\.com/i, /y8\.com\/.*sdk/i]
        }
    ];

    /* =========================================================
       DOM REFERENCES
       ========================================================= */

    const fileListDiv = document.getElementById("fileList");
    const emptyState = document.getElementById("emptyState");
    const downloadBtn = document.getElementById("download");
    const refreshBtn = document.getElementById("refresh");
    const clearBtn = document.getElementById("clear");
    const selectAllBtn = document.getElementById("selectAll");
    const selectNoneBtn = document.getElementById("selectNone");
    const retryFailedBtn = document.getElementById("retryFailed");
    const downloadStatus = document.getElementById("downloadStatus");
    const progressTrack = document.getElementById("progressTrack");
    const progressBar = document.getElementById("progressBar");
    const detectedCountSpan = document.getElementById("detectedCount");
    const seenCountSpan = document.getElementById("seenCount");
    const versionSpan = document.getElementById("version");
    const githubBtn = document.getElementById("github");
    const websiteBtn = document.getElementById("website");
    const previewOverlay = document.getElementById("previewOverlay");
    const previewTitle = document.getElementById("previewTitle");
    const previewBody = document.getElementById("previewBody");
    const closePreviewBtn = document.getElementById("closePreview");
    const smartScanToggle = document.getElementById("smartScan");
    const themeToggle = document.getElementById("themeToggle");
    const themeLabel = document.getElementById("themeLabel");

    const settingsBtn = document.getElementById("settingsBtn");
    const closeSettingsBtn = document.getElementById("closeSettings");
    const settingsOverlay = document.getElementById("settingsOverlay");
    const saveSettingsBtn = document.getElementById("saveSettings");
    const resetSettingsBtn = document.getElementById("resetSettings");

    /* =========================================================
       STATE
       ========================================================= */

    let settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    let files = {};      // url -> record
    let errors = [];
    let textFileExtensions = FALLBACK_TEXT_EXTENSIONS.slice();

    function logError(message, error) {
        const time = new Date().toISOString();
        errors.push(`[${time}] ${message}\n${(error && error.stack) || error || "Unknown error"}\n`);
        console.error(message, error);
    }

    /* =========================================================
       SETTINGS PERSISTENCE
       ========================================================= */

    function loadSettings() {
        return new Promise((resolve) => {
            chrome.storage.local.get(["hohoSettings"], (result) => {
                if (result && result.hohoSettings) {
                    settings = Object.assign({}, DEFAULT_SETTINGS, result.hohoSettings);
                    settings.engines = Object.assign({}, DEFAULT_SETTINGS.engines, result.hohoSettings.engines || {});
                    settings.sdks = Object.assign({}, DEFAULT_SETTINGS.sdks, result.hohoSettings.sdks || {});
                    if (settings.folderMode === "byType") settings.folderMode = "smart"; // migrate old default
                }
                resolve();
            });
        });
    }

    function saveSettings() {
        chrome.storage.local.set({ hohoSettings: settings });
    }

    function applySettingsToForm() {
        Object.keys(settings.engines).forEach((id) => {
            const el = document.getElementById(`eng-${id}`);
            if (el) el.checked = !!settings.engines[id];
        });
        Object.keys(settings.sdks).forEach((id) => {
            const el = document.getElementById(`sdk-${id}`);
            if (el) el.checked = !!settings.sdks[id];
        });
        document.getElementById("customSdkPatterns").value = settings.customSdkPatterns;
        document.getElementById("customPatterns").value = settings.customPatterns;
        document.getElementById("ignoreDomains").value = settings.ignoreDomains;
        document.getElementById("onlyGet").checked = settings.onlyGet;
        document.getElementById("onlySuccess").checked = settings.onlySuccess;
        document.getElementById("autoClearOnNavigate").checked = settings.autoClearOnNavigate;
        document.getElementById("includeCore").checked = settings.includeCore;
        document.getElementById("addHtmlExt").checked = settings.addHtmlExt;
        document.getElementById("beautify").checked = settings.beautify;
        document.getElementById("minSizeKB").value = settings.minSizeKB;
        document.getElementById("maxFiles").value = settings.maxFiles;
        document.getElementById("retryAttempts").value = settings.retryAttempts;
        document.getElementById("concurrency").value = settings.concurrency;
        document.getElementById("multiGameDetect").checked = settings.multiGameDetect;
        const folderEl = document.getElementById(`folder-${settings.folderMode}`);
        if (folderEl) folderEl.checked = true;
        const zipEl = document.getElementById(`zip-${settings.zipCompression}`);
        if (zipEl) zipEl.checked = true;
        smartScanToggle.checked = settings.smartScan;
        themeToggle.checked = settings.theme === "paper";
        applyTheme();
    }

    function readFormIntoSettings() {
        Object.keys(settings.engines).forEach((id) => {
            const el = document.getElementById(`eng-${id}`);
            if (el) settings.engines[id] = el.checked;
        });
        Object.keys(settings.sdks).forEach((id) => {
            const el = document.getElementById(`sdk-${id}`);
            if (el) settings.sdks[id] = el.checked;
        });
        settings.customSdkPatterns = document.getElementById("customSdkPatterns").value;
        settings.customPatterns = document.getElementById("customPatterns").value;
        settings.ignoreDomains = document.getElementById("ignoreDomains").value;
        settings.onlyGet = document.getElementById("onlyGet").checked;
        settings.onlySuccess = document.getElementById("onlySuccess").checked;
        settings.autoClearOnNavigate = document.getElementById("autoClearOnNavigate").checked;
        settings.includeCore = document.getElementById("includeCore").checked;
        settings.addHtmlExt = document.getElementById("addHtmlExt").checked;
        settings.beautify = document.getElementById("beautify").checked;
        settings.minSizeKB = parseInt(document.getElementById("minSizeKB").value, 10) || 0;
        settings.maxFiles = parseInt(document.getElementById("maxFiles").value, 10) || 0;
        settings.retryAttempts = Math.max(0, Math.min(5, parseInt(document.getElementById("retryAttempts").value, 10) || 0));
        settings.concurrency = Math.max(1, Math.min(24, parseInt(document.getElementById("concurrency").value, 10) || 6));
        settings.multiGameDetect = document.getElementById("multiGameDetect").checked;
        const folderRadio = document.querySelector('input[name="folderMode"]:checked');
        if (folderRadio) settings.folderMode = folderRadio.value;
        const zipRadio = document.querySelector('input[name="zipCompression"]:checked');
        if (zipRadio) settings.zipCompression = zipRadio.value;
    }

    function applyTheme() {
        document.body.className = settings.theme === "paper" ? "paper" : "noir";
        themeLabel.textContent = settings.theme === "paper" ? "Paper Theme" : "Noir Theme";
    }

    /* =========================================================
       CLASSIFICATION ENGINE
       ========================================================= */

    function getIgnoreDomainList() {
        return (settings.ignoreDomains || "")
            .split(/\r?\n|,/)
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
    }

    function parsePatternList(raw) {
        return (raw || "")
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((line) => {
                const regexMatch = line.match(/^\/(.+)\/([a-z]*)$/i);
                if (regexMatch) {
                    try { return new RegExp(regexMatch[1], regexMatch[2]); } catch (e) { return null; }
                }
                // Plain text / extension fragment -> escape and match literally
                const escaped = line.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                return new RegExp(escaped, "i");
            })
            .filter(Boolean);
    }

    function getCustomPatternList() {
        return parsePatternList(settings.customPatterns);
    }

    function getCustomSdkPatternList() {
        return parsePatternList(settings.customSdkPatterns);
    }

    function isIgnoredDomain(hostname) {
        const list = getIgnoreDomainList();
        const h = hostname.toLowerCase();
        return list.some((d) => h === d || h.endsWith("." + d));
    }

    function classifyRequest(url, mimeType, size) {
        let urlObj;
        try { urlObj = new URL(url); } catch (e) { return null; }

        if (isIgnoredDomain(urlObj.hostname)) return null;

        const fullForMatch = url.toLowerCase();
        const pathForMatch = decodeURIComponent(urlObj.pathname + urlObj.search).toLowerCase();

        // SDKs are checked first so they get routed into their own folder
        // instead of being picked up by a generic engine/binary rule.
        for (const rule of SDK_RULES) {
            if (!settings.sdks[rule.id]) continue;
            if (rule.patterns.some((re) => re.test(fullForMatch))) {
                return { kind: "sdk", engineId: rule.id, label: rule.label };
            }
        }
        const customSdkPatterns = getCustomSdkPatternList();
        if (customSdkPatterns.some((re) => re.test(fullForMatch))) {
            return { kind: "sdk", engineId: "custom-sdk", label: "Custom SDK" };
        }

        for (const rule of ENGINE_RULES) {
            if (!settings.engines[rule.id]) continue;
            if (rule.patterns && rule.patterns.some((re) => re.test(pathForMatch))) {
                return { kind: "engine", engineId: rule.id, label: rule.label };
            }
            if (rule.mimeTest && rule.mimeTest(mimeType || "", size || 0)) {
                return { kind: "engine", engineId: rule.id, label: rule.label };
            }
        }

        const customPatterns = getCustomPatternList();
        if (customPatterns.some((re) => re.test(pathForMatch) || re.test(fullForMatch))) {
            return { kind: "engine", engineId: "custom", label: "Custom Match" };
        }

        return null;
    }

    /* =========================================================
       NETWORK CAPTURE
       ========================================================= */

    let pendingClear = false;

    function resetScan() {
        files = {};
        errors = [];
        pendingClear = false;
        renderList();
        updateStats();
        downloadStatus.textContent = "Waiting for game files\u2026";
    }

    function handleRequest(request) {
        const url = request.request.url;

        // Clearing happens lazily, right before the FIRST request of a new
        // navigation is recorded, instead of synchronously inside the
        // onNavigated callback. onNavigated and onRequestFinished are two
        // independent event streams, and the navigation event can fire
        // slightly before or after a page's very first resource depending
        // on timing — clearing eagerly there occasionally wiped out the new
        // page's own files right after they arrived ("sometimes it don't
        // show the files"). Clearing here instead guarantees the clear and
        // the first new entry happen atomically, in order.
        if (pendingClear) {
            pendingClear = false;
            files = {};
            errors = [];
        }

        let urlObj;
        try { urlObj = new URL(url); } catch (e) { return; }
        if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") return;

        const method = request.request.method;
        if (settings.onlyGet && method !== "GET") return;

        const status = (request.response && request.response.status) || 0;
        if (settings.onlySuccess && status && !(String(status).startsWith("2") || String(status).startsWith("3"))) return;

        const mimeType = (request.response && request.response.content && request.response.content.mimeType) || "";
        const size = (request.response && request.response.content && request.response.content.size) || (request.response && request.response.bodySize) || 0;

        // A game CDN sometimes serves one asset as several HTTP range
        // requests (206 Partial Content), each a separate devtools entry
        // for the same URL. Keeping only the first one left a partial
        // chunk in the zip (looked like a corrupt / near-0-byte file).
        // Prefer the most complete version we've seen for a given URL.
        const existing = files[url];
        if (existing) {
            const existingIsPartial = existing.status === 206;
            const newIsFuller = (existingIsPartial && status !== 206) || size > existing.size;
            if (!newIsFuller) return;
        }

        let match = classifyRequest(url, mimeType, size);

        // The size floor only applies to the low-confidence catch-all rules
        // (generic binary / phaser-style assets). Filename-specific engine
        // matches (Unity, Godot, etc.) are never dropped for being small,
        // since loader/config files are often tiny but essential.
        if (match && match.kind === "engine" && (match.engineId === "generic" || match.engineId === "phaser") &&
            settings.minSizeKB > 0 && size > 0 && size < settings.minSizeKB * 1024) {
            match = null;
        }

        if (!existing && settings.maxFiles > 0 && Object.keys(files).length >= settings.maxFiles) return;

        files[url] = {
            request,
            url,
            method,
            mimeType,
            size,
            status,
            match,
            isCore: false,
            included: settings.smartScan ? !!match : true
        };

        scheduleRender();
    }

    let renderTimer = null;
    function scheduleRender() {
        if (renderTimer) return;
        renderTimer = setTimeout(() => {
            renderTimer = null;
            markCoreFiles();
            renderList();
            updateStats();
        }, 180);
    }

    function markCoreFiles() {
        Object.values(files).forEach((f) => (f.isCore = false));
        if (!settings.includeCore) return;

        const matchedHosts = new Set();
        Object.values(files).forEach((f) => {
            if (f.match) {
                try { matchedHosts.add(new URL(f.url).hostname); } catch (e) {}
            }
        });
        if (matchedHosts.size === 0) return;

        Object.values(files).forEach((f) => {
            if (f.match) return;
            let host;
            try { host = new URL(f.url).hostname; } catch (e) { return; }
            if (!matchedHosts.has(host)) return;
            if (isIgnoredDomain(host)) return;
            const mt = (f.mimeType || "").toLowerCase();
            const isDoc = mt.includes("html");
            const isScript = mt.includes("javascript") || mt.includes("ecmascript");
            const isCss = mt.includes("css");
            const isJson = mt.includes("json");
            if (isDoc || isScript || isCss || isJson) {
                f.isCore = true;
                if (settings.smartScan) f.included = true;
            }
        });
    }

    /* =========================================================
       RENDERING
       ========================================================= */

    function updateStats() {
        const all = Object.values(files);
        const detected = all.filter((f) => f.match || f.isCore).length;
        detectedCountSpan.textContent = detected;
        seenCountSpan.textContent = all.length;
    }

    function shortMeta(f) {
        const kb = f.size ? (f.size / 1024).toFixed(1) + " KB" : "";
        return [f.method, f.status || "", kb].filter(Boolean).join(" \u00b7 ");
    }

    function renderList() {
        const all = Object.values(files);
        let visible = all;
        if (settings.smartScan) {
            visible = all.filter((f) => f.match || f.isCore);
        }

        fileListDiv.innerHTML = "";
        fileListDiv.classList.toggle("is-empty", visible.length === 0);

        if (settings.smartScan) {
            const groups = {};
            visible.forEach((f) => {
                const key = f.match ? f.match.engineId : "core";
                if (!groups[key]) groups[key] = { label: f.match ? f.match.label : "Core Support Files", items: [] };
                groups[key].items.push(f);
            });
            const order = SDK_RULES.map((r) => r.id)
                .concat(["custom-sdk"])
                .concat(ENGINE_RULES.map((r) => r.id))
                .concat(["custom", "core"]);
            order.forEach((key) => {
                if (!groups[key]) return;
                appendGroup(groups[key].label, groups[key].items);
            });
        } else {
            appendGroup("All Network Requests", visible);
        }
    }

    function appendGroup(label, items) {
        const card = document.createElement("div");
        card.className = "group-card";

        const heading = document.createElement("div");
        heading.className = "group-heading";
        heading.innerHTML = `<span>${escapeHtml(label)}</span><span class="count">${items.length}</span>`;
        card.appendChild(heading);

        items.forEach((f) => {
            const row = document.createElement("div");
            const statusClass = f.captureStatus === "failed" ? " failed" : (f.captureStatus === "zero-byte" ? " failed zero-byte" : "");
            row.className = "file-row" + (f.isCore && !f.match ? " core" : "") + statusClass;
            const statusTag = f.captureStatus === "failed" ? '<span class="status-tag">FAILED</span>'
                : (f.captureStatus === "zero-byte" ? '<span class="status-tag">0 BYTES</span>' : "");
            row.innerHTML = `
                <input type="checkbox" data-url="${encodeURIComponent(f.url)}" ${f.included ? "checked" : ""}>
                <span class="file-url" title="Click to preview">${escapeHtml(f.url)}</span>
                ${statusTag}
                <span class="file-meta">${escapeHtml(shortMeta(f))}</span>
            `;
            const cb = row.querySelector("input");
            cb.addEventListener("change", () => {
                files[f.url].included = cb.checked;
            });
            const urlSpan = row.querySelector(".file-url");
            urlSpan.addEventListener("click", () => openPreview(f));
            card.appendChild(row);
        });

        fileListDiv.appendChild(card);
    }

    function escapeHtml(str) {
        return (str + "").replace(/[&<>"']/g, (c) => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    selectAllBtn.addEventListener("click", () => {
        Object.values(files).forEach((f) => (f.included = true));
        renderList();
    });
    selectNoneBtn.addEventListener("click", () => {
        Object.values(files).forEach((f) => (f.included = false));
        renderList();
    });

    /* =========================================================
       FILE PREVIEWER — "what will this file look like"
       ========================================================= */

    const PREVIEW_IMAGE_EXT = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "avif"];
    const PREVIEW_AUDIO_EXT = ["mp3", "ogg", "oga", "wav", "m4a", "weba"];
    const PREVIEW_VIDEO_EXT = ["mp4", "webm", "mov"];

    function extOf(url) {
        try { return (new URL(url).pathname.split(".").pop() || "").toLowerCase(); } catch (e) { return ""; }
    }

    async function openPreview(f) {
        previewOverlay.classList.remove("hidden");
        previewTitle.textContent = (f.url.split("/").pop() || f.url).split("?")[0] || f.url;
        previewBody.innerHTML = '<div class="preview-loading">Loading preview\u2026</div>';

        const ext = extOf(f.url);
        const sizeLabel = f.size ? (f.size / 1024).toFixed(1) + " KB" : "size unknown";
        const metaHtml = `<div class="preview-meta"><span>${escapeHtml(f.mimeType || "unknown type")}</span><span>${escapeHtml(sizeLabel)}</span><span>${escapeHtml(f.match ? f.match.label : (f.isCore ? "Core support file" : "Unmatched"))}</span></div>`;

        if (PREVIEW_IMAGE_EXT.includes(ext)) {
            previewBody.innerHTML = `${metaHtml}<div class="preview-image-wrap"><img src="${escapeHtml(f.url)}" alt=""></div>`;
            return;
        }
        if (PREVIEW_AUDIO_EXT.includes(ext)) {
            previewBody.innerHTML = `${metaHtml}<audio controls src="${escapeHtml(f.url)}"></audio>`;
            return;
        }
        if (PREVIEW_VIDEO_EXT.includes(ext)) {
            previewBody.innerHTML = `${metaHtml}<video controls src="${escapeHtml(f.url)}"></video>`;
            return;
        }

        // Text or unknown binary: read via DevTools' own captured body so
        // opening a preview never triggers an extra network request.
        const captured = await new Promise((resolve) => {
            try {
                f.request.getContent((content, encoding) => resolve({ content, encoding }));
            } catch (e) { resolve({ content: null, encoding: null }); }
        });

        if (textFileExtensions.includes(ext) && captured.content != null && captured.encoding !== "base64") {
            const full = captured.content || "";
            const snippet = full.slice(0, 4000);
            previewBody.innerHTML = `${metaHtml}<div class="preview-code">${escapeHtml(snippet)}${full.length > 4000 ? "\n\u2026 (truncated preview, full file is included in the zip)" : ""}</div>`;
            return;
        }

        if (captured.content != null && captured.encoding === "base64" && captured.content.length > 0) {
            try {
                const bytes = new Uint8Array(base64ToArrayBuffer(captured.content)).slice(0, 64);
                const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join(" ");
                previewBody.innerHTML = `${metaHtml}<div class="preview-hex">${hex || "(empty)"}</div>`;
                return;
            } catch (e) { /* fall through */ }
        }

        previewBody.innerHTML = `${metaHtml}<div class="preview-loading">No preview available yet \u2014 DevTools hasn't kept this file's body in memory (common for very large files before they're downloaded). It will still be captured when you hit Download Zip.</div>`;
    }

    closePreviewBtn.addEventListener("click", () => previewOverlay.classList.add("hidden"));
    previewOverlay.addEventListener("click", (e) => {
        if (e.target === previewOverlay) previewOverlay.classList.add("hidden");
    });

    /* =========================================================
       VERSION / FOOTER
       ========================================================= */

    fetch(chrome.runtime.getURL("manifest.json")).then((r) => r.json()).then((manifest) => {
        versionSpan.textContent = `v${manifest.version}`;
    });

    githubBtn.addEventListener("click", () => {
        window.open("https://github.com/genizy/network-zipper", "_blank");
    });

    websiteBtn.addEventListener("click", () => {
        window.open("https://sites.google.com/view/hohogames2g/home", "_blank");
    });

    fetch("https://raw.githubusercontent.com/sindresorhus/text-extensions/refs/heads/main/text-extensions.json")
        .then((r) => r.json())
        .then((json) => { if (Array.isArray(json) && json.length) textFileExtensions = json; })
        .catch(() => {});

    /* =========================================================
       DEVTOOLS NETWORK LISTENERS
       ========================================================= */

    chrome.devtools.network.onRequestFinished.addListener(handleRequest);

    chrome.devtools.network.onNavigated.addListener(() => {
        if (settings.autoClearOnNavigate) {
            pendingClear = true;
            downloadStatus.textContent = "Page navigated \u2014 rescanning\u2026";
        }
    });

    refreshBtn.addEventListener("click", () => {
        resetScan();
        chrome.devtools.inspectedWindow.eval("location.reload()", () => {});
    });

    clearBtn.addEventListener("click", () => {
        resetScan();
    });

    smartScanToggle.addEventListener("change", () => {
        settings.smartScan = smartScanToggle.checked;
        Object.values(files).forEach((f) => {
            if (settings.smartScan) f.included = !!(f.match || f.isCore);
            else f.included = true;
        });
        saveSettings();
        renderList();
        updateStats();
    });

    themeToggle.addEventListener("change", () => {
        settings.theme = themeToggle.checked ? "paper" : "noir";
        saveSettings();
        applyTheme();
    });

    /* =========================================================
       SETTINGS OVERLAY
       ========================================================= */

    settingsBtn.addEventListener("click", () => {
        applySettingsToForm();
        settingsOverlay.classList.remove("hidden");
    });
    closeSettingsBtn.addEventListener("click", () => {
        settingsOverlay.classList.add("hidden");
    });
    settingsOverlay.addEventListener("click", (e) => {
        if (e.target === settingsOverlay) settingsOverlay.classList.add("hidden");
    });
    saveSettingsBtn.addEventListener("click", () => {
        readFormIntoSettings();
        saveSettings();
        applyTheme();
        renderList();
        updateStats();
        settingsOverlay.classList.add("hidden");
    });
    resetSettingsBtn.addEventListener("click", () => {
        settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
        applySettingsToForm();
        saveSettings();
    });

    /* =========================================================
       ZIP PATH BUILDING
       ========================================================= */

    const usedPaths = new Set();

    function resetUsedPaths() { usedPaths.clear(); }

    function uniquePath(path) {
        if (!usedPaths.has(path)) {
            usedPaths.add(path);
            return path;
        }
        const dot = path.lastIndexOf(".");
        let base = dot > -1 ? path.slice(0, dot) : path;
        let ext = dot > -1 ? path.slice(dot) : "";
        let i = 2;
        let candidate = `${base}__${i}${ext}`;
        while (usedPaths.has(candidate)) {
            i++;
            candidate = `${base}__${i}${ext}`;
        }
        usedPaths.add(candidate);
        return candidate;
    }

    // Figures out the game's "entry point" directory so file paths inside
    // the zip can stay relative to each other the same way they were on
    // the live site (Game/index.html next to Game/Build/, Game/StreamingAssets/
    // etc). Falls back to the most common host among matched engine files
    // if the inspected page's own URL can't be read for some reason.
    async function getPageContext(selected) {
        let pageUrl = null;
        try {
            pageUrl = await new Promise((resolve) => {
                chrome.devtools.inspectedWindow.eval("location.href", (result, isException) => {
                    resolve(isException ? null : result);
                });
            });
        } catch (e) { pageUrl = null; }

        let baseDir = null;
        if (pageUrl) {
            try {
                const u = new URL(pageUrl);
                baseDir = u.origin + u.pathname.replace(/[^/]*$/, "");
            } catch (e) { pageUrl = null; baseDir = null; }
        }

        if (!baseDir) {
            const hostCounts = {};
            selected.forEach((f) => {
                if (f.match && f.match.kind === "engine") {
                    try {
                        const h = new URL(f.url).hostname;
                        hostCounts[h] = (hostCounts[h] || 0) + 1;
                    } catch (e) {}
                }
            });
            const primaryHost = Object.keys(hostCounts).sort((a, b) => hostCounts[b] - hostCounts[a])[0];
            if (primaryHost) {
                const sample = selected.find((f) => {
                    try { return new URL(f.url).hostname === primaryHost; } catch (e) { return false; }
                });
                if (sample) {
                    const u = new URL(sample.url);
                    baseDir = u.origin + "/";
                }
            }
        }
        return { pageUrl, baseDir };
    }

    function withHtmlExt(rel) {
        const last = rel.split("/").pop();
        if (last && !last.includes(".") && settings.addHtmlExt) return rel + ".html";
        return rel;
    }

    // When a page hosts more than one independent game (arcade/aggregator
    // sites), lumping everything into one "Game/" folder mixes their files
    // together. This groups matched engine files by their origin + first
    // path segment under the page's base directory, and — only if that
    // turns up more than one distinct root — assigns each root its own
    // "Game 1/", "Game 2/" ... folder. Single-game pages are unaffected.
    function computeGameRoots(selected, ctx) {
        if (!settings.multiGameDetect) return null;
        const engineFiles = selected.filter((f) => f.match && f.match.kind === "engine");
        if (engineFiles.length === 0) return null;

        const order = [];
        const seen = new Set();
        engineFiles.forEach((f) => {
            const key = gameRootKey(f, ctx);
            if (!seen.has(key)) { seen.add(key); order.push(key); }
        });
        if (order.length <= 1) return null;

        const map = new Map();
        order.forEach((key, i) => map.set(key, i + 1));
        return map;
    }

    function gameRootKey(f, ctx) {
        try {
            const u = new URL(f.url);
            if (ctx.baseDir) {
                const bd = new URL(ctx.baseDir);
                if (u.origin === bd.origin && f.url.startsWith(ctx.baseDir)) {
                    const rel = f.url.slice(ctx.baseDir.length);
                    const firstSeg = rel.split("/")[0] || "";
                    return u.origin + "/" + firstSeg;
                }
            }
            return u.origin;
        } catch (e) { return f.url; }
    }

    function gamePrefix(f, ctx, gameRootsMap, isMainDoc) {
        if (!gameRootsMap) return "Game";
        if (isMainDoc) return "Shared"; // one page hosting several games
        const key = gameRootKey(f, ctx);
        if (gameRootsMap.has(key)) return `Game ${gameRootsMap.get(key)}`;
        return "Shared";
    }

    function buildZipPath(f, ctx, gameRootsMap) {
        const urlObj = new URL(f.url);
        const cleanUrl = urlObj.origin + urlObj.pathname;

        if (settings.folderMode === "full") {
            // Legacy raw mirror of the original site, no folder wrapper.
            let fullOriginal = decodeURIComponent(urlObj.hostname + urlObj.pathname);
            if (fullOriginal.endsWith("/")) fullOriginal += "index.html";
            fullOriginal = withHtmlExt(fullOriginal);
            return uniquePath(fullOriginal);
        }

        let basename = decodeURIComponent(urlObj.pathname.split("/").filter(Boolean).pop() || "index.html");
        if (!basename.includes(".") && settings.addHtmlExt) basename += ".html";

        const isMainDoc = !!(ctx.pageUrl && (() => {
            try { const p = new URL(ctx.pageUrl); return cleanUrl === p.origin + p.pathname; } catch (e) { return false; }
        })());
        const prefix = gamePrefix(f, ctx, gameRootsMap, isMainDoc);

        if (isMainDoc) return uniquePath(`${prefix}/index.html`);

        if (settings.folderMode === "flat") {
            return uniquePath(`${prefix}/${basename}`);
        }

        // "smart" mode (default): preserve real relative folder structure.
        if (f.match && f.match.kind === "sdk") {
            let rel = decodeURIComponent(urlObj.pathname.replace(/^\//, "")) || basename;
            rel = withHtmlExt(rel);
            return uniquePath(`${prefix === "Game" ? "Game" : "Shared"}/sdk/${f.match.engineId}/${rel}`);
        }

        if (ctx.baseDir && cleanUrl.startsWith(new URL(ctx.baseDir).origin + new URL(ctx.baseDir).pathname)) {
            let rel = decodeURIComponent(f.url.slice(ctx.baseDir.length).split("?")[0].split("#")[0]);
            if (!rel) rel = basename;
            if (rel.endsWith("/")) rel += "index.html";
            rel = withHtmlExt(rel);
            return uniquePath(`${prefix}/${rel}`);
        }

        // Cross-origin asset that isn't a recognized SDK: keep it reachable
        // under its own host folder rather than dropping it.
        let rel = decodeURIComponent(urlObj.pathname.replace(/^\//, "")) || basename;
        if (rel.endsWith("/")) rel += "index.html";
        rel = withHtmlExt(rel);
        return uniquePath(`${prefix}/external/${urlObj.hostname}/${rel}`);
    }

    /* =========================================================
       CONCURRENCY-LIMITED TASK POOL
       ========================================================= */

    async function runPool(items, limit, worker) {
        let idx = 0;
        async function next() {
            while (idx < items.length) {
                const current = idx++;
                await worker(items[current], current);
            }
        }
        const workerCount = Math.max(1, Math.min(limit, items.length));
        await Promise.all(Array.from({ length: workerCount }, next));
    }

    /* =========================================================
       HEADER FIXUP (for re-fetching)
       ========================================================= */

    // This is the actual root cause of ".data never comes down right":
    // when DevTools has to fall back to a fresh fetch(), replaying the
    // ORIGINAL request's headers verbatim can replay a Range header (so the
    // browser originally only streamed part of the file and the fallback
    // fetch gets that same partial chunk back) or a conditional header like
    // If-None-Match / If-Modified-Since (so the server legitimately answers
    // "304 Not Modified" with an EMPTY body). Either way the fetched file
    // looked "downloaded" but was tiny/corrupt/empty. Strip all of those
    // plus the handful of headers browsers refuse to let JS set anyway.
    const HEADER_BLOCKLIST = new Set([
        ":authority", ":method", ":path", ":scheme",
        "content-length", "accept-encoding", "cache-control", "pragma",
        "host", "origin", "referer", "cookie", "cookie2",
        "range", "if-range", "if-none-match", "if-modified-since",
        "if-match", "if-unmodified-since",
        "connection", "keep-alive", "upgrade", "via", "te", "trailer",
        "transfer-encoding", "date", "dnt", "expect",
        "sec-fetch-site", "sec-fetch-mode", "sec-fetch-dest", "sec-fetch-user"
    ]);

    function fixHeader(oldheaders) {
        const headers = new Headers();
        if (!Array.isArray(oldheaders)) return headers;
        for (const h of oldheaders) {
            if (h.name && h.value && !HEADER_BLOCKLIST.has(h.name.toLowerCase()) && !/^sec-/i.test(h.name) && !/^:/.test(h.name)) {
                try { headers.append(h.name, h.value); } catch (e) { /* forbidden header name — browser would reject it anyway */ }
            }
        }
        headers.set("cache-control", "no-cache");
        return headers;
    }

    /* =========================================================
       DOWNLOAD / ZIP
       ========================================================= */

    function base64ToArrayBuffer(base64) {
        const binary = atob(base64);
        const len = binary.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
        return bytes.buffer;
    }

    // Reads a request's body the way DevTools itself already has it, for
    // BOTH text and binary files. This is the fix for files showing up as
    // 0 bytes: the old version only used this for text files and did a
    // fresh fetch() for anything else, which many game CDNs block (CORS,
    // missing cookies/referrer, range-only responses) — fetch() would
    // throw or return an empty body, and that empty result still got
    // written into the zip as a file. getContent() instead reads the
    // bytes the browser already downloaded, so it isn't subject to CORS.
    async function fetchOnce(f) {
        const response = await fetch(f.url, {
            headers: fixHeader(f.request.request.headers),
            method: f.request.request.method,
            credentials: "include", // send cookies even cross-origin — some CDNs gate assets behind a session
            body: f.request.request.method !== "GET" ? f.request.request.postData?.text : undefined
        });
        const buf = await response.arrayBuffer();
        if (!(response.status + "").startsWith("20") && !(response.status + "").startsWith("30")) {
            throw new Error(`HTTP ${response.status}`);
        }
        if (buf.byteLength === 0) throw new Error("empty body");
        return buf;
    }

    // Tries, in order: (1) the body DevTools already captured for this
    // request — no new network call at all, so it can't be blocked by CORS
    // and isn't subject to the header-replay problems above; (2) a direct
    // re-fetch with retries, for cases where DevTools evicted the body
    // (common for very large files like Unity's .data). Returns
    // { bytes|text, source } on success, or null (after logging) if every
    // attempt came back empty/failed.
    async function captureContent(f) {
        const captured = await new Promise((resolve) => {
            try {
                f.request.getContent((content, encoding) => resolve({ content, encoding }));
            } catch (e) { resolve({ content: null, encoding: null }); }
        });

        if (captured.content != null && captured.content !== "" && captured.content !== "null") {
            if (captured.encoding === "base64") {
                const bytes = base64ToArrayBuffer(captured.content);
                if (bytes.byteLength > 0) return { bytes, source: "devtools" };
            } else if (captured.content.length > 0) {
                return { text: captured.content, source: "devtools" };
            }
        }

        const attempts = Math.max(1, settings.retryAttempts + 1);
        let lastError = null;
        for (let i = 0; i < attempts; i++) {
            try {
                const buf = await fetchOnce(f);
                return { bytes: buf, source: i === 0 ? "fetch" : `fetch-retry-${i}` };
            } catch (e) {
                lastError = e;
                if (i < attempts - 1) await new Promise((r) => setTimeout(r, 250 * (i + 1)));
            }
        }
        logError(`Could not capture any content for ${f.url} after ${attempts} attempt(s)`, lastError);
        return null;
    }

    function beautifyText(text, extension) {
        try {
            switch (extension) {
                case "html": case "xhtml": case "phtml": case "dhtml":
                case "jhtml": case "mhtml": case "rhtml": case "shtml":
                case "zhtml": case "htm":
                    return html_beautify(text, { indent_size: 2 });
                case "scss": case "sass": case "css":
                    return css_beautify(text, { indent_size: 2 });
                case "ts": case "js":
                    return js_beautify(text, { indent_size: 2 });
                case "json":
                    return JSON.stringify(JSON.parse(text), null, 2);
                default:
                    return text;
            }
        } catch (e) {
            return text; // leave as-is if beautify/parsing fails
        }
    }

    function decideCompression(zipPath) {
        if (settings.zipCompression === "store") return "STORE";
        if (settings.zipCompression === "deflate") return "DEFLATE";
        const ext = zipPath.split(".").pop().toLowerCase();
        return PRECOMPRESSED_EXTENSIONS.includes(ext) ? "STORE" : "DEFLATE";
    }

    function setProgress(fraction) {
        progressTrack.classList.remove("hidden");
        progressBar.classList.remove("indeterminate");
        progressBar.style.width = `${Math.max(0, Math.min(100, fraction * 100)).toFixed(1)}%`;
    }
    function setProgressIndeterminate() {
        progressTrack.classList.remove("hidden");
        progressBar.classList.add("indeterminate");
    }
    function hideProgress() {
        progressTrack.classList.add("hidden");
        progressBar.classList.remove("indeterminate");
        progressBar.style.width = "0%";
    }

    let lastFailedUrls = new Set();

    async function performDownload() {
        const selected = Object.values(files).filter((f) => f.included);
        if (selected.length === 0) {
            downloadStatus.className = "download-status warn";
            downloadStatus.textContent = "Nothing selected \u2014 check at least one file, or turn off Smart Scan if nothing was detected.";
            return;
        }

        downloadBtn.disabled = true;
        retryFailedBtn.classList.add("hidden");
        downloadStatus.className = "download-status active";
        downloadStatus.textContent = "Starting\u2026";
        setProgressIndeterminate();
        errors = [];
        resetUsedPaths();
        const zip = new JSZip();
        const manifestEntries = [];

        let mainName = "hoho_games";
        try { mainName = new URL(selected[0].url).hostname; } catch (e) { /* keep default */ }

        const ctx = await getPageContext(selected);
        const gameRootsMap = computeGameRoots(selected, ctx);

        let done = 0;
        let failed = 0;
        const maxLength = selected.length;
        downloadStatus.textContent = `Fetching files (0/${maxLength})..`;
        setProgress(0);

        await runPool(selected, settings.concurrency, async (f) => {
            const url = f.url;
            let status = "ok";
            try {
                const zipPath = buildZipPath(f, ctx, gameRootsMap);
                const extension = zipPath.split(".").pop().toLowerCase();
                const isTextFile = textFileExtensions.includes(extension);

                const captured = await captureContent(f);

                if (!captured) {
                    failed += 1;
                    status = "failed";
                } else {
                    let fileContent;
                    if (isTextFile) {
                        let text = captured.text != null ? captured.text : new TextDecoder().decode(captured.bytes);
                        if (settings.beautify) text = beautifyText(text, extension);
                        fileContent = text;
                    } else {
                        fileContent = captured.bytes != null ? captured.bytes : new TextEncoder().encode(captured.text || "").buffer;
                    }

                    const byteLength = typeof fileContent === "string" ? fileContent.length : fileContent.byteLength;
                    if (!byteLength) {
                        failed += 1;
                        status = "zero-byte";
                        logError(`Captured content was empty (0 bytes) for ${url}`, null);
                    } else {
                        zip.file(zipPath, fileContent, { compression: decideCompression(zipPath) });
                        manifestEntries.push({ path: zipPath, url, bytes: byteLength, source: captured.source || "unknown" });
                    }
                }
            } catch (e) {
                failed += 1;
                status = "failed";
                logError(`Error processing URL: ${url}`, e);
            }

            if (files[url]) files[url].captureStatus = status;
            if (status !== "ok") lastFailedUrls.add(url); else lastFailedUrls.delete(url);

            done += 1;
            downloadStatus.textContent = `Fetching files (${done}/${maxLength})${failed ? `, ${failed} failed so far` : ""}..`;
            setProgress(done / maxLength);
        });

        try {
            downloadStatus.textContent = "Zipping files (0.0%)..";
            manifestEntries.sort((a, b) => a.path.localeCompare(b.path));
            zip.file("hoho_manifest.json", JSON.stringify({
                generatedBy: "HOHO GAMES",
                generatedAt: new Date().toISOString(),
                pageUrl: ctx.pageUrl,
                fileCount: manifestEntries.length,
                failedCount: failed,
                files: manifestEntries
            }, null, 2), { compression: "DEFLATE" });

            if (errors.length > 0) {
                zip.file("errors.log", errors.join("\n"), { compression: "DEFLATE" });
            }
            const zipContent = await zip.generateAsync({ type: "blob" }, (metadata) => {
                downloadStatus.textContent = `Zipping files (${metadata.percent.toFixed(1)}%)..`;
                setProgress(metadata.percent / 100);
            });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(zipContent);
            const safeName = (mainName || "hoho_games").replace(/[^a-z0-9.-]+/gi, "_");
            link.download = `${safeName}.zip`;
            document.body.appendChild(link);
            downloadStatus.textContent = "Sending download..";
            link.click();
            document.body.removeChild(link);
            downloadStatus.className = "download-status active";
            downloadStatus.textContent = failed > 0
                ? `Done \u2014 ${maxLength - failed} file(s) zipped, ${failed} couldn't be captured (0 bytes/failed are listed below and in errors.log, never written as broken files).`
                : `Done \u2014 ${maxLength} file(s) zipped${gameRootsMap ? ` into ${gameRootsMap.size} game folder(s)` : " into Game/"}.`;
        } catch (e) {
            logError("Error generating zip:", e);
            downloadStatus.className = "download-status warn";
            downloadStatus.textContent = "Error generating the zip \u2014 see errors.log / console.";
        }

        hideProgress();
        downloadBtn.disabled = false;
        retryFailedBtn.classList.toggle("hidden", lastFailedUrls.size === 0);
        markCoreFiles();
        renderList();
        updateStats();
    }

    downloadBtn.addEventListener("click", performDownload);

    retryFailedBtn.addEventListener("click", () => {
        if (lastFailedUrls.size === 0) return;
        Object.values(files).forEach((f) => {
            f.included = lastFailedUrls.has(f.url);
        });
        renderList();
        performDownload();
    });

    /* =========================================================
       INIT
       ========================================================= */

    loadSettings().then(() => {
        applySettingsToForm();
        applyTheme();
        resetScan();
    });
});
