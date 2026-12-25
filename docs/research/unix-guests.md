# Unix exhibit compatibility

## Solaris 2.6 for Intel

The May 1998 Intel Software CD has no El Torito boot catalog. Boot the 1.44 MB MU3 Device Configuration Assistant, then select the IDE CD drive. Start with a Pentium, 64 MiB RAM, an IDE hard disk on primary master, and the CD drive on primary slave. Use a writable working copy of the floppy. The assistant writes its device configuration during setup. A 1996 Socket 7 installation on 86Box uses this topology. [Intel device reference](https://docs.oracle.com/cd/E19504-01/805-3980/805-3980.pdf), [86Box installation notes](https://officialaptivi.wordpress.com/2026/02/28/solaris-2-6-x86-on-86box-with-socket-7-1996/).

| Input | Source | SHA-256 |
| --- | --- | --- |
| `solaris26x86-CD1.zip` | [Preserved Intel media kit](https://archive.org/details/solaris-26x-86-cd-1-to-3) | `3d880a2f225da54b6dfa225574fcabdcb1a8ef94a11c1771c1d98843e97248c1` |
| `SOL_2_6_598_X86.iso` | Member of the archive above | `6d1c99d0f250563279a1062a2741256c38982b8d34decb65216133de9f781b0e` |
| `solaris26-dca-mu3.img` | [DCA images, MU3 edition](https://drive.google.com/drive/folders/1-5WFJ7jc_E-0Flvn4gBQqXTVMh6jQp2a) | `f33358f6255945c5f7e1832a14563a7b1e170380a92df615a656b0add1998653` |

On December 23, 2026, v86 0.5.494 loaded the secondary boot program and stalled before the assistant. PCem-WebAssembly `1a3c3de7` on the ASUS P/I-P55T2P4 completed the installation and cold-booted the resulting IDE disk to the Solaris console. The generic VGA test in `kdmconfig` produced a black screen, which the mouse fix below resolves for the desktops. The staged image starts in text mode and keeps the CDE packages on disk. [Solaris 2.6 desktop login controls](https://docs.oracle.com/cd/E19504-01/802-5737/802-5737.pdf#page=13)

A separate browser trial with the Cirrus Logic GD5434 and the Kelvin 64 PCI ROM also reached the console. Its 800 × 600, 256-color test switched video modes and produced a black raster. That trial predates the mouse fix. The exhibit continues to start at the console. [Solaris 2.6 display compatibility list](https://docs.oracle.com/cd/E19504-01/802-5739/802-5739.pdf#page=115)

On December 25, 2026, `pstack` showed the X server waiting inside `ioctl(I_PUSH)` while it opened the mouse. The Solaris `vuid2ps2` module sends the PS/2 command `0xEA`, set stream mode, and waits for an acknowledgment. `mouse_ps2_write()` in the pinned PCem core has no case for that command. `scripts/pcem.py` changes one byte in a copy of the core so that `0xEA` reaches the handler for `0xE6`, which acknowledges it. The equivalent source fix is a `case 0xea:` in `core/src/mouse/mouse_ps2.c` that selects stream mode and queues `0xfa`. Only the Solaris exhibit uses the changed core.

With the change, both desktops run at 640 × 480 in 16 colors on the generic VGA card. Sign in as root at the console, then enter one of these commands:

- `/usr/openwin/bin/openwin` opens OpenWindows.
- `/usr/dt/bin/dtlogin -daemon; exit` opens the CDE login screen. Keep both commands on one line, because the login screen interrupts typing at the console.

The login screen stays suspended while a console session is open, so leaving out `exit` prints *Suspending Desktop Login*. The console erases with Delete. Backspace prints `^H`.

The catalog preview shows the Solaris 2.6 x86 CDE desktop captured by Aptivi on an MSI MS-5146 with an ISA GD5434 in 86Box. The asset is cropped to the guest display. [Aptivi’s Solaris 2.6 walkthrough and capture](https://officialaptivi.wordpress.com/2026/02/28/solaris-2-6-x86-on-86box-with-socket-7-1996/)

## FreeBSD 3.5.1

The July 2000 i386 installation CD boots with a 2.88 MB floppy-emulation image. A native QEMU i440FX trial on December 23, 2026 reached the installer kernel, which stalled during the IDE probe. A native ISA PC profile with the secondary IDE probe disabled completed the base installation, and the installed disk reached the v86 console with the CD detached. The staged archive also contains the split `kern.flp` and `mfsroot.flp`; these provide a second way to boot the installer on a period hardware profile. [FreeBSD release archive](https://archive.freebsd.org/old-releases/).

## Version checks

The upstream v86 386BSD disk contains two kernels. Its normal cold boot reports 386BSD 1.0, while explicitly booting `386bsd -s` starts the older 0.1 maintenance kernel. The NetBSD disk reports 4.0.1 at the console, even though the upstream catalog summarizes it as 4.0. [Upstream v86 profiles](https://copy.sh/v86/), [386BSD releases](https://386bsd.org/releases), [NetBSD image notes](https://github.com/copy/v86/issues/350).
