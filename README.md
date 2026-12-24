# Infinite PC

A browser archive of operating systems and era-appropriate applications for the IBM-compatible PC. The catalog follows the chronological browsing, direct exhibit links, custom machines, and removable media workflow of [Infinite Mac](https://infinitemac.org/). The interface uses original artwork and beveled controls inspired by 1990s Windows software.

## Run locally

Use Node.js 24 and Python 3.11 or later.

```sh
npm ci
python3 scripts/media.py
npm run dev
```

Open http://127.0.0.1:5173. The preparation command verifies and installs the browser firmware, FreeDOS 1.4 setup floppies, and Microsoft's preserved Multitasking MS-DOS beta disks. It also creates sparse blank disks for local installs. Routes include `/1984/msdos-4-beta`, `/1995/win95`, `/2025/freedos`, `/library`, and `/run`.

Run the production container with the same prepared media.

```sh
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:3128/healthz
```

Docker serves disk ranges over a read-only media mount. Use [the homelab runbook](docs/deployment.md) for the NAS layout, remote deployment, HTTPS, and switching to a private collection. For hosted deployment and resumable S3 archiving, see [Netlify and S3](docs/netlify.md).

## CRT controls

Press the rocker to start the PC. While it runs, click or tap the rocker, right-click it, or hover briefly to open Pause, Restart, and Power off. The drawer handles at the bottom open over the monitor. Click the same handle again or press Esc to close a drawer.

Open **Infinite PC** on the lower-left bezel for Home, settings, disk drives, fullscreen, PNG screenshots, and Ctrl+Alt+Del. Screenshots capture the guest display, including DOS text mode. Clipboard copying requires a browser that supports writing images to the clipboard.

Display scaling, mouse sensitivity, and guest audio preferences are shared across exhibits in the same browser. Click the guest display to capture a relative mouse. Press **Esc** to release it in v86, or **Ctrl+End** in PCem. Windows 3.1 uses a slower automatic sensitivity. Ctrl+Alt+Del goes to the guest and may restart it, depending on the OS.

**Integer scaling** uses the largest whole-pixel enlargement that fits. Use it to read small bitmap text. On smaller screens the display fits inside the bezel. CGA and EGA modes still use the aspect ratio of the original monitor.

**Mechanical hard drive sound** uses the same disk activity as the bezel light. It rotates between three write bursts recorded from a 1999 Seagate Medalist 8422. This option is off by default. [Klerrp’s CC0 recording](https://freesound.org/people/Klerrp/sounds/143217/)

## Guest disks and software

- Start a prepared exhibit or select an installation floppy, ISO, or raw IDE hard disk. The profile shows the RAM, VGA memory, disk size, and relevant setup details for the guest.
- Mount images from the site's collection or choose a local file. Floppies and optical media can be swapped without restarting. For multi-floppy installs, use the available-image buttons in sequence.
- Open **Software library** on the exhibit, choose the first disk and a floppy drive, then select **Mount disk**. Start the installer inside the guest. At the next disk prompt, choose **Mount next disk** to swap media in the same drive. Use **Personal storage** to save installations in your browser.
- Shut down the guest or let it flush its files, then select **Save personal disk**. v86 keeps changed sectors in memory and saving records those sectors in this browser. Reloading with the same base image restores the personal copy. **Export hard disk** makes a portable raw image. Browser disk persistence applies to provisioned hard disks. An imported local disk can be exported after changes.
- Attach **Saved HD** before starting a compatible guest to use a shared 128 MiB FAT16 drive. Shut down the guest cleanly and choose **Save shared disk**. The same browser can reopen it in another exhibit.
- MS-DOS 3.30 and 6.22 start with separate period tools CDs in **E:** when the private collection includes them. Run `TYPE E:\README.TXT` for program paths and examples. Other compatible guests can use the general Library CD. The [software library](/library) also lets you search for titles, download local images, and find compatible guests.
- Use **My Floppies** to make a formatted data disk, optionally starting with files from your device. **Create & mount in B:** inserts it in a running PC. In **Disk drives**, each floppy drive has a **My Floppies** picker for saved disks. **Save & eject** flushes and stores changes in this browser. Ejected disks can be renamed, deleted, downloaded as raw images, or mounted in another compatible exhibit. Saving a file inside the guest still comes first.
- Add host files to a FAT12 transfer floppy on **B:**. In DOS use `DIR B:` or `COPY B:\FILE.TXT C:\`. In Windows use the floppy drive in File Manager or Explorer. **List files on B:** allows downloading root files written by the guest. Export the floppy image for subdirectories or other layouts.

The catalog includes DOS, Windows, Windows NT, OS/2, and GeoWorks. Availability is shown per entry. The private collection provisions DOS and Windows IDE masters, PCem exhibits for the early IBM PCs and OS/2, and complete floppy sets for selected applications. PCem requires the operator’s ROMs and uses a session overlay with disk export. The software library also identifies editions such as VisiCalc and Lotus 1-2-3 that need additional media.

See [media provisioning](docs/media.md) for archive imports, direct downloads, 86Box-Enhanced images, requirements by OS family, and the steps for making a title available on the site. [The catalog audit](docs/compatibility-audit.md) records boot, media, sign-in, and persistence checks.

## Guest networking

Open two network-enabled exhibits in tabs in the same browser profile. The **Network** drawer shows the emulated adapter and whether the default disk is set up for DHCP. Use `WINIPCFG` in Windows 9x and Me, `IPCONFIG` on Windows 2000, or `TYPE C:\NET\MTCP.CFG` on the prepared DOS disks to find the address.

DHCP serves `192.168.77.100` through `192.168.77.254`. For older guests with static addressing, choose a different address in `192.168.77.10` through `192.168.77.99` for each tab and use subnet mask `255.255.255.0`. The LAN stays inside the browser. Leave the gateway and DNS blank.

Default disk updates may use a new personal disk. To reopen changes made with a previous disk, choose it under **Boot options** in v86 or **PCem tools** in PCem. [Prepare guest networking](docs/media.md#prepare-network-enabled-masters).

## Sources

- [v86](https://github.com/copy/v86) is distributed under BSD-2-Clause. The container includes its [license](/licenses/v86.txt). Firmware comes from the pinned [v86 BIOS directory](https://github.com/copy/v86/tree/3d290f2/bios).
- [The FreeDOS Project](https://www.freedos.org/download/) publishes the floppy release and source packages.
- [Microsoft's MS-DOS repository](https://github.com/microsoft/MS-DOS/tree/2d04cacc5322951f187bb17e017c12920ac8ebe2/v4.0-ozzie) provides the archived beta disk images and its [MIT license](https://github.com/microsoft/MS-DOS/blob/2d04cacc5322951f187bb17e017c12920ac8ebe2/LICENSE).
