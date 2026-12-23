# v86 vs PCjs (vs 86Box): engines for an "Infinite Mac"-style IBM PC site

Study date: 2026-12-23. Both repos were shallow-cloned and read at these commits (the clones are not kept):

- `v86/` = https://github.com/copy/v86 @ `3d290f2f` (2026-11-27)
- `pcjs/` = https://github.com/jeffpar/pcjs @ `b45bbeee` (2026-12-22)

All paths below are relative to those clone roots. GitHub metadata came from `gh api` on 2026-12-23.

---

## A. v86

### A1. Architecture

**Layout.** The CPU, MMU/TLB, JIT, FPU (Berkeley SoftFloat), PIC/APIC/IOAPIC and the zstd decoder are Rust compiled to `wasm32-unknown-unknown` (`src/rust/`, `src/rust/cpu/*.rs`, `lib/softfloat`, `lib/zstd`). Every peripheral is plain JS: `src/vga.js`, `src/ide.js`, `src/sb16.js`, `src/ne2k.js`, `src/virtio*.js`, `src/floppy.js`, `src/ps2.js`, `src/pci.js`, `src/acpi.js`. The browser glue is `src/browser/starter.js`, which defines the `V86` class, with screen, keyboard, mouse, speaker and network adapters in `src/browser/*.js`. The emulator runs on the main thread. The worker path is commented out (`starter.js:50`), and only zstd decompression gets a Worker (`starter.js:701-770`). The main loop yields through `setTimeout`, `scheduler.postTask` or `postMessage` (`src/main.js:100-140`).

**JIT design** (`docs/how-it-works.md`, `src/rust/jit.rs`):

- **Interpreter first.** The interpreter runs code and records entry points (call and indirect-jump targets). It also keeps a "hotness" counter for each physical 4 KiB page. That counter goes up by the number of instructions interpreted (`cpu.rs:3268` calls `jit_increase_hotness_and_maybe_compile(..., instruction_counter delta)`).
- **Compile threshold.** `JIT_THRESHOLD = 200 * 1000` instructions per page (`jit.rs:76`). When a page crosses it, v86 compiles the whole page plus up to `MAX_PAGES = 3` directly reachable pages in 32-bit code, and only 1 page in 16-bit code (`jit.rs:70`, `jit.rs:516`). A module can hold at most `MAX_EXTRA_BASIC_BLOCKS = 250` extra blocks.
- **Module shape.** Each module is a single wasm function with a big `br_table` dispatch over its entry points. Inside it, control flow is rebuilt with the "stackifier" algorithm. Modules are not linked to each other: execution leaves the current module and the main loop picks the next one.
- **Module limit.** At most `WASM_TABLE_SIZE = 900` compiled modules exist at once (`jit.rs:82`). When the free list runs out, v86 invalidates every module (`jit.rs:~960-980`, stat `INVALIDATE_ALL_MODULES_NO_FREE_WASM_INDICES`).
- **Browser limits.** The comments name a ~7 MB per-function size limit and V8 OOMs on large `br_table`s (`jit.rs:64-69`, links to v8 bugs 9697 and 9141). That is why `MAX_PAGES` is kept low.
- **Compilation path.** Compilation is asynchronous, via `WebAssembly.instantiate(code, {e: jit_imports})` in `CPU.prototype.codegen_finalize` (`src/cpu.js:1766-1840`). The new function is installed into a shared `WebAssembly.Table`.
- **Code generation.** It runs in two passes: find basic blocks, then emit code for them. The decoder is generated from `gen/x86_table.js`. Memory access goes through an inline TLB fast path; the slow path handles page walks, MMIO and self-modifying-code checks (`gen_safe_read`). Lazy flags are used.
- **Interpreted or slow paths.** All cold code (below the threshold) runs in the interpreter. Inside compiled code, complex instructions are calls back into Rust helpers: `jit_instructions.rs` has about 185 `call_fn`/`gen_call_fn` sites. x87 always goes through SoftFloat ("very slow", per how-it-works.md). The JIT can be turned off (`disable_jit`).

### A2. CPU and hardware model

**CPU.** The Readme says "around Pentium 4 level, incl. full SSE3". CPUID (`src/rust/cpu/instructions_0f.rs:3256+`) reports:

