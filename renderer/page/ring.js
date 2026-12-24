// The eleven rings of the wheel, shared by the picture and the camera
const GAP = [7.4, 7.4, 4.4, 7.4, 4.4, 7.4, 4.4, 7.4, 4.4, 7.4];
export const NR = 11,
  ZC = 82,
  ZW = -0.32;
const SL = 0.62;
/* slows the rings to this share of their first speed; positions at the door (40.8 s) stay put */ export const G_ = [...Array(NR).keys()].map((i) => [
  26 - i * 1.75 - 0.35 * Math.sin(i * 2.1),
  GAP.slice(0, i).reduce((a, b) => a + b, 0) + 0.2 * Math.sin(i * 1.7),
  SL * (i % 2 < 0.5 ? 1 : -1) * (0.024 + 0.009 * Math.sin(i * 2.7)),
  i * 0.77 + 40.8 * (i % 2 < 0.5 ? 1 : -1) * (0.026 + 0.013 * Math.sin(i * 2.7) + (1 - SL) * (0.024 + 0.009 * Math.sin(i * 2.7))),
]);
export const cells = (i) => 2 * Math.floor((G_[i][0] * 6.2831853) / 10.4); // pavilions on a ring: square and round alternate, so the number is even
