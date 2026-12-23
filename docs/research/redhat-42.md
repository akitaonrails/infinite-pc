# Red Hat Linux 4.2 on v86

Use the i386 Biltmore release with 64 MiB of RAM, a 1 GiB IDE disk, and VGA. The exhibit boots from its installed disk to XDM. Sign in as `root` with the demonstration password `infinitepc` to open the original FVWM95 desktop. [Red Hat’s release announcement](https://www.redhat.com/en/about/press-releases/press-redhat42)

## Rebuild the installation media

Mirror the `RedHat/` and `images/` directories from the [Red Hat archive](https://legacy.redhat.com/pub/redhat/linux/4.2/en/os/i386/). The archived tree contains the RPMs and boot images. Reconstruct the installer’s `RedHat/instimage` directory from the original supplementary image before building the CD. Preserve symlinks and executable bits.

```sh
mkdir -p redhat42-cd/RedHat/instimage
debugfs -R "rdump / $PWD/redhat42-cd/RedHat/instimage" redhat42-cd/images/supp.img
xorriso -as mkisofs -r -iso-level 2 -V REDHAT42_I386 \
  -b images/boot.img -c images/boot.cat \
  -o redhat42-reconstructed.iso redhat42-cd
```

## Install and configure the guest

1. Boot from `images/boot.img` with the reconstructed CD attached. Select CD-ROM installation and IDE. Create an ext2 root partition and a Linux swap partition. Format both in the installer. Install to the hard disk's master boot record and choose LILO's linear mode. It lets the same disk boot when the emulators report different BIOS geometry.
2. Install the **X Window System** component and the `XFree86-VGA16` server from the CD. The original package list is in `RedHat/base/comps`. Copy the [VGA and PS/2 configuration](../../deploy/guest/redhat42/XF86Config) to `/etc/X11/XF86Config` inside the guest and point `/etc/X11/X` at `/usr/X11R6/bin/XF86_VGA16`.
3. Set the default runlevel to 5 in `/etc/inittab`. The original XDM entry starts the graphical login in that runlevel. Leave the default X session in place to start FVWM95 and the Red Hat control panel. Shut down from the guest with `/sbin/shutdown -h now` and save the raw image as `masters/redhat-42.img`.
4. Copy the [Red Hat example manifest](../../deploy/examples/redhat-installed.json) into the private collection and import it with `scripts/media.py --update-index`. Place the rebuilt ISO in the collection's sibling `downloads/` directory. Update the master checksum if you built a new disk.

The prepared image was cold-booted in v86 with no installation media attached. The graphical login and FVWM95 desktop were checked in Chromium.
