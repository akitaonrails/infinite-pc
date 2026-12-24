# Implementation plan and compatibility

## First runnable release

- Use a chronological operating-system catalog and direct exhibit URLs. Keep the period PC reference distinct from the virtual machine settings v86 can actually provide.
- Run v86 in the browser with guest-specific RAM, video memory, drive configuration, and boot order. Use indexed, range-streamed master images and personal write overlays.
- Provide live floppy and CD mounting, local media, and a FAT12 transfer disk. Publish the reproducible open collection separately from operator-provisioned software.
- Deploy a static Docker service and an isolated HTTPS tunnel on the homelab. Keep private disks on the NAS.

The catalog and styles are implemented in `src/`. The [Stitch catalog design](https://stitch.withgoogle.com/projects/17524240506313640845) informed the beveled controls and catalog layout. The running catalog uses local IBM-era artwork from the 86Box-Enhanced data root. The exhibit pages share a CRT frame with an integrated power indicator and live disk controls for v86 and PCem.

## Compatibility and guest media

The private collection has 24 installed systems and five floppy-boot exhibits. See the [catalog audit](compatibility-audit.md) for results by guest, including startup, sign-in, removable media, and browser persistence. The [media guide](media.md#refresh-the-in-guest-quick-start-guides) explains how to regenerate the quick-start screens and desktop files when the guest configuration changes.

A Sharp X68000 exhibit would need a separate 68000 emulator and software profile. It is outside the IBM-compatible collection currently implemented.
