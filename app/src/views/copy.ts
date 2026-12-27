import type { Locale, Reading } from '../contracts/guidance';
import type { PlanUsage } from '../contracts/views';

export interface ViewCopy {
  appName: string;
  simulatedBadge: string;
  modelFallback: string;
  scannerTitle: string;
  routinesButton: string;
  torchOn: string;
  torchOff: string;
  galleryButton: string;
  cameraLoading: string;
  cameraDeniedTitle: string;
  cameraDeniedBody: string;
  cameraUnavailableTitle: string;
  cameraUnavailableBody: string;
  frameHint: string;
  questionPlaceholder: string;
  questionLabel: string;
  voiceDisabledBadge: string;
  askButton: string;
  chatGptTitle: string;
  chatGptConnect: string;
  chatGptDisconnect: string;
  chatGptReconnect: string;
  chatGptModelLabel: string;
  chatGptNoModels: string;
  chatGptStatus: Record<PlanUsage, string>;
  cropTitle: string;
  cropBody: string;
  cropQuestionLabel: string;
  cropApprove: string;
  cropDecline: string;
  analysingTitle: string;
  analysingBody: string;
  goalTitle: string;
  goalSubtitle: string;
  goalInputLabel: string;
  goalAccept: string;
  goalEditHint: string;
  guideTitle: string;
  readingLabel: Record<Reading, string>;
  programHighlightTag: string;
  recheckButton: string;
  retakeButton: string;
  confirmButton: string;
  stopButton: string;
  saveTitle: string;
  saveTransitionLabel: string;
  saveStepLabel: string;
  saveNameLabel: string;
  saveNamePlaceholder: string;
  saveNameRequired: string;
  saveTipLabel: string;
  saveTipPlaceholder: string;
  saveButton: string;
  publishButton: string;
  cancelButton: string;
  doneSavedTitle: string;
  doneSavedBody: string;
  doneNoTeachTitle: string;
  doneNoTeachBody: string;
  newScanButton: string;
  openRoutinesButton: string;
  accessTitle: string;
  accessSubtitle: string;
  signInTitle: string;
  signInBody: string;
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  signInButton: string;
  signOutButton: string;
  localRoutinesHeading: string;
  emptyRoutinesTitle: string;
  emptyRoutinesBody: string;
  openRoutineButton: string;
  downloadButton: string;
  downloadingLabel: string;
  retryButton: string;
  readyBadge: string;
  offlineReadyNote: string;
  guestHiddenNotice: string;
  guestEndedTitle: string;
  guestEndedBody: string;
  guestOfflineTitle: string;
  guestOfflineBody: string;
  guestAllowedTitle: string;
  guestExitButton: string;
  guestRefreshButton: string;
  busyLabel: string;
}

export const GOAL_TEXT: Record<Locale, string> = {
  'ml-IN': 'Quick Wash',
  en: 'Quick Wash',
};

