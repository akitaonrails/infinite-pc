#!/usr/bin/env python3
"""Boot an 86Box config held under the automation socket, step emulated time,
then dump info, the text screen (if any) and a screenshot.

usage: probe.py <86Box binary> <vm dir> <seconds> [out.png] [--keys "0x1c,..."]
"""
import json, os, socket, subprocess, sys, time

def main():
    exe, vmdir, secs = sys.argv[1], sys.argv[2], float(sys.argv[3])
    png = sys.argv[4] if len(sys.argv) > 4 else os.path.join(vmdir, "probe.png")
    keys_after = None
    if "--keys" in sys.argv:
        keys_after = sys.argv[sys.argv.index("--keys") + 1]
    sock_path = os.path.join(vmdir, "auto.sock")
    if os.path.exists(sock_path):
        os.unlink(sock_path)
    env = dict(os.environ, QT_QPA_PLATFORM="offscreen")
    log = open(os.path.join(vmdir, "probe.log"), "w")
    proc = subprocess.Popen([exe, "-N", "--automation", "unix:" + sock_path, "--automation-hold",
                             "-P", vmdir, os.path.join(vmdir, "86box.cfg")],
                            env=env, stdout=log, stderr=subprocess.STDOUT)
    try:
        for _ in range(200):
            if os.path.exists(sock_path):
                break
            if proc.poll() is not None:
                print("86Box exited early, code", proc.returncode)
                return 1
            time.sleep(0.05)
        s = socket.socket(socket.AF_UNIX)
        s.connect(sock_path)
        f = s.makefile("rw")

        def cmd(c):
            f.write(c + "\n"); f.flush()
            return json.loads(f.readline())

        print("status:", cmd("status").get("ok"))
        cmd("step %d" % int(secs * 1000))
        if keys_after:
            for k in keys_after.split(","):
                cmd("key down " + k); cmd("key up " + k)
            cmd("step 4000")
        info = cmd("info")
        print("info:", json.dumps({k: info.get(k) for k in ("machine", "cpu", "ram", "video", "sound", "hdd", "fdd", "cdrom", "speed_percent")}))
        t = cmd("text")
        if t.get("ok"):
            print("---- text screen ----")
            for row in t["chars"]:
                line = bytes.fromhex(row).decode("cp437", "replace").rstrip()
                if line:
                    print(line)
        else:
            print("text:", t.get("error"))
        r = cmd("screenshot " + png)
        print("screenshot:", r.get("ok"), r.get("w"), r.get("h"))
        cmd("quit")
    finally:
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
    return 0

if __name__ == "__main__":
    sys.exit(main())
