"""Open Image Denoise: half-float RGBA colour, albedo and normals come in as one buffer, a colour image of the same size goes out."""

import ctypes as C
import os
import sys
import threading
import glob

HERE = os.path.dirname(os.path.abspath(__file__))


class Dn:
    def __init__(s, w, h):
        d = os.path.join(HERE, 'oidn', 'arm64.macos' if sys.platform == 'darwin' else 'x86_64.linux', 'lib')
        mac = sys.platform == 'darwin'
        L = s.L = C.CDLL(os.path.join(d, 'libOpenImageDenoise.2.dylib' if mac else 'libOpenImageDenoise.so.2'))
        V = C.c_void_p
        Z = C.c_size_t
        for n, r, a in [
            ('NewDevice', V, [C.c_int]),
            ('CommitDevice', None, [V]),
            ('GetDeviceError', C.c_int, [V, C.POINTER(C.c_char_p)]),
            ('NewBuffer', V, [V, Z]),
            ('WriteBuffer', None, [V, Z, Z, V]),
            ('ReadBuffer', None, [V, Z, Z, V]),
            ('NewFilter', V, [V, C.c_char_p]),
            ('SetFilterImage', None, [V, C.c_char_p, V, C.c_int, Z, Z, Z, Z, Z]),
            ('SetFilterBool', None, [V, C.c_char_p, C.c_bool]),
            ('SetFilterInt', None, [V, C.c_char_p, C.c_int]),
            ('CommitFilter', None, [V]),
            ('ExecuteFilter', None, [V]),
            ('GetDeviceInt', C.c_int, [V, C.c_char_p]),
        ]:
            f = getattr(L, 'oidn' + n)
            f.restype = r
            f.argtypes = a
        s.n = w * h * 8
        s.k = threading.Lock()
        s.dev = L.oidnNewDevice(0)
        L.oidnCommitDevice(s.dev)
        s.err()
        s.type = {1: 'CPU', 2: 'SYCL', 3: 'CUDA', 4: 'HIP', 5: 'Metal'}.get(L.oidnGetDeviceInt(s.dev, b'type'), '?')
        s.i = L.oidnNewBuffer(s.dev, s.n * 3)
        s.o = L.oidnNewBuffer(s.dev, s.n)
        s.f = L.oidnNewFilter(s.dev, b'RT')
        H3 = 259
        for q, (nm, b, off) in enumerate([(b'color', s.i, 0), (b'albedo', s.i, s.n), (b'normal', s.i, s.n * 2), (b'output', s.o, 0)]):
            L.oidnSetFilterImage(s.f, nm, b, H3, w, h, off, 8, w * 8)
        L.oidnSetFilterBool(s.f, b'hdr', True)
        L.oidnSetFilterInt(s.f, b'quality', 6)
        L.oidnCommitFilter(s.f)
        s.err()

    def err(s):
        m = C.c_char_p()
        e = s.L.oidnGetDeviceError(s.dev, C.byref(m))
        if e:
            raise RuntimeError(m.value.decode())

    def run(s, b):
        assert len(b) == s.n * 3
        o = bytearray(s.n)
        with s.k:
            s.L.oidnWriteBuffer(s.i, 0, s.n * 3, (C.c_char * len(b)).from_buffer(b))
            s.L.oidnExecuteFilter(s.f)
            s.L.oidnReadBuffer(s.o, 0, s.n, (C.c_char * s.n).from_buffer(o))
            s.err()
        return o
