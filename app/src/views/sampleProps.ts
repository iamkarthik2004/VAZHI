import type { AccessState, Features, GuideState } from '../contracts/views.ts';
import { GOAL_TEXT, getMessage } from './copy.ts';

const DEFAULT_FEATURES: Features = {
  speech: false,
  promptAudio: false,
  family: false,
  guest: false,
};

const SAMPLE_MODELS = [
  { slug: 'gpt-4o', displayName: 'GPT-4o' },
  { slug: 'gpt-4.1-mini', displayName: 'GPT-4.1 mini' },
] as const;

export interface SamplePanelUris {
  cotton: string;
  quickWash: string;
  covered: string;
}

export function createGuideSamples(
  uris: SamplePanelUris,
  locale: 'ml-IN' | 'en' = 'ml-IN',
): Record<string, GuideState> {
  const base: GuideState = {
    phase: 'scanner',
    busy: false,
    error: null,
    locale,
    features: DEFAULT_FEATURES,
    cameraStatus: 'ready',
    torchEnabled: false,
    questionText: '',
    instruction: '',
    imageUri: null,
    modelLabel: 'W1',
    interpretedGoal: null,
    reading: null,
    targetRect: null,
    canAsk: false,
    canAccept: false,
    canConfirm: false,
    planUsage: 'ready',
    planError: null,
    chatGPTModels: SAMPLE_MODELS,
    selectedChatGPTModel: 'gpt-4o',
    review: null,
  };

  const sampleQuestion =
    locale === 'ml-IN'
      ? 'ക്വിക്ക് വാഷ് എങ്ങനെ തിരഞ്ഞെടുക്കാം?'
      : 'How do I select Quick Wash?';

  return {
    scannerLiveMalayalam: {
      ...base,
      questionText: sampleQuestion,
      canAsk: true,
    },
    scannerChatGPTDisconnected: {
      ...base,
      questionText: sampleQuestion,
      planUsage: 'disconnected',
      chatGPTModels: [],
      selectedChatGPTModel: null,
      canAsk: false,
    },
    scannerGalleryFallback: {
      ...base,
      cameraStatus: 'unavailable',
      torchEnabled: null,
      questionText: sampleQuestion,
      canAsk: false,
    },
    reviewCrop: {
      ...base,
      phase: 'reviewCrop',
      questionText: sampleQuestion,
      imageUri: uris.cotton,
      canAsk: false,
    },
    analysing: {
      ...base,
      phase: 'analysing',
      busy: true,
      questionText: sampleQuestion,
      imageUri: uris.cotton,
    },
    reviewGoal: {
      ...base,
      phase: 'reviewGoal',
      questionText: sampleQuestion,
      imageUri: uris.cotton,
      modelLabel: 'W1',
      interpretedGoal: GOAL_TEXT[locale],
      canAccept: true,
    },
    guideCottonCorrection: {
      ...base,
      phase: 'guide',
      imageUri: uris.cotton,
      modelLabel: 'W1',
      reading: 'other',
      instruction: getMessage(locale, 'choose_quick'),
      // Exact mapped box for [800, 320, 220, 120] on a 360x240 contain viewport
      targetRect: [240, 126, 66, 36],
      canConfirm: false,
    },
    guideUnknownCovered: {
      ...base,
      phase: 'guide',
      imageUri: uris.covered,
      modelLabel: 'W1',
      reading: 'unknown',
      instruction: getMessage(locale, 'retake'),
      targetRect: null,
      canConfirm: false,
    },
    guideQuickWashReady: {
      ...base,
      phase: 'guide',
      imageUri: uris.quickWash,
      modelLabel: 'W1',
      reading: 'quick_wash',
      instruction: getMessage(locale, 'confirm_selection'),
      targetRect: null,
      canConfirm: true,
    },
    reviewSave: {
      ...base,
      phase: 'reviewSave',
      imageUri: uris.quickWash,
      modelLabel: 'W1',
      reading: 'quick_wash',
      review: {
        before: 'other',
        after: 'quick_wash',
        instruction: getMessage(locale, 'choose_quick'),
        title: 'Sunday wash',
        tip: 'Blue basket',
        savedId: null,
        canPublish: false,
      },
    },
    doneSaved: {
      ...base,
      phase: 'done',
      imageUri: null,
      review: {
        before: 'other',
        after: 'quick_wash',
        instruction: getMessage(locale, 'choose_quick'),
        title: 'Sunday wash',
        tip: 'Blue basket',
        savedId: 'local-sunday-wash',
        canPublish: false,
      },
    },
    doneAlreadyOnTarget: {
      ...base,
      phase: 'done',
      imageUri: null,
      review: null,
    },
  };
}

export function createAccessSamples(
  locale: 'ml-IN' | 'en' = 'ml-IN',
): Record<string, AccessState> {
  return {
    signedOut: {
      busy: false,
      error: null,
      locale,
      features: DEFAULT_FEATURES,
      mode: 'signedOut',
      items: [],
      guestStatus: 'idle',
      canInvite: false,
      invite: null,
      guestGuide: null,
    },
    localRoutines: {
      busy: false,
      error: null,
      locale,
      features: DEFAULT_FEATURES,
      mode: 'family',
      items: [
        {
          id: 'local-sunday-wash',
          versionId: null,
          title: 'Sunday wash',
          contributor: 'Local device',
          tip: 'Blue basket',
          availability: 'ready',
        },
      ],
      guestStatus: 'idle',
      canInvite: false,
      invite: null,
      guestGuide: null,
    },
    emptyRoutines: {
      busy: false,
      error: null,
      locale,
      features: DEFAULT_FEATURES,
      mode: 'family',
      items: [],
      guestStatus: 'idle',
      canInvite: false,
      invite: null,
      guestGuide: null,
    },
    guestEndedPreview: {
      busy: false,
      error: null,
      locale,
      features: { ...DEFAULT_FEATURES, guest: true },
      mode: 'guest',
      items: [],
      guestStatus: 'ended',
      canInvite: false,
      invite: null,
      guestGuide: null,
    },
  };
}
