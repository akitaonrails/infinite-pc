# In-browser IBM PC emulation: what already exists (research as of 2026-12-23)

Scope: feasibility input for an "Infinite Mac"-style site for IBM PC compatibles (1981 IBM PC up to roughly 2000 PII/PIII).
v86 is covered here only in summary and PCjs not at all; both are studied in depth in [v86-and-pcjs.md](v86-and-pcjs.md).

Confidence markers: **[verified]** means checked against the primary source (repo, README, source code, CFR text). **[press]** means it comes from secondary coverage. **[unverified]** means it is a forum claim or something I could not confirm.

---

## 1. x86 emulators that run in the browser

| Project | Repo / license | Execution model | CPU | Notable hardware | Guests shown | Threads / SAB | Files / state |
|---|---|---|---|---|---|---|---|
| **v86** | github.com/copy/v86, BSD-2-Clause, about 23.9k★ | Interpreter plus x86→wasm JIT for hot pages | "around Pentium 4 level, incl. SSE3"; no 64-bit, no multicore | VGA + SVGA/Bochs VBE, SB16, NE2000, virtio (9p/net/balloon), IDE + CD-ROM, Hayes modem | DOS through Win2000, ReactOS, Linux, BSDs, Haiku, and many more | Not required (single-threaded wasm). The README does not mention SAB | 9p filesystem, save/restore state (zstd), chunked async disks |
| **js-dos 8 / dos.zone** | github.com/caiiiycuk/js-dos (package.json: GPL-2.0, v8.5.4). Backends in github.com/caiiiycuk/emulators (GPL-2.0) | Emscripten DOSBox and DOSBox-X (wasm or pure JS, plus an experimental JSPI build) | DOSBox cores (dynamic core not native; DOSBox-X up to Pentium-class) | DOSBox device set; 3dfx via WebGL; IPX over WebRTC | DOS games; Win95/98 through DOSBox-X + "sockdrive" | "Works in worker or render thread" | .jsdos bundles, OPFS persistence, `fsChanges` hooks, sockdrive streamed disks |
| **em-dosbox** | github.com/dreamlayers/em-dosbox, GPL-2.0. Last push Jan 2023 | Emscripten port of DOSBox 0.74 | DOSBox | DOSBox | Behind the Internet Archive's MS-DOS and Win3.x collections ("Emularity") | Asyncify / emterpreter style, no SAB | Files packaged into the Emscripten FS |
| **DOSBox-X (upstream)** | github.com/joncampbell123/dosbox-x, GPL-2.0 | Has an Emscripten target. The 2026.03.29 release notes "fixed Emscripten builds" | Up to Pentium/PII-class | SVGA, SB/GUS, NE2000, 3dfx (native), PC-98 | — | — | — |
| **DosWasmX** | github.com/nbarkhina/DosWasmX, MIT wrapper | DOSBox-X → wasm. Needs a patched wasm-opt for Exceptions + Asyncify | DOSBox-X | DOSBox-X | "Build your own DOS/Windows machine" | — | — |
| **PCE.js** | github.com/jsdf/pce, GPL-2.0 | Emscripten port of Hampa Hug's PCE | 8086/8088 IBM PC (also Mac Plus, Atari ST) | CGA/EGA/VGA-era PC | Wolf3D, Civ, Monkey Island, Windows 3.0 demos at jamesfriend.com.au/pce-js | — | — |
| **Halfix** | github.com/nepx/halfix, GPL-3.0. Dormant since 2022 | C99 interpreter, Emscripten asm.js/wasm | x86-32 + FPU/MMX/SSE/SSE2, partial SSE3, PAE | i440FX, ET4000 + VBE, IDE/CD. No sound card, no NIC | Win98, XP (CPU-Z screenshot), Vista, 7, 10, OS/2 Warp 4.5. "Win 8 doesn't boot" | — | 10–30 MIPS in browser vs 70–100 native |
| **Boxedwine** | github.com/danoon2/Boxedwine, GPL-2.0 | Emulates a Linux userland + Wine, not a PC. Emscripten build "still slow, need to implement a JIT" | 32-bit x86 user-mode | n/a (Wine) | Win16/32 apps. Demo at boxedwine.org/demo (Age of Empires etc.) | — | — |
| **Bochs (container2wasm)** | github.com/container2wasm/container2wasm, Apache-2.0 (Bochs itself is LGPL) | Bochs interpreter built with wasi-sdk/Emscripten | x86_64 | Bochs | Linux containers. Demo: ktock.github.io/container2wasm-demo | — | — |
| **jsbochs** | github.com/codinguncut/jsbochs | Old Emscripten Bochs port | — | — | — | — | — |
| **QEMU Wasm** | github.com/ktock/qemu-wasm (QEMU GPL-2.0 fork). Experimental | TCI interpreter + TCG backend emitting one wasm module per hot TB | x86_64, AArch64, RISC-V guests (64-bit via wasm64 series) | QEMU devices | Linux (Alpine) demo at ktock.github.io/qemu-wasm-demo | **Yes**: MTTCG, `-pthread`, `PROXY_TO_PTHREAD`, so SAB/COOP+COEP | virtfs, migration |
| **e486-web** | github.com/jandej/e486-web (no license detected) | Pure ES6 JS 486DX2-66 + ISA/VLB cards | 486 | Configurable cards | SeaBIOS + FreeDOS 1.3, Doom, Wolf3D, Duke | — | — |
| **PCem-WebAssembly** | github.com/va3jfl/PCem-WebAssembly, GPL-2.0, created Jul 2026, 20★. Demo citizenlink.net | Headless Emscripten PCem core in a worker. **Optional IR→wasm recompiler (off by default)**. Voodoo span-pipeline wasm recompiler | All 97 PCem machines, 8088 XT through Socket 7 | Full PCem set incl. SB, Voodoo, NE2000/RTL8029 over a WebSocket relay or a tab-to-tab LAN, gamepad, WebMIDI | — | **Requires SAB + COOP/COEP** (pthreads) | Lazy-faulting local HDD (128 KB blocks, 64 MB cache, session-only write overlay, "download image"), HTTP-range hosted images, JSON machine configs, `?system=` shareable links |
| **Web86Box** | github.com/Xeon3D/Web86Box, GPL-2.0, created Oct 2026, 0★ | 86Box as a pinned submodule, Emscripten with a small CMake patch. **Interpreter only** (86Box dynarecs emit x86 code) | 86Box machine set, IBM PC through PII | 86Box devices. **No networking yet** (null driver) | — | **memory64 + threads**: Chrome/Edge 133+, Firefox 134+, **no Safari**. COOP/COEP via coi-serviceworker | VMs and disks in OPFS. ROMs fetched one at a time over HTTP |

