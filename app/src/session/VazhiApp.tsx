import { randomUUID } from 'expo-crypto';
import { fetch as expoFetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import { openDatabaseAsync } from 'expo-sqlite';
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react';
import { Image } from 'react-native';
import type { Locale, WasherProfile } from '../contracts/guidance';
import type { AccessState, AccessViewProps, GuideViewProps, PlanUsage } from '../contracts/views';
import { compile, decide, isReviewedGuide, read } from '../core';
import { clearLocalIdentity, createDemoBackend, readLocalIdentity, type DemoIdentity } from '../data/backend';
import { chatGPTCredentialStore } from '../data/chatgptSecureStore';
import { chatGPTSignInAvailable, connectChatGPT, disconnectChatGPT } from '../data/chatgptSignIn';
import { createChatGptPlanClient, type ChatGptPlanModel } from '../data/chatgptPlan/client';
import { createChatGPTTokenProvider } from '../data/chatgptToken';
import { InterpretationError } from '../data/interpretation';
import { openRoutineStore, RoutineError, type RoutineStore } from '../data/routines';
import { usePanelCamera } from '../device/camera';
import { decodePanelPhoto, releaseTemporaryFile } from '../device/panelPhoto';
import { createScanner } from './scanner';

export interface VazhiAppProps {
  GuideView: ComponentType<GuideViewProps>;
  AccessView: ComponentType<AccessViewProps>;
  profile: WasherProfile | null;
  referenceImage: number | null;
  locale: Locale;
  goalText: string;
  message(key: string): string;
  chatGPTModelSlug?: string | null;
  enableFamilySharing?: boolean;
}

// Member A's composition: Member B supplies both views, reviewed copy and reference art.
export function VazhiApp({
  GuideView, AccessView, profile, referenceImage, locale, goalText, message, chatGPTModelSlug,
  enableFamilySharing = false,
}: VazhiAppProps) {
  const [destination, setDestination] = useState<'scanner' | 'routines'>('scanner');
  const [identity, setIdentity] = useState<DemoIdentity | null>(null);
  const [items, setItems] = useState<AccessState['items']>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [backend] = useState(createDemoBackend);
  const familyEnabled = enableFamilySharing && backend !== null;
  const [failedDownload, setFailedDownload] = useState<string | null>(null);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<{ id: string; message: string } | null>(null);
  const [planClient] = useState(() => createChatGptPlanClient({ fetch: expoFetch }));
  const [planTokens] = useState(() => createChatGPTTokenProvider(chatGPTCredentialStore, expoFetch));
  const [planUsage, setPlanUsage] = useState<PlanUsage>(chatGPTSignInAvailable ? 'disconnected' : 'unavailable');
  const [planError, setPlanError] = useState<string | null>(null);
  const [models, setModels] = useState<ChatGptPlanModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const activeModel = useRef<ChatGptPlanModel | null>(null);
  const planOperation = useRef(false);
  const operation = useRef(true);
  const currentIdentity = useRef<DemoIdentity | null>(null);
  const store = useRef<RoutineStore | null>(null);
  const camera = usePanelCamera(destination === 'scanner', true);
  const referenceImageUri = referenceImage === null ? undefined : Image.resolveAssetSource(referenceImage)?.uri;
  const currentCamera = useRef(camera);
  currentCamera.current = camera;

  const [scanner] = useState(() => createScanner({
    locale, profile, referenceImageUri, goalText, message, read, decide, compile,
    capture: () => currentCamera.current.capture(),
    pick: () => currentCamera.current.pick(),
    toggleTorch: () => currentCamera.current.toggleTorch(),
    release: (photo) => releaseTemporaryFile(photo.uri),
    decode: decodePanelPhoto,
    id: randomUUID,
    now: () => new Date().toISOString(),
    async interpret(input) {
      const model = activeModel.current;
      if (!model || planOperation.current) throw new InterpretationError('MODEL_REQUIRED');
      planOperation.current = true;
      try {
        const accessToken = await planTokens.getAccessToken();
        let imageDataUrl: string;
        try {
          imageDataUrl = `data:image/jpeg;base64,${await new File(input.imageUri).base64()}`;
        } catch {
          throw new InterpretationError('IMAGE_READ_FAILED');
        }
        return await planClient.interpret({ input, model, imageDataUrl, accessToken });
      } catch (failure) {
        const code = (failure as { code?: string } | null)?.code;
        if (code === 'AUTH_REQUIRED' || code === 'CHATGPT_RECONNECT_REQUIRED' || code === 'SCOPE_REQUIRED') {
          selectModel(null);
          setPlanUsage('disconnected');
        }
        if (code === 'USAGE_LIMIT') setPlanUsage('limited');
        throw failure;
      } finally {
        planOperation.current = false;
      }
    },
    save(draft, id, confirmedAt) {
      if (!store.current || !currentIdentity.current) return Promise.reject(new RoutineError('NOT_READY'));
      return store.current.save(draft, currentIdentity.current, id, confirmedAt);
    },
    async openRoutines() { setDestination('routines'); },
  }));
  const guideState = useSyncExternalStore(scanner.subscribe, scanner.getSnapshot);

  function selectModel(model: ChatGptPlanModel | null) {
    activeModel.current = model;
    setSelectedModel(model?.slug ?? null);
  }

  async function loadChatGPTModels() {
    const available = await planClient.listModels(await planTokens.getAccessToken());
    setModels(available);
    selectModel(available.find(({ slug }) => slug === chatGPTModelSlug) ?? null);
    setPlanUsage('ready');
  }

  useEffect(() => {
    if (!chatGPTSignInAvailable || planOperation.current) return;
    planOperation.current = true;
    setPlanUsage('connecting');
    void (async () => {
      try {
        if (await chatGPTCredentialStore.read()) await loadChatGPTModels();
        else setPlanUsage('disconnected');
      } catch {
        setPlanUsage('disconnected');
      } finally {
        planOperation.current = false;
      }
    })();
  }, [planClient, planTokens, chatGPTModelSlug]);

  async function connectPlan() {
    if (!chatGPTSignInAvailable || planOperation.current) return;
    planOperation.current = true;
    setPlanUsage('connecting');
    setPlanError(null);
    try {
      await connectChatGPT();
      await loadChatGPTModels();
    } catch (failure) {
      const code = (failure as { code?: string } | null)?.code ?? 'CHATGPT_AUTH_UNAVAILABLE';
      selectModel(null);
      setModels([]);
      setPlanError(message(code));
      setPlanUsage(code === 'CHATGPT_CONSENT_DECLINED' || code === 'CHATGPT_PLAN_USAGE_NOT_AUTHORIZED'
        ? 'permissionDenied' : 'disconnected');
    } finally {
      planOperation.current = false;
    }
  }

  async function disconnectPlan() {
    if (!chatGPTSignInAvailable || planOperation.current) return;
    planOperation.current = true;
    selectModel(null);
    setModels([]);
    setPlanUsage('disconnected');
    setPlanError(null);
    try {
      await disconnectChatGPT();
    } catch (failure) {
      setPlanError(message((failure as { code?: string } | null)?.code ?? 'CHATGPT_AUTH_UNAVAILABLE'));
    } finally {
      planOperation.current = false;
    }
  }

  useEffect(() => {
    scanner.setCamera(camera.status, camera.torchEnabled, camera.ready);
  }, [camera.ready, camera.status, camera.torchEnabled, scanner]);

  function changeIdentity(next: DemoIdentity | null) {
    currentIdentity.current = next;
    setIdentity(next);
    scanner.setAccount(next?.accountId ?? null);
    setItems([]);
    setFailedDownload(null);
    setPublishedId(null);
    setPublishError(null);
  }

  useEffect(() => {
    let disposed = false;
    let database: Awaited<ReturnType<typeof openDatabaseAsync>> | undefined;
    void (async () => {
      try {
        database = await openDatabaseAsync('vazhi-routines.db');
        if (disposed) { await database.closeAsync(); return; }
        const ready = await openRoutineStore(database, (guide) =>
          Boolean(referenceImageUri && profile?.id === guide?.profile && isReviewedGuide(guide)));
        const account = await readLocalIdentity();
        if (disposed) return;
        store.current = ready;
        changeIdentity(account);
      } catch {
        if (!disposed) setError(message('NOT_READY'));
      } finally {
        if (!disposed) {
          operation.current = false;
          setBusy(false);
        }
      }
    })();
    return () => {
      disposed = true;
      store.current = null;
      if (database) void database.closeAsync().catch(() => {});
    };
    // These dependencies are fixed for the one-profile installed demo.
  }, [profile, referenceImageUri, scanner, message]);

  useEffect(() => {
    if (destination !== 'routines' || !identity || !store.current || busy) return;
    let disposed = false;
    const accountId = identity.accountId;
    void store.current.list(accountId).then(async (saved) => {
      if (disposed) return;
      const localItems: AccessState['items'] = saved.map(({ id, cloudVersionId, title, contributor, tip }) => ({
        id, versionId: cloudVersionId, title, contributor, tip, availability: 'ready',
      }));
      setItems(localItems);
      if (!familyEnabled || !backend) return;
      try {
        const shared = await backend.familyList(accountId);
        if (disposed) return;
        const localVersions = new Set(localItems.map(({ versionId }) => versionId));
        setItems([...localItems, ...shared.filter(({ versionId }) => !localVersions.has(versionId))
          .map(({ versionId, title, contributor }): AccessState['items'][number] => ({
            id: `shared:${versionId}`, versionId, title, contributor, tip: null,
            availability: failedDownload === versionId ? 'retry' : 'download',
          }))]);
      } catch (failure) {
        if (!disposed && (failure as { code?: string } | null)?.code !== 'OFFLINE') {
          setError(message('FAMILY_LIST_FAILED'));
        }
      }
    }).catch(() => { if (!disposed) setError(message('NOT_READY')); });
    return () => { disposed = true; };
  }, [destination, identity, busy, message, backend, familyEnabled, failedDownload]);

  async function downloadFamilyRoutine(id: string) {
    const active = currentIdentity.current;
    const activeStore = store.current;
    const item = items.find((entry) => entry.id === id);
    if (!familyEnabled || !backend || !active || !activeStore || operation.current
      || !item?.versionId || (item.availability !== 'download' && item.availability !== 'retry')) return;
    const versionId = item.versionId;
    operation.current = true;
    setBusy(true);
    setError(null);
    setItems((previous) => previous.map((entry) => entry.id === id
      ? { ...entry, availability: 'downloading' } : entry));
    try {
      const routine = await backend.familyDownload(active.accountId, versionId);
      await activeStore.saveDownloaded(active.accountId, routine);
      setFailedDownload(null);
    } catch {
      setFailedDownload(versionId);
      setError(message('FAMILY_DOWNLOAD_FAILED'));
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function publishFamilyRoutine(id: string) {
    const active = currentIdentity.current;
    const activeStore = store.current;
    if (!familyEnabled || !backend || !active || !activeStore || operation.current
      || guideState.phase !== 'done' || guideState.review?.savedId !== id || publishedId === id) return;
    operation.current = true;
    setBusy(true);
    setPublishError(null);
    try {
      const routine = await activeStore.open(active.accountId, id);
      if (!routine) throw new RoutineError('NOT_READY');
      if (!routine.cloudVersionId) {
        const { versionId } = await backend.familyPublish(active.accountId, routine);
        await activeStore.markPublished(active.accountId, id, versionId);
      }
      setPublishedId(id);
    } catch {
      setPublishError({ id, message: message('FAMILY_PUBLISH_FAILED') });
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  const actions: AccessViewProps['actions'] = {
    download: familyEnabled ? downloadFamilyRoutine : undefined,
    retry: familyEnabled ? downloadFamilyRoutine : undefined,
    async open(id) {
      const active = currentIdentity.current;
      if (!active || !store.current || operation.current) return;
      operation.current = true;
      setBusy(true);
      setError(null);
      try {
        const routine = await store.current.open(active.accountId, id);
        if (!routine) throw new RoutineError('NOT_READY');
        scanner.openSaved(routine);
        setDestination('scanner');
      } catch {
        setError(message('NOT_READY'));
      } finally {
        operation.current = false;
        setBusy(false);
      }
    },
    async signIn(email, password) {
      if (operation.current || currentIdentity.current) return;
      if (!backend) { setError(message('UNAVAILABLE')); return; }
      operation.current = true;
      setBusy(true);
      setError(null);
      try {
        changeIdentity(await backend.signIn(email, password));
      } catch (failure) {
        setError(message(failure instanceof InterpretationError ? failure.code : 'UNAVAILABLE'));
      } finally {
        operation.current = false;
        setBusy(false);
      }
    },
    async signOut() {
      const active = currentIdentity.current;
      if (operation.current || planOperation.current || !active) return;
      operation.current = true;
      setBusy(true);
      setError(null);
      changeIdentity(null);
      try {
        await disconnectPlan();
        await clearLocalIdentity();
        await store.current?.clearAccount(active.accountId);
        await backend?.signOut();
      } catch {
        setError(message('SIGN_OUT_FAILED'));
      } finally {
        operation.current = false;
        setBusy(false);
      }
    },
    newScan() {
      if (operation.current) return;
      scanner.actions.stop();
      setDestination('scanner');
    },
  };

  if (destination === 'scanner') {
    const review = guideState.review;
    const publishing = familyEnabled && busy && guideState.phase === 'done';
    return <GuideView
      state={{
        ...guideState, planUsage, planError, chatGPTModels: models, selectedChatGPTModel: selectedModel,
        features: { ...guideState.features, family: familyEnabled },
        review: review && { ...review, canPublish: familyEnabled && !!review.savedId && publishedId !== review.savedId },
        busy: guideState.busy || publishing,
        error: publishError && publishError.id === review?.savedId ? publishError.message : guideState.error,
        canAsk: guideState.canAsk && planUsage === 'ready' && selectedModel !== null,
      }}
      actions={{
        ...scanner.actions,
        publish: familyEnabled ? publishFamilyRoutine : undefined,
        ask: async () => {
          if (planUsage === 'ready' && activeModel.current) await scanner.actions.ask();
        },
        connectChatGPT: connectPlan,
        disconnectChatGPT: disconnectPlan,
        selectChatGPTModel: (slug) => {
          if (planUsage === 'ready' && !planOperation.current && guideState.phase === 'scanner') {
            selectModel(models.find((model) => model.slug === slug) ?? null);
          }
        },
      }}
      cameraPreview={camera.preview}
    />;
  }
  return <AccessView
    actions={actions}
    state={{
      locale, busy, error, features: { ...guideState.features, family: familyEnabled }, mode: identity ? 'family' : 'signedOut',
      items: identity ? items : [], guestStatus: 'idle', canInvite: false, invite: null, guestGuide: null,
    }}
  />;
}
