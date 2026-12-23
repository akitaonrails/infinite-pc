# Infinite Mac: technical research notes

- Repo: https://github.com/mihaip/infinite-mac. Studied at HEAD `1f72013c2`, committed 2026-12-22. Submodules were not fetched.
- Live site: https://infinitemac.org
- Blog series: https://blog.persistent.info/search/label/Infinite%20Mac
- Paths below are relative to the clone root. "Blog" means a fact from a post, which may be older than the current code. Where the two disagree, this report says so.

---

## 1. Architecture

### 1.1 Emulators and how each was ported

Declared in `src/emulator/common/emulators.ts` (`EmulatorType`) and `.gitmodules`. Each one is a fork that lives in a submodule.

| Emulator | Fork (submodule) | Used for | Build (README "Building the emulators") | Output in `src/emulator/worker/emscripten/` |
|---|---|---|---|---|
| Basilisk II | github.com/mihaip/macemu, branch `infinite-mac-kanjitalk755` | 68K, System 7 to 8.1 | `_embootstrap.sh`, `_emconfigure.sh`, `make` | BasiliskII.wasm, 1.7 MB |
| SheepShaver | same macemu fork | PPC, Mac OS 8.5 to 9.x | `_emconfigure.sh`, `make` | SheepShaver.wasm, 0.7 MB |
| Mini vMac | github.com/mihaip/minivmac | 128K, 512Ke, Plus, SE, II, IIx (one wasm per model) | `emscripten_setup.sh -m <model>` | minivmac-*.wasm, 0.8 to 1.1 MB each |
| DingusPPC | github.com/mihaip/dingusppc | PowerMac 6100/7200/7300/7500/9500, G3, iMac, Mac OS X 10.1, BeOS | `emcmake cmake`, `make dingusppc` | dingusppc.wasm, 2.1 MB |
| Previous | github.com/mihaip/previous | NeXT Computer, cube, station, Turbo Color | `emcmake cmake -DENABLE_RENDERING_THREAD=0` | previous.wasm, 2.9 MB |
| PearPC | github.com/mihaip/pearpc | Mac OS X 10.2 to 10.4 (G4) | `_emconfigure.sh`, `make` | ppc.wasm, 0.7 MB |
| Snow (Rust) | github.com/mihaip/snow | Most 68K machines now: 19 of the 41 machine definitions, plus A/UX | `cargo build -r -p snow_frontend_im --target wasm32-unknown-emscripten` | snow.wasm, 6.1 MB |

Toolchain and build details:

- **Toolchain** (`Dockerfile`): Ubuntu 24.04 and emsdk **6.0.11**. The image also builds mpfr for the Basilisk II FPU (`_em_build_mpfr.sh`) and installs Rust 1.95 with the `wasm32-unknown-emscripten` and `wasm32-unknown-unknown` targets, plus wasm-bindgen.
- **Build scripts**: `scripts/rebuild-emulators.sh` rebuilds everything. `scripts/import-emulator.sh` copies the output into `src/emulator/worker/emscripten/`. The generated wasm and js files are committed, about 21 MB in total.
- **Other WASM pieces**: StuffIt and PICT decoders are Rust crates built with wasm-bindgen (`src/stuffit/README.md`, `src/pict/`).
- **Machine definitions**: `src/defs/machines.ts` (41 machines) and the ROMs in `src/Data/*.rom`. The ROMs are committed to the repo.

Porting history from the blog:

- Basilisk II started from James Friend's 2017 Emscripten port, then rebased on kanjitalk755's fork. From the 2022 launch post and the 2022 review.
- The SheepShaver port used mpfr FPU emulation to fix Calculator and scrollbar bugs. 2022 review.
- Mini vMac was ported from scratch, without SDL, using its own `OSGLUESC.c` glue. https://blog.persistent.info/2023/03/infinitemac-dot-org.html
- DingusPPC: the SDL layer was rejected. The author also implemented the ADB keyboard. Boot was 2.5x faster after preventing inlining of `ppc_exec_inner`, because Emscripten's setjmp/longjmp were causing JS-to-WASM transitions on every instruction. https://blog.persistent.info/2023/12/dingusppc.html
- Previous was the 5th port. SDL was stubbed out (`src/gui-js/jsgui.c`, `nd_js.cpp`), and the same setjmp wrapper fix was applied. https://blog.persistent.info/2024/03/infinite-mac-nextstep.html
- PearPC was the 6th port. https://blog.persistent.info/2025/03/infinite-mac-os-x.html
- Snow is integrated through a new `frontend_im` crate. The author used Claude Code and Codex for the Rust glue. https://blog.persistent.info/2026/09/infinite-mac-snow-and-aux.html

### 1.2 Threading model

Each emulator runs in a **dedicated Web Worker** (`src/emulator/worker/worker.ts`) that the UI creates in `src/emulator/ui/ui.ts`. The Emscripten module is instantiated with `WebAssembly.instantiateStreaming`. An `EmulatorWorkerApi` object is injected as `globalThis.workerApi`, and the C/C++ side calls into it for blits, disk I/O, input polling and idle-wait (`worker.ts`, around line 952).

The emulator loop never yields to the event loop. Every bridge therefore works synchronously, in one of two modes:

**SharedArrayBuffer mode**, chosen when `typeof SharedArrayBuffer !== "undefined"` (`src/app/Mac.tsx:263-269`):

- *Video* (`src/emulator/ui/video.ts`): a SAB screen buffer sized for at least 1600×1200×4, a video-mode SAB, and dirty-rect unions.
- *Input* (`src/emulator/ui/input.ts`): an `Int32Array` SAB guarded by a lock built on `Atomics.compareExchange`, `Atomics.store` and `Atomics.notify`.
- *Idle and pause* (`src/emulator/worker/input.ts`): `Atomics.wait` suspends the emulator until input arrives or the next frame is due.
- *Files* (`ui/files.ts`): a 1 MB SAB carrying JSON actions.
- *Clipboard* (`ui/clipboard.ts`): a 10 KB SAB.
- *Audio* (`ui/audio.ts`, `emulator-audio-worklet.ts`): a `ringbuf.js` SAB ring buffer, read by an **AudioWorklet**.

**COOP/COEP**: `worker/index.ts` `applyCommonHeaders()` sets these on every response:

- `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.
- `Service-Worker-Allowed: /`.
- `X-Frame-Options: DENY`, except on `/embed`, which gets `Cross-Origin-Resource-Policy: cross-origin` instead.

**Fallback mode, without SAB.** This is forced with `?debug_fallback=true`.

- *Input and commands*: the page `postMessage`s commands to the **service worker** (`src/emulator/emulator-service-worker.ts`, `"worker-command"`). The emulator worker polls with **synchronous XHR** to `./worker-commands` and `./worker-idlewait?timeout=` (`worker.ts:690,752,771`). The service worker answers those fetches from its queue.
- *Video and audio*: frames go out with ordinary `postMessage`, and audio reaches the worklet over its message port.
- The 2021 blog version used `importScripts` instead of XHR: https://blog.persistent.info/2021/08/worker-loop.html
- Fallback was still about 5% of users in December 2023 (DingusPPC post).

**Other threads:**

- The **service worker** also handles disk-chunk caching and prefetch (§2).
- Each StuffIt archive gets its own decoder worker.
- A small worker probes for OPFS support (`src/lib/canSaveDisks-worker.ts`).

**Input details:**

- DingusPPC, Previous and PearPC accept only mouse deltas (`emulatorNeedsMouseDeltas`). They use Pointer Lock, plus a virtual trackpad on mobile (`ui/trackpad.ts`).
- Basilisk II, SheepShaver and Snow can take either absolute coordinates or deltas.

**Speed and pause:**

- `src/emulator/worker/speed-governor.ts` throttles execution by instruction count, using Mini vMac's speed scale.
- Auto-pause uses `IntersectionObserver` and `visibilitychange` (2025 embedding post).

**Networking**: AppleTalk over a virtual LAN, carried by a Cloudflare **Durable Object** `EthernetZone` (`worker/ethernet-zone.ts`, route `/zone/<name>`). Basilisk II and SheepShaver only. https://blog.persistent.info/2022/07/infinite-mac-networking.html

---

## 2. Disk images

### 2.1 How disks are built

Everything starts from `scripts/import-disks.py`.

**System images** (`build_system_image`):

- Source images come from `Images/*.dsk` (Git LFS), or from **GitHub Releases** for the large ones. `scripts/disks.py` has 47 `releases/download` URLs, for example `releases/download/mac-os-disk-images-2025-11-30/Mac.OS.8.5.HD.dsk.zip`.
- At build time, a placeholder Stickies (or TeachText) file inside the image is found by byte search and overwritten with generated content: the changelog, tips and a welcome note (`scripts/stickies.py`).
- The byte offsets of a placeholder `scrn` resource are recorded so the screen and NuBus setup can be patched at runtime (`ui/scrn-resource-overlay.ts`). BeOS screen settings are handled the same way.

**"Infinite HD"** (`build_library_images` in `scripts/library.py`) is built in five variants: `Infinite HD.dsk`, `HD6` (System 6), `HDX` (Mac OS X), NeXT and BeOS.

- **Sources**: `Library/<Category>/*.json` manifests (`src_url` plus flags such as `needs_system_7`) or snapshotted `.zip` folders. That is 261 JSON and 43 zip, about 300 items in 9 categories.
- **Assembly**: downloads are expanded with `unar`/`lsar` from the XADMaster fork (`.sit`, `.hqx`, `.bin`), and Finder metadata is copied over from `lsar -json`. The files are written into HFS with the Python **machfs** library. DMGs are imported too.
- **Desktop DB**: the native macOS Mini vMac and Basilisk II are run to rebuild the desktop database. The developer has to shut them down manually. Basilisk boots Mac OS 8.1 so the DB is valid for every classic OS version (`build_desktop_db`).

**Helper disks**: `Saved HD.dsk` and `The Outside World.dsk` start from mostly empty zipped images, with a Read Me injected (`build_additional_hd_image`).

### 2.2 Chunking and manifest

`write_chunked_image` in `scripts/import-disks.py` splits each image into chunks:

- `CHUNK_SIZE = 256 * 1024`.
- Each chunk is named by `blake2b(chunk, digest_size=16, salt=b"raw")` and stored as `<hash>.chunk`. That deduplicates chunks within and across images.
- All-zero chunks are skipped and recorded as `""`.

The manifest is `src/Data/<image>.json`, in the form `{name, totalSize, chunks:[hash…], chunkSize}`, with optional `scrnResourceOffsets` and `beosScreenSettings`. It is generated, not committed. The TS type is `EmulatorChunkedFileSpec` in `src/emulator/common/common.ts:110`.

The chunk URL is `${baseUrl}/${hash}.chunk#${index}` (`generateChunkUrl`, common.ts:137). The index goes in the fragment, so identical content gives the same HTTP cache key, while the service worker can still work out the next chunk.

**Change since the 2022 blog**: chunks used to be Brotli-compressed ahead of time. They are now stored **raw** (salt "raw"). The Worker serves them as `Content-Type: multipart/mixed` so that Cloudflare compresses them at the edge (`worker/disk.ts`, `worker/index.ts`).

### 2.3 Hosting and CDN

- `scripts/sync-disks.sh` runs `rclone sync Images/build cf:infinite-mac-disk` with 32 transfers.
- Disk images were stored in Workers KV until 2024, then moved to R2 because KV was expensive and a poor fit (NeXTSTEP post).
- The **Cloudflare Worker** route `/Disk/<key>` (`worker/disk.ts`) checks `caches.default` first, then R2 (`getR2Object`, which retries R2 errors 10001, 10043 and 10058 with backoff, `worker/r2.ts`). Responses carry `Cache-Control: public, max-age=2592000, immutable` and are put back into the edge cache.
- Bindings (`wrangler.jsonc`): ASSETS (static SPA from `./build`, `run_worker_first`), DISK_BUCKET (R2), ETHERNET_ZONE (Durable Object), VARZ (KV) and Analytics Engine for stats.

### 2.4 Lazy loading and instant boot

- The worker reads disks through a JS disk abstraction (`EmulatorWorkerDisk` in `src/emulator/worker/disks.ts`). The emulator forks call it instead of POSIX files.
- `EmulatorWorkerChunkedDisk` (`src/emulator/worker/chunked-disk.ts`) fetches a missing 256 KB chunk with **synchronous XHR** on first access and keeps it in a Map. Zero chunks and anything past the end of the image are synthesized in memory.
- Each disk definition lists `prefetchChunks`. For example, `INFINITE_HD` is `[0, 3692, 3696, 3697, 3698]` (`src/defs/disks.ts:2731`).
- At startup the service worker gets `init-disk-cache` and runs `cache.addAll()` on any prefetch chunks that are missing from Cache Storage `"disk-cache"`.
- On every chunk fetch, the service worker also starts fetching the next sequential chunk (`prefetchNextChunk`, emulator-service-worker.ts:198-242).
- `validate()` logs the ideal prefetch set so the lists can be tuned.
- Numbers from the blog:
  - Boot screen in about 1 s and fully booted in about 3 s on a cold cache (2022).
  - Mac OS 9 reads about 75 MB of its 150 MB at boot.
  - Each chunk blocks for 50 to 100 ms, and a boot needs "a couple of hundred" of them, which is why prefetch matters (2025).
  - Out-of-memory failures fell from 6.5% to 0.3% of starts after the disk-layer rewrite (2023).
  - Sources: https://blog.persistent.info/2022/03/blog-post.html, https://blog.persistent.info/2023/08/infinite-mac-cd-roms.html, https://blog.persistent.info/2025/07/infinite-mac-embedding.html

### 2.5 Persistence ("Saved HD")

- `src/emulator/worker/disk-saver.ts` wraps the chunked disk with copy-on-write chunks stored in **OPFS** through `FileSystemSyncAccessHandle`, which is only available in workers. It uses two files: a data file at chunk offsets and a dirty-chunk bitmap.
- Each write goes to OPFS immediately, and reads of dirty chunks come from OPFS. OPFS space grows only with the data actually written.
- `src/lib/canSaveDisks.ts` probes support from a temporary worker and caches the answer in localStorage. Private Safari windows fail the check.
- The Saved HD is a mostly empty 1 GB HFS image. It is shared across every machine, can be booted, and can be exported as `.dsk` or as a BlueSCSI `.hda` (`ui/disk-saver.ts`). https://blog.persistent.info/2023/09/infinite-mac-improved-persistence.html
- Before September 2023, a "Saved" ExtFS folder was dumped to IndexedDB on unload.

### 2.6 Corpus size

- `src/defs/disks.ts` has **80 `SystemDiskDef`** entries and 20 placeholder entries, spanning 1984 to 2005.
- Per-image sizes in `Images/` run from 0.4 MB (System 1.0) to 105 MB (7.5.3).
- The library has about 300 Infinite HD items and **296 CD-ROM and floppy manifests** (285 JSON and 11 zip under `CD-ROMs/`, in 14 categories).
- The repo states no total byte count for the hosted corpus. The blog says Infinite HD grew from 1 GB to 2 GB in 2023.

---

## 3. Library and mounting

### 3.1 CD-ROM library

- **Source**: `CD-ROMs/<Category>/*.json` with `src_url` (mostly archive.org `.iso`), `cover_image` and `cover_image_inset`. Options documented in the README: `self_hosted`, `src_member`, `data_offset`/`data_size`, and `platform` (Macintosh, NeXT or BeOS).
- **Build**: `scripts/import-cd-roms.py` produces the library. `--sync-media` uploads self-hosted media to R2 under `r2://media/<sha256>.media`. Mac OS X and Rhapsody developer CDs are mirrored to R2 because archive.org became "increasingly flaky" (BeOS post, 2026).
- **Client side**: `cdromChunkedFileSpec` (common.ts:600) uses **128 KB chunks** named `"<start>-<end>"`. The base URL is `/CD-ROM/<base64 JSON {srcUrl,totalSize}>`, and the worker reads with `src/emulator/worker/cdrom-disk.ts`.
- **Proxy** (`worker/cd-rom.ts`): the Worker turns each request into an HTTP Range request to the origin, with UA `Infinite Mac (+https://infinitemac.org)` and a 2 s timeout.
  - The proxy only allows https hosts listed in `src/defs/cdrom-sites.json`: archive.org, macintoshgarden.org, macintoshrepository.org, mac.gdn, gardenmirror.oldapplestuff.com and 7 others. The code comment says the author doesn't want to "become a proxy for arbitrary URLs".
  - Files under 250 MB are edge-cached for 30 days. Larger files are `no-store`, because Cloudflare would otherwise fetch the whole file.
- **Arbitrary URLs**: `PUT /CD-ROM/<spec>` sends a HEAD to the URL, follows up to 5 https redirects, and returns a manifest. If the host sends CORS headers, the browser fetches it directly (`fetchMode: "cors"`). Otherwise the host must be on the allowlist.
  - `.bin` is treated as MODE1/2352 and `.dsk` is mounted read-write.
  - The UI: `src/app/MacCDROMs.tsx` and `ui/cdrom.ts`, which probes the first 128 KB to check range support.

### 3.2 Downloads library (Macintosh Garden)

- `scripts/import-library.py` reads a JSON dump of the Garden, which the maintainer supplied (blog: about 20,000 apps and games). It writes `Library-index.json` (compact positional arrays) and `Library-details.json` (about 20 MB). The blog says 86 MB of JSON came down to 1.5 MB, or 439 KB gzipped, for the index.
- The Worker serves `/Library/details?id=&type=` by lazily loading the details asset. `/Library/proxy?url=` proxies allowlisted hosts with a 30-day edge cache (`worker/library.ts`).
- Downloads resolve to `https://old.mac.gdn/<type>/<file>`, and screenshots are proxied from macintoshgarden.org (`src/defs/library-urls.ts`).
- UI: `src/app/MacLibrary*.tsx`. Searches with operators run linearly (`src/lib/search.ts`).
- `?library_url=` triggers a download at boot. https://blog.persistent.info/2024/11/infinite-mac-macintosh-garden-library.html

### 3.3 Custom configs and URL params

`/run?…` is parsed by `runDefFromUrl` in `src/defs/run-def.ts:201`. Supported parameters:

- **Disks and machine**: `disk` (repeatable), `machine`, `ram`, `screenSize`, `screen_scale`, `infinite_hd`, `saved_hd`, `library`.
- **Remote media**: `cdrom`/`cdrom_url`, `cdrom_prefetch`, `disk_url`, `disk_prefetch`, `library_url`.
- **Behavior**: `appleTalk` (zone), `broadcast_channel_ethernet`, `date`, `paused`, `auto_pause`, `boot_from_rom`, `blue_scsi`, `resedit`, `settings`, `edit` (opens the customize UI).
- **Debug**: `debug_fallback`, `debug_audio`, `debug_log`, `debug_paused`, `debug_trackpad`.
- **Embed only**: `screen_update_messages`, `screen_update_interval`.

The customize UI is `src/app/Custom.tsx` and `CustomFields.tsx`.

---

## 4. File transfer

**"The Outside World"** is a Basilisk II/SheepShaver ExtFS mount of the Emscripten FS folder `/Shared`.

- Dropped files are written to `/Shared/Downloads/` with `FS.createDataFile` (`worker.ts:542,868`).
- Files put in `/Shared/Uploads` are noticed by `handleExtractionRequests` (`src/emulator/worker/extractor.ts`). A 2 s settle delay applies, because the worker has no event loop. Folders are exported as zip with `.finf`/`.rsrc` sidecars.
- About-page FAQ: the folder is available "System 7 to Mac OS 9.0.4".
- DingusPPC (optional) and Snow use **BlueSCSI Toolbox** instead and mount `The Outside World.dsk` (`runDefSupportsBlueSCSI` and `runDefNeedsTheOutsideWorldDisk` in run-def.ts).
- Snow also emulates a SCSI printer whose output downloads as a PNG (Snow post).

**Disk images dropped on the page** are mounted as disks instead (`worker.ts`, around line 520):

- DiskCopy 4.2 images (`disk-copy-42-disk.ts`).
- CD `.bin` MODE1/2352 (`EmulatorWorkerMode1SectorDisk`).
- Floppy and CD detection, device-image headers for `.hda` (`device-image-disk.ts`), and an upload disk (`upload-disk.ts`).

**Archives** (`src/emulator/ui/extractor.ts`, `archive.ts`):

- zip uses JSZip.
- StuffIt `.sit`/`.sea`, including MacBinary-wrapped `.sit.bin` and `_` suffixes, goes through the Rust `stuffit` crate in its own worker. Limit 700 MB (`src/stuffit/README.md`, `ui/stuffit-archive.ts`).
- Disk images found inside archives are mounted.
- `.hqx` and `.bin` content in the Infinite HD library is decoded at build time with unar.

**Resource forks:**

- Zips made by modern macOS keep forks in `__MACOSX` AppleDouble files. These are parsed on import, and the same layout is written on export (`ui/appledouble.ts`).
- Dragging a whole folder lets the code read forks through the `..namedfork/rsrc` path.
- https://blog.persistent.info/2025/09/infinite-mac-resource-forks.html

**Clipboard**: text only, through a SAB or fallback `{text}` JSON (`ui/clipboard.ts`, `worker/clipboard.ts`), using the async Clipboard API with its user-gesture limits (2022 review).

---

## 5. Era organization, URLs and embedding

**Landing page**: `src/app/Browser.tsx` groups `DISKS_BY_YEAR` (built from each disk's `releaseDate`, `src/defs/disks.ts:2724`) under a heading per year.

- Each card pairs an OS with a `preferredMachine` and optional `preferredRAMSize`, plus `appearance` (Classic, Platinum or Aqua chrome), `family` (aux, macosx, next or beos), `notable` and `isUnstable`.
- Filtering is in `BrowserDiskFilter.tsx`.

**Deep links**: `/<year>/<encoded displayName>`, for example `/1996/System%207.5.3` (`diskToYearPath` and `diskFromYearPath` in run-def.ts:533-568). Anything that isn't a single stock disk uses `/run?…`.

**Legacy domains** redirect with a 301 (`worker/index.ts` `LEGACY_DOMAINS`):

| Domain | Redirects to |
|---|---|
| system6.app | /1991/System 6.0.8 |
| system7.app | /1996/System 7.5.3 |
| kanjitalk7.app | /1996/KanjiTalk 7.5.3 |
| macos8.app | /1998/Mac OS 8.1 |
| macos9.app | /2000/Mac OS 9.0.4 |

A subdomain on these domains becomes an `appleTalk` zone.

**Embedding**: `/embed` (`src/app/Embed.tsx`, docs at `/embed-docs`, `EmbedDocs.tsx`).

- The parent page controls the emulator with postMessage events typed in `src/embed-types.ts`: `emulator_pause`, `emulator_unpause`, `emulator_mouse_move`, `emulator_mouse_down`, `emulator_mouse_up`, `emulator_key_down`, `emulator_key_up` and `emulator_load_disk`.
- The emulator sends `emulator_loaded`, `emulator_exited`, `emulator_error` and `emulator_screen` back.
- Chrome needs `allow="cross-origin-isolated"` on the iframe to get SAB. Safari falls back to the non-SAB mode (2025 post).
- **Infinite Monkey** (`src/monkey/`) is a demo that drives the Mac with an LLM computer-use agent, using the visitor's own API key.

There is also SSR for some pages (`worker/ssr.ts`), screenshots and video recording (`src/lib/useScreenRecording.ts`), and internal test pages `/_controls`, `/_emulators` and `/_resources`.

---

## 6. Hosting, costs and legal

**Hosting**: entirely on **Cloudflare** — a Worker with static assets, R2, Durable Objects, KV and Analytics Engine (`wrangler.jsonc`). It runs as an SPA with `not_found_handling: single-page-application`, and the edge cache is enabled only in production.

- Hashed `/assets/` and `/Covers/` get a 30-day cache. Disk and CD chunks are `immutable` for 30 days.
- ROMs and chunks are labeled `multipart/mixed` so Cloudflare compresses them.

**Costs** (blog):

- 2023: "$332.48 so far". Four `.app` domains at about $10 per year each. Workers Paid at $5/month, needed for Durable Objects. A Git LFS data pack at $5/month.
- infinitemac.org costs $12 per year.
- Disk storage moved from KV to R2 for cost reasons (2024).
- The Donate dialog (`src/app/Donate.tsx`) says the costs are "mostly domain name registrations and web hosting". It asks for GitHub Sponsors or PayPal, and points people to the Macintosh Garden Patreon and the Internet Archive.

**Bandwidth tactics:**

- Content-addressed, deduplicated chunks, with zero chunks omitted.
- An immutable edge cache, plus the service-worker Cache Storage.
- Third-party CDs are streamed from archive.org and others through a range proxy rather than rehosted. Only small or flaky items are self-hosted in R2.
- Large source images live in GitHub Releases, and Mac OS X images in particular (blog: "(ab)use").

**Legal**: neither the README, the About/FAQ page (`src/app/About.tsx`) nor the blog posts read contain a formal statement on Apple system software or third-party software.

- Indirect signs:
  - Apple ROMs and system images are committed or published openly (`src/Data/*.rom`, `Images/`, GitHub Releases).
  - The blog prefers primary-source Apple downloads and a curated gallery.
  - The author dropped a `macos.museum` domain idea partly over Apple trademark concerns (2023).
  - The proxies use allowlists, so the site can't serve as an open proxy.
  - Credit goes to the Macintosh Garden and the Internet Archive.
- **Gap**: no license, DMCA or takedown text was found.

---

## 7. Performance and limitations

- **CPU and responsiveness**:
  - Idle CPU is about 13% thanks to Atomics idle-wait (2022).
  - Input polling moved to 1000 Hz for low network latency (2022 LAN post).
  - Marathon over the internet desyncs after 15 to 20 minutes.
  - AppleTalk adds a 5 s boot delay.
- **PowerPC and Mac OS X**:
  - The mpfr FPU in SheepShaver costs speed in exchange for correctness.
  - Mac OS 9 is "more sluggish" than System 7 or 8.
  - PearPC takes almost 2 minutes to boot 10.2.
  - MD5 of 100 MB: qemu-wasm 8 s, DingusPPC 13 s, PearPC 18 s (2025).
  - The About FAQ says "Why is Mac OS X so slow?" and points to QEMU as a possible fix, tracked in issue #72.
  - There is no GPU or video acceleration.
  - Emulators that take only mouse deltas need Pointer Lock, and use a trackpad mode on mobile.
- **Fallback mode**: slower, still used by about 5% of users (2023).
- **Media gaps**:
  - No CD audio tracks.
  - Compressed CD images (.7z, .zip) are skipped unless they are self-hosted and extracted ahead of time.
  - There are disk chunk errors on flaky networks. A failed chunk returns zeros and reports `didFailToLoadChunk`.
- **Persistence and resources**:
  - Saved HD needs OPFS sync handles, which are missing in private Safari windows.
  - StuffIt files are capped at 700 MB.
  - System 1 to 2.0 can't mount the HFS Infinite HD, so an MFS variant was built.

---

## 8. License

**Apache License 2.0** (`LICENSE`). The emulator submodules keep their upstream licenses. Basilisk II, SheepShaver, Mini vMac, PearPC, Previous and DingusPPC are GPL-family upstream. Snow's license was not checked, because the submodules weren't fetched. The Apache license covers only the project's own code; no license is stated for the Apple ROMs and system software in the repo.