- Vendor GenuineIntel, family 6 / model 7 / stepping 3 (a Pentium III signature).
- EDX features: FPU, PSE, TSC, MSR, PAE, CX8, SEP, PGE, CMOV, PAT, CLFLUSH, **MMX, FXSR, SSE, SSE2**. ECX features: **SSE3**, POPCNT, RDRAND, and the hypervisor bit. APIC is reported when ACPI is on.
- The VMware hypervisor leaf `0x40000000` is present.
- Max leaf is 0x16, but profiles can override it: `cpuid_level: 2` is used for NT4 (`src/browser/main.js` profile `windowsnt4`).
- The TSC runs at a fixed 1 GHz (`TSC_RATE = 1_000_000` per ms, `cpu.rs:296`).

**Not supported** (Readme): 64-bit mode, multicore, task gates and some protected-mode far calls, some 16-bit PM features, the trap flag and debug registers, some FPU/SSE exceptions.

**No speed throttling.** There is no cycle model or MHz throttle anywhere (no throttle code in `src/`). Guest code runs as fast as the host allows, while timers (PIT, RTC) follow wall-clock time. For 1981-1990 software, timing loops and game speed will be wrong: far too fast and unthrottled.

**Chipset.** PCI host bridge "82441FX PMC" plus "82371SB PIIX3 ISA" (`src/pci.js:177-191`), and a PIIX4 ACPI function (`src/acpi.js:36`). This is an i440FX-like, QEMU-style machine. The BIOS is SeaBIOS and the VGA BIOS is the Bochs/SeaVGABIOS (`bios/seabios.bin`, `vgabios.bin`).

**Devices** (`src/cpu.js:1181-1265`):

- **Video.** A generic VGA plus **Bochs VBE (DISPI)** SVGA, 8 MB VRAM by default (`vga.js:361`). There is no period-correct SVGA chip (no Cirrus, S3, Tseng, Trident) and no 2D/3D acceleration. Windows 9x needs VBE9x or VMDisp9x drivers (`docs/windows-9x.md:120-150`); Windows 3.1 needs vbesvga.drv (`docs/windows-31x.md:209`).
- **Sound Blaster 16.** Always instantiated (`cpu.js:1262`), DSP version 4.05 (`sb16.js:1080`), with the CT1745-style mixer partly done (many "TODO" entries).
- **OPL/AdLib is not audible.** Ports 0x388 and 0x220-0x223 are decoded and FM register writes are parsed (`sb16.js:1543-1640`), but the logs say "(unimplemented)" and `speaker.js` has no FM synthesis. AdLib/OPL music will be silent. MPU-401 is unimplemented (`sb16.js:708`).
- **PC speaker.** Yes.
- **IDE.** ATA/ATAPI controller (`src/ide.js`, the header cites ATA/ATAPI-6/8 specs), with PIO and DMA commands. The **ATAPI CD-ROM** supports READ(10/12), READ CD, READ TOC and similar. There is no CD-DA audio playback.
- **Built-in ISO 9660/Joliet generator** (`src/iso9660.js`). It produces a single directory only, with about 42 files at most.
- **Floppy.** 8272A FDC with 2 drives (`src/floppy.js`, partly ported from QEMU).
- **Network.** NE2000 PCI (`ne2k.js`) and virtio-net. Also virtio-9p, virtio-console and virtio-balloon.
- **Input and ports.** PS/2 keyboard and mouse (8042), VMware absolute-pointer backdoor (`src/vmware.js`, used with VBADOS or VMware drivers), UART ×4, parallel ×2, a Hayes modem emulation (`src/browser/modem.js`, `docs/modem.md`).
- **Platform.** ACPI (optional), partial APIC and IOAPIC, CMOS RTC, 8254 PIT, 8259 PIC, DMA.

**Missing for a period-PC site:**

- 3D cards (Voodoo, etc.) and real SVGA chips (Cirrus, S3, ET4000).
- Period sound beyond SB16 PCM: OPL synthesis, Gravis UltraSound, MPU-401/MIDI, CD audio.
- MDA, Hercules, CGA and EGA-specific hardware. Generic VGA only covers their BIOS modes.
- Period motherboards and BIOSes: everything is SeaBIOS on PIIX3, with no 8088/286 machine.
- USB.
- Cycle-accurate timing or speed control.

### A3. Guest OS support (Readme "Compatibility", demo list in `src/browser/main.js`, 166 profile ids)

**Works well:** FreeDOS, MS-DOS, Windows 1.01, Linux (32-bit only), KolibriOS, Haiku, ReactOS, FreeBSD, 9front, QNX, SerenityOS (32-bit), many hobby OSes.

