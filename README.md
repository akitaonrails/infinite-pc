# Infinite PC

Boot a classic IBM-compatible PC in your browser. Explore the operating systems that ran on it, from PC DOS and Windows 3.1 to OS/2 Warp, Windows 2000, and early Linux and Unix desktops.

Inspired by [Infinite Mac](https://infinitemac.org/), Infinite PC organizes machines by era. Travel along the timeline from 1981 to 2000, pick an exhibit from the desk or the shelf, flip the power switch, and use the guest from its screen. Each prepared exhibit has a configured machine and the media it needs to boot.

![The Infinite PC timeline showing Windows 95 on a desk in a 1995 room](docs/screenshots/catalog.webp)

## Features

- **27 machines from 1981 to 2000:** DOS, Windows, OS/2, GEM, GeoWorks, Linux, and Unix, each on a computer of its time.
- **A 3D timeline and a shelf** to browse by mouse, keyboard, touch, or a searchable catalog.
- **Software library** with box art, search, and categories: games, office suites, developer tools, and more. Mount a title with one click.
- **Links to software:** share a link that starts the right PC with the title’s disk already in the drive.
- **Drives that behave like drives:** swap floppies and CDs while the PC runs, eject from the guest, attach your own images, and move files on a transfer floppy.
- **Your changes are kept** in the browser: personal hard disks, My Floppies, a shared Saved HD, and saved sessions you can resume.
- **Copy and paste** between your computer and the guest, with accents translated for the old system.
- **Networking:** guests can reach each other, browse through FrogFind, and call a BBS from DOS.
- **Period look and sound:** a curved CRT with scanlines, glow, and phosphor colors, plus drive sounds.
- **Exploded views** that show and explain the parts inside each computer.

## Use a machine

Move along the timeline with the on-screen arrows, the mouse wheel, a swipe, or the keyboard. You don't need to click the desk first.

| Key | Action |
| --- | --- |
| Left and Right, Up and Down, Page Up and Page Down, A and D, or H and L | Move to another PC. On the shelf, Up and Down move by a row. |
| Home and End | Go to the first or last PC |
| Enter or Space | Use the selected PC. On the shelf, return to the desk. |
| S | Switch between the desk and the shelf |
| I | Show or hide the machine details |

**Leave PC** returns to the timeline, and `/catalog` lists the same exhibits in a searchable grid. The bezel menu opens display settings, fullscreen, and guest screenshots. Use the bottom drawers to mount a floppy or CD, search the software library, or create a writable floppy under **My Floppies**. Multi-disk installers can use **Mount next disk** to swap media in the same drive.

Use the share icon beside a title to copy its link, such as `/1994/msdos-622?software=game/dune-2`. Opening it turns on that PC, mounts the title's first disk, and shows how to start it. You still run the program or installer inside the guest. A link copied from a PC's **Software library** drawer opens that PC. On `/library`, the site picks an installed PC from the title's time.

### Copy and paste

| Shortcut | Action |
| --- | --- |
| Ctrl+Shift+V, Super+V, or Cmd+V | Type the clipboard text into the guest. Esc stops a long paste. |
| Ctrl+Shift+C, Super+C, or Cmd+C | Copy the text of a text screen, such as DOS or a Unix console. On a graphical screen, copy a picture of it. |

Ctrl+C and Ctrl+V still go to the guest, so you can use its own clipboard. Pasting works at the speed the guest reads its keyboard. Accents arrive as é or ã where the system has them and as plain letters elsewhere. A Super+V that reaches the browser unchanged may ask for permission to read the clipboard.

### Sound, storage, and network

In the bezel’s **Settings**, you can turn off hard drive or removable drive sounds independently. Floppy seeks and CD spin sounds play when a v86 guest accesses the drive.

![Windows 3.1 running in its CRT with the Software library drawer open for a multi-floppy installer](docs/screenshots/software-drawer.webp)

Prepared hard disks keep your changes in a personal copy in your browser. Returning Home suspends supported v86 guests. PCem saves disk changes and boots the guest again on return. A shared **Saved HD** is available on compatible machines. Network-enabled guests can reach other exhibits open on the same site in the same browser profile. Open `http://frogfind.com/` in a guest browser for FrogFind search and reader pages. [Guest networking and the FrogFind bridge](docs/asset-hosting.md#frogfind-in-guest-browsers)

Open **Infinite PC → Settings → Session recovery** to turn automatic save and resume off for a machine or clear its existing save states. These controls preserve your personal hard disk and My Floppies. **Refresh media cache** gives the machine's media fresh download URLs for the next power-on. The browser manages expiration of the previous cached copies.

## Run locally

Use Node.js 24 and Python 3.12 or later.

```sh
npm ci
python3 scripts/media.py
npm run dev
```

Open [localhost:5173](http://localhost:5173/). The media command verifies and stages browser firmware, Microsoft’s Multitasking MS-DOS beta, and sparse blank disks. Try the MS-DOS beta at `/1984/msdos-4-beta`, or open **Custom PC** and attach your own floppy, ISO, or raw IDE disk.

## Build your own catalog

**This GitHub repository does not contain operating-system images, software installers, or machine ROMs.** It contains the app, exhibit definitions, and provisioning scripts. The screenshots show our prepared collection, which has **266 disk and CD images totaling 49.3 GiB** before the download cache and temporary installations. Some disk images are sparse on local storage. Budget the full size for an object-store upload.

1. Install the tools used by the media you want to prepare. The archived collection uses mtools, dosfstools, xorriso, and archive utilities. See [media provisioning](docs/media.md) for format-specific dependencies.
2. Stage the pinned downloads and generate the media index, blank disks, Saved HD, and Library CD. From the repository root, run the commands below.

   ```sh
   media_root="$HOME/infinite-pc-media"
   python3 scripts/media.py --cache "$media_root/downloads" \
     --media "$media_root/media" --runtime "$media_root/runtime" \
     --manifest deploy/archival-media.json --workbench
   ```

3. For releases that require a manual download, obtain the installer and add its local path to [a media manifest](deploy/examples/private-media.json). Use `scripts/v86-disk.py` for supported upstream v86 disks, import finished 86Box-Enhanced images, or install a guest and export its disk. Import the installed image as an `hda` entry to boot straight into the OS. The [guest-specific instructions](docs/media.md#publish-a-preinstalled-os2-disk) cover these workflows.
4. To enable PCem exhibits, supply the ROMs in the 86Box directory layout and run `python3 scripts/pcem.py --roms /path/to/roms --runtime "$media_root/runtime"`. Follow the [media guide](docs/media.md) to add the optional games, tools CDs, and startup guides.
5. Serve the generated directories with Docker:

   ```sh
   INFINITE_PC_MEDIA="$media_root/media" INFINITE_PC_RUNTIME="$media_root/runtime" \
     docker compose up -d --build --wait
   ```

## Development and deployment

Read the [contributor guide](CONTRIBUTING.md) for code quality expectations, AI-assisted changes, and verification steps.

- `npm run build` produces the Vite build in `dist/`.
- `docker compose up -d --build --wait` starts the Docker build with the prepared media. See the [homelab guide](docs/deployment.md) for the media mounts and runtime setup.
- `python3 scripts/build-netlify.py` builds the hosted demo or a site backed by a reviewed media release. See the [Netlify and S3 guide](docs/netlify.md) for release configuration and the resumable NAS archive.
- See [asset hosting](docs/asset-hosting.md) to configure local mounts, an S3-backed release, or a mix of the two. The [compatibility audit](docs/compatibility-audit.md) records guest boot, sign-in, removable-media, and persistence checks, with commands to rerun them.

Infinite PC uses [v86](https://github.com/copy/v86) and [PCem](https://pcem-emulator.co.uk/) for browser emulation. The bundled demo uses [Microsoft’s MS-DOS archive](https://github.com/microsoft/MS-DOS/tree/2d04cacc5322951f187bb17e017c12920ac8ebe2/v4.0-ozzie). The optional hard-drive sound is from [Klerrp’s CC0 Seagate recording](https://freesound.org/people/klerrp/sounds/143217/).

## License

Infinite PC is licensed under the [GNU Affero General Public License, version 3](LICENSE). If you run a modified version for others over a network, you must offer them its source code.

Third-party work keeps its own license, including the [v86 networking code](src/vendor/v86/LICENSE), the [Archivo](src/fonts/archivo-LICENSE.txt) and [VT323](src/fonts/vt323-LICENSE.txt) fonts, the emulators, and any guest software you supply.
