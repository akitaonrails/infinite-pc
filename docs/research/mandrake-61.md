# Linux-Mandrake 6.1 on v86

The exhibit uses the 1999 GoldPack installation CD and the KDE 1.1.2 desktop. It cold-boots from an installed IDE disk to KDM. Use `visitor` with password `infinitepc` in the guest. [Mandrake Linux release information](https://www.mandrakelinux.org/)

## Rebuild the installed disk

1. Download the original [GoldPack installation CD](https://soft.lafibre.info/download/linux/mandriva/1999/mandrake-6.1-goldpack-x86-cd1-installation.iso). Use a Pentium II-class PC with 128 MiB of RAM, a PS/2 mouse, and a 1.5 GiB raw IDE disk.
2. Boot the CD and select **Customized → Normal → Install**. Create an ext2 root filesystem and a swap partition. Select KDE in the package groups. The build used the 320 MB preset plus KDE on a roughly 600 MB ext2 root partition. Create a regular guest account at **Add a user**.
3. Install LILO to `/dev/hda` and enable **Linear**. Select normal text video mode in LILO. Complete the installation and keep the original CD available to install the `XFree86-VGA16` package.
4. From the installed system’s console, mount the original CD, install `XFree86-VGA16` from `Mandrake/RPMS/`, and copy the [VGA and PS/2 configuration](../../deploy/guest/redhat42/XF86Config) to `/etc/X11/XF86Config`. Point `/etc/X11/X` at `/usr/X11R6/bin/XF86_VGA16`.
5. Use runlevel 5 in `/etc/inittab` to start KDM. Sign in, finish the first KDE session, and shut down the guest. Save the raw disk as `masters/mandrake-61.img` in the private collection. Use the [Mandrake example manifest](../../deploy/examples/mandrake-installed.json) to stage the image and the CD. Update the master checksum if you rebuilt it.

The 640 × 480 VGA configuration works with v86 and avoids the corrupted test image shown by the installer's accelerated display configuration in native emulation.
