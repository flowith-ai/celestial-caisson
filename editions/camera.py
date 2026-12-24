"""Where a star on the painted ceiling lands on the screen, frame by frame."""
from __future__ import annotations
import json, math
from pathlib import Path
import numpy as np

HERE = Path(__file__).parent
_CAM = json.loads((HERE / 'camera.json').read_text())
FPS, FIRST, LAST = _CAM['fps'], _CAM['first'], _CAM['first'] + len(_CAM['frames']) - 1
SKY = json.loads((HERE / 'mansions.json').read_text())['mansions']
_TILT, _SCALE, _LIFT = .454, 1.25, .010  # how the painted board sits in the scene; the gold stands a little proud of it


def _turn(a, p):
    c, s = math.cos(a), math.sin(a)
    return np.stack([c * p[:, 0] + s * p[:, 1], -s * p[:, 0] + c * p[:, 1]], 1)


def project(points, t: float) -> np.ndarray:
    """Chart coordinates (N,2) to screen (N,3): x right and y down from the centre in frame heights, and distance."""
    k = min(max(t * FPS - FIRST, 0), LAST - FIRST - 1)
    i, u = int(k), k - int(k)
    v = np.array(_CAM['frames'][i]) * (1 - u) + np.array(_CAM['frames'][i + 1]) * u
    eye, right, up, fwd, (focal, shift, turn, swirl) = v[0:3], v[3:6], v[6:9], v[9:12], v[12:]
    q = _turn(_TILT, np.asarray(points, float)[:, :2]) * _SCALE
    q = np.concatenate([_turn(-turn, q), np.full((len(q), 1), _LIFT)], 1) - eye
    w = q @ fwd
    return np.stack([q @ right / w * focal - shift, -(q @ up) / w * focal, w], 1)


# ---- the ceiling as a flat picture -------------------------------------------------------------
# assets/ceiling.jpg is one straight-down render of the board. The board is flat to within a gold
# leaf, so any camera pointed at it is a perspective warp of that picture, and a warp through the
# film's own camera lands on the film's own frame.
HALF = 2.12  # the picture covers x, y in [-HALF, HALF] of the scene


def lens(t: float) -> np.ndarray:
    k = min(max(t * FPS - FIRST, 0), LAST - FIRST - 1)
    i, u = int(k), k - int(k)
    return np.array(_CAM['frames'][i]) * (1 - u) + np.array(_CAM['frames'][i + 1]) * u


def look(eye, at, up, focal) -> np.ndarray:
    """A camera in the same layout as the film's, on a board that does not turn."""
    unit = lambda v: v / np.linalg.norm(v)
    f = unit(np.subtract(at, eye))
    r = unit(np.cross(f, up))
    return np.concatenate([eye, r, np.cross(r, f), f, [focal, 0, 0, 0]])


def to_scene(points) -> np.ndarray:
    return _turn(_TILT, np.asarray(points, float)[:, :2]) * _SCALE


def warp(v: np.ndarray, width: int, height: int, size: int) -> tuple[list[float], float]:
    """Pillow PERSPECTIVE coefficients (output pixel to picture pixel), and picture pixels per output pixel."""
    eye, right, up, fwd, (focal, shift, turn, _) = v[0:3], v[3:6], v[6:9], v[9:12], v[12:]
    # ray through output pixel (x, y): D = A x + B y + C
    A, B = right / height, -up / height
    C = fwd * focal + right * (shift - width / 2 / height) + up / 2
    dz = _LIFT - eye[2]
    c, s = math.cos(turn), math.sin(turn)
    rows = []
    for k in range(3):  # numerators of scene x and y, then the shared denominator
        rows.append([(eye[k] * D[2] + dz * D[k]) if k < 2 else D[2] for D in (A, B, C)])
    X = [c * p + s * q for p, q in zip(rows[0], rows[1])]    # undo the slow turn of the sky
    Y = [-s * p + c * q for p, q in zip(rows[0], rows[1])]
    Z = rows[2]
    g = size / (2 * HALF)
    U = [g * (p + HALF * z) for p, z in zip(X, Z)]
    V = [g * (HALF * z - q) for q, z in zip(Y, Z)]
    n = Z[2]
    mid = [width / 2, height / 2, 1]
    w = sum(a * b for a, b in zip(Z, mid))
    du = (U[0] * w - Z[0] * sum(a * b for a, b in zip(U, mid))) / w ** 2
    dv = (V[0] * w - Z[0] * sum(a * b for a, b in zip(V, mid))) / w ** 2
    return [U[0] / n, U[1] / n, U[2] / n, V[0] / n, V[1] / n, V[2] / n, Z[0] / n, Z[1] / n], math.hypot(du, dv)


def film_on_board(t: float) -> np.ndarray:
    """The film's camera with the sky's own slow turn folded in, so the board stands still."""
    v = lens(t).copy()
    c, s = math.cos(v[14]), math.sin(v[14])
    for k in (0, 3, 6, 9):
        x, y = v[k], v[k + 1]
        v[k], v[k + 1] = c * x + s * y, -s * x + c * y
    v[14] = 0
    return v


def blend(a: np.ndarray, b: np.ndarray, u: float, lift: float = 0.) -> np.ndarray:
    v = a * (1 - u) + b * u
    v[2] += lift * math.sin(math.pi * u) ** 2
    f = v[9:12] / np.linalg.norm(v[9:12])
    r = np.cross(f, v[6:9])
    r /= np.linalg.norm(r)
    v[3:6], v[6:9], v[9:12] = r, np.cross(r, f), f
    return v
