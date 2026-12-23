# 86Box interpreter benchmark

Question: how fast could an 86Box WebAssembly port run? A browser build can't use 86Box's recompiler, because it emits native x86-64/ARM64 code. So the native interpreter speed is an upper bound for an interpreter-only wasm port.

## Results (2026-12-23)

- Host: AMD Ryzen 9 7950X3D, Linux.
- 86Box: v7.0 from the 86Box-Enhanced fork (`/mnt/data/Projects/86Box-Enhanced`, commit `37bbca61c`), Release build with `-DAUTOMATION=ON -DRTMIDI=OFF`.
- ROMs: the set installed in `~/.local/share/86Box/roms` (April 2025).

| Machine (86Box internal name) | CPU | Interpreter | Recompiler |
|---|---|---|---|
| `ibmpc82` | 8088 @ 4.77 MHz | 7.21× | n/a |
| `ibmat` | 286 @ 8 MHz | 13.62× | 13.61× |
| `ecs386` | i386DX @ 20 MHz | 9.01× | 18.51× |
| `vli486sv2g` | i486DX2 @ 66 MHz | 6.31× | 20.77× |
| `p54tp4xe` | Pentium (P54C) @ 133 MHz | 3.54× | 11.56× |
| `tx97` | Pentium MMX @ 233 MHz | 2.06× | 7.67× |
| `bf6` | Pentium II (Deschutes) @ 400 MHz | 1.25× | 2.07× |

Values are multiples of real time (emulated ms ÷ wall-clock ms) over a 10 s emulated window. Each run is a single sample, so expect a few percent of noise. The 286 shows no recompiler gain because 86Box only recompiles on 386 and later CPUs; 286 and older always run the interpreter (`src/cpu/cpu.c`, the `cpu_exec` selection near line 2770).

## Method

- `loop.asm` is a boot sector that loops forever: loads, adds, `imul`, XOR stores, and a counter it bumps in text video memory at `B800:0004`. It never halts, so the CPU emulation stays busy.
- `bench.py` writes a minimal `86box.cfg` per machine with the image in drive A:. It starts 86Box held on the automation socket (`--automation unix:… --automation-hold`), then:
  1. Steps 25 s of emulated time for POST.
  2. Presses F1 to get past "CMOS checksum" prompts, which a fresh CMOS always shows.
  3. Presses Enter to pick "EXIT FOR BOOT" on the AMI 386 menu.
  4. Steps 15 s for the floppy boot.
  5. Times an unpaced `step 10000`.
- A run only counts if the `"B"` marker is in video memory and the counter moved during the timed window (`loop_running=True`).
- `probe.py` is a general helper: boot a VM directory held, step N seconds, then print `info`, the text screen and a screenshot.

## Reproduce

```sh
# 1. Build 86Box with the automation socket
cmake -S <86Box src> -B build/auto -G Ninja -DCMAKE_BUILD_TYPE=Release -DQT=ON -DRTMIDI=OFF -DAUTOMATION=ON
cmake --build build/auto

# 2. Build the boot images next to bench.py
nasm -f bin loop.asm -o boot.bin
for sz in 368640 1474560; do cp boot.bin loop_$sz.img; truncate -s $sz loop_$sz.img; done

# 3. Run all machines (or pass a comma-separated subset of internal names)
python3 bench.py <path to build/auto/src/86Box> /tmp/bench-vms [ibmpc82,ibmat,...]
```

## Caveats

- A tight integer loop is a best case. Real guests also exercise SVGA rendering, OPL FM synthesis, Voodoo emulation and disk I/O.
- The browser estimate in [../feasibility.md](../feasibility.md) divides by 2 to 4, for wasm overhead plus a typical laptop's single-thread speed compared to this host. That factor is an estimate, not a measurement. Measuring a real wasm build (for example Xeon3D/Web86Box) would replace it.
