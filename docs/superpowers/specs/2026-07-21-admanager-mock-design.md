# AdManager mock — design

**Date:** 2026-07-21  
**Status:** approved

## Goal
Replace real GameDistribution ads on the parent page with a mock `AdManager` that always reports ready, shows an `alert`, then fires the GD event flow so the game/player continues.

## Approach
Wrap `gdsdk.showAd` / `gdApi.showAd` (do **not** call the original network ad). Route into `AdManager.show(type, callback)`.

## API
- `AdManager.isReady()` → always `true`
- `AdManager.show(type, callback)` → alert → events → callback
- `AdManager.install()` → hook `gdsdk` / `gdApi` (poll until present)

## Alert mapping
- `rewarded` / `reward` → `reward+test`
- everything else (default, interstitial, preroll, midroll, …) → `inter+test`

## Event sequence (option C)
1. `SDK_GAME_PAUSE`
2. `alert(...)`
3. if rewarded → `SDK_REWARDED_WATCH_COMPLETE`
4. `SDK_GAME_START`
5. invoke `showAd` options/callback if any

## Integration
- File: `js/admanager.js`
- Loaded from `loadsdk.js` after local SDK (replaces `parent-sdk-debug.js` for the ad path)
- Emits via `window.GD_OPTIONS.onEvent`