### 86Box / PCem to wasm
- GitHub repo search turned up the two ports in the table: **va3jfl/PCem-WebAssembly** (the more complete of the two, with a live demo) and **Xeon3D/Web86Box** (an early proof of concept). Both are recent, unofficial and have very few stars. **[verified via gh API + READMEs]**
- The 86Box/86Box issue tracker has no issues about emscripten, wasm or browser. **[verified]** I could not search the 86Box Discord.
- A Hackaday comment (Oct 2026) dismisses e486-web and similar projects as "lazy LLM ports of 86box/PCem to Javascript". It names no project. https://hackaday.com/2026/10/28/emulate-the-486-in-your-browser/ **[press/comment]**
- Web86Box's README states the main technical constraints for 86Box: it builds only as 64-bit (so it needs wasm memory64), its dynarecs cannot run in wasm, and libslirp is not ported.

### Sources (section 1)
- https://github.com/copy/v86 · https://js-dos.com/overview.html · https://github.com/caiiiycuk/js-dos · https://github.com/dreamlayers/em-dosbox · https://dosbox-x.com/release-2026.03.29.html · https://github.com/nbarkhina/doswasmx · https://jamesfriend.com.au/pce-js/ · https://jamesfriend.com.au/porting-pce-emulator-browser · https://github.com/nepx/halfix · https://github.com/danoon2/Boxedwine · https://github.com/container2wasm/container2wasm · https://github.com/ktock/qemu-wasm · https://fosdem.org/2025/events/attachments/fosdem-2025-6290-running-qemu-inside-browser/slides/237638/slides_1dDtpcS.pdf · https://patchew.org/QEMU/cover.1744032780.git.ktokunaga.mail@gmail.com · https://github.com/jandej/e486-web · https://github.com/va3jfl/PCem-WebAssembly · https://github.com/Xeon3D/Web86Box
- QEMU Wasm upstream status (from its README): TCI for 32-bit guests was merged in QEMU 10.1. TCI for 64-bit guests and the wasm TCG JIT are "under discussion".