export const COPY: Record<Locale, ViewCopy> = {
  'ml-IN': {
    appName: 'വഴി (VAZHI)',
    simulatedBadge: 'സിമുലേറ്റഡ് ഉപകരണം',
    modelFallback: 'W1',
    scannerTitle: 'സ്കാനർ',
    routinesButton: 'സേവ് ചെയ്തവ',
    torchOn: 'ഫ്ലാഷ് ഓൺ',
    torchOff: 'ഫ്ലാഷ് ഓഫ്',
    galleryButton: 'ഗാലറി',
    cameraLoading: 'ക്യാമറ തയ്യാറാകുന്നു…',
    cameraDeniedTitle: 'ക്യാമറ അനുമതി ആവശ്യമാണ്',
    cameraDeniedBody: 'പാനൽ സ്കാൻ ചെയ്യാൻ ക്യാമറ അനുമതി നൽകുക, അല്ലെങ്കിൽ ഗാലറിയിൽ നിന്ന് ഫോട്ടോ തിരഞ്ഞെടുക്കുക.',
    cameraUnavailableTitle: 'ക്യാമറ ലഭ്യമല്ല',
    cameraUnavailableBody: 'ഈ ഉപകരണത്തിൽ ക്യാമറ ലഭ്യമല്ല. തുടരാൻ ഗാലറിയിൽ നിന്ന് പാനൽ ഫോട്ടോ തിരഞ്ഞെടുക്കുക.',
    frameHint: 'നാല് മൂല അടയാളങ്ങളും ഫ്രെയിമിനുള്ളിൽ വരത്തക്കവിധം പാനൽ കാണിക്കുക',
    questionPlaceholder: 'ഉദാ: ക്വിക്ക് വാഷ് എങ്ങനെ തിരഞ്ഞെടുക്കാം?',
    questionLabel: 'നിങ്ങളുടെ ചോദ്യം (മലയാളം / English)',
    voiceDisabledBadge: 'വോയ്സ് ഓഫ് · ടൈപ്പ് ചെയ്യുക',
    askButton: 'ചോദിക്കുക',
    chatGptTitle: 'ChatGPT കണക്ഷൻ',
    chatGptConnect: 'ChatGPT കണക്ട് ചെയ്യുക',
    chatGptDisconnect: 'വിച്ഛേദിക്കുക',
    chatGptReconnect: 'വീണ്ടും കണക്ട് ചെയ്യുക',
    chatGptModelLabel: 'മോഡൽ തിരഞ്ഞെടുക്കുക',
    chatGptNoModels: 'ലഭ്യമായ മോഡലുകളൊന്നും കണ്ടെത്തിയില്ല.',
    chatGptStatus: {
      disconnected: 'ഓൺലൈൻ ചോദ്യങ്ങൾക്ക് ChatGPT കണക്ട് ചെയ്യുക.',
      connecting: 'ChatGPT-യുമായി ബന്ധിപ്പിക്കുന്നു…',
      ready: 'ChatGPT ബന്ധിപ്പിച്ചിരിക്കുന്നു',
      permissionDenied: 'ChatGPT അനുമതി നൽകിയില്ല. വീണ്ടും ശ്രമിക്കുക.',
      limited: 'ChatGPT ഉപയോഗ പരിധി എത്തി. അല്പം കഴിഞ്ഞ് ശ്രമിക്കുക.',
      unavailable: 'ഈ ബിൽഡിൽ ChatGPT സൈൻ-ഇൻ ലഭ്യമല്ല.',
    },
    cropTitle: 'ഈ ഫോട്ടോ അയയ്ക്കട്ടെ?',
    cropBody: 'ഈ ഒരു ക്രോപ്പ് ചെയ്ത ഫോട്ടോയും നിങ്ങളുടെ ചോദ്യവും മാത്രമാണ് ഒരിക്കൽ അയയ്ക്കുക. വീഡിയോ അയയ്ക്കില്ല.',
    cropQuestionLabel: 'നിങ്ങളുടെ ചോദ്യം',
    cropApprove: 'അയയ്ക്കുക',
    cropDecline: 'വേണ്ട',
    analysingTitle: 'പാനൽ പരിശോധിക്കുന്നു…',
    analysingBody: 'നിങ്ങളുടെ ചോദ്യവും പാനലും വായിക്കുന്നു. അല്പം കാത്തിരിക്കുക.',
    goalTitle: 'ലക്ഷ്യം പരിശോധിക്കുക',
    goalSubtitle: 'ആവശ്യമെങ്കിൽ ലക്ഷ്യം തിരുത്തി തുടരുക.',
    goalInputLabel: 'തിരഞ്ഞെടുക്കേണ്ട പ്രോഗ്രാം',
    goalAccept: 'വഴികാട്ടി തുടങ്ങുക',
    goalEditHint: 'W1 പാനലിൽ Quick Wash തിരഞ്ഞെടുക്കുന്നതിനാണ് പിന്തുണയുള്ളത്.',
    guideTitle: 'വഴികാട്ടി',
    readingLabel: {
      other: 'ഇപ്പോൾ: കോട്ടൺ (Cotton)',
      quick_wash: 'ഇപ്പോൾ: ക്വിക്ക് വാഷ് (Quick Wash)',
      unknown: 'ലൈറ്റുകൾ വ്യക്തമല്ല — വീണ്ടും എടുക്കുക',
    },
    programHighlightTag: 'Program അമർത്തുക',
    recheckButton: 'വീണ്ടും പരിശോധിക്കുക',
    retakeButton: 'ഫോട്ടോ മാറ്റുക',
    confirmButton: 'ഉറപ്പിക്കുക',
    stopButton: 'നിർത്തുക',
    saveTitle: 'രീതി സേവ് ചെയ്യുക',
    saveTransitionLabel: 'മാറ്റം',
    saveStepLabel: 'പരിശോധിച്ച ഘട്ടം',
    saveNameLabel: 'പേര് നൽകുക (1–60 അക്ഷരങ്ങൾ)',
    saveNamePlaceholder: 'ഉദാ: ഞായറാഴ്ച അലക്ക്',
    saveNameRequired: 'തുടരാൻ ഒരു പേര് നൽകുക (പരമാവധി 60 അക്ഷരങ്ങൾ).',
    saveTipLabel: 'ചെറിയ കുറിപ്പ് (ഐച്ഛികം, പരമാവധി 160 അക്ഷരങ്ങൾ)',
    saveTipPlaceholder: 'ഉദാ: നീല ബക്കറ്റിലെ വസ്ത്രങ്ങൾക്ക്',
    saveButton: 'സേവ് ചെയ്യുക',
    publishButton: 'പങ്കിടുക',
    cancelButton: 'റദ്ദാക്കുക',
    doneSavedTitle: 'സേവ് ചെയ്തു!',
    doneSavedBody: 'ഇനി ഓഫ്‌ലൈനിലും ഇത് എപ്പോൾ വേണമെങ്കിലും തുറക്കാം.',
    doneNoTeachTitle: 'പൂർത്തിയായി',
    doneNoTeachBody: 'വാഷിംഗ് മെഷീൻ ഇതിനകം തന്നെ Quick Wash-ലാണ്. പുതിയ സേവ് ആവശ്യമില്ല.',
    newScanButton: 'പുതിയ സ്കാൻ',
    openRoutinesButton: 'സേവ് ചെയ്തവ കാണുക',
    accessTitle: 'സേവ് ചെയ്ത രീതികൾ',
    accessSubtitle: 'ഓഫ്‌ലൈനിൽ തുറക്കാവുന്ന നിങ്ങളുടെ പ്രാദേശിക രീതികൾ',
    signInTitle: 'വഴി (VAZHI) സൈൻ-ഇൻ',
    signInBody: 'ഓൺലൈൻ ചോദ്യങ്ങൾ ചോദിക്കാനും നിങ്ങളുടെ രീതികൾ സേവ് ചെയ്യാനും സൈൻ-ഇൻ ചെയ്യുക.',
    emailLabel: 'ഇമെയിൽ',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'പാസ്‌വേഡ്',
    passwordPlaceholder: 'പാസ്‌വേഡ് നൽകുക',
    signInButton: 'സൈൻ-ഇൻ',
    signOutButton: 'സൈൻ-ഔട്ട്',
    localRoutinesHeading: 'ഈ ഫോണിൽ സേവ് ചെയ്തവ',
    emptyRoutinesTitle: 'സേവ് ചെയ്ത രീതികളൊന്നുമില്ല',
    emptyRoutinesBody: 'സ്കാനർ തുറന്ന് ഒരു പ്രോഗ്രാം ക്രമീകരിച്ച ശേഷം ഇവിടെ സേവ് ചെയ്യാം.',
    openRoutineButton: 'സ്കാനറിൽ തുറക്കുക',
    downloadButton: 'ഡൗൺലോഡ്',
    downloadingLabel: 'ഡൗൺലോഡ് ചെയ്യുന്നു…',
    retryButton: 'വീണ്ടും ശ്രമിക്കുക',
    readyBadge: 'ഓഫ്‌ലൈനിൽ തയ്യാർ',
    offlineReadyNote: 'ഇന്റർനെറ്റ് ഇല്ലാതെയും ഉപയോഗിക്കാം',
    guestHiddenNotice: 'ഗസ്റ്റ് മോഡ് ഈ ബിൽഡിൽ ലഭ്യമല്ല.',
    guestEndedTitle: 'ഗസ്റ്റ് സന്ദർശനം അവസാനിച്ചു',
    guestEndedBody: 'ഈ ലിങ്ക് കാലാവധി കഴിഞ്ഞതോ റദ്ദാക്കിയതോ ആണ്. കാണിക്കാനൊന്നുമില്ല.',
    guestOfflineTitle: 'ഇപ്പോൾ ഓഫ്‌ലൈനാണ്',
    guestOfflineBody: 'ഗസ്റ്റ് ഗൈഡ് പരിശോധിക്കാൻ ഇന്റർനെറ്റ് ആവശ്യമാണ്.',
    guestAllowedTitle: 'അംഗീകൃത ഗൈഡ്',
    guestExitButton: 'പുറത്തുകടക്കുക',
    guestRefreshButton: 'പുതുക്കുക',
    busyLabel: 'തയ്യാറാക്കുന്നു…',
  },
  en: {
    appName: 'VAZHI',
    simulatedBadge: 'Simulated appliance',
    modelFallback: 'W1',
    scannerTitle: 'Scanner',
    routinesButton: 'Routines',
    torchOn: 'Torch On',
    torchOff: 'Torch Off',
    galleryButton: 'Gallery',
    cameraLoading: 'Starting camera…',
    cameraDeniedTitle: 'Camera permission needed',
    cameraDeniedBody: 'Allow camera access to scan the panel, or choose a panel photo from your gallery.',
    cameraUnavailableTitle: 'Camera unavailable',
    cameraUnavailableBody: 'The live camera is not available here. Choose a panel photo from your gallery to continue.',
    frameHint: 'Keep all four corner marks clearly inside the frame',
    questionPlaceholder: 'Ask in Malayalam or English (e.g. How to select Quick Wash?)',
    questionLabel: 'Your question (Malayalam / English)',
    voiceDisabledBadge: 'Voice off · Type only',
    askButton: 'Send',
    chatGptTitle: 'ChatGPT Connection',
    chatGptConnect: 'Connect ChatGPT',
    chatGptDisconnect: 'Disconnect',
    chatGptReconnect: 'Reconnect ChatGPT',
    chatGptModelLabel: 'Select model',
    chatGptNoModels: 'No compatible models found.',
    chatGptStatus: {
      disconnected: 'Connect ChatGPT to ask online panel questions.',
      connecting: 'Connecting to ChatGPT…',
      ready: 'ChatGPT connected',
      permissionDenied: 'ChatGPT permission was declined. Try connecting again.',
      limited: 'ChatGPT usage limit reached. Please try again later.',
      unavailable: 'ChatGPT sign-in is unavailable in this build.',
    },
    cropTitle: 'Upload this cropped photo?',
    cropBody: 'Only this single cropped photo and your typed question are uploaded once. No video is sent.',
    cropQuestionLabel: 'Question to send',
    cropApprove: 'Upload & Ask',
    cropDecline: 'Cancel',
    analysingTitle: 'Analysing panel…',
    analysingBody: 'Reading your question and the captured panel photo.',
    goalTitle: 'Review detected goal',
    goalSubtitle: 'Confirm or edit the goal before guidance starts.',
    goalInputLabel: 'Target program',
    goalAccept: 'Start guidance',
    goalEditHint: 'This W1 panel supports Quick Wash guidance.',
    guideTitle: 'Guidance',
    readingLabel: {
      other: 'Current: Cotton',
      quick_wash: 'Current: Quick Wash',
      unknown: 'Indicators unclear — retake photo',
    },
    programHighlightTag: 'Press Program',
    recheckButton: 'Recheck',
    retakeButton: 'Retake',
    confirmButton: 'Confirm',
    stopButton: 'Stop',
    saveTitle: 'Save routine',
    saveTransitionLabel: 'Verified change',
    saveStepLabel: 'Reviewed step',
    saveNameLabel: 'Routine title (1–60 characters)',
    saveNamePlaceholder: 'e.g. Sunday wash',
    saveNameRequired: 'Enter a title between 1 and 60 characters.',
    saveTipLabel: 'Optional tip (up to 160 characters)',
    saveTipPlaceholder: 'e.g. Blue basket',
    saveButton: 'Save routine',
    publishButton: 'Publish',
    cancelButton: 'Cancel',
    doneSavedTitle: 'Routine saved',
    doneSavedBody: 'You can reopen this routine anytime in Scanner, even offline.',
    doneNoTeachTitle: 'Done',
    doneNoTeachBody: 'The washer is already on Quick Wash. No new routine needed.',
    newScanButton: 'New Scan',
    openRoutinesButton: 'Open Routines',
    accessTitle: 'Routines',
    accessSubtitle: 'Your local routines saved on this device',
    signInTitle: 'Sign in to VAZHI',
    signInBody: 'Sign in to ask online panel questions and store your routines on this device.',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter password',
    signInButton: 'Sign in',
    signOutButton: 'Sign out',
    localRoutinesHeading: 'Saved on this phone',
    emptyRoutinesTitle: 'No saved routines yet',
    emptyRoutinesBody: 'Complete a guided change in Scanner to save a routine for offline use.',
    openRoutineButton: 'Open in Scanner',
    downloadButton: 'Download',
    downloadingLabel: 'Downloading…',
    retryButton: 'Retry',
    readyBadge: 'Ready offline',
    offlineReadyNote: 'Works without internet',
    guestHiddenNotice: 'Guest Mode is hidden in this build.',
    guestEndedTitle: 'Guest access ended',
    guestEndedBody: 'This invite has expired or been revoked. Content has been cleared.',
    guestOfflineTitle: 'You are offline',
    guestOfflineBody: 'Connect to the internet to verify guest access.',
    guestAllowedTitle: 'Approved guest guide',
    guestExitButton: 'Exit guest mode',
    guestRefreshButton: 'Refresh',
    busyLabel: 'Working…',
  },
};

