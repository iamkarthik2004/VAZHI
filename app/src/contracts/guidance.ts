export type Locale = 'ml-IN' | 'en';
export type Rect = readonly [left: number, top: number, width: number, height: number];
export type Reading = 'quick_wash' | 'other' | 'unknown';
export type EvidenceType = 'camera_pixels' | 'sample_pixels' | 'simulation';

export interface Frame {
  frameId: string;
  width: number;
  height: number;
  rgba: Uint8Array;
  evidenceType: EvidenceType;
}

export interface Indicator {
  lamp: Rect;
  reference: Rect;
}

// Rectangles use normalized coordinates on the oriented, aligned crop.
export interface WasherProfile {
  id: 'demo.washer.v1';
  width: number;
  height: number;
  marks: readonly [Rect, Rect, Rect, Rect];
  cotton: Indicator;
  quickWash: Indicator;
  programButton: Rect;
  channel: 0 | 1 | 2;
  offMax: number;
  onMin: number;
  markContrastMin: number;
}

export interface Observation {
  frameId: string;
  profileId: string;
  value: Reading;
  reason: 'region_contrast' | 'alignment_failed' | 'ambiguous' | 'decode_failed';
  evidenceType: EvidenceType;
}

export interface Guide {
  schema: 1;
  profile: 'demo.washer.v1';
  task: 'select_program';
  target: { readonly program: 'quick_wash' };
  steps: readonly [
    { readonly when: 'other'; readonly instruction: 'choose_quick'; readonly highlight: 'program_button' },
    { readonly when: 'unknown'; readonly instruction: 'retake' },
    { readonly when: 'quick_wash'; readonly instruction: 'confirm_selection' },
  ];
  checkpoint: { readonly reader: 'program_indicators_v1' };
  locales: readonly ['ml-IN', 'en'];
  source: 'team-panel:1';
}

export const W1_GUIDE: Guide = {
  schema: 1,
  profile: 'demo.washer.v1',
  task: 'select_program',
  target: { program: 'quick_wash' },
  steps: [
    { when: 'other', instruction: 'choose_quick', highlight: 'program_button' },
    { when: 'unknown', instruction: 'retake' },
    { when: 'quick_wash', instruction: 'confirm_selection' },
  ],
  checkpoint: { reader: 'program_indicators_v1' },
  locales: ['ml-IN', 'en'],
  source: 'team-panel:1',
};

export interface Guidance {
  instructionKey: 'choose_quick' | 'retake' | 'confirm_selection' | 'unsupported';
  controlId: 'program_button' | null;
  canConfirm: boolean;
}

export interface TeachingRun {
  guide: Guide;
  locale: Locale;
  before: Observation | null;
  latest: Observation | null;
  confirmedFrameId: string | null;
}

export interface TeachingApproval {
  frameId: string;
  title: string;
  tip?: string;
}

export type ReadingEvidence = Pick<Observation, 'frameId' | 'profileId' | 'value' | 'evidenceType'>;

export interface RoutineDraft {
  guide: Guide;
  locale: Locale;
  title: string;
  tip: string | null;
  before: ReadingEvidence;
  after: ReadingEvidence;
}

export type CompileResult =
  | { ok: true; draft: RoutineDraft }
  | { ok: false; code: 'NO_TRANSITION' | 'STALE_FRAME' | 'REVIEW_REQUIRED' | 'INVALID_INPUT' };

export interface SavedRoutine extends RoutineDraft {
  id: string;
  accountId: string;
  operationId: string;
  contributor: string;
  confirmedAt: string;
  cloudVersionId: string | null;
}