---

## 2. v86 (summary only; covered in depth by another agent)
- **JIT:** yes. It interprets first, tracks per-page hotness, then compiles a hot page (plus up to MAX_PAGES reachable pages) into one wasm module built around a big brtable switch. Modules are not linked to each other. Paging uses a 4 MB TLB-like cache with a fast path. Source: https://github.com/copy/v86/blob/master/docs/how-it-works.md **[verified]**
- **Speed:** there is no official benchmark. In an issue thread a maintainer says to expect a slowdown of roughly 10× vs native: https://github.com/copy/v86/issues/1005 **[press/issue]**. Boot times reported on forums are anecdotal.
- **Hosted Windows demos (copy.sh/v86):** Windows 1.01, 2.03, 3.0, 3.1, 95, 98, ME, NT 3.1, NT 3.51, NT 4.0, 2000, plus ReactOS, FreeDOS, FreeGEM, MS-DOS 4 / 6.22, 86-DOS, PC-MOS/386, Minix, Haiku, BeOS 5, QNX 4.05 and others. The README says XP, Vista and 8 work only "under certain conditions". **[verified]**
- **Lazy disks:** in `src/browser/main.js`, profiles use `async: true, use_parts: true, fixed_chunk_size: 256*1024` (Win95/98/2000) or `1024*1024` (others). The image is stored as `<name>/.img` split into fixed-size parts fetched on demand. For example, Win98 is a 300 MB disk with 128 MB RAM, and Win2000 is a 2 GB disk with 512 MB RAM. **[verified in source]**
- **Instant boot:** Win98 and Win2000 profiles ship a saved state (`windows98_state-v2.bin.zst`, `windows2k_state-v4.bin.zst`). The page also offers `-boot` variants that cold boot. **[verified]**
- **File sharing:** 9p over virtio (`host9p` tag). It works as an HTTP-backed JSON filesystem (fs2json + sha256 blobs), an empty FS, or a custom `handle9p` JS handler. `create_file` / `read_file` APIs move files in and out. 9p only helps guests that have a 9p driver (Linux). Windows/DOS guests need disk or CD image swaps instead. Source: https://github.com/copy/v86/blob/master/docs/filesystem.md **[verified]**
- **Networking backends:** `inbrowser` (BroadcastChannel), `wss://` relay (wsproxy), `wisp://`, and `fetch`. Source: https://github.com/copy/v86/blob/master/docs/networking.md **[verified]**

---

## 3. js-dos / dos.zone
- **Bundles:** a `.jsdos` file is a zip containing the program files plus a `.jsdos/` config directory with dosbox.conf. The current docs also allow passing `dosboxConf` as a constructor option and recommend Brotli compression. https://js-dos.com/getting-started.html **[verified partly; zip layout from prior knowledge]**
- **Large disks / Win9x:** "sockdrive" is a remote HDD, DOSBox-X backend only: `imgmount N sockdrive wss://sockdrive.js-dos.com:8001 <owner> <drive>`. Anyone can read. Writing requires a paid subscription. Non-owners get an internal fork. **Sockdrive v2** is "backendless" streaming and incompatible with v1. js-dos provides prebuilt blank 2 GB FAT32 images for Win95/98 installs. https://js-dos.com/sockdrive.html · https://js-dos.com/system-images.html · https://js-dos.com/win9x-sockdrive.html **[verified]**
- **Saving changes:** OPFS-based local persistence, plus `fsChanges` hooks for custom storage. Cloud saves are tied to a subscription via cloudsdk.dev. https://js-dos.com/overview.html **[verified]**
- **Multiplayer:** IPX only, carried over WebRTC data channels. A WebSocket signaling server ("WebRTC-NET peer-server") brokers connections, with STUN/TURN as fallback. Self-hostable with coturn. Demo hub at https://dos.zone/mp. https://js-dos.com/networking.html **[verified]**
- **Game library hosting:** dos.zone hosts bundles centrally. Commercial titles are presented as demos or "own the original" streams. This approach has drawn takedowns (section 4).

