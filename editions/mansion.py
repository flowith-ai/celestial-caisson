"""Which of the twenty-eight lunar mansions was the Moon in on a given day?

The boundaries are the ones engraved on the ceiling's own chart: the right ascension of each
mansion's determinative star, in the chart's equinox (850 CE). The Moon's position is the
truncated ELP-2000 series from Meeus, *Astronomical Algorithms*, ch. 47, good to about 0.02 degrees,
then precessed from the equinox of date back to 850. No network, no dependencies.
"""
from __future__ import annotations
import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

EPOCH = 850.0  # Julian year of the chart's equinox

# mansion, traditional form, English name, right ascension of its determinative star (rad, equinox 850)
MANSIONS = [
    ("角", "Horn", 3.2532471, 0.0352),
    ("亢", "Neck", 3.4585607, 0.0265),
    ("氐", "Root", 3.6160145, 0.0444),
    ("房", "Room", 3.8883155, 0.0149),
    ("心", "Heart", 3.9834612, 0.0156),
    ("尾", "Tail", 4.0842963, 0.0502),
    ("箕", "Winnowing Basket", 4.4177368, 0.0263),
    ("斗", "Dipper", 4.5975067, 0.0650),
    ("牛", "Ox", 5.0418381, 0.0190),
    ("女", "Girl", 5.1688192, 0.0304),
    ("虛", "Emptiness", 5.3679792, 0.0247),
    ("危", "Rooftop", 5.5248542, 0.0439),
    ("室", "Encampment", 5.7939396, 0.0497),
    ("壁", "Wall", 6.0860400, 0.0250),
    ("奎", "Legs", 6.2305084, 0.0490),
    ("婁", "Bond", 0.2302596, 0.0337),
    ("胃", "Stomach", 0.4284541, 0.0432),
    ("昴", "Hairy Head", 0.6910562, 0.0307),
    ("畢", "Net", 0.8846399, 0.0463),
    ("觜", "Turtle Beak", 1.1877962, 0.0008),
    ("參", "Three Stars", 1.1941749, 0.0258),
    ("井", "Well", 1.3681097, 0.0843),
    ("鬼", "Ghosts", 1.9412603, 0.0074),
    ("柳", "Willow", 1.9902256, 0.0364),
    ("星", "Star", 2.2290378, 0.0174),
    ("張", "Extended Net", 2.3396043, 0.0483),
    ("翼", "Wings", 2.6364785, 0.0544),
    ("軫", "Chariot", 2.9566152, 0.0514),
]

# (coefficient in 1e-6 degree, D, M, M', F)
_LON = [
    (6288774, 0, 0, 1, 0), (1274027, 2, 0, -1, 0), (658314, 2, 0, 0, 0), (213618, 0, 0, 2, 0),
    (-185116, 0, 1, 0, 0), (-114332, 0, 0, 0, 2), (58793, 2, 0, -2, 0), (57066, 2, -1, -1, 0),
    (53322, 2, 0, 1, 0), (45758, 2, -1, 0, 0), (-40923, 0, 1, -1, 0), (-34720, 1, 0, 0, 0),
    (-30383, 0, 1, 1, 0), (15327, 2, 0, 0, -2), (-12528, 0, 0, 1, 2), (10980, 0, 0, 1, -2),
    (10675, 4, 0, -1, 0), (10034, 0, 0, 3, 0), (8548, 4, 0, -2, 0), (-7888, 2, 1, -1, 0),
    (-6766, 2, 1, 0, 0), (-5163, 1, 0, -1, 0), (4987, 1, 1, 0, 0), (4036, 2, -1, 1, 0),
    (3994, 2, 0, 2, 0), (3861, 4, 0, 0, 0), (3665, 2, 0, -3, 0), (-2689, 0, 1, -2, 0),
    (-2602, 2, 0, -1, 2), (2390, 2, -1, -2, 0), (-2348, 1, 0, 1, 0), (2236, 2, -2, 0, 0),
]
_LAT = [
    (5128122, 0, 0, 0, 1), (280602, 0, 0, 1, 1), (277693, 0, 0, 1, -1), (173237, 2, 0, 0, -1),
    (55413, 2, 0, -1, 1), (46271, 2, 0, -1, -1), (32573, 2, 0, 0, 1), (17198, 0, 0, 2, 1),
    (9266, 2, 0, 1, -1), (8822, 0, 0, 2, -1), (8216, 2, -1, 0, -1), (4324, 2, 0, -2, -1),
    (4200, 2, 0, 1, 1), (-3359, 2, 1, 0, -1), (2463, 2, -1, -1, 1), (2211, 2, -1, 0, 1),
    (2065, 2, -1, -1, -1), (-1870, 0, 1, -1, -1), (1828, 4, 0, -1, -1),
]
_RAD = math.radians
_ARC = math.radians(1 / 3600)


