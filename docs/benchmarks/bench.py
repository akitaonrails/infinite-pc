#!/usr/bin/env python3
"""Measure how many times faster than real time 86Box runs a guest busy loop.

For each machine: write a config, start 86Box held on the automation socket,
step through POST/boot, check the loop is running (counter in text VRAM moves),
then time an unpaced `step` of emulated time. ratio = emulated ms / wall ms.
"""
import json, os, socket, subprocess, sys, time

EXE = sys.argv[1]
ROOT = os.path.abspath(sys.argv[2])
BENCH = os.path.abspath(os.path.dirname(__file__))  # boot images built from loop.asm live here

MACHINES = [
    # name, machine, family, speed, mem KB, video, fdd type, image, dynarec options
    ("IBM PC 8088/4.77",   "ibmpc82",    "8088",               4772728,   256,    "cga",           "525_2dd", "loop_368640.img",  [0]),
    ("IBM AT 286/8",       "ibmat",      "286",                8000000,   512,    "ega",           "525_2dd", "loop_368640.img",  [0, 1]),
    ("386DX/20 (ECS)",     "ecs386",     "i386dx",             20000000,  4096,   "et4000ax",      "35_2hd",  "loop_1474560.img", [0, 1]),
    ("486DX2/66 VLB",      "vli486sv2g", "i486dx2",            66666666,  16384,  "cl_gd5428_vlb", "35_2hd",  "loop_1474560.img", [0, 1]),
    ("Pentium 133",        "p54tp4xe",   "pentium_p54c",       133333333, 32768,  "s3_trio64_pci", "35_2hd",  "loop_1474560.img", [0, 1]),
    ("Pentium MMX 233",    "tx97",       "pentium_p55c",       233333333, 65536,  "virge_dx_pci",  "35_2hd",  "loop_1474560.img", [0, 1]),
    ("Pentium II 400",     "bf6",        "pentium2_deschutes", 400000000, 131072, "voodoo3_3k_agp", "35_2hd", "loop_1474560.img", [0, 1]),
]

def run(label, machine, fam, speed, mem, vid, fdd, img, dyn):
    vmdir = os.path.join(ROOT, "%s_d%d" % (machine, dyn))
    os.makedirs(vmdir, exist_ok=True)
    cfg = os.path.join(vmdir, "86box.cfg")
    with open(cfg, "w") as f:
        f.write(f"""[Machine]
machine = {machine}
cpu_family = {fam}
cpu_speed = {speed}
cpu_use_dynarec = {dyn}
mem_size = {mem}

[Video]
gfxcard = {vid}

[Floppy and CD-ROM drives]
fdd_01_type = {fdd}
fdd_01_fn = {os.path.join(BENCH, img)}
fdd_01_writeprot = 1
fdd_02_type = none
""")
    sock = os.path.join(vmdir, "a.sock")
    if os.path.exists(sock):
        os.unlink(sock)
    log = open(os.path.join(vmdir, "run.log"), "w")
    p = subprocess.Popen([EXE, "-N", "--automation", "unix:" + sock, "--automation-hold", cfg],
                         env=dict(os.environ, QT_QPA_PLATFORM="offscreen"), stdout=log, stderr=subprocess.STDOUT)
    try:
        for _ in range(400):
            if os.path.exists(sock) or p.poll() is not None:
                break
            time.sleep(0.05)
        s = socket.socket(socket.AF_UNIX); s.connect(sock); f = s.makefile("rw")
        def cmd(c):
            f.write(c + "\n"); f.flush(); return json.loads(f.readline())
        info = cmd("info")
        got = (info.get("machine"), info.get("cpu"))
        cmd("step 25000")          # POST, memory test
        cmd("key down 0x3b"); cmd("key up 0x3b")   # F1 past "CMOS checksum" prompts
        cmd("step 3000")
        cmd("key down 0x1c"); cmd("key up 0x1c")   # Enter: AMI "EXIT FOR BOOT"
        cmd("step 15000")          # floppy boot
        def counter():
            r = cmd("memr 0xb8004 2")
            return r.get("data")
        c0 = counter()
        t = time.monotonic(); cmd("step 10000"); wall = time.monotonic() - t
        c1 = counter()
        marker = cmd("memr 0xb8000 2").get("data")
        cmd("screenshot " + os.path.join(vmdir, "shot.png"))
        cmd("quit")
        running = (marker or "").lower().startswith("42") and c0 != c1
        print(f"{label:20s} dynarec={dyn}  ratio={10.0/wall:6.2f}x realtime  loop_running={running}  "
              f"(cfg machine/cpu seen: {got[0]}/{got[1]})", flush=True)
    finally:
        try:
            p.wait(timeout=15)
        except subprocess.TimeoutExpired:
            p.kill()

only = sys.argv[3].split(",") if len(sys.argv) > 3 else None
for m in MACHINES:
    if only and m[1] not in only:
        continue
    for d in m[8]:
        run(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], d)
