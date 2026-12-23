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
- For download sources that permit automation, use `url` for the direct HTTPS file and provide its `sha256`. Downloads are verified and cached.
- WinWorld's [robots.txt](https://winworldpc.com/robots.txt) disallows automated requests under its download path. Obtain the chosen archive through the release page and save it in `downloads/<release>/`. Add one manifest entry per floppy or CD. The remaining extraction, hashing, and staging steps are scripted.
- Add `member` for a specific file in a ZIP or 7z archive. Specify an exact member name. To package a loose executable into a mountable CD, use `wrap: "iso"` and a DOS-compatible `filename`. This requires `xorriso`.
- Set `format` to `vhd`'s QEMU name `vpc`, `qcow2`, or another `qemu-img` input format to convert a non-raw hard disk during import.

```sh
python3 scripts/media.py \
  --cache "$root/web/downloads" \
  --runtime "$root/web/private/runtime" \
  --media "$root/web/private/media" \
  --manifest "$root/web/private/manifest.json"
```

Keep private objects outside the public collection. The HTTP origin can serve any object in its mounted media directory by URL, so the complete private mount must sit behind access control.

## Reuse an 86Box-Enhanced master

The local builder puts completed, boot-verified masters in `images/hdd/<preset>/<os>/`. Use the finished directory. Work-in-progress files under `~/.cache/86box-builder` can be changing and may be incomplete. The web provisioner copies the disk and verifies that its source did not change during import. It does not require the 86Box NVR, emulator binary, or ROM files.

```sh
cd /mnt/infinite-pc-storage/infinite-pc
builder/build.py doom-486dx2-66 freedos
cd /mnt/data/Projects/infinite-pc
python3 scripts/media.py \
  --cache "$root/web/downloads" \
  --runtime "$root/web/private/runtime" \
  --media "$root/web/private/media" \
  --builder-master "$root/images/hdd/doom-486dx2-66/freedos"
```

That FreeDOS raw IDE master reaches the v86 guest. For other OSes, import a verified `disk.img` as an `hda` entry. Test boot, clean shutdown, and save/reload before offering it in a deployment. An 86Box boot check alone establishes compatibility with the 86Box target's drivers, BIOS geometry, and HAL.

| Guest | Suggested approach |
| --- | --- |
| Early DOS | Match the original floppy format. Use a small FAT volume when supported. Original single-sided media may need a period PCjs or 86Box backend. |
| DOS / Windows 3.x | Use DOS installation media and a small FAT16 IDE disk. Install the Windows layer on the matching DOS base and start with VGA. |
| Windows 95 | Prefer a generic IDE/VGA installation. Mount the boot floppy and CD together for releases with a nonbootable CD. |
| Windows 98 SE / ME | Use a bootable setup CD and FAT32 where supported. Prefer positive boot checks with v86-compatible IDE and display drivers. |
| Windows NT / 2000 | Boot setup media or an already installed generic IDE image. Windows 2000 should use the Standard PC HAL with ACPI disabled. FAT transfer floppies can be used even with an NTFS system disk. |
| IBM OS/2 | Preserve the 86Box disk alongside its preset and NVR. The v86 player cannot boot it reliably. A period PCjs target or an alternate 86Box backend needs its own validation. |

Image slots use v86's browser-side write overlay. The save key includes the emulator version, exhibit ID, and base disk identity. Replacing a master starts a new personal disk. Export the old disk before switching if you want to retain that installation.
