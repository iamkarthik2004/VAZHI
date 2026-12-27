export interface Interpretation {
  requestId: string;
  frameId: string;
  status: 'candidate' | 'retake' | 'unsupported';
  transcript: string;
  goal: 'quick_wash' | null;
  modelLabel: string | null;
  visibleLabels: string[];
  missingEvidence: string[];
}
