# Infinite PC: feasibility study

Status: research only, nothing built yet. Written 2026-12-23.

The goal: a website in the spirit of [Infinite Mac](https://infinitemac.org) for IBM PC compatibles. It would offer WebAssembly emulators, pre-configured machines organized by era (1981 IBM PC to about 2000), pre-installed operating systems, a software library you can mount (like Macintosh Garden), and an easy way to move files in and out of the emulated PCs.

The supporting research is in [research/](research/) and the benchmark harness is in [benchmarks/](benchmarks/).

## Recommendation

Build the first version on **v86** (1990s machines) and **PCjs** (1980s machines), with the delivery techniques Infinite Mac uses. Treat a browser port of **86Box** as a separate, long-term project. It's the only engine faithful to late-90s hardware such as real chipsets, period SVGA cards and 3dfx Voodoo, but in a browser it's too slow above roughly a Pentium 133 and has no save states.

The binding constraint is legal, not technical. Pre-install only software that's free to redistribute. Everything else is bring-your-own media, installed into the user's own browser storage.

## 1. What Infinite Mac does, and what carries over

Full notes: [research/infinite-mac.md](research/infinite-mac.md).

| Infinite Mac technique | Carries over to PC? |
|---|---|
| Each emulator is an Emscripten fork running in a Web Worker. Screen, input, audio and clipboard go through SharedArrayBuffer, with `Atomics.wait` when idle. The site sends COOP/COEP headers, and there's a service-worker fallback for browsers without SharedArrayBuffer. | Yes. v86 runs on the main thread today; moving it into a worker is optional work. |
| Disks are cut into 256 KB content-hashed chunks, with all-zero chunks skipped, and listed in a JSON manifest. They're served from Cloudflare R2 behind a Worker and edge cache, fetched lazily, with a hand-tuned prefetch list for boot. | Yes. v86 already streams chunked disks (256 KB / 1 MB) from any static host. |
| Instant boot: about 1 s to the boot screen and 3 s to a booted desktop, from lazy chunks plus prefetch. | v86 and PCjs do better: they restore saved machine states. 86Box has no save states. |
| Saved HD: a 1 GB disk whose changed chunks are kept in OPFS, with a bitmap of which chunks changed. | Has to be added to v86, which keeps disk writes in memory only. |
| A library disk ("Infinite HD", about 300 apps, built by scripts), a Macintosh Garden catalog (about 20k items, proxied downloads) and a CD-ROM library (about 300 entries, mostly archive.org ISOs, proxied through an allowlist with 128 KB range reads). | Yes, same pattern. The sources and the legal limits differ (section 5). |
| "The Outside World" shared folder through the emulator's ExtFS feature. Drop files in; anything in `Uploads` gets downloaded. | **No equivalent for DOS/Windows.** It has to be designed (section 4). |
| Era landing page, deep links like `/1996/System 7.5.3`, `/run?...` URL configs, and an `/embed` page with a postMessage API. | Yes, directly. |
| Cost: about $5/month on Cloudflare (2023). Apache-2.0, with each emulator fork keeping its own license (mostly GPL). | Yes. |

## 2. Engine options

Full notes: [research/v86-and-pcjs.md](research/v86-and-pcjs.md) and [research/pc-browser-emulators-and-legal.md](research/pc-browser-emulators-and-legal.md).

| | v86 | PCjs | 86Box (browser port) |
|---|---|---|---|
| Implementation | Rust core compiled to wasm, JS devices. A JIT compiles hot 4 KiB pages to wasm modules (threshold 200k instructions, max 900 modules). | Pure JS (PCx86 v2.32), machines defined in XML/JSON. | C. Native recompiler for x86-64, ARM64 and LoongArch64 only. |
| CPU | Generic Pentium III-class (MMX/SSE/SSE2/SSE3) with **no MHz throttle**: guest code runs as fast as the host allows. | 8088, 80186, 286, 386, cycle-timed and throttled to the period speed. No 486 or Pentium. | 8088 to Pentium II / Celeron / VIA C3, cycle-timed. |
| Hardware | QEMU-like i440FX board, SeaBIOS, VGA plus Bochs VBE, SB16 (**OPL FM decoded but silent**, no MPU-401), IDE/ATAPI, NE2000/virtio, 9p. | Real IBM/COMPAQ/AT&T machines and ROMs, MDA/CGA/EGA/VGA, SB 1.5/2.0/Pro with real OPL2, XT/AT disk controllers, NICs. | Hundreds of real motherboards and BIOSes, period SVGA chips, Voodoo 1/2/3/Banshee, Gravis, AWE32/64, AdLib. |
| Guests | DOS, Win 1.01 to 3.x, 95/98/ME, NT 3.1 to 4, 2000 (Standard PC HAL); XP only conditionally; Linux, BSDs, ReactOS, Haiku. **OS/2 doesn't work.** | DOS, Win 1 to 3.0, OS/2 1.x, Win95 on a DeskPro 386 demo. | Essentially everything of the era. |
| Instant boot | Yes: `*_state.bin.zst` snapshots, each tied to one disk version. | Yes: JSON `state.json`. | **No save states exist in 86Box.** Writing them means serializing hundreds of devices. |
| Streamed disks | Yes: HTTP Range or split files, optional zstd. Writes in memory only (included in save states). | No: each disk downloads whole before boot; persistence is localStorage. | Would have to be built. The PCem wasm port (below) shows it can be done. |
| File transfer | 9p (Linux guests only); dropped files become a flat ISO; image swap. | Mount or download IMG; offline disk builder (`tools/diskimage`). | Native only. Folder-as-disk exists but goes one way, at mount time. |
| License and project | BSD-2, very active. **Rejects AI-assisted PRs and issues.** | MIT, but the attribution notice **must appear on every page it runs on**. One maintainer, active. Moving from XML/XSLT to JSON because Chrome is removing XSLT. | GPL-2.0. The ROM set has no license. |

Existing ports of the 86Box family (both unofficial, 2026):
- **va3jfl/PCem-WebAssembly** (GPL-2.0): 97 PCem machines from XT to Socket 7, an optional **CPU recompiler that emits wasm**, a Voodoo recompiler, NE2000 over a WebSocket relay, disks lazily loaded in 128 KB blocks, and shareable links. Needs SharedArrayBuffer plus COOP/COEP. Worth studying before any 86Box port.
- **Xeon3D/Web86Box** (GPL-2.0): stock 86Box with a CMake patch. Interpreter only. Needs memory64 and threads, so Chrome 133+ or Firefox 134+ and no Safari. No networking.

## 3. 86Box performance ceiling in a browser (measured)

A browser build of 86Box can't use its recompiler, because it emits native machine code. So the native **interpreter** speed is an upper bound for an interpreter-only wasm port. Measured on a Ryzen 9 7950X3D with a guest busy loop. Method and harness: [benchmarks/README.md](benchmarks/README.md).

| Machine | Interpreter (native) | Recompiler (native) | Rough browser estimate (interpreter ÷ 2 to 4) |
|---|---|---|---|
| IBM PC 5150, 8088 @ 4.77 MHz | 7.2× real time | n/a | fine |
| IBM AT, 286 @ 8 MHz | 13.6× | 13.6× | fine |
| 386DX @ 20 MHz (ECS-386/32) | 9.0× | 18.5× | fine |
| 486DX2 @ 66 MHz (ASUS VL/I-486SV2GX4) | 6.3× | 20.8× | fine |
| Pentium 133 (ASUS P/I-P55TP4XE) | 3.5× | 11.6× | borderline (about 0.9 to 1.75×) |
| Pentium MMX 233 (ASUS TX97) | 2.1× | 7.7× | below real time |
| Pentium II 400 (ABIT BF6) | 1.25× | 2.1× | about 0.3 to 0.6×, not usable |

The ÷ 2 to 4 factor is an estimate, not a measurement. It combines wasm overhead over native C (about 1.5 to 2.5×) with a typical laptop's single-thread speed compared to this desktop. A tight integer loop is the best case; real workloads add SVGA rendering, FM synthesis and Voodoo emulation. Treat the browser column as optimistic.

So an 86Box port covers 1981 to about 1995 well. The late-90s Voodoo PC needs a **wasm backend for 86Box's micro-op recompiler**. The design has a slot for one alongside the x86-64, ARM64 and LoongArch64 backends, but it's a major project. v86 and the PCem wasm port show how: compile blocks into wasm modules and call them through a function table.

Other 86Box porting issues found in the source:
- Many subsystems create threads (sound, video cards including Voodoo/S3/Mach64, networking, MIDI). In a browser this needs Emscripten pthreads, which means SharedArrayBuffer and COOP/COEP headers.
- The SDL frontend (`src/sdl/`) is a more realistic starting point than Qt.
- Networking uses libslirp. The browser has no raw sockets, so it needs a WebSocket relay.
- No save states, so no instant boot. A Win98 desktop would be a real boot each time, unless state saving is added.
- ROMs: every period machine needs a vendor BIOS ROM. The 86Box ROM set has no license.

## 4. Moving files in and out (needs design)

Infinite Mac's shared folder depends on a Mac emulator feature. DOS and Windows guests have nothing like it out of the box. Candidate approaches, roughly in build order:

1. **Files in: dropped files become media.** Build a FAT12/16 floppy, ZIP-disk or hard-disk image, or an ISO 9660/Joliet CD with folders, in the browser, then mount it. v86 has a limited version (flat ISO, about 42 files). 86Box has a C FAT generator (`src/disk/fat_image.c`) that could be compiled to wasm.
2. **Files out: read the guest disk.** Parse the guest's FAT disk in the browser from its saved chunks and offer files or folders as a download. No guest software needed. Works for DOS through Win9x (FAT12/16/32). NTFS for NT/2000 would need a library.
3. **Two-way: a virtual file server on the emulated network.** A file server written in JavaScript, reached through the emulated NE2000:
   - SMB1 for Windows for Workgroups, 9x and NT/2000, so the folder appears in Network Neighborhood as something like `\\OUTSIDE\FILES`.
   - EtherDFS (GPL DOS redirector) for DOS.
   - The 86Box-Enhanced fork already has an SMB1 server in C (`src/network/services/net_smb.c`) that negotiates every dialect from the core protocol to NT LM 0.12. Today it's **read-only and only serves built-in content**, so it would need to be extended.
   - This is the closest match to "The Outside World".
4. **Clipboard:** text only, through a small guest helper or keyboard injection. Low priority.

## 5. Legal model

Full notes and sources: [research/pc-browser-emulators-and-legal.md](research/pc-browser-emulators-and-legal.md). This isn't legal advice.

- **Free to host and pre-install:**
  - MS-DOS 1.25, 2.0 and 4.0 (MIT, github.com/microsoft/MS-DOS)
  - FreeDOS, ReactOS, GEM/FreeGEM/OpenGEM (GPL), PC/GEOS core (Apache-2.0), Minix (BSD)
  - Period Linux and BSD releases
  - Doom shareware (Carmack 1999). Other shareware needs checking title by title; for example, Commander Keen 1 needs permission for CD-ROM distribution.
  - BIOSes: GLaBIOS (GPL-3), SeaBIOS (LGPL-3), Bochs BIOS/VGABIOS (LGPL), XTIDE Universal BIOS (GPL-2, built from source)
- **Not free:**
  - No version of Windows has ever been freely licensed, including 1.0.
  - OpenDOS 7.01's source license was non-commercial.
  - Vendor BIOS ROMs (IBM, AMI, Award, Phoenix) are copyrighted.
- **DMCA §1201 exemptions** (37 CFR 201.40) only excuse breaking copy protection. Non-game software allows remote access only one user at a time, for a limited time; games only on the library's premises. They give no right to distribute and don't cover a private site.
- **Precedents:**
  - copy.sh, PCjs and the Internet Archive host Microsoft and IBM operating systems. No takedown was found, but that's tolerance, not permission.
  - WinWorld refuses Windows XP and Office 2000 after a past Microsoft DMCA notice.
  - dos.zone had GTA ports removed by Take-Two (2025–2026) even though users had to own the original files.
  - Infinite Mac hosts Apple ROMs and OSes with no stated position, and links out for most of its library.
- **Proposed tiers:**
  1. **Hosted and pre-installed:** free systems only. GLaBIOS + XTIDE + MS-DOS/FreeDOS for XT-class machines; SeaBIOS + FreeDOS/ReactOS/Linux/FreeGEOS for 386 and later.
  2. **Bring your own media:** the site guides the user to WinWorld, they download the files themselves, and the site installs onto a known-good preset inside their browser storage, never uploading anything. Verify with checksums from a catalog. WinWorld's robots.txt disallows `/download/` and anonymous users are capped at 25 downloads a day, so **link out** rather than automate. WinWorld has no Windows XP.
  3. **Link out** for the broader software library, as Infinite Mac does with Macintosh Garden.

## 6. WinWorld facts (for bring-your-own media)

From the earlier research for the 86Box-Enhanced preset wizard:
- Release pages are at `/product/<product>/<release>`.
- Download rows link to `/download/<uuid>`, a page with no captcha that lists mirrors at `/download/<uuid>/from/<mirror>`.
- The mirror link returns a 302 to a mirror that only serves the requesting IP.
- Every file is `.7z`, and the media type appears only as free text in the file name.
- Product keys, where WinWorld lists them, are in the release page's "Serials" box.
- Windows 95 OSR2's CD isn't bootable and needs the separate boot-disk download; Windows 98 SE's CD is bootable.

## 7. Suggested phases

1. **MVP:**
   - Era landing page and deep links.
   - PCjs for 1981–89 presets; v86 for 1990s presets.
   - Free systems pre-installed with saved states for instant boot, and chunked disks on R2.
   - A saved disk in OPFS.
   - Files in via dropped-file disk images; files out via FAT export.
   - To add to v86: a cycle-budget throttle (so DOS-era software runs at the right speed), OPL synthesis wired to its existing SB16 register decoding, and saving written disk blocks to OPFS/IndexedDB.
2. **Bring-your-own Windows:** guided install flow per preset, compatibility rules (an OS can't be offered on a machine that can't run it), and checksum verification.
3. **Two-way file sharing:** virtual SMB1 / EtherDFS server over the emulated network.
4. **Fidelity track (optional, long-term):** an 86Box wasm port with save states and a wasm recompiler backend. Start by studying PCem-WebAssembly.

## 8. Open decisions

- Engine for the MVP: v86 + PCjs as recommended, or invest in 86Box from the start for fidelity?
- How far to go on legal exposure: free systems only, or also host Windows the way copy.sh does?
- Hosting: Cloudflare (Workers + R2), as Infinite Mac does, or something else?
- Upstreaming: v86 doesn't accept AI-assisted contributions, so throttle and OPL work may have to live in a fork.
