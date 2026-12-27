import type {
  CompileResult, Guidance, Guide, Observation, ReadingEvidence, TeachingApproval, TeachingRun,
} from '../contracts/guidance.ts';
import { W1_GUIDE } from '../contracts/guidance.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isReviewedGuide(guide: unknown): guide is Guide {
  if (!isRecord(guide)) return false;

  const { target, checkpoint, locales, steps } = guide;
  return guide.schema === W1_GUIDE.schema &&
    guide.profile === W1_GUIDE.profile &&
    guide.task === W1_GUIDE.task &&
    guide.source === W1_GUIDE.source &&
    isRecord(target) && target.program === W1_GUIDE.target.program &&
    isRecord(checkpoint) && checkpoint.reader === W1_GUIDE.checkpoint.reader &&
    Array.isArray(locales) && locales.length === W1_GUIDE.locales.length &&
    W1_GUIDE.locales.every((locale, index) => locales[index] === locale) &&
    Array.isArray(steps) && steps.length === W1_GUIDE.steps.length &&
    W1_GUIDE.steps.every((step, index) => {
      const actual: unknown = steps[index];
      return isRecord(actual) && actual.when === step.when && actual.instruction === step.instruction &&
        ('highlight' in step ? actual.highlight === step.highlight : !('highlight' in actual));
    });
}

function isPixelObservation(observation: Observation): boolean {
  return observation.evidenceType === 'camera_pixels' || observation.evidenceType === 'sample_pixels';
}

function hasFrameId(observation: Observation): boolean {
  return typeof observation.frameId === 'string' && observation.frameId.trim().length > 0;
}

export function decide(guide: Guide, observation: Observation): Guidance {
  if (!isReviewedGuide(guide) || observation?.profileId !== guide.profile) {
    return { instructionKey: 'unsupported', controlId: null, canConfirm: false };
  }
  // Direct simulation values are supported only to exercise this planner in isolation.
  if (hasFrameId(observation) && observation.reason === 'region_contrast' &&
      (isPixelObservation(observation) || observation.evidenceType === 'simulation')) {
    if (observation.value === 'other') {
      return {
        instructionKey: W1_GUIDE.steps[0].instruction,
        controlId: W1_GUIDE.steps[0].highlight,
        canConfirm: false,
      };
    }
    if (observation.value === 'quick_wash') {
      return { instructionKey: W1_GUIDE.steps[2].instruction, controlId: null, canConfirm: true };
    }
  }
  return { instructionKey: W1_GUIDE.steps[1].instruction, controlId: null, canConfirm: false };
}

function evidence(observation: Observation): ReadingEvidence {
  const { frameId, profileId, value, evidenceType } = observation;
  return { frameId, profileId, value, evidenceType };
}

export function compile(run: TeachingRun, approval: TeachingApproval | null): CompileResult {
  const { guide, locale, before, latest, confirmedFrameId } = run;
  if (!isReviewedGuide(guide) || (locale !== 'ml-IN' && locale !== 'en')) {
    return { ok: false, code: 'INVALID_INPUT' };
  }
  if (!before || !latest || before.value !== 'other' ||
      before.profileId !== guide.profile || latest.profileId !== guide.profile ||
      !hasFrameId(before) || !hasFrameId(latest) ||
      !isPixelObservation(before) || !isPixelObservation(latest) || before.reason !== 'region_contrast') {
    return { ok: false, code: 'NO_TRANSITION' };
  }

  // The controller supplies the before and latest observations from the same run.
  // Check IDs here as well so a replaced frame cannot use an older confirmation or approval.
  if ((confirmedFrameId !== null && confirmedFrameId !== latest.frameId) ||
      (approval && approval.frameId !== latest.frameId)) {
    return { ok: false, code: 'STALE_FRAME' };
  }
  if (latest.value !== 'quick_wash' || latest.reason !== 'region_contrast') {
    return { ok: false, code: 'NO_TRANSITION' };
  }
  if (before.frameId === latest.frameId) return { ok: false, code: 'STALE_FRAME' };
  if (!approval || confirmedFrameId === null) return { ok: false, code: 'REVIEW_REQUIRED' };

  if (typeof approval.title !== 'string' || (approval.tip !== undefined && typeof approval.tip !== 'string')) {
    return { ok: false, code: 'INVALID_INPUT' };
  }
  const title = approval.title.trim();
  const tip = approval.tip?.trim() ?? '';
  if (!title || Array.from(title).length > 60 || Array.from(tip).length > 160) {
    return { ok: false, code: 'INVALID_INPUT' };
  }

  return {
    ok: true,
    draft: {
      guide: {
        ...W1_GUIDE,
        target: { ...W1_GUIDE.target },
        checkpoint: { ...W1_GUIDE.checkpoint },
        steps: [{ ...W1_GUIDE.steps[0] }, { ...W1_GUIDE.steps[1] }, { ...W1_GUIDE.steps[2] }],
        locales: [...W1_GUIDE.locales],
      },
      locale,
      title,
      tip: tip || null,
      before: evidence(before),
      after: evidence(latest),
    },
  };
}