**Works "reasonably well":** Windows 1, 3.x, 95, 98, ME, NT and 2000. On 2000 and later the HAL must be switched from ACPI PC to Standard PC. Known boot issues are listed (#250, #433, #507, #555, #620, #645). The 2026-11-27 commit "windows 98 seems to boot reliably now" shows this is still being fixed.

**Conditional:** Windows XP, Vista and 8 "under certain conditions" (#86, #208). OpenBSD needs `disable mpbios`. NetBSD needs a custom kernel.

**Does not work:** **OS/2** and Plan 9.

**Demo profiles** include `msdos`, `msdos4`, `drdos`, `freedos`, `86dos`, `windows1`, `windows2`, `windows30`, `windows31`, `windows95`, `windows98`, `windows-me`, `windowsnt3/35/4`, `windows2000`, `reactos`, `haiku`, `beos`, `minix`, `unix-v7`, `386bsd`, `bsdos`, `cpm386`, `pcmos`, and others.

**Performance.** The repo makes no benchmark or MIPS claims. The only "benchmark" link is for network proxies (`docs/networking.md:109`). Qualitatively, the JIT gives usable Win9x/2000 and Linux GUIs on desktop browsers. FPU-heavy code is slow (SoftFloat). Code is interpreted until each page reaches 200k instructions, so there is warm-up after every module flush.

### A4. Disk handling

**Image backends** (`src/buffer.js`):

- `SyncBuffer` holds an ArrayBuffer.
- `SyncFileBuffer` and `AsyncFileBuffer` are for local `File` objects. Files of 256 MB or more automatically go async (`buffer.js:740-770`).
- `AsyncXHRBuffer` uses HTTP **`Range: bytes=`** requests on a single file. With `fixed_chunk_size` set, requests are rounded to chunk boundaries and cached (`buffer.js:116-230`).
- `AsyncXHRPartfileBuffer` (`buffer.js:405-520`) handles **split files**. A file is named `basename-<start>-<end>.ext`, e.g. `image-0-262144.img`. If the URL ends in `/` (e.g. `windows98/.img`), the chunks are `windows98/0-262144.img` and so on. With `partfile_alt_format`, it uses GNU-split names `basename-%08d.ext`. Chunks can be **individually zstd-compressed** (`.img.zst`), and decompression runs in a wasm Worker.
- The tool is `tools/split-image.py [--zstd|--gzip] partsize in out-%d-%d` (it runs `zstd -19` on each part).
- Real profiles use 256 KiB or 1 MiB chunks: for example the Windows 2000 profile is a 2 GiB disk split into 256 KiB parts (`main.js:889-900`). Split files work on any static host or CDN. Range mode needs a server that honours Range and CORS.

**Write overlay.** Writes go into an **in-memory** `block_cache` and are marked dirty (`block_cache_is_write`, `buffer.js:267-300`). There is **no IndexedDB/OPFS persistence** in core (no `indexedDB` anywhere in `src/` or `lib/`). Dirty blocks are, however, included in the save state (`AsyncXHRBuffer.get_state` stores only written blocks, `buffer.js:369-400`; IDE restores them, `ide.js:2913`). So "persist my changes" can be built as state-save to IndexedDB, or as exporting the disk (`add_image_download_button`, `main.js:2925-2948`).

**State save/restore.**

- `emulator.save_state()` returns an ArrayBuffer and `restore_state(buf)` loads one (`starter.js:900-920`).
- The format is `STATE_VERSION 6` with a magic number (`src/state.js:5-13`). RAM is packed by **skipping all-zero pages** with a bitmap (`cpu.js:895-920`).
- Restore detects a zstd magic number and decompresses in wasm (`state.js:~240-300`). Saved states are not compressed by the API itself; copy.sh compresses them offline to `.bin.zst`.

**Instant boot on copy.sh.** Profiles pass `state: { url: host + "windows98_state-v2.bin.zst" }` → `initial_state`. The emulator restores the post-boot snapshot and then lazily streams only the disk chunks the desktop touches.

- Examples (`main.js`): `windows2k_state-v4`, `windows-me_state-v3`, `windows98_state-v2`, `reactos_state-v3`, `haiku_state-v5`, `freebsd_state-v2`, `openbsd_state-v2`, `9front_state-v3`, `arch_state-v3`.
- `*-boot` variants boot cold from the same disk.
- NIC MAC handling after restore is covered by `mac_address_translation` and `preserve_mac_from_state_image` (`docs/networking.md` "state images").
- **Gotcha:** a state is tied to the exact disk image version and memory size, hence the `-vN` suffixes.

### A5. File transfer

**virtio-9p** (`lib/9p.js`, `lib/filesystem.js`, `docs/filesystem.md`):

- It is an in-memory JS filesystem. It can be seeded from `basefs` (a JSON index made by `tools/fs2json.py`) plus `baseurl` (content-addressed files from `tools/copy-to-sha256.py`), loaded lazily over HTTP.
- The JS API is `emulator.create_file(path, Uint8Array)` and `emulator.read_file(path)` (`starter.js:1307-1365`). The demo UI has "send file" and "get file" (`main.js:3405-3440`).
- Alternatives: `handle9p` (your own 9p server in JS) or `proxy_url` (9p over WebSocket, e.g. wanix).
- The guest mounts it with `mount -t 9p -o trans=virtio,version=9p2000.L host9p /mnt`. **In practice this means Linux (or another OS with a virtio-9p driver). There is no DOS or Windows 9x/NT client**, and the docs mention none.

**Mechanisms usable for DOS/Windows:**

- **CD-ROM from dropped files.** Dropping several files onto "change CD" builds an ISO 9660/Joliet image on the fly (`main.js:3068-3100`, `iso9660.generate`). It is one flat directory of about 42 files, and read-only.
- **Floppy swap.** Drag and drop or load an `.img` (`main.js:2988-3050`, `set_fda`/`set_fdb`/`set_cdrom` APIs, `starter.js:946-1064`). The site would have to build the FAT image itself. There is no FAT image builder in v86.
- **Downloading a modified disk or floppy** (`get_disk_fda`, image download buttons). Note that for an async HDD only the cached blocks exist locally.
- **Serial / virtio-console** (`serial0_send`, `serial_send_bytes`, the xterm.js hooks). Usable for Kermit/ZMODEM-style transfers.
- **Networking** to a host-side SMB/FTP/HTTP server.

### A6. Networking (`docs/networking.md`, `src/browser/*network*.js`)

- **NIC:** `ne2k` (default) or `virtio`.
- **Backends,** chosen by `net_device.relay_url`:
  - `inbrowser`: a BroadcastChannel L2 switch between tabs.
  - `ws://` / `wss://` **wsproxy**: raw Ethernet frames over WebSocket. Servers include websockproxy, go-websockproxy, wsnic, node-relay and RootlessRelay. A public instance is `wss://relay.widgetry.org/`.
  - `wisp://` / `wisps://`: the **WISP** protocol (Mercury Workshop), TCP only for now. v86 terminates the guest's TCP itself and fakes ARP, DHCP, DNS (DoH), NTP and ICMP. Guests are isolated and cannot run servers.
  - `fetch`: turns the guest's HTTP requests into browser `fetch()` calls (CORS proxy optional). `http://<port>.external` maps to host localhost.
- Helper stacks live in `fake_network.js` (ARP, DHCP, DNS, TCP state machine). The Hayes modem emulation allows "dial-up" over these.

### A7. Embedding API, license, activity, build

**API.** `new V86({...})`, fully typed in `v86.d.ts`. Main options:

- Firmware and boot media: `wasm_path`/`wasm_fn`, `bios`, `vga_bios`, `hda`, `hdb`, `fda`, `fdb`, `cdrom` (each `{url, size, async, fixed_chunk_size, use_parts}` or `{buffer}`), `bzimage`, `initrd`, `cmdline`, `multiboot`, `initial_state`.
- Machine: `memory_size`, `vga_memory_size`, `filesystem{basefs, baseurl, handle9p, proxy_url}`, `net_device{type, relay_url, cors_proxy, mtu, ...}`, `acpi`, `boot_order`, `fastboot`, `bootmenu`, `cpuid_level`, `disable_jit`, `virtio_balloon`, `virtio_console`, `uart1-3`, `parallel1`.
- UI: `screen_container`/`screen{...}`, `serial_container_xtermjs`, `autostart`, `disable_keyboard/mouse/speaker`, `mac_address_translation`, `preserve_mac_from_state_image`.

Methods (`starter.js:811-1571`) include `run`/`stop`/`restart`/`destroy`, `save_state`/`restore_state`, `set_fda`/`eject_*`/`set_cdrom`, `keyboard_send_*`, `screen_make_screenshot`, `create_file`/`read_file`, `serial*`, `read_memory`/`write_memory`, `wait_until_vga_screen_contains`, and `add_listener` events (`download-progress`, etc.). npm package: `v86` (`Readme.md`).

**License.** BSD-2-Clause (`LICENSE`). Bundled third-party code: SoftFloat, zstd, and QEMU-derived floppy code (MIT).

**Activity.** About 23.9k stars and 2.0k forks. A rolling `latest` release was tagged 2026-11-27, and there were 193 commits since 2026-01-01. Copy (the primary author, ~3.3k commits) is still active, alongside regular contributors such as chschnell, ErnWong and basicer. **Policy:** "does not accept pull requests or issues written partially or entirely by generative AI tools" (Readme). That matters if we plan to upstream AI-assisted patches.

**Build.** `make` / `make all`: Rust (wasm32 target) + clang (for the C deps) + Closure Compiler (Java) + Node. `wasm-opt` is optional. Docker and devcontainer setups exist. Tests cover nasm, QEMU tests, kvm-unit-tests, and full-OS expect tests.

---

## B. PCjs

### B1. Architecture

**Pure JavaScript, no WebAssembly.** A grep for `wasm`/`WebAssembly` finds nothing in the machine modules.

- PCx86 v2.32 is the production engine (`machines/machines.json` → `pcx86`, 61 modules, factory `embedPCx86`).
- `pcx86v3` (v3.01, 21 modules) is a newer framework (`machines/modules/v3/*`) whose x86 CPU is still a stub (`machines/pcx86/modules/v3/cpux86.js` has only a constructor). The v3 *disk* modules (`diskinfo.js`, `fileinfo.js`) are used by the tools.
- The v2 code is organised as a `Component` class hierarchy (`machines/modules/v2/component.js`): `cpux86.js`, `x86ops.js`, `x86op0f.js`, `fpux86.js`, `segx86.js`, `chipset.js`, `video.js`, `fdc.js`, `hdc.js`, `keyboard.js`, `serial.js`, `mouse.js`, `soundblaster.js`, `opl.js`, `ne2000.js`, `rtl8139.js`, `e100.js`, `pci.js`, `modem.js`, `debugger.js`, `computer.js` (`machines/pcx86/README.md`, `machines/pcx86/modules/v2/`).
- It is compiled with Closure into `machines/pcx86/releases/2.32/pcx86.js`.

**Machine definitions** are XML (`machine.xml` with an XSL stylesheet) or, increasingly, JSON (`machine.json`). They list components with parameters, such as `<cpu model="80286" cycles="8000000"/>`, ROM files (`.json5`), `<video ref=...>`, `<fdc autoMount=...>`, `<hdc drives='[{name, type, path}]'>` and chipset DIP switches. Example: `machines/pcx86/ibm/5150/cga/64kb/machine.json` with `sw1`/`sw2`, `rom-bios-rev1.json`, `video-cga.json`.

**Embedding.** Pages are Jekyll markdown with `machines:` front-matter (`id`, `type`, `config`, optional `state`, `drives`, `autoMount`, `autoType`) and `{% include machine.html id=... %}` (`_includes/machine.html`). The JS API is `embedPCx86(idMachine, sXMLFile, sXSLFile, sParms, sClass)` (`machines/modules/v2/embed.js:638`).

The 2026-03-09 blog post "Goodbye XSLT" (`blog/_posts/2026/2026-03-09-goodbye-xslt.md`) explains that Chrome is removing XSLT, which breaks XML-config pages. The project is moving to JSON configs, with an `xslt-polyfill` stopgap.

### B2. CPU and hardware coverage

**CPU.** `X86.MODEL_8086/8088/80186/80188/80286/80386` (`x86.js:14-19`). **There is no 80486 or Pentium model**: "80486" appears only in comments, and CMPXCHG is noted as N/A (`x86ops.js:4572`).

**FPU.** 8087/80287/80387 (`x86.js:517-520`, `fpux86.js`).

**Timing.** The CPU is **cycle-counted**: `CYCLES_8088` and `CYCLES_80286` tables, with the 386 reusing the 286 counts (`cpux86.js:971`). A target-MHz throttle with a "Speed" multiplier button is in `cpu.js:47-100` (default 4.77 MHz, `cpux86.js:86`). Timers and Sound Blaster DMA run from CPU cycles, not wall clock (`soundblaster.js` header). This gives real period speed for 1981-1990 software, but makes it CPU-bound on a 386 at higher MHz.

**Video.** MDA, CGA, EGA and VGA (`video.js:2409-2413`), plus the COMPAQ VDU and DeskPro VGA variants. **No SVGA/VESA** (no VBE or chip-specific modes found).

**Sound.**

- PC speaker.
- **Sound Blaster 1.5, 2.0 and Pro (CT1345 mixer)**, with a real **YM3812/OPL2** FM synthesizer in `opl.js`, so AdLib and SB FM music play (`soundblaster.js:20-45`). SB16 is not modelled.
- Rendering uses Web Audio.

**Disks.**

- FDC (160K-1.44M, copy-protection sector quirks such as `dataError`; see the DiskImage README).
- HDC: XT (Xebec), AT (WD1003), COMPAQ and "PCJS" types (`tools/pc` `--controller`). The `hdc.js` drive-type tables run up to 68 MB+ (`software/.../win95/4.00.950` uses a 68 MB type 4).
- An **ATAPI CD-ROM** (`hdc.js:52, 222-224`; `machines/pcx86/ibm/hdc/cdrom/library-atapi.xml`, used by `ibm/5170/vga/2048kb/cdrom`).

**Other devices.**

- Network: NE2000, RTL8139 and Intel E100, plus a minimal PCI bus (82441FX host bridge, no PCI BIOS; `pci.js` header). The "network" is whatever binds to `bindConnection()` (`ne2000.js` header). Recent commits (2026-12-16 "Added more networking hardware support", 2026-12-21 "Reduce delays during ethernet activity") show this is new.
- Serial, parallel, Hayes modem.
- Microsoft bus mouse, serial mouse, PS/2 mouse (2026-12 fixes).

**Period machines (52 configs, `find machines/pcx86 -name machine.*`):**

- IBM 5150 PC (MDA/CGA, 64-256 KB, ROM rev1/rev3), 5160 XT (MDA/CGA/EGA/VGA), 5170 AT (rev1/rev3, MDA/CGA/EGA/VGA, up to 4 MB, CD-ROM), 4860 PCjr dirs.
- COMPAQ Portable (VDU), Portable III, DeskPro 286, LTE/286, **DeskPro 386** (CGA/EGA/VGA, 2-4 MB, optional Sound Blaster), and **DeskPro 386/20e** (added 2026-12-15).
- AT&T 6300, Columbia Data Products MPC 1600, Zenith Z-150, Olivetti, Progressive Pro386.
- Each uses its **real BIOS ROM** (`ibm/5150/rom/bios/1981-04-24/PCBIOS-REV1.json5`, etc.).

### B3. Software library

**Layout.**

- Disk menus: `machines/pcx86/diskettes.json` points to category menus (DOS, OS/2, Windows, UNIX, CP/M-86 and p-System, Languages, SDKs, Applications, Utilities, Games, Hardware, Big Blue Disk, Magazines, Shareware, PCjs Archives, PC-SIG Library, Empty). `discs.json` covers CD-ROMs (PCjs and Internet Archive `ia:` prefix).
- `machines/pcx86/library.json` (316 KB) lists about **1,543 diskettes**.
- Software pages live under `software/pcx86/{sys,app,game,lang,util,sdk,diag,demo,...}`, e.g. `software/pcx86/sys/windows/{1.00..3.11, win95}`, `sys/os2/{ibm 1.0-1.3, microsoft 1.0, 2.0}`, `sys/unix/{xenix, pcix, microport, minix, qnx}`.

**Hosting.** Images are served from separate static subdomains (`_config.yml:58-70`): `diskettes.pcjs.org`, `harddisks.pcjs.org`, `gamedisks.pcjs.org`, `miscdisks.pcjs.org`, `pcsigdisks.pcjs.org`, `decdisks.pcjs.org`. The URL rewrite happens in `weblib.js:121-123`. These are backed by GitHub repos such as `jeffpar/pcjs-diskettes` (~800 MB), `pcjs-gamedisks`, `pcjs-miscdisks`, `pcjs-pcsigdisks` (~1.4 GB) and `pcjs-pcsig8a/8b-disks`. No public `pcjs-harddisks` repo turned up in the user's repo list.

**Disk format.** "PCjs v2 disk images" are JSON with `imageInfo`, `volTable`, `fileTable` (path, hash, attributes, date, size) and `diskData` (C/H/S sector objects as int32 arrays with file index and offset) (`tools/diskimage/README.md`).

**Tools.**

- `tools/diskimage/diskimage.js`: IMG → JSON and PSI (Kryoflux via PCE) → JSON. It can **build disks from a directory** (`--dir`, `--target=160K..1440K` or `10M`, `--label`, `--lfn` for Win95 long names, `--normalize`) and from ZIP or ARC archives with legacy compression methods (`--zip`, `--arc`, `--expand`, `--all`). Hard-disk *creation* is "currently limited to 10Mb".
- `tools/pc/pc.js` is a headless Node runner that auto-builds a hard disk from a local folder (FAT32 support added 2026-12-18).
- DiskDump and FileDump are the older tools.

**Pre-installed configurations.** A page sets `drives: '[{name:"68Mb Hard Disk",type:4,path:"/harddisks/pcx86/68mb/WIN95.json"}]'`. Examples:

- `software/pcx86/sys/windows/win95/4.00.950/README.md`: a DeskPro 386 / 4 MB / Sound Blaster running Win95 RTM, **with `state: state.json`** (a 431 KB JSON snapshot), i.e. a resume-from-state "instant boot".
- `sys/windows/3.10`: an IBM AT with a pre-installed PC DOS 3.30 + Win 3.10 disk.
- 24 pages carry a `state:`.
- Most-used configs: the 5170 CGA 1 MB (78 pages), 5160 CGA 256 KB (37) and 5150 CGA 256 KB (30).

**User disk operations.** Users pick disks from menus. They can **mount local IMG files** through FileReader (desktop only, `fdc.js:481-485`, `hdc.js:709-713`) and **"Save" a disk**, which downloads it as `.img` (`fdc.js:567-600`, `hdc.js:781-795`).

Machine state, including disk deltas, can be saved to **localStorage** for resume (`machines/modules/v2/state.js`, `computer.js` resume logic). `save.js` can export a machine. There is no in-browser "folder → disk" import; that happens offline with `diskimage.js`.

**Disk loading.** It is all-or-nothing. On-demand I/O (`demandro`/`demandrw`) was designed (`disk.js:80-140`) but needs a server `/api/v1/disk` endpoint (`diskapi.js:13-16`). On the static site, every disk is fetched whole as JSON before boot. JSON sector encoding is also several times larger than raw IMG.

**Legal stance.**

- The README says software is included "for **archival/demonstration purposes only**" (`README.md:16`).
- The MIT `LICENSE.txt` explicitly *excludes* "all programs, images and documentation produced by other parties and which have been included in PCjs solely for archival/demonstration purposes".
- No licence from IBM or Microsoft is claimed. The project hosts PC DOS, MS-DOS, Windows 1.0-95 (including betas) and OS/2 1.x openly on its disk servers.
- PCjs code is MIT but requires the attribution "PCjs © 2012-2026 Jeff Parsons" **on every web page it runs on** (`README.md`, `about/README.md`).

### B4. Performance, limitations, license, activity

**Performance.**

- 8088 and 286 machines run at authentic speed comfortably.
- The 386 machines run real-mode and protected-mode OSes: Windows 95 boots on the DeskPro 386 (`blog/_posts/2015/2015-09-21-windows-95-in-your-web-browser.md`, which also notes it is "still a bit finicky").
- Being an interpreted JS core with full cycle accounting, it is far slower per guest instruction than v86's JIT. The repo makes no numeric benchmark claims.

**Limitations.**

- Nothing beyond the 386: no 486 or Pentium, no SVGA.
- No SB16 and no CD audio.
- Whole-disk preload (no lazy streaming on the static site).
- Small hard disks: creation is limited to 10 MB; existing images go up to about 68 MB.
- localStorage-only persistence.
- Its main page format, XSLT-driven XML, is being broken by Chrome.

**License.** MIT plus the mandatory per-page attribution. GitHub shows "NOASSERTION" because of the custom header.

**Activity.** About 1.2k stars and 192 forks, 144 commits since 2026-01-01, last push 2026-12-22. Essentially a single maintainer (Jeff Parsons), who reports using Claude Code in 2026 (`blog/_posts/2026/2026-10-21-...md`).

---

## C. Comparison (86Box column per the given assumptions)

| Criterion | v86 | PCjs (PCx86) | 86Box |
|---|---|---|---|
| CPU range | Generic "P3/P4-ish" 32-bit: CPUID fam6/mdl7, MMX, SSE, SSE2, SSE3, x87 via SoftFloat. No 8088/286-specific behaviour, no 64-bit, no SMP. No speed throttle. | 8086/8088, 80186/188, 80286, 80386 (+8087/287/387). **No 486 or Pentium.** Cycle-counted with a MHz throttle. | 8088 → Pentium II/III-class, many vendor variants, per-model timing. |
| Hardware fidelity | Low/"virtual": QEMU-like PIIX3/i440FX, SeaBIOS, Bochs VBE, SB16 (no OPL audio, no MPU-401), NE2000/virtio, ATAPI. No period SVGA or 3D. | High for 1981-1990: real IBM/COMPAQ ROMs, MDA/CGA/EGA/VGA, SB 1.5/2.0/Pro with real OPL2, XT/AT HDCs, period quirks (copy protection). Nothing post-1990: no SVGA. | Very high: hundreds of real boards and BIOSes, period SVGA (S3, Cirrus, ET4000…), Voodoo, GUS, SB16/AWE, OPL3, MPU-401. |
| Browser performance | Best available: x86→wasm JIT (900 modules, 200k-instruction threshold). Win9x/2000/Linux desktops usable. FPU slow. | Interpreted JS. Fine (authentic) for 8088/286, sluggish for a 386 at high MHz. | None today. Needs an Emscripten port; the x86-64/ARM64 dynarec cannot be used in wasm, so it would need an interpreter or a new wasm JIT. Likely much slower than v86 for Pentium-class guests. |
| Instant-boot support | Yes, production-proven: `initial_state` URL, `.bin.zst` snapshots, zero-page skipping, dirty disk blocks in the state. | Yes: JSON `state` files per page (e.g. Win95, 431 KB), localStorage resume. | Not covered by the given assumptions (to my knowledge upstream has no save states; check this). A port would have to add them. |
| Lazy disk streaming | Yes: HTTP Range or split chunk files (`-start-end.img`, 256 KiB–1 MiB), per-chunk zstd, in-memory cache, CDN-friendly. | No on the static site: whole JSON disk preloaded (on-demand mode needs a server API). | Not in a browser; would need a custom block-device shim. |
| File transfer | 9p (Linux-only guests), dropped files → ISO 9660 CD (flat, ~42 files), floppy/CD image swap, disk download, serial, network. | Mount local IMG, download disk as IMG, large catalogued floppy library. Folder → disk builder exists offline (`diskimage.js --dir`, `pc.js`), not in the browser UI. | Native image mounting only; nothing browser-side. |
| Networking | Rich: NE2000/virtio with wsproxy (L2), WISP (TCP), fetch (HTTP), BroadcastChannel, modem. | New (Dec 2026): NE2000/RTL8139/E100 + modem; backend binding is minimal and in flux. | SLiRP/pcap natively; a browser port would need a relay. |
| Maturity / activity | ~23.9k★, 193 commits in 2026, multi-contributor, npm package, typed API. Rejects AI-written PRs. | ~1.2k★, 144 commits in 2026, single maintainer, Jekyll-coupled site; XML/XSLT pages under threat. | Very mature and active native project; zero browser maturity. |
| License | BSD-2-Clause. | MIT + mandatory visible attribution on every page; third-party software excluded ("archival/demonstration"). | GPL-2.0 (`COPYING` in the local 86Box-Enhanced tree): copyleft, so a wasm build we distribute must ship its source. |

---

## D. Decision notes for an era-by-era site

1. **No single engine covers 1981 → Pentium II.**
   - PCjs is period-authentic but stops at the 386 and VGA.
   - v86 is fast and has every piece of web plumbing we need (lazy chunks, zstd states, networking, typed API), but it is a "generic modern VM" with no speed control and no AdLib.
   - 86Box has the fidelity for everything but has no browser story.
2. **A pragmatic split:**
   - PCjs for 1981-1989 (5150, XT, AT, DeskPro 386: DOS 1.x-4.x, Windows 1-3.0, OS/2 1.x, AdLib/SB games).
   - v86 for roughly 1993-2000 (Win 3.1 with VBE, Win95/98/ME/NT/2000, Linux), with saved states and chunked disks.
   - 86Box→wasm as a long-term R&D track if period hardware (Voodoo, real SVGA, 486 boards) becomes a requirement.
3. **v86 gaps we would have to fill ourselves:**
   - A CPU-speed throttle (cycle budget per ms) for DOS-era games.
   - OPL2/OPL3 synthesis (the registers are already decoded in `sb16.js`; a JS/wasm OPL core such as the one in PCjs `opl.js` would need wiring).
   - IndexedDB/OPFS persistence of dirty blocks.
   - A FAT floppy/HDD image builder in the browser (or a hierarchical ISO).
   - A DOS/Win guest file-share story (an ISO/FAT injection UI, or a network share over wsproxy).
4. **PCjs gaps:**
   - Lazy disk streaming (whole-JSON preload is a problem for larger HDD images).
   - Converting raw IMG libraries (or adding an IMG/Range loader).
   - The XSLT removal.
   - The mandatory per-page attribution.
5. **Legal:** both projects (and copy.sh) host Microsoft and IBM OS images without stated licences. PCjs's only stance is "archival/demonstration purposes only". Our site would carry the same exposure and should take its own legal advice.
