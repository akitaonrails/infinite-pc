# Netlify guest startup baseline

Measured on December 24, 2026 with Chromium 159 on an AMD Ryzen 9 7950X3D. Each exhibit used a fresh browser context and the public default disk or startup state. The software-only index update from app revision `2a5931a` to `ca1d0c5` preserved all guest masters, startup snapshots, and emulator profiles. The [profiling method](../performance-profiling.md) explains the checks and limitations.

Twenty exhibits reached a desktop, command prompt, or Program Selector. NT 4.0 accepted sign-in but timed out waiting for the full desktop. Eight others reached firmware or the guest kernel but did not reach a usable screen under the first-pass limit. The main boot limit was 90 seconds. The IBM OS/2 Debugger rerun used 180 seconds.

| Exhibit | Usable in | Disk requests | Last milestone if startup timed out |
| --- | ---: | ---: | --- |
| IBM PC DOS 1.00 | 32.7 s | 0 | — |
| IBM PC DOS 2.00 | 62.3 s | 0 | — |
| Multitasking MS-DOS 4.0 Beta | 59.5 s | 0 | — |
| Digital Research GEM | 51.5 s | 72 | — |
| Windows 1.01 | 5.0 s | 1 | — |
| Windows 2.03 | 4.5 s | 1 | — |
| MS-DOS 3.30 | 8.3 s | 6 | — |
| IBM OS/2 1.0 Debugger | 152.9 s | 0 | — |
| Windows 3.0 | 6.4 s | 1 | — |
| IBM OS/2 1.30 | 34.5 s | 24 | — |
| Windows 3.1 | 9.9 s | 1 | — |
| GeoWorks Ensemble 2.0 | 6.4 s | 6 | — |
| 386BSD 1.0 | 34.2 s | 29 | — |
| Windows NT 3.1 | 24.0 s | 0 | — |
| MS-DOS 6.22 | 9.1 s | 9 | — |
| Windows Chicago Build 58s | 61.7 s | 42 | — |
| IBM OS/2 Warp 3 | Timed out | 77 | Workplace Shell background and pointer appeared before the startup limit. |
| Windows 95 | 25.4 s | 6 | — |
| IBM OS/2 Warp 4 | Timed out | 62 | Realtek PCI driver loaded. Workplace Shell remained unverified. |
| Windows NT 4.0 | Timed out | 84 | Sign-in accepted and shell splash appeared. Desktop remained unverified. |
| Red Hat Linux 4.2 | Timed out | 116 | Kernel checked the root filesystem and remounted it read-write. |
| Sun Solaris 2.6 | Timed out | 51 | SunOS kernel loaded. CDE and console sign-in remained unverified. |
| Linux-Mandrake 6.1 | Timed out | 108 | The kernel found module dependencies. KDM remained unverified. |
| Windows 98 Second Edition | 20.9 s | 1 | — |
| Windows Millennium Edition | Timed out | 84 | Windows splash remained visible. Browser LAN recorded a DHCP acknowledgment. |
| Windows 2000 Professional | 6.5 s | 0 | — |
| FreeBSD 3.5.1 | Timed out | 51 | The kernel ran its filesystem check after reporting an unclean root mount. |
| NetBSD 4.0.1 | Timed out | 207 | The loader began reading the kernel. Requests took 80.8 seconds in aggregate. |
| FreeDOS 1.4 | 46.2 s | 72 | — |

Guest disk inspection found the quick-start file on 22 default FAT images. All six DOS startup guides fit in 22 rows and 79 columns. The browser pass observed DHCP acknowledgments on MS-DOS 3.30, Windows 95, NT 4.0, Windows 98 SE, Windows Me, and FreeDOS. The Windows 2000 desktop had visible Ethernet traffic. Driver configuration, guest-to-guest connectivity, and in-guest file reads require separate checks.

## GEM startup cache

The `index-guest-performance-v1.json` release adds a 329 KiB compressed cache of startup disk sectors for Digital Research GEM. With this cache, the candidate reached the desktop in 9.7 seconds using one disk range request. The baseline took 51.5 seconds and 72 requests. The candidate passed floppy, CD, and session resume checks. The disk image, emulator settings, and software library match the baseline.
