import { W1_GUIDE, type WasherProfile } from '../contracts/guidance.ts';

// Geometry and thresholds verified against the three JPEGs in demo/panel/.
export const W1_PROFILE: WasherProfile = {
  id: W1_GUIDE.profile,
  width: 1200,
  height: 600,
  marks: [
    [0.033333, 0.066667, 0.036667, 0.073333],
    [0.93, 0.066667, 0.036667, 0.073333],
    [0.033333, 0.86, 0.036667, 0.073333],
    [0.93, 0.86, 0.036667, 0.073333],
  ],
  cotton: {
    lamp: [0.186667, 0.483333, 0.04, 0.08],
    reference: [0.246667, 0.483333, 0.04, 0.08],
  },
  quickWash: {
    lamp: [0.395, 0.483333, 0.04, 0.08],
    reference: [0.455, 0.483333, 0.04, 0.08],
  },
  programButton: [0.666667, 0.533333, 0.183333, 0.2],
  channel: 1,
  offMax: 15,
  onMin: 55,
  markContrastMin: 45,
};
