import type { Locale } from '../contracts/guidance.ts';
import type { Interpretation } from '../contracts/interpretation.ts';

export interface InterpretationInput {
  requestId: string;
  frameId: string;
  locale: Locale;
  imageUri: string;
  text: string;
}

export type Interpret = (input: InterpretationInput) => Promise<Interpretation>;

export class InterpretationError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export function parseInterpretation(body: unknown, input: InterpretationInput): Interpretation {
  if (!body || typeof body !== 'object') throw new InterpretationError('INVALID_AI_OUTPUT');
  const value = body as Partial<Interpretation>;
  if (value.requestId !== input.requestId || value.frameId !== input.frameId
    || value.transcript !== input.text.trim()
    || !Array.isArray(value.visibleLabels) || !value.visibleLabels.every((label) => typeof label === 'string')
    || !Array.isArray(value.missingEvidence) || !value.missingEvidence.every((label) => typeof label === 'string')
    || (value.goal !== 'quick_wash' && value.goal !== null)
    || (typeof value.modelLabel !== 'string' && value.modelLabel !== null)) {
    throw new InterpretationError('INVALID_AI_OUTPUT');
  }
  switch (value.status) {
    case 'candidate':
      if (value.goal !== 'quick_wash' || value.modelLabel !== 'W1' || value.missingEvidence.length) {
        throw new InterpretationError('INVALID_AI_OUTPUT');
      }
      break;
    case 'retake':
      if (!value.missingEvidence.length) throw new InterpretationError('INVALID_AI_OUTPUT');
      break;
    case 'unsupported':
      break;
    default:
      throw new InterpretationError('INVALID_AI_OUTPUT');
  }
  return value as Interpretation;
}
