# Infinite PC: docs

An "Infinite Mac for IBM PCs": a website with WebAssembly PC emulators, pre-configured machines organized by era (1981 IBM PC to about 2000), pre-installed operating systems, a mountable software library, and easy file transfer in and out of the emulated machines.

The runnable archive uses v86 and PCem. See the [catalog audit](compatibility-audit.md) for the current compatibility checks and [media provisioning](media.md) for guest image preparation.

The [contributor guide](../CONTRIBUTING.md) describes how to validate changes and review AI-assisted work.

## Read in this order

1. [feasibility.md](feasibility.md): the synthesis, with recommendation, engine comparison, measured performance, file-transfer design options, legal model, phases and open decisions.
2. [research/infinite-mac.md](research/infinite-mac.md): how Infinite Mac works (emulator workers, chunked disks on Cloudflare R2, OPFS saved disk, library and CD-ROM proxying, "The Outside World", URL scheme, costs), with file paths in its repo.
3. [research/v86-and-pcjs.md](research/v86-and-pcjs.md): code-level study of the two main candidate engines, with a comparison against 86Box.
4. [research/pc-browser-emulators-and-legal.md](research/pc-browser-emulators-and-legal.md): survey of every browser x86 emulator (js-dos, em-dosbox, DOSBox-X, PCE.js, Halfix, Boxedwine, Bochs, QEMU wasm, and PCem/86Box ports), plus legal precedents, redistributable software and BIOS licensing.
5. [benchmarks/](benchmarks/): measured 86Box interpreter speeds and the harness that produced them.
6. [Installer performance](research/installer-performance.md) covers optical read-ahead benchmarks and storage driver checks for the running catalog.

## Background

- This started in the user's 86Box fork, **86Box-Enhanced** (`/mnt/data/Projects/86Box-Enhanced`). The original plan there was a native "preset wizard": curated period machines, compatible-OS filtering, ROM download, and guided OS install from WinWorld. That work was stopped before any code was written, in favor of studying this web version. Its findings on WinWorld download mechanics and preset ideas are summarized in feasibility.md §6.
- The research reports were written by research agents on 2026-12-23 from live sources and shallow clones, which were not kept. Each report cites the URLs and repo paths it relied on. Recheck time-sensitive facts (project activity, browser support, legal status) before relying on them.
