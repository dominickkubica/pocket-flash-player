# Pocket Flash Player

A touch-friendly, offline front end for [Ruffle](https://ruffle.rs), the open-source Flash emulator, made for playing The Space Game on an iPhone in full-screen landscape, with rebuilt Bloons TD 4 and Bloons TD 5 beside it. It plays game files that you supply yourself.

**No game files are included.** Files you add are kept in your own browser. This project is not affiliated with the games' creators, who keep all rights to them.

## Code

Plain scripts with no build step. They share one global scope and load in this order:

| File | What it does |
| --- | --- |
| `js/config.js` | Game list and shared helpers |
| `js/debug.js` | Debug log that the player can copy |
| `js/store.js` | Reads zips and keeps game files in IndexedDB |
| `js/settings.js` | Screen shape and graphics settings |
| `js/server.js` | Answers the games' requests to servers that no longer exist |
| `js/audio.js` | Sound start-up on iOS |
| `js/library.js` | Home screen |
| `js/phone.js` | Rearranges a copy of the game, in memory, for a wide screen |
| `js/player.js` | Starts and quits a game |
| `js/saves.js` | Autosave, and copying or pasting progress |
| `js/layout.js` | Screen measurements and coordinate conversion |
| `js/keys.js` | Side buttons and the in-game menu |
| `js/touch.js` | Turns touches into mouse input |
| `js/main.js` | Start-up |
| `native/` | The Space Game rebuilt without Flash: rules in WebAssembly, drawing in WebGL 2. It reads the game file kept by this player |
| `bloons/` | Bloons TD 4 rebuilt in the same way, a page of its own. It keeps its file in the database `bloons-native` and its progress under `bloons-native/`; `bloons/web/save.js` is also loaded by the player to copy that progress |
| `bloons5/` | Bloons TD 5 rebuilt in the same way, a page of its own. It works its tables out from your own zip on the phone. Its file is in the database `bloons5-native`, its progress under `bloons5-native/`; `bloons5/web/ui/profile.js` is also loaded by the player to copy that progress |

After changing any file, bump `VERSION` in `sw.js`, and list new files there.

Never rename the `pocket-flash` database, its stores, the saved-game keys or the game addresses: existing progress depends on them.

`ruffle/` holds a modified build of Ruffle 0.5.0, under Ruffle's own MIT / Apache-2.0 licenses, found there. The changes make it faster and, with the `smoothMotion` option, show motion between the frames of a game without changing what the game does: `ruffle/engine.patch` is the difference from Ruffle's `v0.5.0` tag, and `ruffle/wgpu-hal.patch` the difference from the `wgpu-hal` 27.0.4 crate, which goes in `vendor/wgpu-hal` with that patch applied. Build it as Ruffle's `web/README.md` describes, with `lto="fat"` and `codegen-units=1` for the `web-wasm-extensions` profile, then drop the names section from the result. `ruffle-old/` is the unmodified Ruffle 0.5.0 build for devices without WebAssembly SIMD (iOS before 16.4); `js/engine.js` picks between them.
