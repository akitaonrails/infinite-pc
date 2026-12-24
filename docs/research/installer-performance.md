# Installer performance and guest storage drivers

Measured on 2026-12-24 with Chromium 159, a Ryzen 9 7950X3D, v86 0.5.494 (commit `3d290f2`), and PCem WebAssembly commit `1a3c3de7`.

## Windows 95 and Office

The Windows 95 OSR2 exhibit runs on v86. Its IDE controller identifies as Intel PIIX3 (`8086:7010`). The prepared Windows 95 disk contains the inbox `ESDI_506.PDR`. Its presence on disk does not establish the guest's active transfer mode. [v86 IDE source](https://github.com/copy/v86/blob/3d290f2/src/ide.js#L311)

`src/player.js` configures `fixed_chunk_size` for hosted hard disks. Before this change, mounted CDs used v86's asynchronous HTTP reader without that option, so a cache miss fetched just the range requested by the guest. A steady stream of small reads can be limited by request latency. The same hosted optical path serves other v86 guests. [v86 asynchronous buffer source](https://github.com/copy/v86/blob/3d290f2/src/buffer.js)

### Controlled optical read test

Mount Office 97 SR-1 Professional in a fresh Windows 95 session. Read 5,324,800 bytes from the mounted CD's v86 buffer, starting at sector 91,407 (`OFFICE/WINWORD.EXE` with its final sector padding), in sequential 16 KiB requests. Intercept only the CD's range requests, supply the exact requested range from a local copy, and add 20 ms per response. Run each variant in a fresh browser context. The aligned variant sets `fixed_chunk_size` to 118,784 bytes, an exact divisor of the image size. The bounded variant caches 64 blocks of 128 KiB and reuses cached fragments across block boundaries. Verify the SHA-256 of the returned bytes.

| v86 CD reader | HTTP ranges | Bytes served | Elapsed |
| --- | ---: | ---: | ---: |
| Current | 325 | 5,324,800 | 8.248 s |
| Aligned read-ahead prototype | 45 | 10,690,560 | 1.262 s |
| Bounded read-ahead prototype | 41 | 5,373,952 | 1.192 s |

All variants returned identical bytes. This test isolates the media transport and uses a fixed latency. Full Office Setup also spends time decompressing and writing files, updating the registry, and running installer code.

The hosted CD reader in `src/optical-reads.js` reuses cached blocks across adjacent reads and clamps the final request to the image length. Each mounted image has its own 8 MiB cache. Local media use v86's file reader. Failed read-ahead falls back to v86's exact-range request.

## Driver checks by guest

| Guest | Candidate to validate on a disposable disk |
| --- | --- |
| Windows 95 OSR2 and Windows 98 SE | Verify the inbox protected-mode PIIX IDE driver is active. Check the hard disk and CD-ROM settings independently. Microsoft documents inbox DMA for OSR2 and 98, with CD-ROM DMA off by default. The pinned v86 core implements ATAPI DMA commands but its IDENTIFY capabilities word omits the DMA bit, so verify which transfer commands the guest actually issues before relying on a checkbox. [Microsoft DMA guidance](https://ftp.zx.net.nz/pub/Patches/ftp.microsoft.com/MISC/KB/en-us/258/757.HTM) · [Microsoft IDE compatibility guidance](https://ftp.zx.net.nz/pub/Patches/ftp.microsoft.com/MISC/KB/en-us/151/911.HTM) · [v86 IDENTIFY data](https://github.com/copy/v86/blob/3d290f2/src/ide.js#L2688) |
| Windows Me | The installed exhibit uses PCem. Check the inbox driver and actual DMA on that controller. Compare CPU speed and optical I/O separately. [Microsoft DMA guidance](https://ftp.zx.net.nz/pub/Patches/ftp.microsoft.com/MISC/KB/en-us/258/757.HTM) |
| Windows NT 4.0 and Windows 2000 | On NT 4.0, confirm SP3 or later and inspect the inbox ATAPI driver's mode. On Windows 2000, check the IDE channel's actual transfer mode after reboot. Keep each OS on its native storage driver for the initial comparison. [Intel OEM NT 4.0 guidance](https://ps-2.kev009.com/ncr3xxx/pcfiles/Machines/32xx/3271/INF_BM.PDF#page=16) · [Microsoft Windows 2000 transfer-mode guidance](https://ftp.zx.net.nz/pub/mirror/ftp.microsoft.com/MISC/KB/en-us/824/894.HTM) |
| OS/2 Warp | Compare the IBM IDE and ATAPI stack first. Warp 4's PCI profile is a candidate for Daniela's IDE/ATAPI drivers. Keep a separate baseline for Warp 3's ISA 486 profile. Verify cold boot, hard disk reads and writes, and CD swap integrity on each guest. [IBM Warp storage guide](https://www.os2site.com/sw/info/redbooks/sg244627.pdf#page=194) · [Daniela's IDE driver](https://ecsoft2.org/node/176) |
| Linux and BSD | Start with the kernel's IDE driver and inspect the mode it actually selected. On Linux guests that expose it, inspect `using_dma` in `/proc/ide/hda/settings`. Compare older kernels separately. For NetBSD, inspect the `wd` attachment and the controller's DMA capabilities. [Linux Ultra-DMA Mini-HOWTO](https://tldp.org/HOWTO/archived/Ultra-DMA/Ultra-DMA-4.html) · [NetBSD 4.0 wd(4)](https://man.netbsd.org/NetBSD-4.0/wd.4) |
| DOS and early Windows | Preserve the period CD driver. Hosted ISO read-ahead can benefit these v86 guests without requiring Windows 9x drivers. |

The pinned PCem port already reads up to 512 KiB per browser request and has a 64 MiB clean-block cache in `wasm/platform/wasm-diskio.c`. Its browser profile bridge exposes the optical channel and image. The port documents slower desktop performance with the opt-in CPU recompiler, so benchmark it on a particular guest before enabling it. [PCem disk I/O source](https://github.com/va3jfl/PCem-WebAssembly/blob/1a3c3de7/wasm/platform/wasm-diskio.c) · [PCem profile bridge](https://github.com/va3jfl/PCem-WebAssembly/blob/1a3c3de7/wasm/wasm-bridge.cpp#L435)

## Windows 2000 cold boot

The public exhibit failed to reach sign-in or the desktop within the 235-second browser audit. Serving that same released disk from a local HTTP server reached the desktop in 41.1 seconds and made 842 disk requests after loading the existing boot cache. A 29.6 MiB compressed startup snapshot captured from the same default disk reached the desktop in 4.2 seconds locally with zero disk range requests before the desktop. The snapshot candidate also passed the floppy, CD, and session-resume checks. It still needs timing on the production CDN. [Upstream v86 Windows 2000 profiles](https://github.com/copy/v86/blob/3d290f2/src/browser/main.js#L888)
