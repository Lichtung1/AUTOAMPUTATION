"""Finish the pack's diffuse PNG only. Requires ImageMagick 6. Run on original GLBs."""
import json
import struct
import subprocess
from pathlib import Path


def grade(path):
    data = path.read_bytes()
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+n])
    binary = data[28+n:]
    pbr = doc['materials'][0]['pbrMetallicRoughness']
    texture = doc['textures'][pbr['baseColorTexture']['index']]
    image = doc['images'][texture['source']]
    if image.get('extras', {}).get('clinicalGrade'):
        return
    assert image['mimeType'] == 'image/png'
    view = doc['bufferViews'][image['bufferView']]
    start, length = view['byteOffset'], view['byteLength']
    original = binary[start:start+length]
    # Keep UV islands, woven folds and skin markings. Cool the khaki of the
    # half-zip more than the cardigan. Seeded noise stays fixed to the cloth.
    tint = '0.83,0.95,1.02' if path.stem == 'player' else '0.96,0.95,0.92'
    finished = subprocess.run([
        'convert', 'png:-', '-channel', 'RGB', '-modulate', '101,31,100',
        '-unsharp', '0x2+0.95+0.012', '-level', '6%,96%,1.07',
        '-color-matrix', ' '.join(f'{v} 0 0' if i == 0 else
            f'0 {v} 0' if i == 1 else f'0 0 {v}' for i, v in enumerate(tint.split(','))),
        '-seed', '421', '-attenuate', '0.29', '+noise', 'Gaussian',
        '-posterize', '48', '+channel', '-strip', 'PNG32:-'],
        input=original, stdout=subprocess.PIPE, check=True).stdout
    assert finished[16:24] == original[16:24]
    image.setdefault('extras', {})['clinicalGrade'] = 1
    pbr.update(metallicFactor=0, roughnessFactor=1)
    view['byteLength'] = len(finished)
    pad = finished + bytes(-len(finished) % 4)
    end = start + (length+3)//4*4
    binary = binary[:start] + pad + binary[end:]
    for other in doc['bufferViews']:
        if other.get('byteOffset', 0) >= end:
            other['byteOffset'] += len(pad) - (end-start)
    doc['buffers'][0]['byteLength'] = len(binary)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    path.write_bytes(data[:8] + struct.pack('<II4s', 28+len(header)+len(binary),
                     len(header), b'JSON') + header +
                     struct.pack('<I4s', len(binary), b'BIN\0') + binary)


if __name__ == '__main__':
    for model in [Path('models/player.glb'), *Path('models').glob('npc_*.glb')]:
        grade(model)
