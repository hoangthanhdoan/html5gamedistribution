/**
 * loadsdk.js — toàn bộ player logic + CSS + UI động.
 * HTML chỉ việc: <script src="js/loadsdk.js"></script> rồi gọi loadSdk(url)
 */
(function (global) {
  "use strict";

  var STYLE_ID = "gd-loadsdk-styles";
  var FONT_ID = "gd-loadsdk-fonts";

  /** Base URL của thư mục /js/ — luôn theo chỗ loadsdk.js đang được load (mọi domain) */
  function jsDir() {
    var src = "";
    try {
      if (document.currentScript && document.currentScript.src) {
        src = document.currentScript.src;
      }
    } catch (e0) {}
    if (!src || !/\/loadsdk\.js(\?|$)/.test(src)) {
      var scripts = document.getElementsByTagName("script");
      for (var i = scripts.length - 1; i >= 0; i--) {
        var s = scripts[i].src || "";
        if (/\/loadsdk\.js(\?|$)/.test(s)) {
          src = s;
          break;
        }
      }
    }
    if (src) {
      return src.replace(/loadsdk\.js(\?.*)?$/, "");
    }
    // Fallback tương đối theo trang hiện tại — không gắn cứng host/port
    try {
      return new URL("js/", global.location.href).href;
    } catch (e1) {
      return "js/";
    }
  }

  function localJs(name) {
    return jsDir() + name + "?v=" + Date.now();
  }

  var CSS_TEXT =
    ':root{--bg0:#0c1118;--bg1:#141c27;--line:rgba(120,160,200,.14);--text:#e8eef6;--muted:#8b9bb0;--accent:#3ecf8e;--accent2:#5eb8ff;--danger:#ff6b7a;--card:rgba(20,28,39,.88)}' +
    '*{box-sizing:border-box}' +
    'html,body{margin:0;height:100%;background:var(--bg0);color:var(--text);font-family:Outfit,system-ui,sans-serif;overflow:hidden}' +
    '#game{position:absolute;inset:0;width:100%;height:100%;border:0;opacity:0;transition:opacity .45s ease}' +
    '#game.is-ready{opacity:1}' +
    '.gd-boot{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:radial-gradient(ellipse 80% 60% at 20% 10%,rgba(94,184,255,.12),transparent 55%),radial-gradient(ellipse 70% 50% at 90% 90%,rgba(62,207,142,.1),transparent 50%),linear-gradient(165deg,var(--bg0),var(--bg1) 55%,#0a0f15);transition:opacity .4s ease,visibility .4s ease}' +
    '.gd-boot.is-leaving{opacity:0;visibility:hidden;pointer-events:none}' +
    '.gd-boot__grid{position:absolute;inset:0;background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:48px 48px;mask-image:radial-gradient(ellipse at center,#000 20%,transparent 75%);animation:gdGridDrift 18s linear infinite;opacity:.7}' +
    '@keyframes gdGridDrift{from{background-position:0 0}to{background-position:48px 48px}}' +
    '.gd-boot__card{position:relative;width:min(440px,calc(100vw - 32px));padding:28px 28px 24px;border-radius:18px;background:var(--card);border:1px solid var(--line);box-shadow:0 24px 64px rgba(0,0,0,.45);backdrop-filter:blur(12px);animation:gdCardIn .55s cubic-bezier(.22,1,.36,1) both}' +
    '@keyframes gdCardIn{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}' +
    '.gd-boot__eyebrow{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--accent2);font-weight:600;margin-bottom:10px}' +
    '.gd-boot__title{margin:0 0 6px;font-size:1.55rem;font-weight:700;letter-spacing:-.02em;line-height:1.2;min-height:1.2em}' +
    '.gd-boot__sub{margin:0 0 22px;color:var(--muted);font-size:.92rem;line-height:1.45;min-height:1.45em}' +
    '.gd-boot__thumb-wrap{display:none;margin:0 0 20px;border-radius:12px;overflow:hidden;aspect-ratio:16/9;background:#0a1018;border:1px solid var(--line)}' +
    '.gd-boot__thumb-wrap.has-img{display:block}' +
    '.gd-boot__thumb-wrap img{width:100%;height:100%;object-fit:cover;display:block;animation:gdFadeSoft .6s ease both}' +
    '@keyframes gdFadeSoft{from{opacity:0;transform:scale(1.03)}to{opacity:1;transform:none}}' +
    '.gd-boot__bar{height:4px;border-radius:99px;background:rgba(255,255,255,.06);overflow:hidden;margin-bottom:18px}' +
    '.gd-boot__bar>i{display:block;height:100%;width:0%;border-radius:inherit;background:linear-gradient(90deg,var(--accent2),var(--accent));transition:width .45s cubic-bezier(.22,1,.36,1);box-shadow:0 0 16px rgba(62,207,142,.35)}' +
    '.gd-boot__steps{list-style:none;margin:0;padding:0;display:grid;gap:10px}' +
    '.gd-boot__steps li{display:grid;grid-template-columns:18px 1fr;gap:10px;align-items:center;font-size:.88rem;color:var(--muted);transition:color .25s ease,opacity .25s ease}' +
    '.gd-boot__steps li.is-done{color:var(--text)}' +
    '.gd-boot__steps li.is-active{color:var(--text);font-weight:600}' +
    '.gd-boot__steps li.is-pending{opacity:.45}' +
    '.gd-boot__dot{width:10px;height:10px;border-radius:50%;border:2px solid rgba(255,255,255,.2);justify-self:center;transition:all .25s ease}' +
    'li.is-done .gd-boot__dot{background:var(--accent);border-color:var(--accent);box-shadow:0 0 10px rgba(62,207,142,.5)}' +
    'li.is-active .gd-boot__dot{border-color:var(--accent2);animation:gdPulseDot 1s ease infinite}' +
    '@keyframes gdPulseDot{0%,100%{box-shadow:0 0 0 0 rgba(94,184,255,.45)}50%{box-shadow:0 0 0 6px rgba(94,184,255,0)}}' +
    '.gd-boot__meta{margin-top:18px;padding-top:14px;border-top:1px solid var(--line);font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;color:var(--muted);word-break:break-all;line-height:1.5}' +
    '.gd-boot__error{margin-top:14px;padding:12px 14px;border-radius:10px;background:rgba(255,107,122,.1);border:1px solid rgba(255,107,122,.35);color:#ffb3bb;font-size:.88rem;display:none}' +
    '.gd-boot__error.is-visible{display:block}' +
    /* Production splash — tối giản, không checklist/meta */
    '.gd-boot--prod .gd-boot__card{width:min(320px,calc(100vw - 32px));padding:32px 28px 28px;text-align:center}' +
    '.gd-boot--prod .gd-boot__eyebrow{margin-bottom:14px}' +
    '.gd-boot--prod .gd-boot__title{font-size:1.2rem;min-height:0}' +
    '.gd-boot--prod .gd-boot__sub{margin-bottom:20px;min-height:0}' +
    '.gd-boot--prod .gd-boot__steps,.gd-boot--prod .gd-boot__meta,.gd-boot--prod .gd-boot__thumb-wrap{display:none!important}' +
    '.gd-boot--prod .gd-boot__bar{margin-bottom:0}';

  /** false = production splash; true = checklist debug UI */
  var bootDebug = false;

  function resolveDebugFlag(options) {
    options = options || {};
    if (options.debug === true || options.debug === 1 || options.debug === "1") return true;
    if (options.debug === false || options.debug === 0 || options.debug === "0") return false;
    try {
      var q = new URLSearchParams(global.location && global.location.search);
      var d = q.get("debug");
      if (d === "1" || d === "true" || d === "yes") return true;
      if (d === "0" || d === "false" || d === "no") return false;
    } catch (e) {}
    return false;
  }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  /** Artificial delay chỉ khi debug — production bỏ chờ giả */
  function bootWait(ms) {
    if (!bootDebug) return Promise.resolve();
    return wait(ms);
  }

  function injectFonts() {
    if (document.getElementById(FONT_ID)) return;
    var pre1 = document.createElement("link");
    pre1.rel = "preconnect";
    pre1.href = "https://fonts.googleapis.com";
    var pre2 = document.createElement("link");
    pre2.rel = "preconnect";
    pre2.href = "https://fonts.gstatic.com";
    pre2.crossOrigin = "anonymous";
    var link = document.createElement("link");
    link.id = FONT_ID;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&family=JetBrains+Mono:wght@400;500&display=swap";
    document.head.appendChild(pre1);
    document.head.appendChild(pre2);
    document.head.appendChild(link);
  }

  function injectStyles() {
    injectFonts();
    var el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement("style");
      el.id = STYLE_ID;
      document.head.appendChild(el);
    }
    el.textContent = CSS_TEXT;
  }

  function clearPage() {
    // Gỡ SDK/AdManager cũ (giữ loadsdk.js + style/font đã inject)
    ["gamedistribution-jssdk", "gd-admanager", "parent-sdk-debug"].forEach(function (id) {
      var node = document.getElementById(id);
      if (node && node.parentNode) node.parentNode.removeChild(node);
    });

    document.body.innerHTML = "";
    global.__PLAY_STARTED__ = false;
    global.__PARENT_SDK_DEBUG_INSTALLED__ = false;
    global.__gdEventHandler = null;
    global.GD_OPTIONS = undefined;
    global.gdsdk = undefined;
    global.gdApi = undefined;
    global.AdManager = undefined;
    if (global.__ADMANAGER_PATCH_TIMER__) {
      clearInterval(global.__ADMANAGER_PATCH_TIMER__);
      global.__ADMANAGER_PATCH_TIMER__ = null;
    }
  }

  /**
   * Nhận diện nhiều dạng URL chơi:
   * - GD parent:  https://html5.gamedistribution.com/{32hex}/?...
   * - GD iframe:  https://html5.gamedistribution.com/rvvASMiM/{32hex}/index.html?...
   * - Iframe sẵn: https://html5.gamemonetize.co/{slug}/  (và html5.* tương tự)
   */
  function normalizeInputUrl(input) {
    var raw = String(input || "").trim();
    if (!raw) throw new Error("URL trống");
    if (raw.indexOf("//") === 0) raw = "https:" + raw;
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    return new URL(raw);
  }

  /** GD SDK thường cần gameId 32 hex — hash slug lạ thành dạng tương thích */
  function toGdCompatibleId(id) {
    var s = String(id || "");
    if (/^[a-f0-9]{32}$/i.test(s)) return s.toLowerCase();
    var h = 2166136261;
    var out = "";
    for (var i = 0; i < 32; i++) {
      h ^= s.charCodeAt(i % Math.max(s.length, 1));
      h = Math.imul(h, 16777619);
      out += (h >>> 0).toString(16).slice(-1);
    }
    return out;
  }

  function ensureTrailingSlashUrl(href) {
    try {
      var u = new URL(href);
      if (!/\.[a-z0-9]+$/i.test(u.pathname.split("/").pop() || "")) {
        if (u.pathname.slice(-1) !== "/") u.pathname += "/";
      }
      return u.href;
    } catch (e) {
      return href;
    }
  }

  /**
   * @returns {{
   *   kind: 'gd-parent'|'gd-iframe'|'iframe-direct',
   *   provider: string,
   *   gameId: string,
   *   gdGameId: string,
   *   iframeUrl: string|null,
   *   referrerUrl: string,
   *   parentUrl: string,
   *   host: string,
   *   inputUrl: string
   * }}
   */
  function parsePlayUrl(input) {
    var u = normalizeInputUrl(input);
    var host = (u.hostname || "").toLowerCase();
    var path = u.pathname || "/";
    var href = u.href;

    // 1) GD iframe đã dựng sẵn: /rvvASMiM/{32hex}/...
    var gdIframe = path.match(/\/rvvASMiM\/([a-f0-9]{32})(?:\/|$)/i);
    if (gdIframe) {
      var gid1 = gdIframe[1].toLowerCase();
      var iframeGd = href;
      if (!/\/index\.html(?:\?|$)/i.test(path + u.search)) {
        var u2 = new URL(href);
        if (!/\/index\.html$/i.test(u2.pathname)) {
          u2.pathname = u2.pathname.replace(/\/?$/, "/") + "index.html";
        }
        iframeGd = u2.href;
      }
      var ref1 =
        u.searchParams.get("gd_sdk_referrer_url") ||
        ("https://gamedistribution.com/games/" + gid1 + "/");
      return {
        kind: "gd-iframe",
        provider: "gamedistribution",
        gameId: gid1,
        gdGameId: gid1,
        iframeUrl: iframeGd,
        referrerUrl: ref1,
        parentUrl: "https://html5.gamedistribution.com/" + gid1 + "/",
        host: host,
        inputUrl: href
      };
    }

    // 2) GD parent player: ...gamedistribution.../{32hex}/
    var gdParent = path.match(/\/([a-f0-9]{32})\/?/i);
    if (host.indexOf("gamedistribution.com") !== -1 && gdParent) {
      var gid2 = gdParent[1].toLowerCase();
      var ref2 =
        u.searchParams.get("gd_sdk_referrer_url") ||
        ("https://gamedistribution.com/games/" + gid2 + "/");
      return {
        kind: "gd-parent",
        provider: "gamedistribution",
        gameId: gid2,
        gdGameId: gid2,
        iframeUrl: null,
        referrerUrl: ref2,
        parentUrl: href,
        host: host,
        inputUrl: href
      };
    }

    // 3) GameMonetize / iframe URL trực tiếp
    var slug =
      (path.match(/\/([a-z0-9_-]{8,64})\/?/i) || [])[1] ||
      null;

    if (host.indexOf("gamemonetize") !== -1) {
      if (!slug) throw new Error("Không tìm thấy game id trong URL GameMonetize");
      return {
        kind: "iframe-direct",
        provider: "gamemonetize",
        gameId: slug,
        gdGameId: toGdCompatibleId(slug),
        iframeUrl: ensureTrailingSlashUrl(href),
        referrerUrl: "https://gamemonetize.com/",
        parentUrl: href,
        host: host,
        inputUrl: href
      };
    }

    // 4) Generic: đã là trang game iframe (index.html hoặc html5.* /{id}/)
    var looksLikeIframeFile = /\/index\.html(?:\?|$)/i.test(path + u.search);
    var looksLikeHtml5Host = /^html5\./i.test(host) || /\/html5\./i.test(host);
    if (looksLikeIframeFile || (looksLikeHtml5Host && slug)) {
      var id3 = slug || "direct";
      if (gdParent) id3 = gdParent[1].toLowerCase();
      return {
        kind: "iframe-direct",
        provider: host.replace(/^www\./, ""),
        gameId: id3,
        gdGameId: toGdCompatibleId(id3),
        iframeUrl: looksLikeIframeFile ? href : ensureTrailingSlashUrl(href),
        referrerUrl: u.origin + "/",
        parentUrl: href,
        host: host,
        inputUrl: href
      };
    }

    // 5) Fallback: 32-hex ở bất kỳ path nào → coi như GD parent
    if (gdParent) {
      var gid5 = gdParent[1].toLowerCase();
      return {
        kind: "gd-parent",
        provider: "gamedistribution",
        gameId: gid5,
        gdGameId: gid5,
        iframeUrl: null,
        referrerUrl:
          u.searchParams.get("gd_sdk_referrer_url") ||
          ("https://gamedistribution.com/games/" + gid5 + "/"),
        parentUrl: href,
        host: host,
        inputUrl: href
      };
    }

    throw new Error(
      "Không nhận diện được URL. Hỗ trợ: GD parent, GD iframe (/rvvASMiM/...), hoặc iframe trực tiếp (vd. html5.gamemonetize.co/{id}/)"
    );
  }

  /** @deprecated alias — giữ tương thích chỗ gọi cũ */
  function parseParentPlayerUrl(input) {
    return parsePlayUrl(input);
  }

  function buildGameIframeUrl(parsed, zoneExtras) {
    // Đã có iframe sẵn → dùng luôn
    if (parsed && parsed.iframeUrl) return parsed.iframeUrl;

    var gameId = parsed.gameId || parsed.gdGameId;
    var zone = {
      parentURL: parsed.parentUrl,
      parentDomain: "gamedistribution.com",
      topDomain: "gamedistribution.com",
      hasImpression: true,
      loaderEnabled: true,
      host: parsed.host || "html5.gamedistribution.com",
      version: "1.5.18"
    };
    if (zoneExtras) {
      for (var k in zoneExtras) zone[k] = zoneExtras[k];
    }

    var token = btoa(unescape(encodeURIComponent(JSON.stringify(zone))));
    var q =
      "gd_sdk_referrer_url=" + encodeURIComponent(parsed.referrerUrl) +
      "&gd_zone_config=" + encodeURIComponent(token);

    return (
      "https://html5.gamedistribution.com/rvvASMiM/" +
      gameId +
      "/index.html?" +
      q
    );
  }

  function fetchStoreMeta(storeUrl) {
    return fetch(storeUrl, { credentials: "omit" })
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var m = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/);
        if (!m) return null;
        var data = JSON.parse(m[1]);
        var game = data && data.props && data.props.pageProps && data.props.pageProps.game;
        if (!game) return null;
        var thumb = null;
        if (game.assets && game.assets.length) {
          var best = game.assets[0];
          for (var i = 0; i < game.assets.length; i++) {
            if ((game.assets[i].width || 0) >= 640) { best = game.assets[i]; break; }
          }
          if (best && best.name) {
            thumb = "https://img.gamedistribution.com/" + best.name;
          }
        }
        return { title: game.title || null, company: game.company || null, thumb: thumb, md5: game.md5 || null };
      })
      .catch(function () { return null; });
  }

  function createBootUI() {
    var root = document.createElement("div");
    root.className = "gd-boot" + (bootDebug ? "" : " gd-boot--prod");
    root.id = "gd-boot";

    var grid = document.createElement("div");
    grid.className = "gd-boot__grid";
    grid.setAttribute("aria-hidden", "true");

    var card = document.createElement("div");
    card.className = "gd-boot__card";

    var eyebrow = document.createElement("div");
    eyebrow.className = "gd-boot__eyebrow";
    eyebrow.textContent = bootDebug ? "GameDistribution Player" : "Loading";

    var title = document.createElement("h1");
    title.className = "gd-boot__title";
    title.id = "gd-boot-title";
    title.textContent = bootDebug ? "Đang chuẩn bị…" : "Loading game…";

    var sub = document.createElement("p");
    sub.className = "gd-boot__sub";
    sub.id = "gd-boot-sub";
    sub.textContent = bootDebug ? "Nạp SDK và chuẩn bị phiên chơi" : "Please wait";

    var thumb = document.createElement("div");
    thumb.className = "gd-boot__thumb-wrap";
    thumb.id = "gd-boot-thumb";

    var bar = document.createElement("div");
    bar.className = "gd-boot__bar";
    var barInner = document.createElement("i");
    barInner.id = "gd-boot-bar";
    bar.appendChild(barInner);

    var err = document.createElement("div");
    err.className = "gd-boot__error";
    err.id = "gd-boot-error";

    card.appendChild(eyebrow);
    card.appendChild(title);
    card.appendChild(sub);
    card.appendChild(thumb);
    card.appendChild(bar);

    if (bootDebug) {
      var steps = document.createElement("ul");
      steps.className = "gd-boot__steps";
      steps.id = "gd-boot-steps";

      var stepDefs = [
        { id: "sdk", label: "Nạp SDK local" },
        { id: "parse", label: "Phân tích URL player" },
        { id: "meta", label: "Lấy thông tin game" },
        { id: "iframe", label: "Dựng đường dẫn iframe" },
        { id: "launch", label: "Khởi chạy game (play)" }
      ];
      for (var i = 0; i < stepDefs.length; i++) {
        var li = document.createElement("li");
        li.setAttribute("data-step", stepDefs[i].id);
        li.className = "is-pending";
        var dot = document.createElement("span");
        dot.className = "gd-boot__dot";
        var label = document.createElement("span");
        label.textContent = stepDefs[i].label;
        li.appendChild(dot);
        li.appendChild(label);
        steps.appendChild(li);
      }

      var meta = document.createElement("div");
      meta.className = "gd-boot__meta";
      meta.id = "gd-boot-meta";
      meta.textContent = "—";

      card.appendChild(steps);
      card.appendChild(meta);
    }

    card.appendChild(err);
    root.appendChild(grid);
    root.appendChild(card);
    document.body.appendChild(root);
    return root;
  }

  function prodBootCopy(percent) {
    if (percent >= 90) return { title: "Starting…", sub: "Almost ready" };
    if (percent >= 50) return { title: "Loading game…", sub: "Please wait" };
    return { title: "Loading…", sub: "Please wait" };
  }

  function setBootProgress(stepId, percent, titleText, subText, metaText) {
    var bar = document.getElementById("gd-boot-bar");
    var titleEl = document.getElementById("gd-boot-title");
    var subEl = document.getElementById("gd-boot-sub");
    var metaEl = document.getElementById("gd-boot-meta");
    var steps = document.querySelectorAll("#gd-boot-steps li");
    var order = ["sdk", "parse", "meta", "iframe", "launch"];
    var idx = order.indexOf(stepId);
    var pct = Math.max(0, Math.min(100, percent));

    if (bar) bar.style.width = pct + "%";

    if (!bootDebug) {
      var copy = prodBootCopy(pct);
      if (titleEl) titleEl.textContent = copy.title;
      if (subEl) subEl.textContent = copy.sub;
      return;
    }

    if (titleText && titleEl) titleEl.textContent = titleText;
    if (subText && subEl) subEl.textContent = subText;
    if (metaText != null && metaEl) metaEl.textContent = metaText;

    for (var i = 0; i < steps.length; i++) {
      var id = steps[i].getAttribute("data-step");
      var si = order.indexOf(id);
      steps[i].className = "";
      if (si < idx) steps[i].classList.add("is-done");
      else if (si === idx) steps[i].classList.add("is-active");
      else steps[i].classList.add("is-pending");
    }
  }

  function setBootThumb(url) {
    if (!bootDebug) return;
    var wrap = document.getElementById("gd-boot-thumb");
    if (!wrap || !url) return;
    wrap.classList.add("has-img");
    wrap.innerHTML = "";
    var img = document.createElement("img");
    img.alt = "";
    img.src = url;
    wrap.appendChild(img);
  }

  function showBootError(msg) {
    var el = document.getElementById("gd-boot-error");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
  }

  function dismissBoot() {
    var boot = document.getElementById("gd-boot");
    if (!boot) return;
    boot.classList.add("is-leaving");
    setTimeout(function () {
      if (boot.parentNode) boot.parentNode.removeChild(boot);
    }, 420);
  }

  function markAllStepsDone() {
    var steps = document.querySelectorAll("#gd-boot-steps li");
    for (var i = 0; i < steps.length; i++) steps[i].className = "is-done";
  }

  function injectScript(src, id) {
    return new Promise(function (resolve, reject) {
      if (id && document.getElementById(id)) {
        resolve();
        return;
      }
      var s = document.createElement("script");
      if (id) s.id = id;
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("Không tải được script: " + src)); };
      document.head.appendChild(s);
    });
  }

  /** Fallback nếu admanager.js không tải được — vẫn có mock ads */
  function ensureAdManager() {
    if (global.AdManager && typeof global.AdManager.show === "function") {
      if (typeof global.AdManager.install === "function") global.AdManager.install();
      return;
    }

    function normalizeType(adType) {
      if (adType && typeof adType === "object") {
        adType = adType.adType || adType.type || "";
      }
      var t = String(adType == null ? "" : adType).toLowerCase();
      return t.indexOf("reward") !== -1 ? "reward" : "inter";
    }

    function emit(name, extra) {
      var event = { name: name };
      if (extra) for (var k in extra) event[k] = extra[k];
      console.log("[AdManager:fallback] emit:", name, event);
      try {
        if (global.GD_OPTIONS && typeof global.GD_OPTIONS.onEvent === "function") {
          global.GD_OPTIONS.onEvent(event);
        }
      } catch (e) {}
    }

    function mockShow(adType, opts) {
      var kind = normalizeType(adType);
      var label = kind === "reward" ? "reward+test" : "inter+test";
      console.log("[AdManager:fallback] show", label);
      emit("SDK_GAME_PAUSE", { mock: true });
      alert(label);
      if (kind === "reward") emit("SDK_REWARDED_WATCH_COMPLETE", { mock: true });
      emit("SDK_GAME_START", { mock: true });
      if (opts && typeof opts === "function") opts();
      return Promise.resolve({ ok: true, kind: kind });
    }
    mockShow.__isAdManagerMock = true;

    function patch() {
      ["gdsdk", "gdApi"].forEach(function (key) {
        var api = global[key];
        if (!api) return;
        if (api.showAd && api.showAd.__isAdManagerMock) return;
        try {
          api.showAd = mockShow;
          api.showAd.__isAdManagerMock = true;
        } catch (e) {}
      });
    }

    global.AdManager = {
      isReady: function () { return true; },
      show: mockShow,
      install: function () {
        patch();
        if (!global.__ADMANAGER_PATCH_TIMER__) {
          global.__ADMANAGER_PATCH_TIMER__ = setInterval(patch, 200);
        }
      },
      patchNow: patch
    };
    global.AdManager.install();
    console.warn("[loadSdk] dùng AdManager fallback (inline)");
  }

  /**
   * play2 — phân tích URL (parent / iframe sẵn) + meta + dựng hoặc tái sử dụng iframe URL
   */
  async function play2(parentPlayerUrl, options) {
    options = options || {};

    setBootProgress("parse", 38, "Đang phân tích link…", "Detect parent / iframe / provider", "—");
    await bootWait(220);

    var parsed = parsePlayUrl(parentPlayerUrl);
    setBootProgress(
      "parse",
      48,
      "Đã nhận diện: " + parsed.kind,
      parsed.provider + " · " + (parsed.iframeUrl ? "iframe sẵn" : "cần dựng iframe"),
      "gameId: " + parsed.gameId
    );
    await bootWait(160);

    setBootProgress("meta", 55, "Đang tải thông tin…", "Lấy tiêu đề & ảnh từ trang store (nếu có)", parsed.referrerUrl);
    var meta = null;
    // Meta store chỉ khi debug — production vào game nhanh hơn
    if (
      bootDebug &&
      parsed.referrerUrl &&
      parsed.referrerUrl.indexOf("gamedistribution.com") !== -1
    ) {
      meta = await Promise.race([
        fetchStoreMeta(parsed.referrerUrl),
        wait(2500).then(function () { return null; })
      ]);
    }

    if (meta && meta.title) {
      setBootProgress("meta", 68, meta.title, (meta.company ? meta.company + " · " : "") + "Sắp gọi play()", "gameId: " + parsed.gameId);
      if (meta.thumb) setBootThumb(meta.thumb);
    } else {
      setBootProgress("meta", 68, "Sẵn sàng", "Bỏ qua meta store", "gameId: " + parsed.gameId);
    }
    await bootWait(160);

    var iframeUrl;
    if (parsed.iframeUrl) {
      setBootProgress("iframe", 78, "Dùng URL iframe sẵn…", parsed.kind + " · không cần dựng /rvvASMiM/", "—");
      iframeUrl = parsed.iframeUrl;
    } else {
      setBootProgress("iframe", 78, "Dựng iframe game…", "Chuyển sang /rvvASMiM/{gameId}/", "—");
      iframeUrl = buildGameIframeUrl(parsed);
    }
    setBootProgress("iframe", 86, "Iframe đã sẵn", "play2 xong — chuẩn bị gọi play()", iframeUrl.slice(0, 96) + "…");
    await bootWait(160);

    console.log("[play2] done", {
      kind: parsed.kind,
      provider: parsed.provider,
      gameId: parsed.gameId,
      iframeUrl: iframeUrl
    });
    return {
      gameId: parsed.gdGameId || parsed.gameId,
      displayGameId: parsed.gameId,
      iframeUrl: iframeUrl,
      parsed: parsed,
      meta: meta
    };
  }

  /**
   * play — SDK đã có sẵn; chờ START rồi chèn iframe
   */
  function play(gameUrl, options) {
    options = options || {};
    if (options.clear === true) {
      clearPage();
      injectStyles();
    }

    var gameId = options.gameId;
    if (!gameId) {
      try {
        var pPlay = parsePlayUrl(gameUrl);
        gameId = pPlay.gdGameId || pPlay.gameId;
      } catch (e) {
        gameId = "45c5530f8d3f40cdbdf6c68a85e27685";
      }
    }

    var fallbackMs = options.fallbackMs != null ? options.fallbackMs : 8000;
    global.__PLAY_STARTED__ = true;
    var iframeInserted = false;

    setBootProgress("launch", 90, "Chờ quảng cáo / START…", "play() — SDK đã sẵn, đợi SDK_GAME_START", "gameId: " + gameId);

    function insertIframe(src) {
      if (iframeInserted) return;
      iframeInserted = true;

      if (typeof options.onBeforeIframe === "function") {
        try { options.onBeforeIframe(src); } catch (e) {}
      }

      var iframe = document.createElement("iframe");
      iframe.id = "game";
      iframe.src = src;
      iframe.allow = "autoplay";
      iframe.allowFullscreen = true;
      iframe.setAttribute("scrolling", "no");
      document.body.appendChild(iframe);

      requestAnimationFrame(function () {
        iframe.classList.add("is-ready");
      });

      if (typeof options.onIframe === "function") {
        try { options.onIframe(iframe, src); } catch (e) {}
      }
      console.log("[play] iframe inserted:", src);
    }

    if (global.GD_OPTIONS) {
      global.GD_OPTIONS.gameId = gameId;
    } else {
      global.GD_OPTIONS = {
        gameId: gameId,
        loader: { enabled: true, sdk_version: "1.15.2", _: 55 },
        onEvent: function (event) {
          if (typeof global.__gdEventHandler === "function") {
            try { global.__gdEventHandler(event); } catch (e) {}
          }
        }
      };
    }

    global.__gdEventHandler = function (event) {
      if (event && event.name === "SDK_GAME_START") {
        if (typeof options.onSdkStart === "function") {
          try { options.onSdkStart(event); } catch (e) {}
        }
        insertIframe(gameUrl);
      }
    };

    try {
      // Ưu tiên gdsdk.showAd đã bị AdManager patch — để kiểm tra hook thật
      if (global.gdsdk && typeof global.gdsdk.showAd === "function") {
        if (global.AdManager && typeof global.AdManager.patchNow === "function") {
          global.AdManager.patchNow();
        }
        console.log("[play] calling gdsdk.showAd() (should be AdManager mock)");
        global.gdsdk.showAd();
      } else if (global.AdManager && typeof global.AdManager.show === "function") {
        console.log("[play] calling AdManager.show() (direct)");
        global.AdManager.show();
      }
    } catch (e) {
      console.warn("[play] showAd error", e);
    }

    setTimeout(function () {
      if (!iframeInserted) {
        console.warn("[play] fallback: no SDK_GAME_START");
        insertIframe(gameUrl);
      }
    }, fallbackMs);

    return Promise.resolve();
  }

  /**
   * loadSdk — entry chính
   * options.debug / ?debug=1 → checklist UI; mặc định production splash tối giản
   */
  async function loadSdk(parentPlayerUrl, options) {
    options = options || {};
    bootDebug = resolveDebugFlag(options);

    clearPage();
    injectStyles();
    createBootUI();

    var parsedEarly;
    try {
      parsedEarly = parsePlayUrl(parentPlayerUrl);
    } catch (err) {
      showBootError((err && err.message) || String(err));
      setBootProgress(
        "sdk",
        0,
        "URL không hợp lệ",
        "Hỗ trợ GD parent / GD iframe / iframe trực tiếp (vd. gamemonetize)",
        "—"
      );
      throw err;
    }

    setBootProgress(
      "sdk",
      10,
      "Nạp SDK…",
      "kind=" + parsedEarly.kind + " · " + parsedEarly.provider,
      localJs("main.min.js")
    );

    global.__gdEventHandler = null;
    global.GD_OPTIONS = {
      gameId: parsedEarly.gdGameId || parsedEarly.gameId,
      loader: { enabled: true, sdk_version: "1.15.2", _: 55 },
      onEvent: function (event) {
        if (bootDebug) console.log("[loadSdk] onEvent:", event && event.name, event);
        if (typeof global.__gdEventHandler === "function") {
          try { global.__gdEventHandler(event); } catch (e) {}
        }
      }
    };

    try {
      await injectScript(localJs("main.min.js"), "gamedistribution-jssdk");
      var adSrc = localJs("admanager.js");
      setBootProgress("sdk", 22, "SDK đã vào trang", "Nạp AdManager mock…", adSrc);
      try {
        await injectScript(adSrc, "gd-admanager");
      } catch (adErr) {
        console.warn("[loadSdk] admanager.js load failed, fallback inline", adErr);
        ensureAdManager();
      }
      ensureAdManager();
      setBootProgress(
        "sdk",
        30,
        "SDK + AdManager sẵn sàng",
        "Chuyển sang phân tích URL (play2)",
        "gameId: " + parsedEarly.gameId + " · " + parsedEarly.kind
      );
      await bootWait(200);

      var result = await play2(parentPlayerUrl, options);

      await play(result.iframeUrl, {
        gameId: result.gameId,
        clear: false,
        fallbackMs: options.fallbackMs != null ? options.fallbackMs : 8000,
        onSdkStart: function () {
          setBootProgress("launch", 96, "Đang mở game…", "SDK_GAME_START", "gameId: " + result.gameId);
        },
        onBeforeIframe: function () {
          setBootProgress("launch", 100, "Vào game", "Hoàn tất", "gameId: " + result.gameId);
          markAllStepsDone();
          dismissBoot();
        }
      });

      return result;
    } catch (err) {
      console.error("[loadSdk]", err);
      showBootError((err && err.message) || String(err));
      throw err;
    }
  }

  // Public API
  global.loadSdk = loadSdk;
  global.play2 = play2;
  global.play = play;
  global.clearPage = clearPage;
  global.parsePlayUrl = parsePlayUrl;
  global.parseParentPlayerUrl = parseParentPlayerUrl;
})(typeof window !== "undefined" ? window : this);