---

## 4. Legal precedents

### US DMCA §1201 exemptions (37 CFR 201.40)
- **Current text** (eCFR, fetched 2026-12-23) **[verified]**:
  - **(b)(20) Computer programs other than video games:** an eligible library, archive or museum may circumvent to preserve software that is "no longer reasonably available in the commercial marketplace". Any "electronic distribution, display, or performance made outside of the physical premises … may be made to **only one user at a time, for a limited time**," and only where the institution "has no notice that the copy would be used for any purpose other than private study, scholarship, or research."
  - **(b)(19) Video games:** preservation copies must not be "distributed or made available **outside of the physical premises** of the eligible library, archives, or museum."
  - "Eligible" requires collections open to the public or researchers, a public-service mission, trained staff, lawfully acquired collections, and "reasonable digital security measures".
  - https://www.ecfr.gov/current/title-37/chapter-II/subchapter-A/part-201/section-201.40
- **History:**
  - **2018:** created the software preservation exemption, premises-limited.
  - **2021:** expanded it to allow remote access for non-game software, one user at a time.
  - **2024 (Oct):** the Register **denied** SPN/VGHF's request for the same remote access to video games, after ESA opposition.
  - Sources: https://www.copyright.gov/1201/2024/ · https://gamehistory.org/?p=27444 · https://www.videogameschronicle.com/news/us-copyright-office-refuses-to-allow-remote-access-to-out-of-print-games · https://www.copyright.gov/1201/2024/comments/opposition/Class%206(b)%20-%20Opp'n%20-%20Entertainment%20Software%20Association.pdf **[press + primary docs]**
- **What this means for the site:**
  - §1201 only excuses *circumventing copy protection*. It grants no right to reproduce or distribute. That still depends on §107 fair use and §108.
  - Most 1981–2000 PC software has no technical protection measure (TPM) that would be "circumvented" in the first place.
  - Even a qualifying library could not legally offer an unlimited, many-users-at-once public "click to play Windows 98 / games" service under these exemptions.
  - A private website is not an "eligible library/archive/museum" by default.

### Internet Archive
- **Software library:**
  - MS-DOS games in-browser since Jan 2015 (~2,400 titles), with ~2,500 more added in Oct 2019.
  - Windows 3.x Showcase launched 2016-02-11, built on em-dosbox running Windows 3.11 (later ~1,500 items).
  - https://techcrunch.com/2015/01/09/internet-archive-brings-oregon-trail-prince-of-persia-lemmings-and-2200-other-ms-dos-games-to-your-browser · https://blog.archive.org/2016/02/11/internet-archive-does-windows-hundreds-of-windows-3-1-programs-join-the-collection/ **[verified]**
- **Stance:** it runs notice-and-takedown ("we will remove it per our Copyright Policy") and "does not make guarantees as to the copyright status of items". https://help.archive.org/help/rights/ **[verified]**
  - A secondhand account says Microsoft has not asked IA to remove its emulated Win3.1 content. https://obscuritory.com/?p=11340 **[unverified]**
  - I found no documented mass takedown of the DOS or Win3.x collections.
  - IA has lost other copyright cases (Hachette v. IA over book lending, 2023–24), so being a large nonprofit is no defense.

### copy.sh (v86 demos)
- It hosts Windows 1.01 through 2000 and MS-DOS 6.22 images publicly.
- I found **no public takedown and no Microsoft statement** about copy.sh. **[searched, nothing found]** This shows tolerance, not permission.

