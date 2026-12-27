# Orion Chat — Permanent Workspace Rules (`GEMINI.md`)

Before executing any deployment, release, or update publication, always follow `AI_UPDATE_SOP.md`.

## Updates Channel Policy
- **User-Facing Only (`postToUpdates`):** NEVER post backend changes, file sorting/modularization, CSS merges, Worker/Firebase security hardening, or internal refactors to `channel_orion_updates`. Only post updates that directly change what users see or can do in Orion, gated via `"postToUpdates": true` in `version.json`.

## Deployment Trigger Handling
Whenever asked to "deploy", "release", or "publish an update", execute all three phases in order:
1. **Web (`orion-web`):** Sync assets to `OrionWeb` and push to `main`.
2. **Mobile OTA (`orion-chat`):** Package `bundle.zip` (POSIX `/`, zero `.apk`), compute SHA-256, create GitHub Release on `1409yak/orion-chat`, update `version.json` with Worker URL (`"postToUpdates": true` only for user-facing changes, else `false`), push to `main`, and verify live Worker proxy SHA-256 parity.
3. **In-App Announcement:** ONLY if `"postToUpdates": true`, post to `channel_orion_updates`; silently skip otherwise.

## Script & Build Invariants
- Every file in `OrionWeb/js/` loaded via a non-module `<script>` tag in `OrionWeb/index.html` MUST be a classic IIFE with ZERO ES-module `import`/`export` syntax.
- Before every deploy, run `node --check` AND `new vm.Script(...)` parse validation on `OrionWeb/app.js` and every script in `OrionWeb/js/`.
- Package `bundle.zip` via `OrionTests/scripts/package-bundle.js` with strict POSIX forward slashes (`/`), zero `./` or `\`, and ZERO `.apk` files inside `bundle.zip`.
- Keep `"postToUpdates": false` in `version.json` unless explicitly requested. Never bump `apkVersion` / `apkUrl` on web-only OTAs.
- Never run `npm audit fix --force` on Capacitor packages.
- Never commit private keys, keystores, `.env*`, or `FIREBASE_PRIVATE_KEY` to Git; use `wrangler secret put` and keep `.gitignore` hardened.

## Locked-In UI & Mobile UX Invariants (DO NOT REGRESS)
- **Sticker / Emoji / GIF Picker (`#emoji-picker`):** Save/restore active tab, sticker pack, and exact `scrollTop` (`.picker-stickers-scroll` for Stickers) in composer mode via `orion_picker_state_v1`; capture `scrollTop` before `display: none`; hide `GIFs` in reaction mode without overwriting composer state; anchor above composer on mobile; `Escape` closes only `#emoji-picker` over Settings.
- **Auto-Scroll Target:** Always scroll `getChatScrollEl()` (`overflow-anchor: auto`, no smooth CSS scroll, no `content-visibility: auto` on `.message-item`); cancel pending auto-scroll snaps immediately on user `wheel`/`touchstart`; check `shouldAutoScroll` before append (`isOwnMessage || isPinnedToBottom || dist <= 180`); force-scroll own + pinned incoming (sync + rAF + 60ms + media `load`); preserve `isPinnedToBottom`.
- **Mobile Layout:** Dock `#o2-rail` in `#sidebar-footer-stack` on `<= 768px` (never under composer); keep keyboard open on `#send-btn` tap; unread dot on `#hamburger-unread-dot`; toasts below top header; `handleBackNavigation()` closes topmost overlay first.
- **Chat Media & Video:** Keep IndexedDB + `chatViewPool` + `CacheStorage`; YouTube as facade cards (zero passive `<iframe>`); dark frosted `Save` pill on unsaved GIFs; videos use native `<video controls playsinline>` (never Drive `/preview` `<iframe>` or floating download overlays).
- **Copy, Games & Themes:** Device-agnostic Settings copy; no forced auto-pass on Monopoly; sync game timers to `/.info/serverTimeOffset`; gate seasonal holiday themes (`valentine`, `stpatricks`, Computus `easter`, `halloween`, Christmas) via `isHolidayThemeVisible()`.
- **Flagship RAM & 120Hz Guards:** `flagship` tier (`14` pooled chats, `100` msgs × `60` chats, `450` RAM imgs, `28` videos, `8` pre-warmed); `mid`/`low` (`<=4GB`) lean; `pointerdown` pre-hydration, `img.decode()`, max-1920px WebP upload compression (skip GIF/animated WebP/docs).
- **Native Video Downloads:** Route video downloads via `window.Orion.native.downloadMedia` using keyless `drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t` (never `googleapis.com/drive/v3/files` or `blob:`), `Filesystem.downloadFile` to `Documents/Orion` + `<4KB` stat check + system fallback, skip `fetch()` on web, `suppressNextLock()` before external opens, and `preventDefault`/`stopPropagation`.
- **Bug Ledger Discipline:** Append 1-line invariant to `GEMINI.md` (under `8,000` bytes) and log changes in `BUG_LEDGER.md`.
- **Settings Modal:** Keep 940x720 desktop modal with 6 icon-labeled categories (`USER`/`APP`), unique IDs, sticky header + `×`/`ESC`, thin scrollbars, hairline rows, and mobile scrollable pills.
- **Auto-Scroll Target:** Always scroll actual overflow container (`getChatScrollEl()`), keep `overflow-anchor: auto`, no CSS `scroll-behavior: smooth` or `content-visibility: auto` on `.message-item`, cancel pending snaps on user `wheel`/`touchstart`, and force-scroll on own sent + pinned incoming messages.
- **Unified User Profile & Avatars:** Keep ONE single unified User Profile modal (`#user-view-modal`, `z-index: 1400`), never split mini + full profile modals, and render avatars via shared `window.Orion.ui.renderAvatarHtml()` / `applyAvatarFallback()` (never blank colored circles).
- **Modal Dismissal:** Channel/DM Details (`#orion-channel-details-backdrop`) and User Profile modals have top-right `×` and dismiss via backdrop, `Escape`, and Android Back (topmost first).
- **Unified Group/DM Hub:** One sidebar-tabbed Hub modal (860x680); hide DM-only `Block`/`Clear Chat` on Groups; show real group avatar + synced member count; single `setGroupMuteState()`.
- **Slash Commands & Picker Cache:** Register all 6 Games Library games in `SLASH_COMMANDS`; cache stickers/GIFs in IndexedDB + `orion-picker-cache-v1`.
- **No Visible `ESC` Hints:** Never render visible `ESC` text labels next to modal `×` buttons (keep keyboard `Escape` functional silently).
- **Group Editing & Co-Admin:** Only Owner, global Admin, and `coAdmin: true` roles may edit group info or access Management (UI + RTDB rules).
- **Permanent Quotes:** Store quotes as standalone `quoteHallOfFame` snapshots independent of 5-day auto-delete message sweeps.
- **Display Name Source of Truth:** Always resolve display names from live RTDB `users/{uid}` (synced into `local-store.js` and Auth `updateProfile`) — never read raw `currentUser.displayName` directly when stamping `senderName` or rendering the Share menu.
- **Share Sheet Recipients:** Always resolve DM recipients by the *other* participant's UID (`uid !== currentUser.uid`) using live user profiles + shared avatars, deduplicate by canonical `dm:<otherUid>` / `group:<groupId>` / `saved`, and sort by latest interaction timestamp matching the DMs sidebar.

