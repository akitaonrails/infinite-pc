# Implementation plan and compatibility

## First runnable release

- Use a chronological operating-system catalog and direct exhibit URLs. Keep the period PC reference distinct from the virtual machine settings v86 can actually provide.
- Run v86 in the browser with guest-specific RAM, video memory, drive configuration, and boot order. Use indexed, range-streamed master images and personal write overlays.
- Provide live floppy and CD mounting, local media, and a FAT12 transfer disk. Publish the reproducible open collection separately from operator-provisioned software.
- Deploy a static Docker service and an isolated HTTPS tunnel on the homelab. Keep private disks on the NAS.

The catalog and styles are implemented in `src/`. The [Stitch catalog design](https://stitch.withgoogle.com/projects/17524240506313640845) informed the beveled controls and catalog layout. The running site uses the local IBM-era artwork from the 86Box-Enhanced data root.

## Compatibility work

| Milestone | Completion condition |
| --- | --- |
| DOS starter collection | Verify the official floppy boots and an installed FreeDOS IDE master survives browser save and reload. |
| Windows installations | Stage legitimate source media, produce one generic IDE master per exhibit, then validate boot and disable or replace period-specific drivers as needed. Keep 9x and NT setup procedures separate. |
| OS/2 and earliest IBM PC | Choose and test a backend that supports the specific machine and removable-drive formats. Preserve the 86Box master and guest configuration while testing alternatives. |
| Software collection | Choose exact floppy or CD editions through the release pages, stage them on the NAS, and validate a representative install from each OS family. |
| Larger guest transfer | Evaluate read/write FAT secondary disk support and a lazy overlay export path for guests without usable floppy drivers. Avoid relying on guest networking. |

A Sharp X68000 exhibit would need a separate 68000 emulator and software profile. It is outside the IBM-compatible collection currently implemented.