### dos.zone takedowns
- **Dec 2025:** Take-Two (through Ebrand) sent a DMCA notice. dos.zone removed the browser **GTA: Vice City** port (reVC, decompilation-based), despite requiring users to own the original files. A relaunch followed.
- **2026:** reports say dos.zone blocked GTA 1 and 2 and other titles "not even for sale" while keeping open-source ones.
- https://www.tomshardware.com/video-games/browser-run-copy-of-grand-theft-auto-gets-taken-down-by-dcma-take-two-says-dos-zone-infringed-companys-intellectual-property-rights-despite-disclaimers-and-requirement-to-own-original-copy-of-title-to-run-full-game-online · https://www.gamesradar.com/games/grand-theft-auto/gta-vice-city-was-briefly-playable-in-your-web-browser-until-rockstar-owner-take-two-reportedly-struck-it-down · https://ixbt.games/en/news/2026/06/25/take-two-zastavila-rossiiskix-modderov-zabanit-brauzernye-gta-1-i-2-no-zato-oni-vernuli-gta-vice-city.html **[press]**
- **Lesson:** active publishers do enforce, and "bring your own files" disclaimers did not stop the takedown.

### WinWorld and Microsoft
- WinWorld's forum rule: no Windows XP or Office 2000. The stated reason is a past Microsoft DMCA order, with a warning that ignoring it "could result in further action that might result in the permanent shutdown of WinWorld". https://forum.winworldpc.com/discussion/9882/rule-do-not-request-windows-xp-or-office-2000 **[verified]**
- Per a WinWorld admin, Microsoft's notices covered only XP and Office 2000, not older Windows. https://obscuritory.com/?p=11340 **[secondhand]**
- **Other Microsoft actions:**
  - 2013: DMCA notices to BetaNews/FileForum to drop old-version listings. https://betanews.com/2013/10/18/microsoft-uses-dmca-to-force-betanews-and-others-to-remove-old-software-listings/
  - 2021: DMCA against the leaked Windows 11 ISO. https://www.ghacks.net/2021/06/21/microsoft-is-trying-to-stop-the-distribution-of-the-leaked-windows-11-iso-using-dmca/
  - I found no Microsoft action against browser emulation of Win 1.x–9x. **[searched]**
- **Practical line from precedent:** Win 1.x–2000 and Office ≤97 have been hosted widely without enforcement. XP and later (and Office 2000+) have drawn enforcement. Neither tier is licensed.

### Infinite Mac (the model being copied)
- Apache-2.0 code, at https://github.com/mihaip/infinite-mac.
- It ships Apple ROMs and system software in `src/Data` / GitHub releases.
- It links out to Macintosh Garden for most downloads rather than self-hosting them. Most CD-ROMs are "hosted on other sites", with self-hosting opt-in.
- I found no reported Apple takedown. **[searched]** It relies on the same tolerance as copy.sh. The link-out library design is worth copying.

---

## 5. OSes and software that can legally be pre-installed

