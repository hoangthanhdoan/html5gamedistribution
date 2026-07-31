/**
 * AdManager — mock ads for local parent player.
 *
 * - isReady() luôn true
 * - show() → inter: alert; reward: confirm OK/Cancel → PAUSE / COMPLETE|ERROR / START
 * - Patch gdsdk/gdApi/sdkWrapper.showAd (+ showDisplayAd/showBanner)
 * - Chặn postMessage gd-sdk showAd từ game iframe
 * - Gỡ DOM quảng cáo thật (IMA / AdSense) để không chồng lên mock
 */
(function (global) {
  "use strict";

  var MOCK_FLAG = "__isAdManagerMock";
  var inMock = false;
  var lastMockAt = 0;
  var STYLE_KILL_ID = "gd-admanager-kill-real-ads";

  function normalizeType(adType) {
    if (adType && typeof adType === "object") {
      adType = adType.adType || adType.type || adType.name || adType.position || "";
    }
    var t = String(adType == null ? "" : adType).toLowerCase();
    if (t.indexOf("reward") !== -1) return "reward";
    return "inter";
  }

  function alertLabel(kind) {
    return kind === "reward" ? "reward+test" : "inter+test";
  }

  function injectKillCss() {
    if (document.getElementById(STYLE_KILL_ID)) return;
    var el = document.createElement("style");
    el.id = STYLE_KILL_ID;
    el.textContent =
      '#gdsdk__advertisement,#gdsdk__advertisement_video,#gdsdk__advertisement_slot,' +
      '#gdsdk__loading,#gdsdk__display,#gd__skip__ad,.gd__skip__ad,.gd__reward__span,' +
      'iframe[src*="imasdk"],iframe[src*="doubleclick"],iframe[src*="googlesyndication"],' +
      'iframe[id^="aswift"],iframe[name^="google_ads"],iframe[id^="google_ads"],' +
      'div[id^="aswift"],div[id^="google_ads_iframe"],div[id*="google_ads"],div[class*="ima-"],' +
      'div[id^="adContainer"],div[class*="ad-container"],#ima-ad-container,' +
      '.videoAdUi,.ad-showing,div[class*="VideoAd"]{' +
      "display:none!important;visibility:hidden!important;pointer-events:none!important;" +
      "width:0!important;height:0!important;opacity:0!important;z-index:-1!important}";
    (document.head || document.documentElement).appendChild(el);
  }

  /** Gỡ overlay/iframe QC thật mà SDK vẫn tạo song song với mock */
  function tearDownRealAds() {
    injectKillCss();

    var nodes = document.querySelectorAll(
      '#gdsdk__advertisement,#gdsdk__advertisement_video,#gdsdk__advertisement_slot,' +
        '#gdsdk__loading,#gdsdk__display,#gd__skip__ad,.gd__skip__ad,' +
        'iframe[src*="imasdk"],iframe[src*="doubleclick"],iframe[src*="googlesyndication"],' +
        'iframe[id^="aswift"],iframe[name^="google_ads"],iframe[id^="google_ads"],' +
        'div[id^="aswift"],div[id^="google_ads_iframe"],div[id*="google_ads_iframe"],' +
        'div[class*="ima-ad"],div[id^="adContainer"],#ima-ad-container'
    );
    if (!nodes.length) return;

    try {
      if (global.gdsdk && typeof global.gdsdk.cancelAd === "function") {
        global.gdsdk.cancelAd();
      }
    } catch (e0) {}

    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.id === "game") continue;
      try {
        if (n.parentNode) n.parentNode.removeChild(n);
      } catch (e2) {
        try {
          n.style.cssText =
            "display:none!important;visibility:hidden!important;pointer-events:none!important";
        } catch (e3) {}
      }
    }
  }

  /** Forward event vào game iframe (protocol gd-sdk-on-event) */
  function forwardToGameFrame(event) {
    try {
      var iframe = document.getElementById("game");
      if (!iframe || !iframe.contentWindow) return;
      var origin = "*";
      try {
        origin = new URL(iframe.src).origin;
      } catch (e0) {}
      iframe.contentWindow.postMessage(
        { type: "gd-sdk-on-event", event: event },
        origin === "null" ? "*" : origin
      );
    } catch (e) {
      console.warn("[AdManager] forwardToGameFrame error", e);
    }
  }

  function emit(name, extra) {
    var event = { name: name, mock: true };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) event[k] = extra[k];
      }
    }
    console.log("[AdManager] emit:", name, event);
    try {
      if (global.GD_OPTIONS && typeof global.GD_OPTIONS.onEvent === "function") {
        global.GD_OPTIONS.onEvent(event);
      }
    } catch (e) {
      console.warn("[AdManager] onEvent error", e);
    }
    forwardToGameFrame(event);
    return event;
  }

  function invokeMaybe(fn, args) {
    if (typeof fn === "function") {
      try {
        fn.apply(null, args || []);
      } catch (e) {
        console.warn("[AdManager] callback error", e);
      }
    }
  }

  /**
   * Reward: OK = success / Cancel = fail.
   * Inter: alert → START.
   */
  function mockShowAd(adType, callbackOrOptions, flags) {
    flags = flags || {};
    var kind = normalizeType(adType);
    var label = alertLabel(kind);
    var options = null;
    var onSuccess = null;
    var onError = null;

    if (typeof callbackOrOptions === "function") {
      onSuccess = callbackOrOptions;
    } else if (callbackOrOptions && typeof callbackOrOptions === "object") {
      options = callbackOrOptions;
      onSuccess =
        options.callback ||
        options.onComplete ||
        options.onSuccess ||
        options.onRewarded ||
        null;
      onError =
        options.onError ||
        options.onFail ||
        options.onCancel ||
        null;
    }

    console.log("[AdManager] show", {
      adType: adType == null ? "(default)" : adType,
      kind: kind,
      label: label,
      silentEvents: !!flags.silentEvents
    });

    inMock = true;
    lastMockAt = Date.now();
    var success = true;
    try {
      tearDownRealAds();

      if (!flags.silentEvents) {
        emit("SDK_GAME_PAUSE", {
          adType: kind === "reward" ? "rewarded" : "interstitial"
        });
      }

      if (kind === "reward") {
        success = confirm(
          label +
            "\n\nOK = xem video thành công (SDK_REWARDED_WATCH_COMPLETE)\n" +
            "Cancel = thất bại / hủy (AD_ERROR)"
        );
      } else {
        alert(label);
        success = true;
      }

      tearDownRealAds();

      if (!flags.silentEvents) {
        if (kind === "reward" && success) {
          emit("SDK_REWARDED_WATCH_COMPLETE", { adType: "rewarded" });
        }
        if (kind === "reward" && !success) {
          emit("AD_SDK_CANCELED", { adType: "rewarded", message: "mock cancel" });
          emit("AD_ERROR", {
            adType: "rewarded",
            message: "mock rewarded failed / canceled"
          });
        }
        emit("SDK_GAME_START", {
          adType: kind === "reward" ? "rewarded" : "interstitial",
          rewarded: kind === "reward" ? success : undefined
        });
      }

      if (success) {
        invokeMaybe(onSuccess, [
          { name: "SDK_REWARDED_WATCH_COMPLETE", mock: true, kind: kind, ok: true }
        ]);
        if (options) invokeMaybe(options.onFinish || options.afterAd, [{ ok: true }]);
      } else {
        invokeMaybe(onError, [
          { name: "AD_ERROR", mock: true, kind: kind, ok: false }
        ]);
        if (options) invokeMaybe(options.onFinish || options.afterAd, [{ ok: false }]);
      }
    } finally {
      inMock = false;
      tearDownRealAds();
    }

    if (success) {
      return Promise.resolve({ ok: true, kind: kind, label: label });
    }
    return Promise.reject({ ok: false, kind: kind, label: label, reason: "canceled" });
  }

  mockShowAd[MOCK_FLAG] = true;

  function makeHandler(label) {
    var handler = function (adType, options) {
      console.log("[AdManager] intercepted " + label + ".showAd", adType, options);
      return mockShowAd(adType, options);
    };
    handler[MOCK_FLAG] = true;
    return handler;
  }

  function makeDisplayHandler(label) {
    var handler = function () {
      console.log("[AdManager] intercepted " + label + " → mock inter");
      return mockShowAd("interstitial");
    };
    handler[MOCK_FLAG] = true;
    return handler;
  }

  function forceMethod(api, name, handler, label) {
    if (!api) return false;
    try {
      if (api[name] && api[name][MOCK_FLAG]) return true;
    } catch (e0) {}
    var ok = false;
    try {
      api[name] = handler;
      ok = !!(api[name] && api[name][MOCK_FLAG]);
    } catch (e1) {}
    try {
      Object.defineProperty(api, name, {
        configurable: true,
        enumerable: true,
        writable: true,
        value: handler
      });
      ok = !!(api[name] && api[name][MOCK_FLAG]);
    } catch (e2) {}
    if (ok) console.log("[AdManager] wrapped " + label + "." + name);
    return ok;
  }

  function forceShowAdOnObject(api, label) {
    if (!api || (typeof api !== "object" && typeof api !== "function")) return false;
    var ok = forceMethod(api, "showAd", makeHandler(label), label);
    forceMethod(api, "showDisplayAd", makeDisplayHandler(label + ".showDisplayAd"), label);
    forceMethod(api, "showBanner", makeDisplayHandler(label + ".showBanner"), label);
    try {
      if (typeof api.preloadAd !== "function" || !api.preloadAd[MOCK_FLAG]) {
        var pre = function () {
          return Promise.resolve();
        };
        pre[MOCK_FLAG] = true;
        api.preloadAd = pre;
      }
    } catch (e3) {}
    return ok;
  }

  function patchPrototypeChain(api, label) {
    if (!api) return;
    var o = api;
    var depth = 0;
    while (o && depth < 8) {
      forceShowAdOnObject(o, label + (depth === 0 ? "" : ".[[proto" + depth + "]]"));
      try {
        o = Object.getPrototypeOf(o);
      } catch (e) {
        break;
      }
      depth++;
    }
  }

  function patchAll() {
    var ok = false;
    ["gdsdk", "gdApi", "sdkWrapper"].forEach(function (key) {
      if (global[key]) {
        ok = forceShowAdOnObject(global[key], key) || ok;
        patchPrototypeChain(global[key], key);
      }
    });
    return ok;
  }

  function wrapGdOptionsOnEvent() {
    var opts = global.GD_OPTIONS;
    if (!opts || opts.__adManagerOnEventWrapped) return;
    var original = typeof opts.onEvent === "function" ? opts.onEvent.bind(opts) : null;

    opts.onEvent = function (event) {
      var name = event && event.name;

      if (
        name === "AD_ERROR" &&
        !inMock &&
        !event.mock &&
        Date.now() - lastMockAt > 800
      ) {
        var pos =
          (event.data && (event.data.adPosition || event.data.adType)) ||
          event.adPosition ||
          event.adType ||
          "interstitial";
        var isReward = String(pos).toLowerCase().indexOf("reward") !== -1;
        console.warn("[AdManager] AD_ERROR recovery → mock", pos, event.message || event);
        try {
          mockShowAd(pos, null, { silentEvents: !isReward });
        } catch (e) {
          console.warn("[AdManager] recovery failed", e);
        }
      }

      if (name && !event.mock && /AD_|IMA|CONTENT_PAUSE/i.test(name)) {
        tearDownRealAds();
      }

      if (original) return original(event);
    };
    opts.__adManagerOnEventWrapped = true;
    console.log("[AdManager] wrapped GD_OPTIONS.onEvent (AD_ERROR recovery)");
  }

  function parseMessageData(raw) {
    if (raw == null) return null;
    if (typeof raw === "object") return raw;
    if (typeof raw === "string") {
      try {
        if (raw.indexOf("gd-sdk") !== -1 || raw.charAt(0) === "{") {
          return JSON.parse(raw);
        }
      } catch (e) {}
    }
    return null;
  }

  function installFrameShowAdIntercept() {
    if (global.__ADMANAGER_FRAME_SHOWAD__) return;
    global.__ADMANAGER_FRAME_SHOWAD__ = true;

    window.addEventListener(
      "message",
      function (ev) {
        var data = parseMessageData(ev.data);
        if (!data || data.type !== "gd-sdk" || data.method !== "showAd") return;

        ev.stopImmediatePropagation();

        var opts = data.options || {};
        var adType = opts.adType;
        var params = opts.params;
        if (adType == null) {
          try {
            var vals = Object.values(opts);
            if (vals.length) {
              adType = vals[0];
              if (params == null && vals.length > 1) params = vals[1];
            }
          } catch (e1) {}
        }

        console.log("[AdManager] intercepted frame postMessage showAd", adType, params);
        tearDownRealAds();
        mockShowAd(adType, params || opts);
      },
      true
    );
    console.log("[AdManager] installed gd-sdk frame showAd intercept");
  }

  function installGdsdkSetterTrap() {
    if (global.__ADMANAGER_GDSDK_TRAP__) return;
    global.__ADMANAGER_GDSDK_TRAP__ = true;

    function trapKey(key) {
      var current = global[key];
      try {
        Object.defineProperty(global, key, {
          configurable: true,
          enumerable: true,
          get: function () {
            return current;
          },
          set: function (v) {
            current = v;
            if (v) {
              forceShowAdOnObject(v, key + "(set)");
              patchPrototypeChain(v, key + "(set)");
            }
          }
        });
        if (current) {
          forceShowAdOnObject(current, key);
          patchPrototypeChain(current, key);
        }
        console.log("[AdManager] installed window." + key + " setter trap");
      } catch (e) {
        console.warn("[AdManager] " + key + " setter trap failed", e);
      }
    }

    trapKey("gdsdk");
    trapKey("gdApi");
    trapKey("sdkWrapper");
  }

  function installDomGuard() {
    if (global.__ADMANAGER_DOM_GUARD__) return;
    global.__ADMANAGER_DOM_GUARD__ = true;
    injectKillCss();
    tearDownRealAds();

    try {
      var obs = new MutationObserver(function () {
        tearDownRealAds();
      });
      obs.observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}

    setInterval(tearDownRealAds, 500);
  }

  var AdManager = {
    isReady: function () {
      return true;
    },
    show: mockShowAd,
    tearDownRealAds: tearDownRealAds,
    install: function () {
      installGdsdkSetterTrap();
      installFrameShowAdIntercept();
      installDomGuard();
      wrapGdOptionsOnEvent();
      patchAll();
      if (!global.__ADMANAGER_PATCH_TIMER__) {
        global.__ADMANAGER_PATCH_TIMER__ = setInterval(function () {
          wrapGdOptionsOnEvent();
          patchAll();
          tearDownRealAds();
        }, 250);
      }
      return true;
    },
    patchNow: patchAll
  };

  global.AdManager = AdManager;
  AdManager.install();
  console.log("[AdManager] loaded");
})(typeof window !== "undefined" ? window : this);
