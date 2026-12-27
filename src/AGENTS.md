# Frontend contributor guidance

- Keep software metadata in `software.js` and drive state in `drive-controls.js`. Render the drawer, eject controls, and mount confirmation from the state reported by a successful emulator operation. Use content-addressed URLs for persistent catalog identity. Keep older checkpoint fields readable and retain their meaning when writing new checkpoints.
- Route every v86 catalog mount through the same machine media resolver so Refresh media cache applies from both drawers. Use `disk-reads.js` for full-image and byte-range validation. Keep the v86 and PCem disk layouts and lifecycle rules in their respective adapters.
- Let the player own Home, shutdown, and save sequencing. Flush mounted user floppies through the player’s finish path. Avoid registering competing navigation handlers or moving persistence into presentation code.
- Keep adapter-specific behavior explicit. Extract shared code when the call sites have the same invariants, and preserve distinct fallbacks for browsers or emulators when those fallbacks matter.
- Drive mechanical audio from observed guest I/O. Keep sound settings and playback throttling in the shared audio code, with event detection in the engine adapters.
- Run `npm test`, `npm run build`, and `git diff --check`. For media changes, verify a real v86 and PCem mount-and-eject flow. Include checkpoint resume when the change affects saved state. Use unit tests for disk validation, mount selection, and backward compatibility.
- Keep the software shelves in the drawer and on `/library` on the shared `carousel.js` and `media-filter.js`. A title without a cover must still show its drawn box.
- Insert v86 floppies through the player’s `insertFloppy`, which corrects the layout v86 picks for 360 KB disks.
- PCem does not report images it rejects, and it reopens floppy files by path on a restart. Check local images before mounting them, and give each drive its own file.
- A resumed session must relink saved floppies through `floppies.resume`, or later guest writes never reach My Floppies.
- Shortcuts, typing speed, and characters for copy and paste live in `guest-clipboard.js` and `paste-keys.js`. Keep Ctrl+C and Ctrl+V for the guest. After a change to them, to guest keyboard input, or to the PCem core, run `scripts/check-clipboard.mjs`. A new core also needs new addresses in `pcem-guest.js`.
- Build shared software links with `software-links.js`, and mount their disks through the same path as the **Mount disk** button. Published links contain a title’s `source`, so do not rename it. After a change to power-on or mounting, run `scripts/check-software-links.mjs`.
- Give each new software title a category in `software-categories.js`. Each exhibit needs an exploded view: see [the media guide](../docs/media.md#update-the-exploded-views).
- Keep the CRT effects in `monitor.js` and `style.css` subtle. Check that small DOS and Windows text stays readable at 1× and 2× pixel density before changing scanline, stripe, or glow strength.
