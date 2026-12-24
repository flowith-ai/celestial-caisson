import sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'editions'))
import numpy as np
import camera, edition
from mansion import MANSIONS, mansion_of

CST = timezone(timedelta(hours=8))


class Mansion(unittest.TestCase):
    def test_known_days(self):
        # checked against JPL DE421
        for day, zh in [((1995, 4, 12), '張'), ((1998, 11, 2), '壁'), ((2003, 8, 19), '胃'), ((1993, 3, 3), '參')]:
            self.assertEqual(mansion_of(datetime(*day, 12, tzinfo=CST)).zh, zh)

    def test_time_zone_matters(self):
        a = mansion_of(datetime(2000, 1, 1, 12, tzinfo=CST))
        self.assertEqual(a, mansion_of(datetime(2000, 1, 1, 4, tzinfo=timezone.utc)))

    def test_shares_add_up(self):
        self.assertEqual(len(MANSIONS), 28)
        self.assertAlmostEqual(sum(m[3] for m in MANSIONS), 1, delta=.01)


class Input(unittest.TestCase):
    def names(self, s):
        return [(p['name'], p['when'].strftime('%Y-%m-%d %H:%M')) for p in edition.people(s)]

    def test_sentence(self):
        self.assertEqual(self.names('Mia 1998-11-02, 小满 1995年4月12日 21:40'), [('Mia', '1998-11-02 12:00'), ('小满', '1995-04-12 21:40')])
        self.assertEqual(self.names('李雷 1990/6/1；韩梅梅 1990.6.2'), [('李雷', '1990-06-01 12:00'), ('韩梅梅', '1990-06-02 12:00')])

    def test_files(self):
        for f, n in (('friends.csv', 4), ('friends.txt', 2), ('friends.json', 2)):
            self.assertEqual(len(edition.people(str(ROOT / 'editions/examples' / f))), n)

    def test_offset(self):
        self.assertEqual(edition.people('Leo 2001-07-04 06:15 -05:00')[0]['when'].utcoffset(), timedelta(hours=-5))

    def test_mistakes_are_explained(self):
        for bad in ('Mia', 'Mia 1998-13-40', 'Mia 0900-01-01'):
            with self.assertRaises(SystemExit):
                edition.people(bad)


class Camera(unittest.TestCase):
    def test_picture_and_film_agree(self):
        """A star projected by the film's camera and one found through the flat picture meet on screen."""
        W, H, size = 1920, 804, 6144
        for t in (118.2, 120.5, 123.0):
            pts = np.array([p[:2] for p in camera.SKY['張']['stars']])
            film = camera.project(pts, t)
            k, _ = camera.warp(camera.film_on_board(t), W, H, size)
            M = np.linalg.inv(np.array([k[0:3], k[3:6], [k[6], k[7], 1]]))
            q = camera.to_scene(pts)
            g = size / (2 * camera.HALF)
            on = np.c_[(q[:, 0] + camera.HALF) * g, (camera.HALF - q[:, 1]) * g, np.ones(len(q))] @ M.T
            got = on[:, :2] / on[:, 2:]
            want = np.c_[W / 2 + film[:, 0] * H, H / 2 + film[:, 1] * H]
            self.assertLess(np.abs(got - want).max(), .5)


if __name__ == '__main__':
    unittest.main()
