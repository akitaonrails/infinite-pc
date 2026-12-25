# Guest startup and compatibility report

Measured on December 24, 2026 with Chromium 159 on an AMD Ryzen 9 7950X3D. Each exhibit used a fresh browser context and the public default disk or startup state. The software-only index update from app revision `2a5931a` to `ca1d0c5` preserved all guest masters, startup snapshots, and emulator profiles. The [profiling method](../performance-profiling.md) explains the checks and limitations.

The catalog later removed NetBSD 4.0.1 and FreeDOS 1.4 so that it ends in 2000. Their results remain below as a record of the original run.

All 29 exhibits reached a usable guest screen across the Netlify and loopback runs. Twenty completed startup on Netlify in the baseline. The remaining nine completed startup with the same assets served over loopback.

NT 4.0 accepted sign-in and timed out waiting for the full desktop. The main boot limit was 90 seconds. The IBM OS/2 Debugger rerun used 180 seconds.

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

The deployed Netlify build reached GEM in 10.7 seconds with one range request. Windows 2000 reached the desktop in 8.1 seconds from its snapshot. Both passed floppy, CD, and resume checks. The paired Docker deployment served the same frontend bundle and media index. The public Software Library showed expected titles on seven exhibits, and Windows 2000 mounted SQL Server 2000 Personal Edition and Sun Java 2 SDK 1.3.1.

## Second performance release

The `index-guest-performance-v2.json` release adds verified startup caches for NT 4.0 (9.6 MiB compressed) and Red Hat 4.2 (7.2 MiB compressed). With the caches, the public-site candidates reached their desktops in 19.2 and 88.0 seconds, with two and 47 disk range requests respectively. Both passed floppy, CD, and resume checks. The Mandrake cache candidate reached KDM and then timed out opening KDE after 183 range reads.

The deployed Netlify build reached NT 4.0 in 24.2 seconds and Red Hat in 90.6 seconds. Both passed the media and resume checks. This version used four disk range requests for NT 4.0 and 46 for Red Hat.

The release also adds corrected MS-DOS 3.30 and 6.22 masters with `SET BLASTER=A220 I5 D1 H5 P330 T6` and corresponding quick-start lines. Select the previous master to open an existing personal disk session. Both corrected disks reached their DOS guides and passed floppy, CD, and resume checks on loopback.

The live DOS guests returned the expected value from `SET`. Running `DIR E:` in each guest listed the Library CD's README.

## NetBSD and FreeDOS

NetBSD's disk length is a multiple of 512 bytes. It falls between v86's larger fixed read boundaries. The new reader requests 128 KiB spans, clips the last span to the disk boundary, and reapplies guest writes after reading. The unit test covers a write made during a fetch and checks that both reads stop at the disk's final byte.

The `index-guest-performance-v3.json` candidates reached the NetBSD console in 56.7 seconds with 26 range requests and the FreeDOS prompt in 11.0 seconds with one request. The baseline NetBSD loopback recorded 4,215 requests through sign-in. FreeDOS took 46.2 seconds on Netlify. Both candidates passed floppy, CD, and resume checks and received DHCP acknowledgments.

On production Netlify, NetBSD reached the console in 62.3 seconds with 25 range requests. FreeDOS reached its prompt in 12.2 seconds with one request. Both passed the same media, networking, and resume checks.

## Windows Me PCem startup

The `index-guest-performance-v4.json` candidate reached the Windows Me desktop in 36.3 seconds, used one range request, and passed floppy, CD, personal disk save, and DHCP checks. The baseline was still on the splash screen at 97 seconds. The loopback profile reached the desktop in 30.6 seconds and supplied the trace for 119 cached spans. The compressed startup bundle is 38.4 MiB and uses the original disk and period hardware.

The hosted candidate exercised the versioned PCem launcher and downloaded its real CDN cache. The launcher makes ordinary range requests for misses and releases the temporary cache after startup.

Production Netlify reached the desktop in 37.4 seconds with one hard-disk range request. It loaded the cache, received DHCP, mounted and ejected the test disks, and saved the personal disk.

A local run of the paired Docker image reached the desktop in 31.8 seconds with four range requests and passed the same checks. The deployed Docker service was healthy and served the verified frontend, catalog, and launcher module. The final Netlify smoke also reached Windows 2000 in 7.3 seconds and confirmed its media controls and resume.

## Slow connections, OS/2 Warp and FreeBSD

The earlier launcher cancelled a startup cache that took longer than 18 seconds in total. Windows Me then read its disk through single small requests. With the cache blocked, the public site needed 209.4 seconds and 196 range requests for 90.6 MB, compared with 36.6 seconds with the cache. Repeating one 10 MB region as 20 sequential 512 KiB requests took 17.4 seconds. A single 10 MB request took 1.6 seconds.

