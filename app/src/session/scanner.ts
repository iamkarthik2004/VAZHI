import { W1_GUIDE, type CompileResult, type Frame, type Guidance, type Locale, type Observation,
  type RoutineDraft, type SavedRoutine, type TeachingApproval, type TeachingRun, type WasherProfile } from '../contracts/guidance.ts';
import type { CameraStatus, GuideState, GuideViewProps } from '../contracts/views.ts';
import type { Interpret } from '../data/interpretation.ts';
import { mapTarget, type Size } from '../device/geometry.ts';

export interface PanelPhoto extends Size {
  frameId: string;
  uri: string;
  evidenceType: 'camera_pixels' | 'sample_pixels';
}

export interface ScannerTools {
  locale: Locale;
  profile: WasherProfile | null;
  referenceImageUri?: string;
  capture(): Promise<PanelPhoto>;
  pick(): Promise<PanelPhoto | null>;
  release(photo: PanelPhoto): void;
  decode(photo: PanelPhoto): Promise<Frame>;
  interpret: Interpret;
  read(frame: Frame, profile: WasherProfile): Observation;
  decide(guide: typeof W1_GUIDE, observation: Observation): Guidance;
  compile(run: TeachingRun, approval: TeachingApproval): CompileResult;
  save(draft: RoutineDraft, id: string, confirmedAt: string): Promise<SavedRoutine>;
  openRoutines(): Promise<void>;
  toggleTorch(): void;
  id(): string;
  now(): string;
  goalText: string;
  message(key: string): string;
}

