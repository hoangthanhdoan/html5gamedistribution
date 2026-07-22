/**
 * PARENT PAGE ONLY — debug hook.
 * Load AFTER GameDistribution SDK on the parent page.
 * Does not modify game iframe / game.js.
 */
(function () {
  if (window.__PARENT_SDK_DEBUG_INSTALLED__) return;
  window.__PARENT_SDK_DEBUG_INSTALLED__ = true;

  function notify(title, detail) {
    var msg = "[PARENT SDK DEBUG] " + title;
    try {
      if (detail !== undefined) {
        msg += "\n" + (typeof detail === "string" ? detail : JSON.stringify(detail));
      }
    } catch (e) {
      msg += "\n" + String(detail);
    }
    console.log(msg, detail);
    alert(msg);
  }

  function wrapShowAd(api, label) {
    if (!api || typeof api.showAd !== "function" || api.__parentShowAdWrapped) return false;
    var original = api.showAd.bind(api);
    api.showAd = function (adType, options) {
      notify("SHOW ADS tren TRANG CHA (" + label + ")", {
        adType: adType || "(default)",
        options: options || null,
        frame: window === window.top ? "parent/top" : "iframe"
      });
      return original.apply(this, arguments);
    };
    api.__parentShowAdWrapped = true;
    console.log("[PARENT SDK DEBUG] wrapped", label + ".showAd");
    return true;
  }

  function wrapOnEvent() {
    var opts = window.GD_OPTIONS;
    if (!opts || opts.__parentOnEventWrapped) return;
    var original = typeof opts.onEvent === "function" ? opts.onEvent.bind(opts) : null;
    opts.onEvent = function (event) {
      var name = event && event.name;
      if (name) console.log("[PARENT SDK DEBUG] onEvent:", name, event);
      // Alert when parent finishes ad flow / starts game
      if (name === "SDK_GAME_START" || name === "SDK_GAME_PAUSE" || name === "AD_ERROR") {
        notify("onEvent callback: " + name, event);
      }
      if (original) return original(event);
    };
    opts.__parentOnEventWrapped = true;
  }

  wrapOnEvent();

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    wrapOnEvent();
    var ok = false;
    if (window.gdsdk) ok = wrapShowAd(window.gdsdk, "gdsdk") || ok;
    if (window.gdApi) ok = wrapShowAd(window.gdApi, "gdApi") || ok;
    if (ok || tries > 300) clearInterval(timer);
  }, 100);

  console.log("[PARENT SDK DEBUG] hook script loaded on parent page");
})();