| Item | Status | Source |
|---|---|---|
| **FreeDOS** | GPL (mostly), freely redistributable | https://www.freedos.org |
| **MS-DOS 1.25, 2.0, 4.0** | **MIT**, github.com/microsoft/MS-DOS. 1.25/2.0 were first shared via the Computer History Museum on 2014-03-25 under a restrictive license, then republished as MIT in 2018. 4.0 was released with IBM on 2024-04-25. The repo includes **binaries** for 1.25 and 2.0. Microsoft says 4.0 runs on PCem and 86Box. Trademark: Microsoft brand guidelines apply. | https://github.com/microsoft/MS-DOS · https://opensource.microsoft.com/blog/2024/04/25/open-sourcing-ms-dos-4-0/ **[verified]** |
| **GW-BASIC** | MIT, May 2020, 8088 assembly source only. It needed community fixes to assemble. | https://devblogs.microsoft.com/commandline/microsoft-open-sources-gw-basic/ |
| **MS-DOS 3.x, 5, 6.x, PC DOS, Windows 1.0–ME/2000** | **No free release.** There is no official free Windows 1.0. Every copy online is unlicensed. | (no source exists. searched) |
| **OpenDOS / DR-DOS** | Caldera OpenDOS 7.01 (Feb 1997). Source released as the "M.R.S." kit in May 1997 under a **non-commercial, non-OSI** license ("personal, non-commercial use"), then closed again. Later owners: Lineo, DeviceLogics, DR DOS Inc. Not safe to redistribute; at best gray. | https://delorie.com/opendos/faq · https://en.wikipedia.org/wiki/DR-DOS |
| **GEM / FreeGEM / OpenGEM** | Caldera Thin Clients released GEM/3 + ViewMAX source under **GPL** in April 1999. Lineo's statement permits continued distribution. FreeGEM and OpenGEM are GPL-2.0. | https://www.theregister.com/1999/04/27/gem_the_gui_that_beat/ · https://en.wikipedia.org/wiki/FreeGEM · https://www.seasip.info/Gem/History/freegem.html |
| **PC/GEOS (FreeGEOS)** | blueway.Softworks released the core under **Apache-2.0** (announced 2019), at github.com/bluewaysw/pcgeos (~950★, active). Breadbox Ensemble's non-free parts stay restricted. | https://github.com/bluewaysw/pcgeos · https://www.techrepublic.com/article/how-pcgeos-found-a-5th-life-as-an-open-source-dos-shell/ |
| **ReactOS** | GPL-2.0, NT-compatible. A demo is already on copy.sh. | https://reactos.org |
| **Minix 1.x/2.x/3** | Relicensed **BSD** in April 2000, applied retroactively to earlier versions. | https://bsd.slashdot.org/story/00/04/08/0915202/minix-now-under-bsd-license · https://en.wikipedia.org/wiki/Minix |
| **ELKS, period Linux distros, 386BSD/FreeBSD/NetBSD** | GPL/BSD. Period distros (Slackware 1–7, Debian 1.x–2.x, early Red Hat) are redistributable. Exclude any bundled non-free bits (e.g. Netscape, Motif in some RH/SuSE releases). | — |
| **Doom shareware (DOOM1.WAD)** | John Carmack's 1999 email to Debian: "The DOOM shareware wad is freely distributable". Debian ships it in non-free. The registered/commercial WAD is not freely distributable. | https://sources.debian.org/src/doom-wad-shareware/1.9.fixed-2/debian/copyright |
| **Commander Keen 1 (and Apogee shareware)** | VENDOR.DOC allows distribution by BBS, online service or catalog without written permission. **CD-ROM distribution needs written permission.** Must be labelled shareware and episode #1 only. Whether a website counts as an "online service" is arguable. Rights now sit with id/ZeniMax (Microsoft) for Keen, and Apogee/3D Realms for others. | https://pieter.com/assets/c/GAMES/KEEN/VENDOR.DOC · https://legacy.3drealms.com/keen1 |
| **Other shareware** (Wolf3D ep.1, Duke 1, Jazz, Epic Pinball, Raptor…) | Each has its own VENDOR.TXT/ORDER.FRM terms. Many are old shareware licenses aimed at BBS/CD vendors. Check each one; asking current rights holders is safest. Freeware releases (e.g. Apogee titles re-released as freeware, open-sourced engines with freeware data) are cleaner. | per-title |

---

## 6. BIOS ROM licensing
- **Commercial BIOSes are copyrighted.** *Apple v. Franklin* (3d Cir. 1983) held that object code in ROM is copyrightable. IBM used it to force clone makers (Eagle, Corona) to stop copying the PC BIOS. Phoenix (1984) and AMI built clean-room BIOSes because of this. IBM's published BIOS listings in its Technical Reference manuals stayed copyrighted. https://en.wikipedia.org/wiki/Apple_Computer,_Inc._v._Franklin_Computer_Corp.
- **The 86Box/roms repo** (github.com/86Box/roms) carries **no license** (GitHub reports NOASSERTION) and no legal disclaimer. It contains IBM, AMI, Award, Phoenix and many other vendor dumps. I found no public DMCA from AMI, Phoenix/Award or IBM against PC BIOS dumps. **[searched]** That reflects tolerance, not a license, and it is the main legal weak spot for an 86Box- or PCem-based site, since every machine needs a real vendor ROM. ROM BASIC (IBM 5150/5160 Cassette BASIC) is IBM/Microsoft copyrighted. GW-BASIC is MIT, but ROM BASIC itself was never released.
- **Open alternatives:**

