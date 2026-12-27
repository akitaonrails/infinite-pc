# Provision the media collection

The repository contains exhibit metadata, scripts, and UI assets. The container reads prepared images from a separate directory. Prepare the deployment's collection from the workstation with the NAS mounted.

```sh
root=/mnt/infinite-pc-storage/infinite-pc
python3 scripts/media.py \
  --cache "$root/web/downloads" \
  --runtime "$root/web/public/runtime" \
  --media "$root/web/public/media"
```

The provisioner checks SHA-256 pins for built-in downloads, extracts selected floppy members, and creates sparse blank IDE images. It publishes an index after the requested images are staged. Read-only, content-addressed master files are kept in `media/objects/`. Old objects can be removed from an offline collection after checking the active index and release backups.

## Add a private software collection

Use [the example manifest](../deploy/examples/private-media.json) as a template. Keep the completed manifest on your private NAS. Each exhibit ID accepts a boot disk, floppy images, and ISO images. The `library` list connects mountable app media to the release keys in [src/software.js](../src/software.js). Choose the actual editions and disk order for each title. The site's pending status disappears when the matching media is added.

- Set `file` to an existing raw image or archive. Paths can be absolute or relative to the manifest.
- For download sources that permit automation, use `url` for the direct HTTPS file and provide its `sha256`. Downloads are verified and cached. Interrupted downloads resume when the source supports byte ranges.
- WinWorld's [robots.txt](https://winworldpc.com/robots.txt) disallows automated requests under its download path. Obtain the chosen archive through the release page and save it in `downloads/<release>/`. Add one manifest entry per floppy or CD. The remaining extraction, hashing, and staging steps are scripted.
- Add `member` for a specific file in a ZIP or 7z archive. Specify an exact member name. To package a loose executable into a mountable CD, use `wrap: "iso"` and a DOS-compatible `filename`. This requires `xorriso`.
- Use `wrap: "iso-fat"` to copy the files from a FAT floppy image onto a CD. This requires mtools and xorriso.
- Use `wrap: "floppy-360k"` and an 8.3 `filename` to stage a small DOS utility on a FAT12 floppy. This requires dosfstools and mtools.
- Use `wrap: "floppy-1440k-zip"` for a flat ZIP with DOS 8.3 names. Use `exclude` to omit redundant files and `replaceText` to set a plain-text configuration file’s guest paths. The Print Shop entry shows both options.
- Use `wrap: "iso-archive"` to unpack a ZIP or self-extracting archive onto a CD. This requires 7-Zip and xorriso. `directory` starts from a folder inside the archive, `exclude` leaves files out, and `joliet: true` keeps long filenames for Windows.
- Add `play` with a `directory` and `command` to put a `PLAY.BAT` on that CD. It copies a DOS game to `C:` once and starts it there, for games that write to their own folder.
- Add `textFiles` with `{"NAME.CFG": ["line", "line"]}` to write a DOS text file onto that CD or replace one that is there, such as a game's sound settings. `rename` maps an archive path to a DOS 8.3 name.
- Set `nested: true` with `wrap: "iso-archive"` when the download is an archive of self-extracting volumes.
- Set `format: "raw-cd"` for a CD image with 2352-byte or 2448-byte sectors, in Mode 1 or Mode 2 Form 1. Add `wrap` to build a smaller CD from one of its folders. Older manifests call this `mode1-cd`.
- Set `format` to a `qemu-img` input format such as `vpc` for VHD or `qcow2` to convert a non-raw hard disk during import.

```sh
python3 scripts/media.py \
  --cache "$root/web/downloads" \
  --runtime "$root/web/private/runtime" \
  --media "$root/web/private/media" \
  --manifest "$root/web/private/manifest.json"
```

Keep private objects outside the public collection. The HTTP origin can serve any object in its mounted media directory by URL, so the complete private mount must sit behind access control.

### Add Netscape Navigator for OS/2

