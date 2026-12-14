"""Regenerate the two offline PCM phrases with the system eSpeak NG library."""
import base64
import ctypes as c
import json
from pathlib import Path

rooms = json.loads(Path("data/rooms.json").read_text())
lib = c.CDLL("libespeak-ng.so.1")
rate = lib.espeak_Initialize(2, 0, None, 0)
assert rate > 0
lib.espeak_SetVoiceByName(b"en-gb")
lib.espeak_SetParameter(1, 128, 0)
lib.espeak_SetParameter(3, 42, 0)
pcm = bytearray()


@c.CFUNCTYPE(c.c_int, c.c_void_p, c.c_int, c.c_void_p)
def receive(samples, count, events):
    if samples:
        pcm.extend(c.string_at(samples, count * 2))
    return 0


lib.espeak_SetSynthCallback(receive)
out = {"rate": rate}
for key, line in [('call', rooms['ward']['placeholder']),
                  ('route', rooms['prep']['placeholder'])]:
    pcm.clear()
    text = line.encode()
    assert lib.espeak_Synth(text, len(text)+1, 0, 1, 0, 1, None, None) == 0
    print(key, len(pcm)/rate/2)
    out[key] = base64.b64encode(pcm).decode()
Path("data/intercom.json").write_text(json.dumps(out))
