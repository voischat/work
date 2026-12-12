import fcntl
import json
import os
import pty
import select
import signal
import struct
import subprocess
import sys
import termios
import time

spec = json.loads(sys.argv[1])
master, slave = pty.openpty()
fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 80, 0, 0))

env = {**os.environ, **spec.get("env", {})}
env.setdefault("TERM", "xterm-256color")

proc = subprocess.Popen(
    spec["cmd"],
    stdin=slave,
    stdout=slave,
    stderr=slave,
    env=env,
    start_new_session=True,
    close_fds=True,
)
os.close(slave)

steps = sorted(spec.get("steps", []), key=lambda step: step["atMs"])
step_index = 0
chunks = []
started = time.time()
deadline = started + spec.get("timeoutMs", 25000) / 1000

while time.time() < deadline:
    elapsed_ms = (time.time() - started) * 1000
    while step_index < len(steps) and steps[step_index]["atMs"] <= elapsed_ms:
        os.write(master, steps[step_index]["bytes"].encode("latin-1"))
        step_index += 1

    readable, _, _ = select.select([master], [], [], 0.02)
    if readable:
        try:
            chunk = os.read(master, 65536)
        except OSError:
            break
        if not chunk:
            break
        chunks.append(chunk)

    exited = proc.poll() is not None
    if exited and step_index >= len(steps):
        time.sleep(0.15)
        readable, _, _ = select.select([master], [], [], 0)
        if not readable:
            break

if proc.poll() is None:
    os.killpg(proc.pid, signal.SIGKILL)
    proc.wait()

sys.stdout.buffer.write(b"".join(chunks))
sys.stdout.buffer.flush()
