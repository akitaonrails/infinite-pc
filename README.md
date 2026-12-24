# Infinite PC

Boot a classic IBM-compatible PC in your browser. Explore the operating systems that ran on it, from PC DOS and Windows 3.1 to OS/2 Warp, Windows 2000, and early Linux and Unix desktops.

Inspired by [Infinite Mac](https://infinitemac.org/), Infinite PC organizes machines by era. Pick an exhibit, flip the power switch, and use the guest from its CRT. Each prepared exhibit has a configured machine and the media it needs to boot.

![The Infinite PC catalog showing Windows 95, IBM OS/2 Warp 4, and Windows NT 4.0 on three CRT monitors](docs/screenshots/catalog.webp)

## Use a machine

The bezel menu opens the catalog, display settings, fullscreen, and guest screenshots. Use the bottom drawers to mount a floppy or CD, search the software library, or create a writable floppy under **My Floppies**. Multi-disk installers can use **Mount next disk** to swap media in the same drive.

![Windows 3.1 running in its CRT with the Software library drawer open for a multi-floppy installer](docs/screenshots/software-drawer.webp)

Prepared hard disks keep your changes in a personal copy in your browser. Returning Home suspends supported v86 guests. PCem saves disk changes and boots the guest again on return. A shared **Saved HD** is available on compatible machines. Network-enabled guests can talk to other exhibits open in the same browser profile.

## Run locally

Use Node.js 24 and Python 3.12 or later.

```sh
npm ci
python3 scripts/media.py
npm run dev
```

Open [localhost:5173](http://localhost:5173/). The media command verifies and stages browser firmware, the FreeDOS setup floppies, Microsoft’s Multitasking MS-DOS beta, and sparse blank disks. Try the MS-DOS beta at `/1984/msdos-4-beta`, or open **Custom PC** and attach your own floppy, ISO, or raw IDE disk.

The screenshots use the prepared exhibit collection. Its operating-system images, software installers, and operator-provided ROMs live outside Git. The [media provisioning guide](docs/media.md) covers importing prepared images, building workbench disks, and regenerating the in-guest quick-start guides.

## Development and deployment

- `npm run build` produces the Vite build in `dist/`.
- `docker compose up -d --build --wait` starts the Docker build with the prepared media. See the [homelab guide](docs/deployment.md) for the media mounts and runtime setup.
- `python3 scripts/build-netlify.py` builds the hosted demo or a site backed by a reviewed media release. See the [Netlify and S3 guide](docs/netlify.md) for release configuration and the resumable NAS archive.
- See [asset hosting](docs/asset-hosting.md) to configure local mounts, an S3-backed release, or a mix of the two. The [compatibility audit](docs/compatibility-audit.md) records guest boot, sign-in, removable-media, and persistence checks, with commands to rerun them.

Infinite PC uses [v86](https://github.com/copy/v86) and [PCem](https://pcem-emulator.co.uk/) for browser emulation. The bundled demo uses releases from [FreeDOS](https://www.freedos.org/download/) and [Microsoft’s MS-DOS archive](https://github.com/microsoft/MS-DOS/tree/2d04cacc5322951f187bb17e017c12920ac8ebe2/v4.0-ozzie). The optional hard-drive sound is from [Klerrp’s CC0 Seagate recording](https://freesound.org/people/klerrp/sounds/143217/).