export function createScanner(tools: ScannerTools) {
  let state: GuideState = {
    phase: 'scanner', busy: false, error: null, locale: tools.locale,
    features: { speech: false, promptAudio: false, family: false, guest: false },
    cameraStatus: 'loading', torchEnabled: null, questionText: '', instruction: '',
    imageUri: null, modelLabel: null, interpretedGoal: null, reading: null,
    targetRect: null, canAsk: false, canAccept: false, canConfirm: false, review: null,
  };
  let accountId: string | null = null;
  let cameraCanCapture = false;
  let photo: PanelPhoto | null = null;
  let galleryMode = false;
  let viewport: Size = { width: 0, height: 0 };
  let generation = 0;
  let confirmedAt = '';
  let saveId = '';
  let run: TeachingRun = newRun();
  let highlight = false;
  let saving = false;
  const listeners = new Set<() => void>();

  function newRun(): TeachingRun {
    return { guide: W1_GUIDE, locale: tools.locale, before: null, latest: null, confirmedFrameId: null };
  }

  function update(patch: Partial<GuideState>) {
    const next = { ...state, ...patch };
    next.canAsk = Boolean(accountId) && next.phase === 'scanner' && !next.busy
      && Boolean(photo || cameraCanCapture) && isQuestion(next.questionText);
    state = next;
    for (const listener of listeners) listener();
  }

  function isQuestion(question: string) {
    const length = Array.from(question.trim()).length;
    return length > 0 && length <= 240;
  }

  function replacePhoto(next: PanelPhoto | null) {
    if (photo === next) return;
    if (photo) tools.release(photo);
    photo = next;
    if (next) galleryMode = next.evidenceType === 'sample_pixels';
    highlight = false;
  }

  function reset(phase: GuideState['phase'] = 'scanner') {
    generation += 1;
    replacePhoto(null);
    galleryMode = false;
    run = newRun();
    update({
      phase, busy: false, error: null, questionText: '', instruction: '',
      imageUri: null, modelLabel: null, interpretedGoal: null, reading: null,
      targetRect: null, canAccept: false, canConfirm: false, review: null,
    });
  }

  function ring() {
    return highlight && photo && tools.profile ? mapTarget(tools.profile.programButton, photo, viewport) : null;
  }

  async function observe(still: PanelPhoto, current: number) {
    const profile = tools.profile;
    if (!profile) {
      if (current === generation) {
        update({ busy: false, error: tools.message('PROFILE_UNAVAILABLE') });
      }
      return;
    }
    let observation: Observation;
    try {
      observation = tools.read(await tools.decode(still), profile);
    } catch {
      observation = {
        frameId: still.frameId, profileId: profile.id, value: 'unknown',
        reason: 'decode_failed', evidenceType: still.evidenceType,
      };
    }
    if (current !== generation || photo !== still || observation.frameId !== still.frameId) return;
    run.latest = observation;
    if (observation.profileId === run.guide.profile && observation.value === 'other' && !run.before) {
      run.before = observation;
    }
    const guidance = tools.decide(run.guide, observation);
    highlight = guidance.controlId === 'program_button';
    update({
      busy: false, reading: observation.value, instruction: tools.message(guidance.instructionKey),
      canConfirm: guidance.canConfirm, targetRect: ring(),
    });
  }

  async function freshCheck(picker: boolean) {
    if (state.phase !== 'guide' || state.busy) return;
    const current = ++generation;
    highlight = false;
    run.latest = null;
    run.confirmedFrameId = null;
    update({ busy: true, canConfirm: false, targetRect: null, reading: null, instruction: '', error: null });
    try {
      const still = await (picker ? tools.pick() : tools.capture());
      if (current !== generation) {
        if (still) tools.release(still);
        return;
      }
      if (!still || still.frameId === photo?.frameId || still.frameId === run.before?.frameId) {
        if (still && still !== photo) tools.release(still);
        update({ busy: false });
        return;
      }
      replacePhoto(still);
      update({ imageUri: still.uri });
      await observe(still, current);
    } catch {
      if (current === generation) update({ busy: false, error: tools.message('CAPTURE_FAILED') });
    }
  }

  const actions: GuideViewProps['actions'] = {
    layout(width, height) {
      viewport = { width, height };
      const next = ring();
      if (next === null && state.targetRect === null) return;
      if (next && state.targetRect && next.every((value, i) => value === state.targetRect?.[i])) return;
      update({ targetRect: next });
    },
    toggleTorch: tools.toggleTorch,
    async pickImage() {
      if (state.phase === 'guide') return freshCheck(true);
      if (state.busy || state.phase !== 'scanner') return;
      const current = ++generation;
      update({ busy: true, error: null });
      try {
        const still = await tools.pick();
        if (current !== generation) {
          if (still) tools.release(still);
          return;
        }
        if (still) replacePhoto(still);
        update({ imageUri: photo?.uri ?? null, busy: false });
      } catch {
        if (current === generation) update({ busy: false, error: tools.message('CAPTURE_FAILED') });
      }
    },
    editQuestion(questionText) {
      if (state.phase === 'guide' || state.phase === 'reviewSave' || state.phase === 'done') return;
      generation += 1;
      if (photo?.evidenceType === 'camera_pixels') replacePhoto(null);
      update({ questionText, phase: 'scanner', busy: false, error: null, canAccept: false,
        modelLabel: null, interpretedGoal: null, imageUri: photo?.uri ?? null });
    },
    async ask() {
      if (!state.canAsk) return;
      const current = ++generation;
      update({ busy: true, error: null });
      try {
        const still = photo ?? await tools.capture();
        if (current !== generation) {
          if (still !== photo) tools.release(still);
          return;
        }
        replacePhoto(still);
        update({ phase: 'reviewCrop', imageUri: still.uri, busy: false });
      } catch {
        if (current === generation) update({ busy: false, error: tools.message('CAPTURE_FAILED') });
      }
    },
    async consent(approved) {
      if (state.phase !== 'reviewCrop' || state.busy || !photo || !accountId) return;
      if (!approved) {
        replacePhoto(null);
        update({ phase: 'scanner', imageUri: null });
        return;
      }
      const current = ++generation;
      const still = photo;
      const input = {
        requestId: tools.id(), frameId: still.frameId, imageUri: still.uri,
        text: state.questionText.trim(), locale: state.locale,
      };
      update({ phase: 'analysing', busy: true, error: null });
      try {
        const value = await tools.interpret(input);
        if (current !== generation || photo !== still) return;
        if (value.requestId !== input.requestId || value.frameId !== input.frameId) {
          update({ phase: 'scanner', busy: false, error: tools.message('INVALID_AI_OUTPUT') });
          return;
        }
        if (value.status === 'candidate' && value.modelLabel === 'W1' && value.goal === 'quick_wash') {
          update({ phase: 'reviewGoal', busy: false, modelLabel: value.modelLabel,
            interpretedGoal: tools.goalText, canAccept: true });
        } else {
          replacePhoto(null);
          update({ phase: 'scanner', busy: false, imageUri: null,
            error: tools.message(value.status === 'retake' ? 'retake' : 'unsupported') });
        }
      } catch (error) {
        if (current !== generation) return;
        const code = (error as { code?: string } | null)?.code ?? 'UNAVAILABLE';
        update({ phase: 'scanner', busy: false, error: tools.message(code) });
      }
    },
    editGoal(interpretedGoal) {
      if (state.phase !== 'reviewGoal') return;
      update({ interpretedGoal, canAccept: interpretedGoal.trim() === tools.goalText });
    },
    async acceptGoal() {
      if (state.phase !== 'reviewGoal' || !state.canAccept || !photo) return;
      run = newRun();
      update({ phase: 'guide', busy: true, canAccept: false, error: null });
      await observe(photo, generation);
    },
    recheck() {
      return freshCheck(galleryMode || !cameraCanCapture);
    },
    retake() {
      if (saving) return;
      generation += 1;
      replacePhoto(null);
      run.latest = null;
      run.confirmedFrameId = null;
      update({
        phase: state.phase === 'guide' ? 'guide' : 'scanner', busy: false,
        imageUri: null, reading: null, instruction: '', error: null,
        canAccept: false, canConfirm: false, targetRect: null, review: null,
      });
    },
    confirm() {
      const after = run.latest;
      if (state.phase !== 'guide' || !state.canConfirm || !after || after.value !== 'quick_wash') return;
      run.confirmedFrameId = after.frameId;
      if (!run.before || run.before.frameId === after.frameId) {
        update({ phase: 'done', canConfirm: false });
        return;
      }
      saveId = tools.id();
      confirmedAt = tools.now();
      update({
        phase: 'reviewSave', canConfirm: false,
        review: { before: 'other', after: 'quick_wash', instruction: tools.message('choose_quick'),
          title: '', tip: null, savedId: null, canPublish: false },
      });
    },
    async save(title, tip) {
      if (state.phase !== 'reviewSave' || state.busy || !run.latest || !state.review || state.review.savedId) return;
      const result = tools.compile(run, { frameId: run.latest.frameId, title, tip });
      if (!result.ok) {
        update({ error: tools.message(result.code) });
        return;
      }
      const current = generation;
      const review = state.review;
      saving = true;
      update({ busy: true, error: null });
      try {
        const routine = await tools.save(result.draft, saveId, confirmedAt);
        if (current === generation) {
          replacePhoto(null);
          update({ phase: 'done', busy: false, imageUri: null,
            review: { ...review, title: routine.title, tip: routine.tip, savedId: routine.id } });
        }
      } catch (error) {
        if (current === generation) {
          update({ busy: false, error: tools.message((error as { code?: string } | null)?.code ?? 'SAVE_FAILED') });
        }
      } finally {
        saving = false;
      }
    },
    cancel() { if (state.phase === 'reviewSave' && !saving) reset(); },
    stop() { if (!saving) reset(); },
    async openRoutines() { if (!saving) { reset(); await tools.openRoutines(); } },
  };

  return {
    actions,
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    setAccount(next: string | null) {
      if (accountId !== next) {
        accountId = next;
        reset();
      }
    },
    setCamera(cameraStatus: CameraStatus, torchEnabled: boolean | null, ready: boolean) {
      cameraCanCapture = ready;
      if (cameraStatus !== state.cameraStatus || torchEnabled !== state.torchEnabled
        || (state.phase === 'scanner' && state.canAsk !== Boolean(accountId && (photo || ready) && !state.busy && isQuestion(state.questionText)))) {
        update({ cameraStatus, torchEnabled });
      }
    },
    openSaved(routine: Pick<SavedRoutine, 'accountId' | 'guide'>) {
      if (routine.accountId !== accountId || routine.guide.profile !== tools.profile?.id) return;
      reset('guide');
      run.guide = routine.guide;
      update({ imageUri: tools.referenceImageUri ?? null, modelLabel: 'W1', instruction: tools.message('retake') });
    },
  };
}
