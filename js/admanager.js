/**
 * AdManager — mock ads for local parent player.
 *
 * - isReady() luôn true
 * - show() → alert(inter+test|reward+test) → PAUSE/START events
 * - Patch sâu gdsdk.showAd (instance + prototype) + giữ re-patch
 * - Nếu midroll vẫn lọt SDK thật và AD_ERROR → vẫn alert mock (recovery)
 */
(function (global) {
  "use strict";

  var MOCK_FLAG = "__isAdManagerMock";
  var inMock = false;
  var lastMockAt = 0;

  function normalizeType(adType) {
    if (adType && typeof adType === "object") {
      adType = adType.adType || adType.type || adType.name || "";
    }
    var t = String(adType == null ? "" : adType).toLowerCase();
    if (t.indexOf("reward") !== -1) return "reward";
    return "inter";
  }

  function alertLabel(kind) {
    return kind === "reward" ? "reward+test" : "inter+test";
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
   * @param {*} adType
   * @param {function|object} [callbackOrOptions]
   * @param {{ silentEvents?: boolean }} [flags] silentEvents=true khi recovery từ AD_ERROR
   */
  function mockShowAd(adType, callbackOrOptions, flags) {
    flags = flags || {};
    var kind = normalizeType(adType);
    var label = alertLabel(kind);
    var options = null;
    var callback = null;

    if (typeof callbackOrOptions === "function") {
      callback = callbackOrOptions;
    } else if (callbackOrOptions && typeof callbackOrOptions === "object") {
      options = callbackOrOptions;
      callback =
        options.callback ||
        options.onComplete ||
        options.onSuccess ||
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
    try {
      if (!flags.silentEvents) {
        emit("SDK_GAME_PAUSE", {
          adType: kind === "reward" ? "rewarded" : "interstitial"
        });
      }

      alert(label);

      if (!flags.silentEvents) {
        if (kind === "reward") {
          emit("SDK_REWARDED_WATCH_COMPLETE", { adType: "rewarded" });
        }
        emit("SDK_GAME_START", {
          adType: kind === "reward" ? "rewarded" : "interstitial"
        });
      }

      invokeMaybe(callback, [{ name: "SDK_GAME_START", mock: true, kind: kind }]);
      if (options) invokeMaybe(options.onFinish || options.afterAd);
    } finally {
      inMock = false;
    }

    return Promise.resolve({ ok: true, kind: kind, label: label });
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

  function forceShowAdOnObject(api, label) {
    if (!api || (typeof api !== "object" && typeof api !== "function")) return false;
    if (api.showAd && api.showAd[MOCK_FLAG]) return true;

    var handler = makeHandler(label);
    var ok = false;

    try {
      api.showAd = handler;
      ok = !!(api.showAd && api.showAd[MOCK_FLAG]);
    } catch (e1) {}

    try {
      Object.defineProperty(api, "showAd", {
        configurable: true,
        enumerable: true,
        writable: true,
        value: handler
      });
      ok = !!(api.showAd && api.showAd[MOCK_FLAG]);
    } catch (e2) {}

    // Soft stubs — đừng phá các method khác
    try {
      if (typeof api.preloadAd !== "function" || !api.preloadAd[MOCK_FLAG]) {
        var pre = function () {
          return Promise.resolve();
        };
        pre[MOCK_FLAG] = true;
        api.preloadAd = pre;
      }
    } catch (e3) {}

    if (ok && !api.__adManagerLogged) {
      console.log("[AdManager] wrapped " + label + ".showAd");
      api.__adManagerLogged = true;
    }
    return ok;
  }

  function patchPrototypeChain(api, label) {
    if (!api) return;
    var o = api;
    var depth = 0;
    while (o && depth < 8) {
      forceShowAdOnObject(o, label + protoSuffix(depth));
      try {
        o = Object.getPrototypeOf(o);
      } catch (e) {
        break;
      }
      depth++;
    }
  }

  function protoSuffix(depth) {
    return depth === 0 ? "" : ".[[proto" + depth + "]]";
  }

  function patchAll() {
    var ok = false;
    if (global.gdsdk) {
      ok = forceShowAdOnObject(global.gdsdk, "gdsdk") || ok;
      patchPrototypeChain(global.gdsdk, "gdsdk");
    }
    if (global.gdApi) {
      ok = forceShowAdOnObject(global.gdApi, "gdApi") || ok;
      patchPrototypeChain(global.gdApi, "gdApi");
    }
    return ok;
  }

  function wrapGdOptionsOnEvent() {
    var opts = global.GD_OPTIONS;
    if (!opts || opts.__adManagerOnEventWrapped) return;
    var original = typeof opts.onEvent === "function" ? opts.onEvent.bind(opts) : null;

    opts.onEvent = function (event) {
      var name = event && event.name;

      // Midroll/preroll vẫn đi SDK thật → AD_ERROR: vẫn cho user thấy mock alert
      if (
        name === "AD_ERROR" &&
        !inMock &&
        !event.mock &&
        Date.now() - lastMockAt > 800
      ) {
        var pos =
          (event.data && (event.data.adPosition || event.data.adType)) ||
          event.adPosition ||
          "interstitial";
        console.warn("[AdManager] AD_ERROR recovery → mock alert", event.message || event);
        try {
          mockShowAd(pos, null, { silentEvents: true });
        } catch (e) {
          console.warn("[AdManager] recovery failed", e);
        }
      }

      if (original) return original(event);
    };
    opts.__adManagerOnEventWrapped = true;
    console.log("[AdManager] wrapped GD_OPTIONS.onEvent (AD_ERROR recovery)");
  }

  function installGdsdkSetterTrap() {
    if (global.__ADMANAGER_GDSDK_TRAP__) return;
    global.__ADMANAGER_GDSDK_TRAP__ = true;

    var current = global.gdsdk;
    try {
      Object.defineProperty(global, "gdsdk", {
        configurable: true,
        enumerable: true,
        get: function () {
          return current;
        },
        set: function (v) {
          current = v;
          if (v) {
            forceShowAdOnObject(v, "gdsdk(set)");
            patchPrototypeChain(v, "gdsdk(set)");
          }
        }
      });
      if (current) {
        forceShowAdOnObject(current, "gdsdk");
        patchPrototypeChain(current, "gdsdk");
      }
      console.log("[AdManager] installed window.gdsdk setter trap");
    } catch (e) {
      console.warn("[AdManager] gdsdk setter trap failed", e);
    }
  }

  var AdManager = {
    isReady: function () {
      return true;
    },
    show: mockShowAd,
    install: function () {
      installGdsdkSetterTrap();
      wrapGdOptionsOnEvent();
      patchAll();
      if (!global.__ADMANAGER_PATCH_TIMER__) {
        global.__ADMANAGER_PATCH_TIMER__ = setInterval(function () {
          wrapGdOptionsOnEvent();
          patchAll();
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
