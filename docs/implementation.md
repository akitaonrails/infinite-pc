# Implementation plan and compatibility

## First runnable release

- Use a chronological operating-system catalog and direct exhibit URLs. Keep the period PC reference distinct from the virtual machine settings v86 can actually provide.
- Run v86 in the browser with guest-specific RAM, video memory, drive configuration, and boot order. Use indexed, range-streamed master images and personal write overlays.
- Provide live floppy and CD mounting, local media, and a FAT12 transfer disk. Publish the reproducible open collection separately from operator-provisioned software.
- Deploy a static Docker service and an isolated HTTPS tunnel on the homelab. Keep private disks on the NAS.

The catalog and styles are implemented in `src/`. The [Stitch catalog design](https://stitch.withgoogle.com/projects/17524240506313640845) informed the beveled controls and catalog layout. The running catalog uses local IBM-era artwork from the 86Box-Enhanced data root. The exhibit pages share a CRT frame with an integrated power indicator and live disk controls for v86 and PCem.

## Compatibility work

| Milestone | Completion condition |
| --- | --- |
| DOS starter collection | Verify the official floppy boots and an installed FreeDOS IDE master survives browser save and reload. |
| Windows installations | Early Windows and Windows 95 have IDE masters. Windows 98 SE, Me, NT 3.1, NT 4.0, and 2000 reach their startup or setup menus in v86. Complete future masters using separate 9x and NT setup procedures. |
| OS/2 and earliest IBM PC | PCem is optional on private deployments. The IBM AT debugger profile reached the OS/2 Program Selector. Warp 3 and Warp 4 start their installers with preconfigured CMOS and staged media. Preserve each 86Box master and its guest configuration for future imports. |
| Software collection | The searchable local library has VisiCalc, Lotus 1-2-3 Release 2, WordStar, dBASE II, Turbo Pascal 5.5, Excel, Word, Office 97, and SmartSuite media. Add remaining editions and validate representative installs. |
| Larger guest transfer | Shared FAT16 Saved HD and a read-only Library CD cover larger transfers in v86. PCem preserves session writes through disk export. Earlier guests can use floppy images. |

A Sharp X68000 exhibit would need a separate 68000 emulator and software profile. It is outside the IBM-compatible collection currently implemented.