| BIOS | License | Use |
|---|---|---|
| **SeaBIOS** | LGPL-3.0 (github.com/coreboot/seabios). Used by QEMU, v86 and e486-web | 386+ / PCI machines. Not period-accurate for 86Box boards |
| **Bochs BIOS (rombios) + LGPL VGABIOS / SeaVGABIOS** | LGPL-2.1 | Bochs/Halfix-style generic PCs |
| **GLaBIOS** | **GPL-3.0** (github.com/640-KB/GLaBIOS) | 5150/5160/Turbo XT and many XT clones. Optimized for 86Box and MartyPC, also VirtualXT. Fits 8 KB. 5150 cassette support. No ROM BASIC |
| **Sergey Kiselev 8088 BIOS** | GPL-3.0 (github.com/skiselev/8088_bios). v1.0 released 2023 | Micro 8088 / Xi 8088 / NuXT / Book 8088 |
| **Super PC/Turbo XT BIOS** | Derived from a widely distributed Taiwanese BIOS with 1987/2008–2012 additions. **No clear license.** The author's forum claim is that it is effectively public domain. Bundles a GPL3 floppy BIOS by Sergey Malinov. | https://codeberg.org/virtualxt/pcxtbios **[unverified license]** |
| **XTIDE Universal BIOS** | **GPL-2.0** (xtideuniversalbios.org). Option ROM giving IDE/CF/serial HDD on XT/AT. Note: binaries from lo-tech.co.uk fall under Lo-tech T&Cs, so build from source. | https://www.xtideuniversalbios.org/ · https://www.lo-tech.co.uk/wiki/XTIDE_Universal_BIOS |
| **DOSBox/js-dos internal BIOS** | HLE, GPL-2.0, needs no ROM | DOS-only machines |

- **Implication:** a fully redistributable tier is possible.
  - XT-class: GLaBIOS + XTIDE + MS-DOS 2.0/4.0 or FreeDOS.
  - 386+ generic: SeaBIOS + FreeDOS/ReactOS/Minix/Linux/FreeGEOS/OpenGEM.
  - Period-accurate named machines (IBM 5150/5170, specific AMI/Award 486/PII boards) depend on unlicensed vendor ROMs.

---

## Key takeaways for feasibility
1. **Tech:** v86 (BSD, JIT, no SAB, chunked disks, state snapshots) is the proven engine for Win9x/2000 at usable speed. js-dos/DOSBox-X covers DOS games and multiplayer. 86Box and PCem browser ports appeared only in 2026, are unofficial and interpreter-bound. Cycle-accurate fidelity at P2-class speed in the browser is unproven, and those ports require memory64 + SAB + COOP/COEP (no Safari for Web86Box).
2. **Legal:**
   - Nothing beyond FreeDOS, MS-DOS 1.25/2.0/4.0, GW-BASIC source, GEM, FreeGEOS, ReactOS, Minix, Linux/BSD, open BIOSes and a few shareware titles is clearly licensed.
   - Windows 1.0–2000 hosting is widespread and has gone unenforced (copy.sh, archive.org, WinWorld). XP+ and Office 2000+ draw Microsoft DMCAs.
   - Active publishers (Take-Two vs dos.zone) enforce even with "own the original" gates.
   - The 1201 exemptions do not authorize a public, multi-user, play-on-demand service.
3. **Design pattern to borrow from Infinite Mac:** host only OS images and freely distributable items. Link out to third-party archives for the wider library. Support "bring your own disk/ISO" with local-only (OPFS) storage.