<!-- agy-fast:swarm-cli:start -->
## agy-fast Worker CLI (only when `mcp_agy-fast_fast_*` tools are absent)
If `mcp_agy-fast_fast_*` MCP tools are NOT mounted (e.g., Swarm workers / subagents), batch multi-op calls via `run_command` instead of serial `rg`/`find`/multi-`edit_file` turns (keep parallel `read_file` for `<=3` known-small files or known line ranges):
- `node "C:/Users/HP User/.gemini/config/plugins/agy-fast/dist/mcp-server.mjs" --cli search --path <dir> --text "foo" --git "status --short"` (per-query modifiers precede each query)
- `node "C:/Users/HP User/.gemini/config/plugins/agy-fast/dist/mcp-server.mjs" --cli outline --skeleton a.ts b.ts` (before reading `>800`-line or `>=3` unknown files)
- `node "C:/Users/HP User/.gemini/config/plugins/agy-fast/dist/mcp-server.mjs" --cli slice a.ts:1-60 b.ts::Sym` | `node "C:/Users/HP User/.gemini/config/plugins/agy-fast/dist/mcp-server.mjs" --cli edit --best-effort --stdin` (omit `startLine`/`endLine` on unique blocks) | `node "C:/Users/HP User/.gemini/config/plugins/agy-fast/dist/mcp-server.mjs" --cli check --compact "c1" "c2"`
If `mcp_agy-fast_fast_*` IS mounted, follow plugin rules instead (`node "C:/Users/HP User/.gemini/config/plugins/agy-fast/dist/mcp-server.mjs" --cli --help` for full flags).
<!-- agy-fast:swarm-cli:end -->