const MESSAGES: Record<Locale, Record<string, string>> = {
  'ml-IN': {
    choose_quick: 'Quick Wash തിരഞ്ഞെടുക്കാൻ ഹൈലൈറ്റ് ചെയ്ത Program ബട്ടൺ അമർത്തുക, തുടർന്ന് വീണ്ടും പരിശോധിക്കുക.',
    retake: 'ഇൻഡിക്കേറ്റർ ലൈറ്റുകൾ വ്യക്തമായി വായിക്കാനായില്ല. കൈയോ മറയോ മാറ്റി നാല് മൂല അടയാളങ്ങളും കാണത്തക്കവിധം വീണ്ടും എടുക്കുക.',
    confirm_selection: 'Quick Wash ലൈറ്റ് തെളിഞ്ഞിരിക്കുന്നു! പൂർത്തിയാക്കാൻ "ഉറപ്പിക്കുക" അമർത്തുക.',
    unsupported: 'ഈ W1 പാനലിൽ Quick Wash തിരഞ്ഞെടുക്കുന്നതിന് മാത്രമാണ് ഇപ്പോൾ പിന്തുണയുള്ളത്.',
    PROFILE_UNAVAILABLE: 'W1 പാനൽ പ്രൊഫൈൽ ലോഡ് ചെയ്യാനായില്ല.',
    CAPTURE_FAILED: 'ഫോട്ടോ എടുക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക അല്ലെങ്കിൽ ഗാലറി ഉപയോഗിക്കുക.',
    INVALID_AI_OUTPUT: 'AI-യിൽ നിന്ന് വ്യക്തമായ മറുപടി ലഭിച്ചില്ല. വീണ്ടും ശ്രമിക്കുക.',
    INVALID_AI_INPUT: 'ചോദ്യം അല്ലെങ്കിൽ ഫോട്ടോ സാധുവല്ല. ദയവായി വീണ്ടും ശ്രമിക്കുക.',
    INVALID_IMAGE: 'ഈ ചിത്രം വായിക്കാനായില്ല. മറ്റൊരു പാനൽ ഫോട്ടോ തിരഞ്ഞെടുക്കുക.',
    IMAGE_READ_FAILED: 'ക്രോപ്പ് ചെയ്ത ഫോട്ടോ വായിക്കാനായില്ല. വീണ്ടും എടുക്കുക.',
    INVALID_MODEL_RESPONSE: 'മോഡൽ മറുപടി പൂർണമല്ല. വീണ്ടും ശ്രമിക്കുക.',
    AI_STREAM_ERROR: 'മറുപടി ലഭിക്കുന്നതിൽ തടസ്സം നേരിട്ടു. വീണ്ടും ശ്രമിക്കുക.',
    AI_STREAM_INCOMPLETE: 'മറുപടി പാതിവഴിയിൽ മുറിഞ്ഞു. വീണ്ടും ശ്രമിക്കുക.',
    MODEL_REQUIRED: 'ചോദിക്കുന്നതിന് മുമ്പ് ഒരു ChatGPT മോഡൽ തിരഞ്ഞെടുക്കുക.',
    AUTH_REQUIRED: 'തുടരാൻ വീണ്ടും സൈൻ-ഇൻ ചെയ്യുക.',
    CHATGPT_RECONNECT_REQUIRED: 'ChatGPT സെഷൻ അവസാനിച്ചു. വീണ്ടും കണക്ട് ചെയ്യുക.',
    SCOPE_REQUIRED: 'ChatGPT അനുമതി അപൂർണ്ണമാണ്. വീണ്ടും കണക്ട് ചെയ്യുക.',
    USAGE_LIMIT: 'ChatGPT ഉപയോഗ പരിധി എത്തി. അല്പം കഴിഞ്ഞ് ശ്രമിക്കുക.',
    RATE_LIMITED: 'വളരെ വേഗത്തിൽ അഭ്യർത്ഥനകൾ അയച്ചു. കുറച്ച് നിമിഷം കഴിഞ്ഞ് ശ്രമിക്കുക.',
    PLAN_ACCESS_DENIED: 'ഈ ChatGPT പ്ലാനിൽ ഈ സൗകര്യം ലഭ്യമല്ല.',
    ACCESS_DENIED: 'ഈ പ്രവർത്തനത്തിന് അനുമതിയില്ല.',
    CHATGPT_AUTH_UNAVAILABLE: 'ChatGPT സൈൻ-ഇൻ ഇപ്പോൾ ലഭ്യമല്ല.',
    CHATGPT_CONSENT_DECLINED: 'ChatGPT കണക്ഷൻ റദ്ദാക്കി.',
    CHATGPT_PLAN_USAGE_NOT_AUTHORIZED: 'ChatGPT പ്ലാൻ ഉപയോഗ അനുമതി നൽകിയിട്ടില്ല.',
    CHATGPT_CODE_EXCHANGE_FAILED: 'ChatGPT സൈൻ-ഇൻ പൂർത്തിയാക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.',
    CHATGPT_CONFIGURATION: 'ChatGPT ക്രമീകരണം പൂർണമല്ല.',
    CHATGPT_INVALID_CALLBACK: 'സൈൻ-ഇൻ മറുപടി സാധുവല്ല. വീണ്ടും ശ്രമിക്കുക.',
    CHATGPT_INVALID_ID_TOKEN: 'സൈൻ-ഇൻ ടോക്കൺ പരിശോധിക്കാനായില്ല.',
    CHATGPT_INVALID_TOKEN_RESPONSE: 'ടോക്കൺ ലഭിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.',
    CHATGPT_NATIVE_BUILD_REQUIRED: 'ChatGPT സൈൻ-ഇൻ പ്രവർത്തിക്കാൻ Android നേറ്റീവ് ബിൽഡ് ആവശ്യമാണ്.',
    CHATGPT_REVOCATION_UNCONFIRMED: 'ലോക്കൽ ലോഗൗട്ട് പൂർത്തിയായി, പക്ഷേ സെർവർ സ്ഥിരീകരണം ലഭിച്ചില്ല.',
    NOT_READY: 'സേവ് ചെയ്ത രീതികൾ ഇപ്പോൾ തുറക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.',
    NO_TRANSITION: 'Cotton-ൽ നിന്ന് Quick Wash-ലേക്ക് മാറ്റം സ്ഥിരീകരിച്ച ശേഷം മാത്രം സേവ് ചെയ്യാം.',
    STALE_FRAME: 'സേവ് ചെയ്യുന്നതിന് മുമ്പ് പുതിയ ഫോട്ടോ എടുത്ത് പരിശോധിക്കുക.',
    REVIEW_REQUIRED: 'സേവ് ചെയ്യുന്നതിന് മുമ്പ് Quick Wash ഉറപ്പിക്കുക.',
    INVALID_INPUT: 'പേര് 1 മുതൽ 60 അക്ഷരങ്ങൾക്കുള്ളിലും കുറിപ്പ് 160 അക്ഷരങ്ങൾക്കുള്ളിലും ആയിരിക്കണം.',
    SAVE_FAILED: 'ഈ ഫോണിൽ സേവ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക.',
    FAMILY_LIST_FAILED: 'കുടുംബം പങ്കിട്ട രീതികൾ ലഭ്യമായില്ല. ഈ ഫോണിൽ സേവ് ചെയ്തവ ഇപ്പോഴും തുറക്കാം.',
    FAMILY_DOWNLOAD_FAILED: 'രീതി ഡൗൺലോഡ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക.',
    FAMILY_PUBLISH_FAILED: 'രീതി പങ്കിടാനായില്ല. ഈ ഫോണിൽ സേവ് ചെയ്ത പകർപ്പ് ഇപ്പോഴും ലഭ്യമാണ്.',
    SIGN_OUT_FAILED: 'സൈൻ-ഔട്ട് പൂർത്തിയാക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.',
    OFFLINE: 'ഇന്റർനെറ്റ് കണക്ഷൻ ഇല്ല. ഓൺലൈൻ ചോദ്യങ്ങൾക്ക് ഇന്റർനെറ്റ് ആവശ്യമാണ്.',
    TIMEOUT: 'സമയം കഴിഞ്ഞു. ഇന്റർനെറ്റ് പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
    UNAVAILABLE: 'സേവനം ഇപ്പോൾ ലഭ്യമല്ല. അല്പം കഴിഞ്ഞ് ശ്രമിക്കുക.',
  },
  en: {
    choose_quick: 'Press the highlighted Program button to switch to Quick Wash, then tap Recheck.',
    retake: 'Could not read the indicator lamps clearly. Uncover the lamps, keep all four corner marks visible, and retake.',
    confirm_selection: 'Quick Wash is lit! Tap Confirm to finish.',
    unsupported: 'This W1 panel currently supports selecting Quick Wash.',
    PROFILE_UNAVAILABLE: 'The W1 panel profile is not loaded yet.',
    CAPTURE_FAILED: 'Could not capture a photo. Try again or pick from gallery.',
    INVALID_AI_OUTPUT: 'Received an unclear response. Please try again.',
    INVALID_AI_INPUT: 'Check your question and photo, then try again.',
    INVALID_IMAGE: 'Could not decode that photo. Choose another clear panel image.',
    IMAGE_READ_FAILED: 'Could not read the cropped photo. Please retake.',
    INVALID_MODEL_RESPONSE: 'Model response was incomplete. Please try again.',
    AI_STREAM_ERROR: 'Connection dropped while reading the response. Try again.',
    AI_STREAM_INCOMPLETE: 'Response ended early. Please try again.',
    MODEL_REQUIRED: 'Select a ChatGPT model before sending your question.',
    AUTH_REQUIRED: 'Please sign in again to continue.',
    CHATGPT_RECONNECT_REQUIRED: 'Your ChatGPT session expired. Please reconnect.',
    SCOPE_REQUIRED: 'ChatGPT permissions are incomplete. Please reconnect.',
    USAGE_LIMIT: 'ChatGPT usage limit reached. Please try again later.',
    RATE_LIMITED: 'Too many requests. Wait a moment and try again.',
    PLAN_ACCESS_DENIED: 'This ChatGPT plan does not allow this request.',
    ACCESS_DENIED: 'Access denied for this action.',
    CHATGPT_AUTH_UNAVAILABLE: 'ChatGPT sign-in is currently unavailable.',
    CHATGPT_CONSENT_DECLINED: 'ChatGPT sign-in was cancelled.',
    CHATGPT_PLAN_USAGE_NOT_AUTHORIZED: 'ChatGPT plan usage was not authorized.',
    CHATGPT_CODE_EXCHANGE_FAILED: 'Could not complete ChatGPT sign-in. Try again.',
    CHATGPT_CONFIGURATION: 'ChatGPT configuration is incomplete.',
    CHATGPT_INVALID_CALLBACK: 'Invalid sign-in callback. Please try again.',
    CHATGPT_INVALID_ID_TOKEN: 'Could not verify the sign-in token.',
    CHATGPT_INVALID_TOKEN_RESPONSE: 'Could not retrieve an access token. Try again.',
    CHATGPT_NATIVE_BUILD_REQUIRED: 'A native Android build is required for ChatGPT sign-in.',
    CHATGPT_REVOCATION_UNCONFIRMED: 'Disconnected locally, though remote revocation could not be confirmed.',
    NOT_READY: 'Saved routines are not ready yet. Please try again.',
    NO_TRANSITION: 'Confirm a change from Cotton to Quick Wash before saving.',
    STALE_FRAME: 'Take a fresh check before saving this routine.',
    REVIEW_REQUIRED: 'Confirm Quick Wash before saving.',
    INVALID_INPUT: 'Title must be 1–60 characters and tip at most 160 characters.',
    SAVE_FAILED: 'Could not save locally on this device. Please try again.',
    FAMILY_LIST_FAILED: 'Could not load shared routines. Routines saved on this phone are still available.',
    FAMILY_DOWNLOAD_FAILED: 'Could not download this routine. Please try again.',
    FAMILY_PUBLISH_FAILED: 'Could not share this routine. The copy saved on this phone is still available.',
    SIGN_OUT_FAILED: 'Could not finish signing out. Please try again.',
    OFFLINE: 'You appear to be offline. Online questions require an internet connection.',
    TIMEOUT: 'Request timed out. Check your connection and try again.',
    UNAVAILABLE: 'Service is temporarily unavailable. Please try again.',
  },
};

export function getMessage(locale: Locale, key: string): string {
  return MESSAGES[locale][key] ?? MESSAGES.en[key] ?? key;
}

export function getReadingDisplay(locale: Locale, reading: Reading): string {
  if (locale === 'ml-IN') {
    if (reading === 'other') return 'കോട്ടൺ (Cotton)';
    if (reading === 'quick_wash') return 'ക്വിക്ക് വാഷ് (Quick Wash)';
    return 'വ്യക്തമല്ല';
  }
  if (reading === 'other') return 'Cotton';
  if (reading === 'quick_wash') return 'Quick Wash';
  return 'Unknown';
}