Save the [WinWorld Navigator 2.02 archive](https://winworldpc.com/download/3f5db486-c8b3-11ec-b931-0200008a0da4) as `downloads/os2-browsers/netscape-navigator-202-os2.7z`. Copy the manifest to the download cache to resolve the archive path relative to it. The provisioner verifies the archive and packages its installer files into a mountable CD. Install 7-Zip and xorriso first.

```sh
root=/mnt/infinite-pc-storage/infinite-pc/web
cp deploy/examples/os2-browser-media.json "$root/downloads/os2-browser-media.json"
python3 scripts/media.py --cache "$root/downloads" --media "$root/private/media" \
  --update-index --manifest "$root/downloads/os2-browser-media.json"
```

Run this against the active index for your deployment. If you serve a versioned index such as `index-os2-browser-v3.json`, merge into a staging copy and publish the new ISO before its index. On Warp 3 or Warp 4, mount the CD from the **Software library** drawer. Copy the installer to a writable directory on `C:` and run `INSTALL.EXE` there. The included `READ.ME` lists the TCP/IP versions required for browsing.

### Add Terminate for networked DOS

Save the [WinWorld Terminate 5.0 archive](https://winworldpc.com/download/46c2bec3-9547-18c3-9a11-c3a4e284a2ef) as `downloads/terminate/terminate-50.7z`. The manifest verifies the download and copies the original installer files onto a mountable CD. The Software Library offers the CD to DOS exhibits whose default disk has `network: "mtcp"`.

```sh
root=/mnt/infinite-pc-storage/infinite-pc/web
cp deploy/examples/dos-terminate-media.json "$root/downloads/dos-terminate-media.json"
python3 scripts/media.py --cache "$root/downloads" --media "$root/private/media" \
  --update-index --manifest "$root/downloads/dos-terminate-media.json"
```

For a versioned release, start from a staging copy of the active index and publish the resulting ISO before the new index.

After staging the CD, download the [FreeDOS SLOWDOWN package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/tools/slowdown.zip) to `downloads/terminate/slowdown.zip`. Use the active index as `index.json` in the source media directory for this command.

```sh
python3 scripts/guest-guides.py "$root/private/media" "$root/dos-bbs-staging" \
  --bbs-slowdown "$root/downloads/terminate/slowdown.zip" msdos-330 msdos-622
```

This adds the DOS configuration and startup wrapper needed by Terminate. Previous master disks remain selectable in **Boot options** so users can return to their existing personal disks. Publish the new disk objects before the updated index.

In the guest, mount Terminate from **Software library** and run `E:\INSTALL.EXE`. Accept the default folder `C:\TER500`, select **Small** for the basic terminal, and run `C:\BBS.BAT`. In the first-run setup, autodetect the modem and choose COM1. Once the terminal opens, type `ATDT1` and press Enter. This dials [The Bottomless Abyss](https://bbs.bottomlessabyss.net/connect/) over the BBS operator’s secure WebSocket endpoint. The browser modem supports WebSocket endpoints, so a Telnet-only board needs a WebSocket relay.

## Stage the classic games collection

The [games manifest](../deploy/game-media.json) adds period floppy and CD images to an existing private index. It pins the source archives and includes the release year, supported operating-system families, and guest instructions for each edition. The collection includes original shareware, demos, and preserved releases.

```sh
root=/mnt/infinite-pc-storage/infinite-pc
python3 scripts/media.py --media "$root/web/private/media" \
  --cache "$root/web/downloads" --update-index --manifest deploy/game-media.json
```

Install dosfstools, mtools, Info-ZIP `unzip`, 7-Zip, and xorriso before provisioning. The manifest packs early DOS programs onto 360 KB FAT12 floppies and larger games onto ISO 9660 CDs. Source downloads are cached separately, and the provisioner publishes the index after staging every disk.

Open **Software library** and choose a category: games, productivity, development, utilities, graphics, internet, or systems. Filter the shelf by **Floppy** or **CD-ROM**. Move along it with the mouse wheel, the arrow keys, Page Up, Page Down, Home, or End. On a running exhibit, open its **Software library** drawer, choose **Games**, and mount the game's disk. New titles get their category from `src/software-categories.js`. The year on a card describes the game edition. The operating-system filter describes the guest that can use the media. Copy DOS games that write files to your personal `C:` drive before running them. From the MS-DOS 6.22 exhibit, the virtual CD is normally `E:`.

Shared links use the title's `source`, as in `/1994/msdos-622?software=game/dune-2`. Keep a title's `source` and an exhibit's path once they are published, or links to them stop working. Put the platform that runs a title best first in `families`, because `/library` links prefer it. To check that links start each PC and mount the disk, run `scripts/check-software-links.mjs`.

The installed Windows 3.1 disk has no CD driver, so list its games on floppies. The Windows 98 disk runs in high color and plays DirectDraw games. To list a game on selected PCs only, use `exhibits`.

The collection uses preserved downloads from [RGB Classic Games](https://www.classicdosgames.com/), [DOS Games](https://dosgames.com/), and the Internet Archive’s [Age of Kings](https://archive.org/details/ao-e-2demo) and [The Conquerors](https://archive.org/details/AgeOfEmpiresIiTheConquerorsDemo) items.

## Add box art

Software cards show a cover when the runtime has one, and a drawn box with a floppy or CD when it does not. `scripts/fetch-box-art.py` downloads covers from the [libretro thumbnails](https://github.com/libretro-thumbnails/DOS) by title. [deploy/box-art.json](../deploy/box-art.json) maps the remaining titles to another name in that collection or to an image URL. Use `null` to keep the drawn box. Use `{"url": "https://…", "crop": [left, top, right, bottom], "turn": degrees}` to trim or turn a photo, with the crop as fractions of the picture. Crop out serial numbers. When no box scan exists, use a photo of the original disk or CD. The script needs Pillow.

```sh
python3 scripts/fetch-box-art.py "$root/web/private/runtime/boxart"
```

Titles without a photo get a box drawn by a Gemini image model from the descriptions in [deploy/box-art-recreated.json](../deploy/box-art-recreated.json). Run this after `fetch-box-art.py`, with `GEMINI_API_KEY` set. Every new picture is a paid request. Look at each result: redo misspelled lettering and any likeness of a real person. To redo one, delete its file and run the script again.

```sh
python3 scripts/generate-box-art.py "$root/web/private/runtime/boxart"
```

These files start with `recreated-`, and the site labels them as AI-drawn. A photo added to `deploy/box-art.json` later replaces the drawing.

The site reads `runtime/boxart/covers-v3.json`, which maps each software `source` to its image. Covers belong to their publishers. Keep them with the private runtime and out of Git. Published files are immutable, so pass a new name with `--index` and update `src/box-art.js` when covers change after a release.

## Update the exploded views

**Machine details** shows the inside of each exhibit's computer as a picture with numbered parts. `scripts/exploded/machines.py` describes the 27 machines, built from the parts in `kit.py`. `src/machine-parts.js` holds the name and text of each part. Render with Blender 5.3 and a Cycles GPU, then export the pictures and label positions:

```sh
cd scripts/exploded
blender -b --factory-startup --python-exit-code 1 -P render.py -- /tmp/inside win95 msdos-622
python3 publish.py /tmp/inside
```

Add `--draft` after the output directory for a quick preview. `publish.py` expects a render of every exhibit in the directory. It writes `public/assets/inside/` and `src/machine-parts.json`, and it needs Pillow. The pictures are our own drawings and belong in Git. `npm test` checks that every labelled part has a name and text.

Keep the parts right for the model and its year. Where no source shows the inside of a machine, use what was typical of its class and leave exact ratings off the labels.

## Add catalog screenshots

Save a PNG from the exhibit’s bezel menu once the guest reaches its desktop or command prompt. Convert it to a 480 × 360 WebP with padding to preserve the guest’s proportions. Store it as `runtime/previews/<exhibit-id>.webp` in the same deployment tree and add the exhibit ID to the JSON array in `runtime/previews/index.json`. If the index has no entry, the catalog displays the OS family mark on the CRT. Keep private guest captures with the private runtime.

Before publishing a preview or an installed master, open the exhibit in a fresh browser profile. Use the normal power switch with the installation media ejected. Check that the guest reaches its expected sign-in, desktop, or DOS prompt and that its keyboard and mouse work there. Mount a disk through the exhibit’s drawer when the guest supports removable media. Capture the preview during that session.

## Resume a browser session

On an installed v86 exhibit, use **Infinite PC → Home** to save the running session in this browser. Reopening the exhibit resumes it automatically. Use **Reset PC** beside the power switch to reboot from the personal disk. **Power off** saves the personal disk and ends the resumable session.

Live resume uses the exhibit’s default installed disk and applies to sessions without **Saved HD** attached. Export local hard disks before leaving a custom session. PCem exhibits save the personal disk on **Home** and cold-boot it on the next visit. Use the **Home** menu to give the browser time to complete the save before leaving.

## Prepare the archived collection for a private deployment

`deploy/archival-media.json` pins direct sources hosted by PCjs, the v86 demo, the Internet Archive, and the Windows 95 Electron project. Run it only in the collection used by your authenticated deployment. It includes bootable PC DOS and Windows media, OS/2 and Windows installation sets, and floppy sets for VisiCalc, WordStar, dBASE II, Excel, and Word for Windows. The WinWorld edition links are still useful for releases outside the pinned collection.

```sh
root=/mnt/infinite-pc-storage/infinite-pc
python3 scripts/media.py \
  --cache "$root/web/downloads" \
  --runtime "$root/web/private/runtime" \
  --media "$root/web/private/media" \
  --builder-master "$root/images/hdd/amstrad-pc1512/gem" \
  --manifest deploy/archival-media.json --workbench
python3 scripts/pcem.py --roms "$root/roms" --runtime "$root/web/private/runtime"
```

Run the browser checks with both paths pointed at the private collection. Select **Power on** on the exhibit's CRT. The original POST and memory checks can take time.

The May 1984 multitasking DOS beta boots from its original 360 KB disk on the IBM XT preset. Press Enter at the date and time prompts to reach DOS. The beta hardcodes the floppy data rate, so a high-density 5¼-inch drive can halt with error 4560. [OS/2 Museum's floppy controller analysis](https://www.os2museum.com/wp/who-knew-what-when/)

For Warp 3, the AMI CMOS preset declares two 1.44 MB drives and the bundled 504 MiB IDE disk as type 47, with 1024 cylinders, 16 heads, and 63 sectors. The explicit installer path mounts the installation floppy and CD at power-on. When the installer requests Diskette 1, choose it in **Floppy A** under **Disk drives**, click the display, and press Enter. The same controls mount or eject local images.

The PCem provisioner writes model-specific CMOS alongside the profiles. The Warp 4 preset enables the ASUS motherboard’s onboard floppy controller and leaves IDE detection on Auto. [ASUS P/I-P55TVP4 manual](https://dlcdnets.asus.com/pub/ASUS/mb/sock7/430vx/p55tvp4/p55tvp4-233.pdf#page=44). The IBM PC and XT use hardware configuration switches instead. Re-run `scripts/pcem.py` when deploying a profile change. If you substitute a disk with different geometry, update the matching BIOS and profile settings together.

The PC DOS 1.00 and 2.00 exhibits boot prepared copies of the original system floppies. Their `AUTOEXEC.BAT` skips the startup date and time prompts. The archived originals remain selectable in the floppy drawer. The media provisioner creates the copies from the same pinned PCjs images with mtools.

### Add the early DOS office disks

The archived collection includes WordStar 3.30 and dBASE II 2.4 on 160 KB floppies. The Lotus 1-2-3 1A set adds a 320 KB System, Utility, PrintGraph, and Tutorial disk for PC DOS 2.00 and later. Use the [WinWorld Lotus 1A archive](https://winworldpc.com/download/48c3abc3-8ec3-a318-c39a-11c3a4e284a2) for the auxiliary disks and the runnable [PCjs System disk](https://www.pcjs.org/software/pcx86/app/lotus/123/1a/) pinned by the manifest.

Save the WinWorld archive as `lotus-123-1a-winworld.7z` in the download cache. Copy `deploy/examples/early-dos-media.json` to that directory and import it into a prepared collection:

```sh
root=/mnt/infinite-pc-storage/infinite-pc/web
cp deploy/examples/early-dos-media.json "$root/downloads/early-dos-media.json"
python3 scripts/media.py --cache "$root/downloads" --media "$root/private/media" \
  --update-index --manifest "$root/downloads/early-dos-media.json"
```

The catalog also accepts `media/index-dos-office-v1.json` for an existing deployment that uses immutable releases. Publish its referenced objects before adding the versioned index. Use a fresh release prefix when changing an existing published index again.

### Select period hardware

The **Machine details** drawer shows the selected PCem hardware and the guest RAM and video RAM. For v86 exhibits, the period reference identifies a comparable historical PC. v86 supplies a generic CPU and chipset, with configurable guest RAM, video RAM and CPUID compatibility settings. The PC model names in those entries are reference points for the period.

Select the highest tested configuration on the provisioned motherboard that preserves the guest's storage controller, disk geometry, video and network drivers. Use the OS release era and the actual board's limits when choosing the CPU and RAM. The 5150 retains its 1981 launch-era 256 KiB limit. The XT supports 640 KiB with expansion. The ASUS P/I-P55TVP4 supports up to 128 MiB, with the Pentium 200 available in 1996 and Pentium MMX 233 in 1997. [IBM 5150 announcement](https://www.minuszerodegrees.net/5150/doco/IBM%20Product%20Announcement%20-%20IBM%20PC%205150.pdf) · [IBM system specifications](https://bitsavers.trailing-edge.com/pdf/datapro/programmable_terminals/Datapro_C21_IBM.pdf#page=56) · [ASUS motherboard manual](https://dlcdnets.asus.com/pub/ASUS/mb/sock7/430vx/p55tvp4/p55tvp4-233.pdf#page=8) · [Intel processor chronology](https://www.intel.com/pressroom/kits/quickrefyr.htm)

Keep Windows 3.0 at 16 MiB for its memory-manager compatibility. Windows 3.1 boots with 64 MiB, and Windows 95 boots with 128 MiB using the installed OSR2 image. [Windows 3.0 and memory above 16 MB](https://www.betaarchive.com/wiki/index.php/Microsoft_KB_Archive/82440)

A full `scripts/pcem.py` run generates the versioned hardware profiles and their CMOS files. To add them to an existing self-hosted runtime, run:

```sh
python3 scripts/pcem.py --runtime "$root/private/runtime" --era-profiles-only
```

The Solaris desktops need a PCem core that answers every PS/2 mouse command. A full run also prepares that core and its launcher. To add them to an existing runtime, run:

```sh
python3 scripts/pcem.py --runtime "$root/private/runtime" --cache-launcher-only
python3 scripts/pcem.py --runtime "$root/private/runtime" --mouse-launcher-only
```

Publish `pcem/pcem-mouse-v1.wasm` and `js/emulator-mouse-v2.js` before `index-mouse-v2.html`.

The pinned PCem core ignores a CD eject from inside the guest. `--eject-launchers-only` adds `index-eject-v1.html` and `index-mouse-eject-v1.html`, whose core empties the drive so the **Disk drives** drawer can follow. A full run prepares them as well. Run it after the two commands above, and publish the `.wasm` and `.js` files before the launchers.

Publish the files ending in `-era-v2.json` and `-era-v2.nvr` before `runtime/pcem/profiles/era-v2.json`. The manifest lets the app select the verified profile and older runtimes continue to use the original profiles. Personal disk identities stay tied to the installed image. Existing v86 checkpoints restore with the RAM they were saved with. New sessions use the catalog default.

### Check Windows startup disks

Run `scripts/win98-clean-media.py` against a prepared catalog to check its Windows 98 FAT16 partitions with `fsck.fat` and publish `index-win98-clean-v1.json`. Pass `--media` for the directory containing `objects/`, `--index` for the existing catalog, and `--output` for the new index. The script stores the small repair as startup blocks for fresh sessions and sets 256 KiB reads on aligned disks. Use Windows **Start → Shut Down** for a clean shutdown, or **Infinite PC → Home** to suspend a running v86 session.

Use `--exhibit win95` or `--exhibit winme` to check FAT32 masters. For Windows 95, publish the verified blocks in `index-windows-clean-v1.json`. The browser applies those blocks only to a fresh session. Windows can still check a personal disk if it was shut down abruptly.

Refreshing the media cache only refreshes downloaded media. If Windows 95 shows ScanDisk, let it finish. To keep the repaired session for next time, enable **Save and resume running sessions** and leave via **Infinite PC → Home**. For a separate boot from the verified master, open **Settings → Session recovery → Open a temporary clean copy**. That copy leaves the personal C: disk intact and discards its own hard disk changes when you leave.

To start fresh Windows sessions on the desktop or at sign-in, use Chromium, Tesseract, ImageMagick, and the Playwright setup from the [compatibility audit](compatibility-audit.md#reproduce). Capture the snapshot from the prepared media root and pass the reported master hash to the provisioner. For Windows NT 3.1, capture the sign-in prompt before entering credentials.

```sh
node scripts/capture-v86-state.mjs "$root/private" /tmp/winnt31-sign-in.state.gz winnt-31 index-windows-fast-v1.json
python3 scripts/win98-clean-media.py --media "$root/private/media" \
  --exhibit winnt-31 --index "$root/private/media/index-windows-fast-v1.json" \
  --output "$root/private/media/index-windows-fast-v2.json" \
  --desktop-state /tmp/winnt31-sign-in.state.gz --disk-sha256 "$master_sha256"
```

Regenerate the snapshot after changing the default disk, firmware, emulator version, or machine profile. Upload the referenced snapshot object before the versioned index. Existing personal disks and suspended sessions use their own state.

For guests that should boot and negotiate their network address normally, capture a read trace instead. Give `capture-v86-state.mjs` a `.json` output path, then pass that file to `win98-clean-media.py --boot-trace` with the same exhibit and input catalog. Publish the resulting `.boot.gz` object before the versioned index. The browser loads it into v86’s read cache before a cold boot and continues with regular range requests as needed.

For Windows 98 SE, remove the default master's `startupState` field (for example, `jq 'del(.win98se[0].startupState)' prepared.json`). The guest then requests a fresh DHCP lease and uses the boot read cache on its first start. Personal save states still resume normally.

For Windows 95, pass `--desktop` after the index filename to capture disk reads through the desktop. The capture dismisses the network-password prompt when present. Use `--disk=SHA256` to capture a non-default installed disk and import each resulting trace into the catalog in turn.

For NT 3.1, capture the reads from the sign-in prompt to Program Manager using the prepared snapshot.

```sh
node scripts/capture-v86-state.mjs "$root/private" /tmp/winnt31-sign-in.json winnt-31 index-windows-fast-v2.json --sign-in
python3 scripts/win98-clean-media.py --media "$root/private/media" \
  --exhibit winnt-31 --index "$root/private/media/index-windows-fast-v2.json" \
  --output "$root/private/media/index-windows-fast-v3.json" --boot-trace /tmp/winnt31-sign-in.json
```

The OS/2 debugger exhibit uses a 4 MiB IBM AT. Its prepared floppy runs without a swap file and opens the original Program Selector. The archive retains the original disk with its hard-disk swap path. [PCjs release notes](https://www.pcjs.org/software/pcx86/sys/os2/misc/88286/)

PCem starts from the staged disk. On supported installed exhibits, a guest shutdown saves the personal disk overlay in the browser and returns to the catalog. The next power-on restores those changes. In an installer session, select **Export session** under **PCem tools** after shutting down. The export writes the machine profile, CMOS, and merged disk images to a folder using a browser that supports directory selection.

The provisioner converts normal PCjs CHS diskette files and uncompressed IBM LOADDSKF floppies to raw media. It also extracts the Windows 95 guest disk from a pinned Debian package using `ar` and `tar`. It does not install or execute the package. Require the source checksum for archive imports you intend to reproduce.

- [PCjs WordStar 3.30](https://www.pcjs.org/software/pcx86/app/other/wordstar/3.30/) records WinWorld as the source of the archived disks.
- With the prepared MS-DOS 6.22 disk in the private collection, **Open setup** boots DOS with the Chicago CD in E:. Switch to `E:` and run `DOSSETUP`. Use `C:\CHICAGO` as the destination. Select **Skip** if Setup asks for `_MSNET.INF`, then continue without a network adapter. [Chicago Build 58s release history](https://betawiki.net/wiki/Windows_95_build_58s), [Chicago setup notes](https://www.betaarchive.com/forum/viewtopic.php?t=45027).
- [PCjs OS/2 debugger reference](https://www.pcjs.org/software/pcx86/sys/os2/misc/88286/)
- [Windows 95 Electron release used for the guest disk](https://github.com/felixrieseberg/windows95/releases/tag/v2.2.2)
- [PCem WebAssembly source and license](https://github.com/va3jfl/PCem-WebAssembly/tree/1a3c3de7eb14ea59131f9a7b02a8a7d0c8127b35)

To prepare a Chicago master, export the DOS setup disk at the first reboot prompt. Boot the export on `profiles/chicago-58s.json` in PCem with the original CD mounted. Close the missing `NETWORK.DRV` dialog, finish Tracker and cancel printer setup. Export the installed disk and, on a copy, add an empty `C:\CHICAGO\SYSTEM\NETWORK.DRV` for the configuration without a network adapter. Remove the Chicago Beta Warning entry from `C:\CHICAGO\DESKTOP\PROGRAMS\STARTUP\DESKTOP.INI` to dismiss the recurring warning on subsequent boots. Import the copy as the exhibit's `hda` after verifying a cold boot reaches the desktop. [Chicago Build 58s configuration notes](https://wiki.win-story.cn/wiki/Windows_95_Build_58s).

### Prepare the OS/2 1.30.2 installer

Save the [IBM 1.30.2 Standard Edition archive](https://winworldpc.com/download/c394c388-c394-e280-a616-c38911c3a7ef) to the private downloads directory and set `archive` to its absolute path. The refresh boots on the AMI 486 profile with a 504 MiB IDE disk. Keep the installation diskette mounted through the first restart, then use **Disk drives → Mount next disk** as Setup requests subsequent floppies.

After Diskette 5, reinsert the Installation Diskette and then mount Driver Diskette 1 when prompted. The installed profile uses the Microsoft serial mouse driver. Choose **Do Not Install Default Printer**, decline additional device-support media, and eject the floppy before the final restart. Export the disk after Presentation Manager opens. A cold boot from the exported disk with drive A empty should reach Desktop Manager before you import it as the master.

```sh
root=/mnt/infinite-pc-storage/infinite-pc/web/private
jq -n --arg file "$archive" '
  {"os2-13": [(["Install"] + [range(1;6) | "Disk0\(.)"] +
     [range(1;5) | "Driver\(.)"])[] as $disk | {
       name: "OS/2 1.30.2 \($disk)", drive: "fda", installerSet: "os2-1302", file: $file,
       sha256: "f43c3dacbb1f4ab81906a25b5d7ca35ef302826640ee7b5116a75a893f8e48a6",
       member: "IBM OS2 1.30.2 Standard Edition (3.5-1.44mb)/\($disk).img"
     }]}' > "$root/os2-1302.json"
python3 scripts/media.py --media "$root/media" --update-index --manifest "$root/os2-1302.json"
python3 scripts/pcem.py --runtime "$root/runtime" --roms /mnt/infinite-pc-storage/infinite-pc/roms
```

## Build the MS-DOS tools CDs

Add `--dos-tools` when provisioning with the archived media manifest. To update an existing private collection, keep its index and run the following command. It requires `mcopy` from mtools, Info-ZIP `unzip`, and `xorriso`.

```sh
root=/mnt/infinite-pc-storage/infinite-pc
python3 scripts/media.py --media "$root/web/private/media" \
  --cache "$root/web/downloads" --dos-tools-only
```

The command builds both ISO images from the staged Norton, Sidekick, XTree, QEMM, and PKZIP 1.10 floppies. It also downloads and verifies the pinned PKZIP 2.04g and QEdit Advanced 3.0 shareware packages. It adds the finished CDs to the media index without changing the boot disks. [PKZIP archive listing](https://sta.c64.org/dosprg.html#pkzip), [QEdit archive listing](https://pub.agrarix.net/PC/UTILS/)

## Publish a preinstalled OS/2 disk

1. Stage the archived installer media and PCem runtime. On an exhibit with an installed master, open **PCem tools → Boot installer** to start from a separate blank disk.
2. Boot the installation floppy and swap in the requested diskettes in order. Use the bundled CD, and leave it mounted through the installer’s reboots. Eject the floppy when the installer first asks to restart. Follow the [IBM Warp 4 installation guide](https://www.os2site.com/sw/info/books/OS2_Warp_Certification_Handbook-SG24-4869-00.pdf#page=74) for the setup screens.
3. Reach the Workplace Shell, shut down from inside OS/2, and choose **PCem tools → Export session**. Keep the exported hard disk on the NAS. Keep the image geometry as exported, including 1024 cylinders, 16 heads and 63 sectors for Warp 3.
4. Add one `hda` entry under the exhibit ID in a private manifest. For example:

   ```json
   {
     "os2-warp3": [
       {
         "name": "Installed OS/2 Warp 3 Connect",
         "drive": "hda",
         "file": "os2-warp3.img"
       }
     ]
   }
   ```

5. Re-run `scripts/media.py` with the archived collection options and the additional `--manifest /path/to/os2-installed.json`. Open a new session and confirm it reaches the desktop with the setup media ejected.

For a Warp 3 Connect master that already contains `IBMIDECD.FLT`, run `python3 scripts/os2-warp3-cd.py SOURCE.img PREPARED.img` to enable the driver without changing the source. Put the prepared disk first in the manifest and keep the original disk entry if users have saved sessions. They can reopen it from **PCem tools** and add `BASEDEV=IBMIDECD.FLT` after `BASEDEV=IBM1S506.ADD` in `C:\CONFIG.SYS` before restarting. On deployments with the Library CD, Warp 3 starts with that disc in D: so it can detect the drive. Swap in the WordPerfect CD, switch to `D:` at an OS/2 command prompt, and run `USINSTAL.CMD`. [IBM’s CD-ROM configuration guide](https://www.os2site.com/sw/info/redbooks/sg244627.pdf#page=195)

Use Advanced Installation with an existing FAT16 partition for the Warp 4 master. Keep the active partition within the first 1024 cylinders. Use one reserved sector if formatting outside OS/2. For a standalone partition image beginning at disk sector 63, use `mkfs.fat -a -F 16 -R 1 -h 63 -g 16/63 partition.img`, then place that filesystem at sector 63 of the prepared disk. Select **Do not format the partition** in Setup.

The Warp 3 and Warp 4 exhibits boot their installed disks by default. The installation media starts from the separate installer boot path. Each session writes to a browser overlay on top of the read-only master.

## Publish late Windows desktop images

For Windows Me, Windows 2000 Professional, and Windows NT 4.0, **Open setup** starts the installation media explicitly. Use an IDE disk, a generic VGA adapter, and the profile’s listed RAM. Disable ACPI for Windows 2000 and install the Standard PC HAL. Use an English Workstation disc for NT 4.0. Supply the media owner’s product key if prompted.

After installation, shut down the guest cleanly and boot the raw disk in the browser with empty floppy and CD drives. Once the desktop is verified, register the image as an `hda` entry in the private manifest and rebuild the media index. The main exhibit will boot the installed disk, and the installer will remain available at `?install=1`.

## Build Saved HD and the Library CD

Pass `--workbench` to the media provisioner. It uses `mkfs.fat` from dosfstools to create one invariant 128 MiB FAT16 base and `xorriso` to create the read-only Library CD. The CD carries ready-to-run FreeDOS editors and ZIP tools, plus their original upstream packages. Pass `--library-dir /path/to/files` to add a directory as `EXTRAS` on the CD. Keep privately acquired files in the authenticated collection.

Saved HD is a second IDE drive on compatible v86 exhibits. Its copy-on-write data stays in IndexedDB under this site's origin and is shared across exhibits on the same browser. It has its own save and export controls. The machine's boot disk retains its separate storage. Only one tab can open the shared drive at a time when Web Locks are available.

The software library searches the title metadata and can filter for local media. The same private manifest can add custom `libraryTitles` entries. Each uses the fields `source`, `name`, `families`, `years`, `kind`, and `note`. The identifier in `source` must match the `software` value on its disk entries under `library`. Use a two-year compatibility range and an optional HTTPS `url` for the archive page. An optional `requiresNetwork` value limits exhibit links and drawer availability to default disks with that `network` value.

The [library extensions manifest](../deploy/examples/library-extensions.json) imports checksum-pinned installers into an existing media index. Copy it to your private downloads directory and put any discs identified by `file` in its `owned-media` subdirectory. Remove entries for discs you don't have. Use the active index as `index.json` in a separate staging directory, then run `python3 scripts/media.py --update-index --media STAGING --manifest PATH_TO_MANIFEST`. Install 7-Zip, dosfstools, mtools, and xorriso. Keep privately acquired media in the authenticated collection. Publish disk objects before the versioned `index-library-extensions-v1.json` and [verify the changed files in S3](netlify.md#back-up-the-nas).

To add your own Microsoft Plus! disc, copy the [Windows 95 Plus manifest](../deploy/examples/windows95-plus-media.json) next to your `plus95.iso` and import it with the same command, using that manifest. Its `exhibits` list keeps the installer in the Windows 95 drawer.

Build the Windows JDK 1.0.2 compiler disc source with `python3 scripts/prepare-java10.py owned-media/jdk102.zip` from the repository, using your manifest’s `owned-media` path. This packages the compiler, runtime, libraries, and headers from a pinned release tree. The library manifest wraps that ZIP in a Joliet CD so Windows can read the original long filenames.

[FreeDOS 1.4 package repository](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/index.html).

## Prepare MS-DOS 3.30 on C:

Start the first MS-DOS 3.30 floppy with a blank IDE disk below 32 MiB. Run `FDISK`, create a primary DOS partition using the full disk, and make it active. Reboot from the floppy and run `FORMAT C: /S`. Shut down the emulator before working on the image from the host.

Install mtools, then populate a separate copy with the DOS utilities and a startup batch file that points to `C:\DOS`.

```sh
python3 scripts/dos330.py --base formatted.img --output msdos330.img disk1.img disk2.img
```

Add `msdos330.img` as an `hda` entry under `msdos-330` in the private manifest. Verify it boots to `C:\>` without either floppy. Keep the application disks in the software library so visitors can install them into personal storage.

## Prepare DOS mouse and CD-ROM support

Run `python3 scripts/dos-devices.py BASE.img PREPARED.img --cache "$root/web/downloads"` on the installed MS-DOS 3.30 or 6.22 disk. The script downloads pinned CuteMouse, XCDROM, and SHSUCDX packages, then adds their startup commands to a copy of the disk.

For installed MS-DOS 3.30 and 6.22 guests, run `python3 scripts/guest-guides.py SOURCE STAGING --dos-sound-blaster` to add the v86 Sound Blaster 16 settings to copies of the current masters. DOS software that drives the card directly can use port 220h, IRQ 5, DMA 1, and high DMA 5. Use an explicit guest driver for systems that require one.

Use `--expand-622` on the original MS-DOS 6.22 master to make a 63 MiB FAT16 disk with room for applications. This option requires dosfstools and QEMU. It runs DOS 6.22’s own `SYS` command in a local VM and copies the original installation.

Register both copies under the same exhibit ID. Put the prepared disk first and set `"dosDevices": true` on that entry. Keep the original disk and its original digest as a second entry so users can select it in **Boot options → System disk** and reopen their saved changes. List the prepared-disk manifest before the archived collection manifest.

Prepare the collection with `--workbench` to mount the Library CD on startup. In DOS, run `DIR E:` to check the CD. Click the guest screen to capture the mouse and press Esc to release it. QEMM is available as an optional installer for compatible guests.

## Add The Newsroom Pro

Save the 1989 DOS archive from WinWorld as `web/downloads/publishing/newsroom-pro.7z` inside the private collection. Add its four `Images/Disk01.img` through `Images/Disk04.img` members in order to a private manifest under `library`. Use `springboard-the-newsroom/pro-1989` as the software key, `fdb` as the media type, and `wrap: "floppy-1440k"`. This copies the files to 1.44 MB floppies for the browser’s DOS drives. The drawer lets users mount and swap all four disks in either drive. [WinWorld’s 1989 release](https://winworldpc.com/product/springboard-the-newsroom/pro-1989)

## Reuse an 86Box-Enhanced master

The local builder puts completed, boot-verified masters in `images/hdd/<preset>/<os>/`. Use the finished directory. Work-in-progress files under `~/.cache/86box-builder` can be changing and may be incomplete. The web provisioner copies the disk and verifies that its source did not change during import. It does not require the 86Box NVR, emulator binary, or ROM files.

```sh
cd /mnt/infinite-pc-storage/infinite-pc
builder/build.py amstrad-pc1512 gem
cd /mnt/data/Projects/infinite-pc
python3 scripts/media.py \
  --cache "$root/web/downloads" \
  --runtime "$root/web/private/runtime" \
  --media "$root/web/private/media" \
  --builder-master "$root/images/hdd/amstrad-pc1512/gem"
```

The GEM master produced by the builder boots in v86. Repeat `--builder-master` for finished builds whose OS ID matches an exhibit, or import a verified `disk.img` as an `hda` entry. Test boot, clean shutdown, and save/reload before offering it in a deployment. An 86Box boot check alone establishes compatibility with the 86Box target's drivers, BIOS geometry, and HAL.

| Guest | Suggested approach |
| --- | --- |
| Early DOS | Match the original floppy format. Use a small FAT volume when supported. Original single-sided media may need a period PCjs or 86Box backend. |
| DOS / Windows 3.x | Use DOS installation media and a small FAT16 IDE disk. Install the Windows layer on the matching DOS base and start with VGA. |
| Windows 95 | Prefer a generic IDE/VGA installation. Mount the boot floppy and CD together for releases with a nonbootable CD. |
| Windows 98 SE / ME | Use a bootable setup CD and FAT32 where supported. Prefer positive boot checks with v86-compatible IDE and display drivers. |
| Windows NT / 2000 | Boot setup media or an already installed generic IDE image. Windows 2000 should use the Standard PC HAL with ACPI disabled. FAT transfer floppies can be used even with an NTFS system disk. |
| IBM OS/2 | Preserve the 86Box disk alongside its preset and NVR. The v86 player cannot boot it reliably. Use the optional PCem backend. The debugger disk has been boot-tested on its IBM AT preset. Validate Warp and any imported 86Box master separately. |

Image slots use v86's browser-side write overlay. The save key includes the emulator version, exhibit ID, and base disk identity. Replacing a master starts a new personal disk. Export the old disk before switching if you want to retain that installation.

## Import a preinstalled v86 demo disk

For compatible exhibits, `scripts/v86-disk.py` reconstructs the official v86 demo’s split IDE image as a local raw disk and checks a pinned SHA-256. Interrupted transfers resume from their saved chunk map. Only publish a disk after a cold boot reaches the installed system with empty removable drives.

```sh
root=/mnt/infinite-pc-storage/infinite-pc
python3 scripts/v86-disk.py winnt-31 "$root/web/private/masters/winnt-31.img"
```

Record the final disk's SHA-256 in the private `hda` manifest. Set `readChunkSize` to `262144` for a disk aligned to 256 KiB, or `8192` for an 8 KiB aligned disk. `scripts/capture-v86-state.mjs` uses this size. The player reads every hosted disk in 128 KiB blocks. Keep the image in the authenticated deployment. The original installer remains separate. [v86 demo profiles](https://github.com/copy/v86/blob/master/src/browser/main.js).

The installed Windows Me exhibit uses the PCem `winme` profile. It pairs the ASUS P/I-P55TVP4 with an S3 ViRGE PCI adapter and a 1 GiB IDE disk. On a working copy of the prepared disk, stage the original Windows Me `WIN9X` cabinet files in `C:\SETUP` before starting the PCem hardware detection pass. Install the inbox S3 ViRGE driver and the Plug and Play Monitor, then restart and verify that Windows reaches the desktop with both removable drives empty. Import that disk as the master. The original setup remains available from PCem tools.

### Leave room for installed applications

The archived manifest prepares larger C: drives for Windows 2.03, 3.0, and 3.1. For the prepared Windows NT 3.1 and Windows 98 SE masters, add a second manifest entry with the same `file` and source `sha256`, a distinct `name`, and `growFatMiB` set to `128` and `504` respectively. Set `readChunkSize` to `8192` on the expanded entries. Import the manifest with `scripts/media.py --update-index --manifest FILE` against the private media index. The provisioner stages a copy, keeps the original entry, and selects the expanded disk by default. It supports a single active FAT12 or FAT16 partition with 16 heads and 63 sectors per track.

Cold-boot each expanded image and check free space inside the guest before publishing it. Windows 3.1 starts with roughly 105 MiB free for applications. To reopen a personal disk or suspended session from the original Windows disk, select the original entry under **Boot options → System disk** before powering on.

## Provision the Unix exhibits

Use the upstream v86 IDE image for 386BSD 1.0. The script reassembles the download from 1 MiB parts and checks the pinned full-image checksum.

```sh
root=/mnt/infinite-pc-storage/infinite-pc/web/private
python3 scripts/v86-disk.py 386bsd-10 "$root/masters/386bsd-10-upstream.img"
```

For 386BSD, boot the upstream disk in **Custom PC** with 64 MiB RAM. Press Space at the boot countdown, type `386bsd -s` to use the disk’s older maintenance kernel, and prepare a local demo account from the maintenance shell.

```sh
/sbin/mount -u /
/sbin/mount /dev/wd0h /usr
mkdir /home /home/visitor
/usr/sbin/chown 1000.1000 /home/visitor
cat > /tmp/mkvisitor <<'SHELL'
#!/bin/sh
sleep 2
echo 'visitor::1000:1000::0:0:Visitor:/home/visitor:/bin/sh' >> "$1"
SHELL
chmod 700 /tmp/mkvisitor
EDITOR=/tmp/mkvisitor /usr/sbin/vipw
rm /tmp/mkvisitor
rm -f /etc/nologin
sync
/sbin/umount /usr
/sbin/mount -u -r /
```

Pause the PC and use **Personal storage → Export hard disk**. Save the result as `masters/386bsd-10.img` in the private collection. Use the export for the manifest. Prepare the FreeBSD disk below before importing the full example manifest. To provision a subset, remove entries for disks you have not prepared from the copied manifest.

```sh
cp deploy/examples/unix-installed.json "$root/unix-installed.json"
python3 scripts/media.py --media "$root/media" --update-index \
  --manifest "$root/unix-installed.json"
```

The 386BSD image starts at a console login for `visitor` with a blank password. It starts from a read-only master and uses the browser’s personal disk overlay. [386BSD release notes](https://386bsd.org/releases).

### Prepare a FreeBSD 3.5.1 disk

Obtain the [i386 installation CD](https://archive.freebsd.org/old-releases/i386/ISO-IMAGES/3.5.1/3.5.1-install.iso). Its SHA-256 is `d63809bc0a318e4356819fe2bbfae315abd088bf49eef94693b7412591a05f3e`. Use a 504 MiB raw disk, QEMU’s ISA PC machine, a 486 CPU, and the primary IDE controller for both drives.

```sh
truncate -s 504M 3.5.1-work.img
qemu-system-i386 -M isapc -cpu 486 -m 64 -nic none -boot d \
  -drive file=3.5.1-work.img,format=raw,if=ide,index=0 \
  -drive file=3.5.1-install.iso,media=cdrom,if=ide,index=1,readonly=on
```

At the kernel configuration menu, select CLI mode, enter `disable wdc1`, and then enter `quit`. Use the Express install with one FreeBSD slice, automatic labels, the User distribution, and CD-ROM media. For the first boot from disk, detach the CD and let FreeBSD finish checking the partitions. Shut down with `shutdown -h now`. Save the raw disk as `masters/freebsd-351.img` and import it with the Unix manifest. The saved driver settings let the browser guest boot without opening the kernel configurator.

### Prepare a Solaris 2.6 Intel disk

Obtain the May 1998 Intel CD and the MU3 Device Configuration Assistant floppy. The [Unix compatibility notes](research/unix-guests.md) list both sources and checksums. Keep the IDE disk and optical drive on the primary controller, with the disk as master. The profile uses a raw disk of 1,073,479,680 bytes with 2080 cylinders, 16 heads, and 63 sectors.

Boot the Device Configuration Assistant floppy, scan for devices, and select the IDE CD. In the text installer, choose End User System Support. If the disk is blank, open the fdisk editor and create one Solaris partition before accepting the suggested UFS slices. Use manual reboot, eject the startup floppy when prompted, and let the post-install patches finish.

On the first boot from disk, bypass the VGA configuration and finish system identification. For the console profile, boot again with `b -s`, run `/usr/dt/bin/dtconfig -d`, and move `/etc/rc2.d/S80kdmconfig` to `/etc/kdmconfig-startup`. Use `init 0` to flush the filesystems before exporting the master. The exhibit reaches the text login with both removable drives empty. The [Unix compatibility notes](research/unix-guests.md#solaris-26-for-intel) list the commands that open its desktops.

Save the export as `masters/solaris-26.img` and stage it through the Unix manifest. Keep a separate manifest entry for the original boot floppy and CD. Regenerate the PCem profiles with `scripts/pcem.py`. The installed exhibit starts from the IDE disk with the floppy and CD ejected.


## Prepare network-enabled masters

Keep the old disk selectable when publishing a new network-enabled master. Put the new disk first by setting `"default": true` in its hard-disk manifest entry. Add `"network": "dhcp"` for an installed guest with DHCP configured, or `"network": "mtcp"` for a DOS disk prepared with mTCP. Keep existing drive options, such as `"dosDevices": true` for the prepared MS-DOS disks. These fields describe the guest image and select the matching hardware for Windows Me.

### DOS

Run the following with Python and mtools installed. Start from the corresponding prepared mouse and CD-ROM disk for MS-DOS. The script retrieves the pinned FreeDOS packet driver and mTCP packages, then adds `C:\NET` and calls `NETON.BAT` at startup.

```sh
python3 scripts/dos-network.py /path/to/dos622.img /path/to/dos622-network.img
```

Boot each disk and run `TYPE C:\NET\MTCP.CFG`. Open a second guest and ping its address. A DOS guest runs its TCP/IP stack while an mTCP program is active. Run `NC -listen 5000` on a DOS guest that should answer a ping.

### Windows Me

Boot a copy of the prepared Windows Me disk using `winme-pci.json`. The matching inbox adapter is **Realtek RTL8029(AS) PCI Ethernet Adapter**. Let Plug and Play finish and restart when prompted. If asked for installation files, use the original Windows Me `WIN9X` media. Run `WINIPCFG` to check the Realtek adapter and confirm it obtained a browser LAN address. Shut down from the Start menu, export the disk, and verify that it starts without a hardware wizard. The previous disk uses `winme.json` with the original ISA configuration.

The default Windows Me disk uses the 32-bit IDE driver, which gives Windows its CD-ROM drive. Older entries have that driver renamed to `C:\WINDOWS\SYSTEM\IOSUBSYS\ESDI_506.BAK`, so they show no CD drive and read the hard disk through the BIOS. To repair one, rename the file to `ESDI_506.PDR` and restart. Then open **Device Manager → Disk drives → GENERIC IDE DISK TYPE47 → Settings**, tick **DMA**, and restart again. Without DMA, the desktop took about 50 seconds to appear instead of 28 on the test computer. Shut down from the Start menu before importing the disk.

### Windows 98 SE display driver

The default Windows 98 disk uses the QEMU driver from [VMDisp9x 1.2025.0.119](https://github.com/JHRobotics/vmdisp9x/releases/tag/v1.2025.0.119) (MIT) at 800×600 in 16-bit color. To add it to another disk, copy `qemumini.drv`, `qemumini.vxd`, `vmdisp9x.dll`, `vmdisp9x.inf`, `vmhal9x.dll`, `vmhal486.dll`, and `license.txt` to `C:\VMDISP9X`. In the guest, open **Display Properties → Settings → Advanced → Adapter → Change** and choose **Have Disk**. Restart, set the resolution, and shut down from the Start menu before archiving the disk.

Windows stops responding if you shut it down after a DOS program has run in full screen. Use **Infinite PC → Home** to suspend the session, or power off and let ScanDisk run at the next start. Windowed DOS programs shut down normally. Tests of the same release's VESA driver left parts of the desktop unpainted after a DOS window closed.

### Windows 95 OSR2

Mount the original Windows 95 CD. Under **Control Panel → Network**, select **Add → Adapter → Novell/Anthem → NE2000 Compatible**. Open **Properties → Resources** and set IRQ 10 and I/O range `300–31F`. Keep the enhanced-mode driver and TCP/IP bound to the adapter. Use `D:\WIN95` if Windows asks for installation files. Restart and select the Ethernet adapter in `WINIPCFG` before exporting. Choose **Cancel** if the guest asks for a Microsoft Networking password at startup.

### Windows NT 4.0

On a copy of the installed disk, use the Realtek RTL8029AS 5.06 driver for Windows NT 4.0. Preserve the archive's `WINNT` directory and make a copy of `OEMSETUP.INF` at the top level of the driver directory so the wizard can find it. Mount the original Windows NT 4.0 CD and open **Control Panel → Network**. Install networking with the Realtek adapter and TCP/IP, and clear Remote Access Service on the services page. Use `D:\I386` when asked for Windows files and enable automatic IP addressing. Restart and run `IPCONFIG /ALL` before exporting. [Realtek driver downloads](https://www.realtek.com/Download/List?cate_id=600).

### Linux

Use the prepared installations and the Mandrake 6.1 CD. The script requires GNU coreutils and `debugfs` from e2fsprogs. Mandrake also requires `7z` and `cpio` to extract its original DHCP client.

```sh
python3 scripts/linux-network.py redhat-42 /path/to/redhat.img /path/to/redhat-network.img
python3 scripts/linux-network.py mandrake-61 /path/to/mandrake.img /path/to/mandrake-network.img --cd /path/to/mandrake61.iso
```

Red Hat 4.2 uses its existing `ne` driver at I/O `0x300` and IRQ 10 with `dhcpcd`. Mandrake uses the `ne2k-pci` kernel module with `pump` from the original CD. Boot each image and check `/sbin/ifconfig eth0`.

### OS/2 Warp 4 and BSD

Prepare the Warp 4 FAT16 installation with `python3 scripts/os2-network.py /path/to/warp4.img /path/to/warp4-network.img`. The script downloads the pinned Realtek OS/2 driver, binds it to the installed IBM TCP/IP stack and starts the DHCP client on `lan0`. Boot the result with `os2-warp4-pci.json` and check `IFCONFIG lan0`.

On FreeBSD 3.5.1, add `ifconfig_ed1=DHCP` to `/etc/rc.conf`. Boot the updated disk without installation media, check the DHCP address, then publish the master with the DHCP flag.

### Solaris 2.6

Use `solaris-26-ne2000.json` to boot a copy of the Solaris disk. Add `name="nei" parent="isa" reg=1,768,31 interrupts=10;` to `/kernel/drv/nei.conf` to bind the existing driver to the PCem NE2000 card. Run `drvconfig -i nei`, `devlinks`, `ifconfig nei0 plumb`, and `ifconfig nei0 dhcp start`. Create empty `/etc/hostname.nei0` and `/etc/dhcp.nei0` files, shut down with `init 0`, and boot the exported disk again. Check `ifconfig nei0` for the assigned address. [Solaris DHCP documentation](https://docs.oracle.com/cd/E19504-01/802-5753/6i9g71m72/index.html).

Run `node --test scripts/test-dhcp.mjs` after changing the browser DHCP service. For an end-to-end check, boot Windows Me and MS-DOS 6.22 in separate tabs of the same browser profile and ping the Windows Me address from DOS.

## Refresh the in-guest quick-start guides

Run [guest-guides.py](../scripts/guest-guides.py) after preparing the default guest images and before publishing the media index. It stages a new collection on the same filesystem, keeps the previous images selectable, and reads back the written files. The staged collection shares untouched objects through hard links. Mount its media read-only when testing.

```sh
python3 scripts/guest-guides.py /path/to/private/media /path/to/private/media-with-guides
```

Install GNU coreutils and mtools. The Windows 2000 image also needs `ntfscp` and `ntfscat` from ntfsprogs. Red Hat and Mandrake need `debugfs` and `sfdisk`. Pass exhibit IDs after the output path to prepare a subset. The script writes its index only after the selected guests finish.

The DOS guests display a quick-start screen from `README.TXT` after startup. Windows 95, 98 SE, Me, 2000, and NT 4.0 use a desktop file, as do Chicago, Warp 3, Warp 4, and Mandrake. For older shells without a file-backed desktop, use the boot drive or the Windows directory. On Red Hat, open `/root/README.TXT` in the file manager. See the placement table in the script for exact paths.

When changing guest drives, boot defaults, software paths, network instructions, or save controls, update the guide in the same change. Keep DOS text below 80 columns and at most 22 content lines so the final guest prompt fits on a 24-line screen. Rebuild the affected images and boot a clean Chromium context to confirm the startup screen or desktop placement before switching indexes. A new master hash opens a new personal disk. The previous image remains selectable for existing saves.