def julian_day(when: datetime) -> float:
    """Julian day, nudged from UTC to Terrestrial Time (the Moon moves 0.01 degrees in the minute between them)."""
    return (when - datetime(2000, 1, 1, 12, tzinfo=timezone.utc)).total_seconds() / 86400 + 2451545 + 60 / 86400


def moon(jd: float) -> tuple[float, float]:
    """Right ascension and declination of the Moon (rad), mean equator and equinox of date."""
    T = (jd - 2451545) / 36525
    Lp = 218.3164477 + 481267.88123421 * T - .0015786 * T * T
    D = 297.8501921 + 445267.1114034 * T - .0018819 * T * T
    M = 357.5291092 + 35999.0502909 * T - .0001536 * T * T
    Mp = 134.9633964 + 477198.8675055 * T + .0087414 * T * T
    F = 93.2720950 + 483202.0175233 * T - .0036539 * T * T
    E = 1 - .002516 * T - .0000074 * T * T

    def series(rows):
        return sum(c * E ** abs(m) * math.sin(_RAD(d * D + m * M + mp * Mp + f * F)) for c, d, m, mp, f in rows)

    lon = series(_LON) + 3958 * math.sin(_RAD(119.75 + 131.849 * T)) + 1962 * math.sin(_RAD(Lp - F)) \
        + 318 * math.sin(_RAD(53.09 + 479264.290 * T))
    lat = series(_LAT) - 2235 * math.sin(_RAD(Lp)) + 382 * math.sin(_RAD(313.45 + 481266.484 * T))
    l, b = _RAD(Lp + lon * 1e-6), _RAD(lat * 1e-6)
    eps = _RAD(23.4392911 - .0130042 * T)
    ra = math.atan2(math.sin(l) * math.cos(eps) - math.tan(b) * math.sin(eps), math.cos(l))
    dec = math.asin(math.sin(b) * math.cos(eps) + math.cos(b) * math.sin(eps) * math.sin(l))
    return ra % math.tau, dec


def _matrix(year: float):
    """IAU 1976 precession matrix from J2000 to the mean equinox of `year`."""
    T = (year - 2000) / 100
    z1 = (2306.2181 * T + .30188 * T * T + .017998 * T ** 3) * _ARC
    z2 = (2306.2181 * T + 1.09468 * T * T + .018203 * T ** 3) * _ARC
    th = (2004.3109 * T - .42665 * T * T - .041833 * T ** 3) * _ARC
    a, b, c, d, e, f = math.cos(z1), math.sin(z1), math.cos(z2), math.sin(z2), math.cos(th), math.sin(th)
    return ((a * c * e - b * d, -b * c * e - a * d, -c * f),
            (a * d * e + b * c, -b * d * e + a * c, -d * f),
            (a * f, -b * f, e))


def precess(ra: float, dec: float, start: float, end: float) -> tuple[float, float]:
    v = (math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec))
    P, Q = _matrix(start), _matrix(end)
    j = [sum(P[k][i] * v[k] for k in range(3)) for i in range(3)]  # back to J2000 (transpose)
    w = [sum(Q[i][k] * j[k] for k in range(3)) for i in range(3)]
    return math.atan2(w[1], w[0]) % math.tau, math.asin(max(-1, min(1, w[2])))


@dataclass(frozen=True)
class Mansion:
    index: int
    zh: str       # as written on the ceiling
    en: str
    share: float  # fraction of its month the Moon spends here
    depth: float  # 0..1, how far across the mansion the Moon had come


def locate(ra850: float) -> tuple[int, float]:
    best = min(range(28), key=lambda i: (ra850 - MANSIONS[i][2]) % math.tau)
    width = (MANSIONS[(best + 1) % 28][2] - MANSIONS[best][2]) % math.tau
    return best, ((ra850 - MANSIONS[best][2]) % math.tau) / width


def mansion_of(when: datetime) -> Mansion:
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone(timedelta(hours=8)))
    jd = julian_day(when)
    ra, dec = moon(jd)
    ra, _ = precess(ra, dec, 2000 + (jd - 2451545) / 365.25, EPOCH)
    i, depth = locate(ra)
    zh, en, _ra, share = MANSIONS[i]
    return Mansion(i, zh, en, share, depth)