The version 3 launcher keeps a download that is still making progress and serves reads from the part that has arrived. The v86 startup snapshots follow the same rule. On a local server limited to about 10 Mbps per connection, the previous release lost the Windows Me cache and made 200 disk requests. The new release kept it, made 48 requests, and reached the desktop in 37.7 seconds. That test had no CDN latency, so the previous release still finished in 43.3 seconds.

The `index-guest-performance-v5.json` release adds startup caches for Warp 3 (14.7 MB compressed), Warp 4 (33.4 MB), and FreeBSD (23.2 MB). The disks, emulator settings, and software library are unchanged. The candidates read disk images from the public CDN and caches from the test computer, so these times exclude the cache download.

| Exhibit | Public baseline | Candidate | Disk requests |
| --- | ---: | ---: | ---: |
| IBM OS/2 Warp 3 | over 90 s | 35.9 s | 1 |
| IBM OS/2 Warp 4 | over 90 s | 66.0 s | 0 |
| FreeBSD 3.5.1 | over 90 s | 57.7 s | 4 |
| Windows Millennium Edition | over 90 s | 35.8 s | 2 |

All four passed the floppy, CD, and session checks. The cache builder previously cut traces off at 48 MiB without an error. It now accepts 96 MiB and rejects larger traces. Mandrake's 54.9 MB trace exceeded the old limit, so its unpublished cache needs another test.

Production Netlify then served the caches from the CDN. Windows Me reached the desktop in 37.1 seconds, Warp 3 in 39.3 seconds, Warp 4 in 69.1 seconds, and the FreeBSD console in 57.4 seconds. They made between zero and three disk requests each and passed the same checks. The Docker image deployed to the homelab reached the Windows Me desktop in 28.2 seconds on the test computer.

Reading ahead in 1 MiB blocks was also tested on uncached Windows Me boots. It saved 25 seconds and downloaded 226 MB instead of 91 MB, so it was removed.

## Loopback follow-up

The same installed disks and emulator profiles reached the desktop on a local Docker server. Each guest passed the removable-media controls and saved or resumed its session.

| Exhibit | Usable in | Disk requests | Network evidence |
| --- | ---: | ---: | --- |
| Windows NT 4.0 | 19.0 s | 190 | DHCP acknowledgment |
| IBM OS/2 Warp 3 | 32.7 s | 96 | No frames observed |
| IBM OS/2 Warp 4 | 64.4 s | 164 | DHCP acknowledgment |
| Red Hat Linux 4.2 | 56.9 s | 324 | DHCP acknowledgment |
| Linux-Mandrake 6.1 | 38.8 s | 563 | DHCP acknowledgment |
| Sun Solaris 2.6 | 184.9 s | 196 | DHCP acknowledgment |
| Windows Millennium Edition | 30.6 s | 206 | DHCP acknowledgment |
| FreeBSD 3.5.1 | 60.2 s | 337 | DHCP acknowledgment |
| NetBSD 4.0.1 | 46.0 s | 4,215 | DHCP acknowledgment |

The public run timed out for these exhibits. The local comparison measures the effect of serving the same assets without the remote round trips before changing the CPU, drivers, or guest disks.

Solaris still took over three minutes locally. It signed in at the console and saved its personal disk. The default master disables CDE during boot. A usable public CDE session remains unverified.

## Guest configuration findings

- Read back the Red Hat, Mandrake, and Windows 2000 quick-start files from the published default images. Their longest lines are 63, 63, and 65 characters respectively.
- Verified CD-ROM, mouse, and mTCP startup settings on MS-DOS 3.30, MS-DOS 6.22, and FreeDOS. The first two published DOS images lacked the `BLASTER` variable and the corresponding line in the guide. FreeDOS already initializes its Sound Blaster settings.
- Verified `IBMIDECD.FLT`, the CD-ROM device manager, and the mouse drivers on Warp 3 and Warp 4. Warp 4 also has the Realtek `PCIND.OS2` driver and starts DHCP. The local test saw its DHCP acknowledgment.
- The three earliest DOS exhibits issue no hard disk range requests during startup. Their existing PCem firmware and floppy path are the next places to investigate. The first 4 MiB OS/2 Debugger comparison ended with an ambiguous screen match, so the deployed 8 MiB preset remains the measured reference.

## Guest checks by exhibit

The source column identifies where the usable-screen check ran. The graphics column records the browser's native guest raster. Floppy and CD checks cover mount and eject. Guide checks record files found on the default disc or observed on screen.

