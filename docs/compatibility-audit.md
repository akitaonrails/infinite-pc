# Private catalog compatibility audit

Browser checks on December 23, 2026 used Chromium 159 and the Docker build at `9e2df9e`. The original private NAS media index had SHA-256 `c08dfaf862c6eb8aec173891fa772081d554bd6a08215c9f1eb06d62495fa792`. Every exhibit started in a clean browser context with its default media. The original media and runtime were mounted read-only.

## Results

The catalog later removed NetBSD 4.0.1 and FreeDOS 1.4 so that it ends in 2000. Their results remain below as a record of the original run.

All 29 default exhibits reached an operating system, Program Selector, desktop, or sign-in screen. The 24 installed systems used their hard-disk masters. The other five used boot floppies.

| Exhibit(s) | Guest startup observed | Browser storage |
| --- | --- | --- |
| PC DOS 1.00, PC DOS 2.00, Multitasking MS-DOS 4.0 beta | DOS prompt | My Floppies |
| IBM OS/2 1.0 Debugger | Program Selector | My Floppies |
| Windows 1.01 | MS-DOS Executive | My Floppies |
| GEM, GeoWorks Ensemble | Desktop or GeoManager | Session resumed |
| Windows 2.03, Windows 3.0, Windows 3.1 | MS-DOS Executive or Program Manager | Session resumed |
| MS-DOS 3.30, MS-DOS 6.22, FreeDOS | DOS prompt | Session resumed |
| OS/2 1.30.2, Warp 3, Warp 4 | Desktop Manager or Workplace Shell | Personal disk save |
| Windows Chicago build 58s | Desktop | Personal disk save |
| Windows NT 3.1, Windows NT 4.0 | Signed in to the installed desktop with the credentials in the exhibit | Session resumed |
| Windows 95 | Desktop after dismissing the Microsoft Networking prompt | Session resumed |
| Windows 98 SE | Desktop | Session resumed |
| Windows Me | Desktop | Personal disk save |
| Windows 2000 | Desktop reached by automatic sign-in | Session resumed after the storage fix |
| 386BSD 1.0, FreeBSD 3.5.1, NetBSD 4.0.1 | Signed in at the console | Session resumed |
| Red Hat Linux 4.2 | Signed in to the graphical desktop | Session resumed |
| Linux-Mandrake 6.1 | Signed in to KDE and opened the home directory | Session resumed on the staged guide image |
| Solaris 2.6 | Signed in at the console | Personal disk save |

The removable-media check inserted and ejected a local test floppy and, where the drawer exposed a CD control, a local ISO. These checks cover the emulator controls. Companion guest tests cover selected reads and writes.

- MS-DOS 6.22 retained an environment variable when returning Home and resuming. Reset cleared the variable and preserved the guest-written file on C:.
- PC DOS 2.00 wrote a file to a 360 KB My Floppies disk. Downloading the disk and reading it with mtools returned the guest-written content.
- Norton Commander 2.0 and Lemmings launched from floppy media. Word 2.0c completed all six diskettes in Windows 3.1, with the mount indicator reporting each swap. Setup needed a second Enter after some swaps.
- WordPerfect 5.2 mounted in Warp 3. The ISO contains `USINSTAL\INSTALL.EXE`. Installation remains unverified. Age of Empires II ISO range reads passed. The DOOM files were readable from the mounted CD. Installation remains unverified.
- Fourteen default images are marked as network configured. The audit confirmed DHCP for Windows Me and a successful ping from MS-DOS 6.22 to Windows Me. The DHCP unit suite passed all three cases. NT 3.1, Warp 3, and 386BSD have no preconfigured network stack on their current default images.

## Quick-start guides

The staged guide collection updates 25 images. All 25 booted in Chromium, including the six DOS guests with the quick-start screen displayed. The new Windows 2000 README was visible on the desktop. The provisioner read back each written guide, including the Mandrake desktop file. Solaris and the three BSD exhibits are console-first and retain their existing startup and sign-in flow.

## Windows 2000 resume fix

Chromium rejected the approximately 134 MiB Windows 2000 snapshot when the player stored it inline in a single IndexedDB record. The player now stores the snapshot as a Blob. Windows 2000 and MS-DOS 6.22 resumed in Chromium after the change. A session created by the previous build also resumed in the new build, and Reset preserved its guest-written file.

## Follow-up

- Windows 2000 still opens the upstream v86 welcome box, which describes its older network setup. The new guest README provides the current workflow.
- Solaris reaches a console. OpenWindows and CDE open from it with the [mouse fix](research/unix-guests.md) added on December 25, 2026.
- The early Award BIOS memory count can add startup time. The scripted check uses Esc where the BIOS offers the option to skip the count.
- Keep the [guest guides](media.md#refresh-the-in-guest-quick-start-guides) in step with default drive letters, launcher paths, and save behavior.

## Reproduce

Start a local instance with the relevant private index, Chromium, Tesseract, ImageMagick, dosfstools, and xorriso. Install the browser driver in a local tools directory.

```sh
npm install --prefix /tmp/infinite-pc-audit-tools playwright-core@1.66.1
PLAYWRIGHT_MODULE=/tmp/infinite-pc-audit-tools/node_modules/playwright-core \
  node scripts/audit-catalog.mjs http://127.0.0.1:3174
node scripts/test-dhcp.mjs
```

Pass exhibit IDs after the URL for a subset. Set `AUDIT_OUTPUT` to keep runs separate and reduce `AUDIT_JOBS` on a busy host. For staged preinstalled guides, set `AUDIT_GUIDES=1` to require the DOS quick-start screen. The browser script writes JSON results and canvas captures to its output directory.

Use the [guest performance audit](performance-profiling.md) for serial timing, graphics and network evidence, and the per-guest configuration checklist.
