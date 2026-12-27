import type { ReactNode } from 'react';
import type { Guide, Locale, Reading, Rect } from './guidance.ts';

export interface Features {
  speech: boolean;
  promptAudio: boolean;
  family: boolean;
  guest: boolean;
}

interface ViewState {
  busy: boolean;
  error: string | null;
  locale: Locale;
  features: Features;
}

export type CameraStatus = 'loading' | 'ready' | 'permissionDenied' | 'unavailable';
export type PlanUsage = 'disconnected' | 'connecting' | 'ready' | 'permissionDenied' | 'limited' | 'unavailable';

export interface GuideState extends ViewState {
  phase: 'scanner' | 'reviewCrop' | 'analysing' | 'reviewGoal' | 'guide' | 'reviewSave' | 'done';
  cameraStatus: CameraStatus;
  torchEnabled: boolean | null;
  questionText: string;
  instruction: string;
  imageUri: string | null;
  modelLabel: string | null;
  interpretedGoal: string | null;
  reading: Reading | null;
  targetRect: Rect | null;
  canAsk: boolean;
  canAccept: boolean;
  canConfirm: boolean;
  planUsage?: PlanUsage;
  planError?: string | null;
  chatGPTModels?: ReadonlyArray<{ slug: string; displayName: string }>;
  selectedChatGPTModel?: string | null;
  review: {
    before: Reading;
    after: Reading;
    instruction: string;
    title: string;
    tip: string | null;
    savedId: string | null;
    canPublish: boolean;
  } | null;
}

export interface GuideViewProps {
  state: GuideState;
  cameraPreview: ReactNode;
  actions: {
    layout(w: number, h: number): void;
    toggleTorch(): void;
    pickImage(): Promise<void>;
    editQuestion(text: string): void;
    ask(): Promise<void>;
    consent(approved: boolean): Promise<void>;
    connectChatGPT?(): Promise<void>;
    disconnectChatGPT?(): Promise<void>;
    selectChatGPTModel?(slug: string): void;
    editGoal(text: string): void;
    acceptGoal(): Promise<void>;
    recheck(): Promise<void>;
    retake(): void;
    confirm(): void;
    stop(): void;
    openRoutines(): Promise<void>;
    save(title: string, tip?: string): Promise<void>;
    cancel(): void;
    publish?(id: string): Promise<void>;
  };
}

export interface AccessState extends ViewState {
  mode: 'signedOut' | 'family' | 'guest';
  items: Array<{
    id: string;
    versionId: string | null;
    title: string;
    contributor: string;
    tip: string | null;
    availability: 'ready' | 'download' | 'downloading' | 'retry';
  }>;
  guestStatus: 'idle' | 'joining' | 'allowed' | 'offline' | 'ended';
  canInvite: boolean;
  invite: { inviteId: string; expiresAt: string; secret: string } | null;
  guestGuide: { guide: Guide; expiresAt: string } | null;
}

export interface AccessViewProps {
  state: AccessState;
  actions: {
    open(id: string): Promise<void>;
    signIn(email: string, password: string): Promise<void>;
    signOut(): Promise<void>;
    newScan(): void;
    download?(id: string): Promise<void>;
    retry?(id: string): Promise<void>;
    invite?(versionId: string): Promise<void>;
    revoke?(inviteId: string): Promise<void>;
    join?(secret: string): Promise<void>;
    refresh?(): Promise<void>;
    exitGuest?(): void;
  };
}