| Exhibit | Source | Guest raster | Floppy / CD | Session | Quick-start guide | Browser LAN |
| --- | --- | --- | --- | --- | --- | --- |
| IBM PC DOS 1.00 | Netlify | 720 × 350 | pass / n/a | floppy-only | Startup banner and README | No frames observed |
| IBM PC DOS 2.00 | Netlify | 656 × 208 | pass / n/a | floppy-only | Startup banner and README | No frames observed |
| Multitasking MS-DOS 4.0 Beta | Netlify | 656 × 208 | pass / n/a | floppy-only | Startup banner and README | No frames observed |
| Digital Research GEM | Netlify retest | 640 × 200 | pass / pass | resumed | README found | No frames observed |
| Windows 1.01 | Netlify | 640 × 350 | pass / pass | floppy-only | README found | No frames observed |
| Windows 2.03 | Netlify | 640 × 480 | pass / pass | resumed | README found | No frames observed |
| MS-DOS 3.30 | Netlify | Text | pass / pass | resumed | Startup banner and README | DHCP ACK |
| IBM OS/2 1.0 Debugger | Netlify | 640 × 349 | pass / n/a | floppy-only | README found | No frames observed |
| Windows 3.0 | Netlify | 640 × 480 | pass / pass | resumed | README found | No frames observed |
| IBM OS/2 1.30 | Netlify | 640 × 480 | pass / n/a | disk save | README found | No frames observed |
| Windows 3.1 | Netlify | 1024 × 768 | pass / pass | resumed | README found | No frames observed |
| GeoWorks Ensemble 2.0 | Netlify | 640 × 480 | pass / pass | resumed | README found | No frames observed |
| 386BSD 1.0 | Netlify | Text | pass / pass | resumed | Guest inspection pending | No frames observed |
| Windows NT 3.1 | Netlify | 640 × 480 | pass / pass | resumed | README found | No frames observed |
| MS-DOS 6.22 | Netlify | Text | pass / pass | resumed | Startup banner and README | No frames observed |
| Windows Chicago Build 58s | Netlify | 640 × 480 | pass / pass | disk save | README found | No frames observed |
| IBM OS/2 Warp 3 | Loopback | 640 × 480 | pass / pass | disk save | README found | No frames observed |
| Windows 95 | Netlify | 1024 × 768 | pass / pass | resumed | README found | DHCP ACK |
| IBM OS/2 Warp 4 | Loopback | 640 × 480 | pass / pass | disk save | README found | DHCP ACK |
| Windows NT 4.0 | Netlify retest | 1024 × 768 | pass / pass | resumed | README found | DHCP ACK |
| Red Hat Linux 4.2 | Netlify retest | 640 × 480 | pass / pass | resumed | README verified from disk | DHCP ACK |
| Sun Solaris 2.6 | Loopback | 720 × 400 | pass / pass | disk save | Guest inspection pending | DHCP ACK |
| Linux-Mandrake 6.1 | Loopback | 640 × 480 | pass / pass | resumed | README verified from disk | DHCP ACK |
| Windows 98 Second Edition | Netlify | 640 × 480 | pass / pass | resumed | README found | DHCP ACK |
| Windows Millennium Edition | Netlify retest | 1024 × 768 | pass / pass | disk save | README found | DHCP ACK |
| Windows 2000 Professional | Netlify retest | 1024 × 768 | pass / pass | resumed | README verified from disk | 7 frames |
| FreeBSD 3.5.1 | Loopback | Text | pass / pass | resumed | Guest inspection pending | DHCP ACK |
| NetBSD 4.0.1 | Netlify retest | Text | pass / pass | resumed | Guest inspection pending | DHCP ACK |
| FreeDOS 1.4 | Netlify retest | Text | pass / pass | resumed | Startup banner and README | DHCP ACK |

No frames observed means the passive startup test saw no traffic. It leaves network capability open. The [private compatibility audit](../compatibility-audit.md) records targeted guest network and removable-media checks. The profiling checklist covers the remaining driver, graphical mode, and guest-side checks.

## Remaining verification

- FreeBSD reported an unclean root mount before its automatic check.
- Mandrake reached KDE on loopback. The public KDE sign-in remains unverified. Solaris reached a console on loopback. Public CDE startup remains unverified.
- Guest-side audio playback, display color depth, and end-to-end network reachability still need per-exhibit checks. The matrix records the browser raster and passive Ethernet observations.

The version 4 release passed 38 JavaScript tests and five media-import tests. The NAS and S3 checks verified the published installer inventory and the added startup assets.
