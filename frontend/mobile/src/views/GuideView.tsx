import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type { GuideViewProps, PlanUsage } from '../contracts/views';
import { COPY, getReadingDisplay } from './copy';
import {
  IconAlert,
  IconBookmark,
  IconCamera,
  IconCheck,
  IconGallery,
  IconMicOff,
  IconTorch,
} from './icons';

function charCount(value: string): number {
  return Array.from(value.trim()).length;
}

function planStatusColor(usage: PlanUsage): { bg: string; border: string; text: string } {
  switch (usage) {
    case 'ready':
      return { bg: '#064E3B', border: '#10B981', text: '#A7F3D0' };
    case 'connecting':
      return { bg: '#1E3A5F', border: '#38BDF8', text: '#BAE6FD' };
    case 'permissionDenied':
    case 'limited':
      return { bg: '#451A03', border: '#F59E0B', text: '#FDE68A' };
    case 'unavailable':
      return { bg: '#334155', border: '#64748B', text: '#CBD5E1' };
    default:
      return { bg: '#1E293B', border: '#475569', text: '#E2E8F0' };
  }
}

export function GuideView({ state, cameraPreview, actions }: GuideViewProps) {
  const t = COPY[state.locale] ?? COPY.en;
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isLandscape = winWidth > winHeight;

  const [draftTitle, setDraftTitle] = useState(state.review?.title ?? '');
  const [draftTip, setDraftTip] = useState(state.review?.tip ?? '');
  const [focusedField, setFocusedField] = useState<'question' | 'goal' | 'title' | 'tip' | null>(null);

  useEffect(() => {
    if (state.phase === 'reviewSave' && state.review) {
      setDraftTitle(state.review.title);
      setDraftTip(state.review.tip ?? '');
    }
  }, [state.phase, state.review?.savedId]);

  const titleLen = charCount(draftTitle);
  const tipLen = charCount(draftTip);
  const titleValid = titleLen >= 1 && titleLen <= 60;
  const tipValid = tipLen <= 160;
  const canSubmitSave =
    state.phase === 'reviewSave' &&
    !state.busy &&
    !state.review?.savedId &&
    titleValid &&
    tipValid;

  const showStill = Boolean(state.imageUri) && state.phase !== 'done';
  const showRing =
    state.phase === 'guide' &&
    Boolean(state.imageUri) &&
    state.targetRect !== null &&
    state.reading !== 'unknown';

  const handleViewportLayout = (w: number, h: number) => {
    if (w > 0 && h > 0) {
      actions.layout(w, h);
    }
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <View style={styles.modelPill}>
          <Text style={styles.modelPillText}>{state.modelLabel ?? t.modelFallback}</Text>
        </View>
        <View style={styles.simBadge} accessible accessibilityLabel={t.simulatedBadge}>
          <Text style={styles.simBadgeText}>{t.simulatedBadge}</Text>
        </View>
      </View>

      <View style={styles.headerActions}>
        {state.phase === 'scanner' && state.torchEnabled !== null && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={state.torchEnabled ? t.torchOn : t.torchOff}
            accessibilityState={{ selected: state.torchEnabled }}
            onPress={() => actions.toggleTorch()}
            style={({ pressed }) => [
              styles.iconButton,
              state.torchEnabled && styles.iconButtonActive,
              pressed && styles.pressed,
            ]}
          >
            <IconTorch size={20} color={state.torchEnabled ? '#0F172A' : '#F8FAFC'} />
          </Pressable>
        )}

        {state.phase === 'scanner' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.galleryButton}
            disabled={state.busy}
            onPress={() => {
              void actions.pickImage();
            }}
            style={({ pressed }) => [
              styles.iconButton,
              state.busy && styles.disabledButton,
              pressed && styles.pressed,
            ]}
          >
            <IconGallery size={20} color="#F8FAFC" />
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.routinesButton}
          disabled={state.busy}
          onPress={() => {
            void actions.openRoutines();
          }}
          style={({ pressed }) => [
            styles.routinesButton,
            state.busy && styles.disabledButton,
            pressed && styles.pressed,
          ]}
        >
          <IconBookmark size={18} color="#F8FAFC" />
          <Text style={styles.routinesButtonText}>{t.routinesButton}</Text>
        </Pressable>
      </View>
    </View>
  );

  const renderErrorBanner = () => {
    if (!state.error) return null;
    return (
      <View style={styles.errorBanner} accessibilityRole="alert">
        <IconAlert size={20} color="#FCA5A5" />
        <Text style={styles.errorBannerText}>{state.error}</Text>
      </View>
    );
  };

  const renderChatGptBar = () => {
    if (state.phase !== 'scanner' || !state.planUsage) return null;
    const tone = planStatusColor(state.planUsage);
    const models = state.chatGPTModels ?? [];

    return (
      <View style={[styles.planCard, { backgroundColor: tone.bg, borderColor: tone.border }]}>
        <View style={styles.planHeaderRow}>
          <View style={styles.planTitleWrap}>
            <Text style={[styles.planTitle, { color: tone.text }]}>{t.chatGptTitle}</Text>
            <Text style={styles.planStatusText}>{t.chatGptStatus[state.planUsage]}</Text>
          </View>

          {state.planUsage === 'connecting' && (
            <ActivityIndicator size="small" color={tone.text} />
          )}

          {(state.planUsage === 'disconnected' || state.planUsage === 'permissionDenied') &&
            actions.connectChatGPT && (
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => {
                  void actions.connectChatGPT?.();
                }}
                style={({ pressed }) => [
                  styles.planActionPrimary,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.planActionPrimaryText}>
                  {state.planUsage === 'permissionDenied'
                    ? t.chatGptReconnect
                    : t.chatGptConnect}
                </Text>
              </Pressable>
            )}

          {(state.planUsage === 'ready' || state.planUsage === 'limited') &&
            actions.disconnectChatGPT && (
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => {
                  void actions.disconnectChatGPT?.();
                }}
                style={({ pressed }) => [
                  styles.planActionSecondary,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.planActionSecondaryText}>{t.chatGptDisconnect}</Text>
              </Pressable>
            )}
        </View>

        {state.planError ? (
          <Text style={styles.planErrorText} accessibilityRole="alert">
            {state.planError}
          </Text>
        ) : null}

        {state.planUsage === 'ready' && (
          <View style={styles.modelSection}>
            <Text style={styles.modelSectionLabel}>{t.chatGptModelLabel}</Text>
            {models.length === 0 ? (
              <Text style={styles.modelEmptyText}>{t.chatGptNoModels}</Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.modelChipRow}
              >
                {models.map((model) => {
                  const selected = state.selectedChatGPTModel === model.slug;
                  return (
                    <Pressable
                      key={model.slug}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      disabled={state.busy}
                      onPress={() => actions.selectChatGPTModel?.(model.slug)}
                      style={({ pressed }) => [
                        styles.modelChip,
                        selected && styles.modelChipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.modelChipText,
                          selected && styles.modelChipTextSelected,
                        ]}
                      >
                        {model.displayName}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderViewport = () => {
    if (state.phase === 'done') return null;

    return (
      <View style={[styles.viewportOuter, isLandscape && styles.viewportOuterLandscape]}>
        {/* Zero-padding container so Image resizeMode="contain" and targetRect share exact coordinates */}
        <View
          style={styles.viewportInner}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            handleViewportLayout(width, height);
          }}
        >
          {showStill && state.imageUri ? (
            <Image
              source={{ uri: state.imageUri }}
              resizeMode="contain"
              style={styles.stillImage}
              accessibilityLabel={t.scannerTitle}
            />
          ) : state.cameraStatus === 'ready' && cameraPreview ? (
            <View style={styles.cameraSlot}>
              {cameraPreview}
              {/* Framing corner brackets for live camera alignment */}
              <View pointerEvents="none" style={styles.framingOverlay}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
                <View style={styles.frameHintPill}>
                  <Text style={styles.frameHintText}>{t.frameHint}</Text>
                </View>
              </View>
            </View>
          ) : state.cameraStatus === 'loading' ? (
            <View style={styles.cameraFallback}>
              <ActivityIndicator size="large" color="#34D399" />
              <Text style={styles.cameraFallbackTitle}>{t.cameraLoading}</Text>
            </View>
          ) : (
            <View style={styles.cameraFallback}>
              <IconCamera size={34} color="#94A3B8" />
              <Text style={styles.cameraFallbackTitle}>
                {state.cameraStatus === 'permissionDenied'
                  ? t.cameraDeniedTitle
                  : t.cameraUnavailableTitle}
              </Text>
              <Text style={styles.cameraFallbackBody}>
                {state.cameraStatus === 'permissionDenied'
                  ? t.cameraDeniedBody
                  : t.cameraUnavailableBody}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => {
                  void actions.pickImage();
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <IconGallery size={20} color="#06281E" />
                <Text style={styles.primaryButtonText}>{t.galleryButton}</Text>
              </Pressable>
            </View>
          )}

          {/* Highlight ring aligned precisely to the mapped targetRect */}
          {showRing && state.targetRect && (
            <View
              pointerEvents="none"
              style={[
                styles.targetRing,
                {
                  left: state.targetRect[0],
                  top: state.targetRect[1],
                  width: state.targetRect[2],
                  height: state.targetRect[3],
                },
              ]}
              accessible
              accessibilityLabel={t.programHighlightTag}
            >
              <View style={styles.targetRingInner} />
              <View style={styles.targetTag}>
                <Text style={styles.targetTagText}>{t.programHighlightTag}</Text>
              </View>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderPhaseSheet = () => {
    switch (state.phase) {
      case 'scanner':
        return (
          <View style={styles.sheet}>
            <Text style={styles.inputLabel}>{t.questionLabel}</Text>
            <TextInput
              value={state.questionText}
              onChangeText={(text) => actions.editQuestion(text)}
              placeholder={t.questionPlaceholder}
              placeholderTextColor="#94A3B8"
              multiline
              maxLength={240}
              editable={!state.busy}
              onFocus={() => setFocusedField('question')}
              onBlur={() => setFocusedField((prev) => (prev === 'question' ? null : prev))}
              style={[styles.questionInput, focusedField === 'question' && styles.inputFocused]}
              accessibilityLabel={t.questionLabel}
            />
            <View style={styles.scannerBottomRow}>
              {!state.features.speech && (
                <View
                  style={styles.voiceDisabledPill}
                  accessible
                  accessibilityState={{ disabled: true }}
                  accessibilityLabel={t.voiceDisabledBadge}
                >
                  <IconMicOff size={16} color="#94A3B8" />
                  <Text style={styles.voiceDisabledText}>{t.voiceDisabledBadge}</Text>
                </View>
              )}

              <Pressable
                accessibilityRole="button"
                disabled={!state.canAsk || state.busy}
                onPress={() => {
                  void actions.ask();
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.askButton,
                  (!state.canAsk || state.busy) && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                {state.busy ? (
                  <ActivityIndicator size="small" color="#06281E" />
                ) : (
                  <Text style={styles.primaryButtonText}>{t.askButton}</Text>
                )}
              </Pressable>
            </View>
          </View>
        );

      case 'reviewCrop':
        return (
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{t.cropTitle}</Text>
            <Text style={styles.sheetBody}>{t.cropBody}</Text>
            {state.questionText.trim().length > 0 && (
              <View style={styles.quoteBox}>
                <Text style={styles.quoteLabel}>{t.cropQuestionLabel}</Text>
                <Text style={styles.quoteText}>{state.questionText}</Text>
              </View>
            )}
            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => {
                  void actions.consent(false);
                }}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flexButton,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t.cropDecline}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => {
                  void actions.consent(true);
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.flexButton,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>{t.cropApprove}</Text>
              </Pressable>
            </View>
          </View>
        );

      case 'analysing':
        return (
          <View style={styles.sheet}>
            <View style={styles.analysingRow}>
              <ActivityIndicator size="large" color="#34D399" />
              <View style={styles.analysingTextWrap}>
                <Text style={styles.sheetTitle}>{t.analysingTitle}</Text>
                <Text style={styles.sheetBody}>{t.analysingBody}</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => actions.stop()}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryButtonText}>{t.stopButton}</Text>
            </Pressable>
          </View>
        );

      case 'reviewGoal':
        return (
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{t.goalTitle}</Text>
            <Text style={styles.sheetBody}>{t.goalSubtitle}</Text>

            <Text style={styles.inputLabel}>{t.goalInputLabel}</Text>
            <TextInput
              value={state.interpretedGoal ?? ''}
              onChangeText={(text) => actions.editGoal(text)}
              editable={!state.busy}
              returnKeyType="done"
              onFocus={() => setFocusedField('goal')}
              onBlur={() => setFocusedField((prev) => (prev === 'goal' ? null : prev))}
              style={[styles.textField, focusedField === 'goal' && styles.inputFocused]}
              accessibilityLabel={t.goalInputLabel}
            />
            {!state.canAccept && (
              <Text style={styles.helperWarnText}>{t.goalEditHint}</Text>
            )}

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => actions.retake()}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flexButton,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t.retakeButton}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!state.canAccept || state.busy}
                onPress={() => {
                  void actions.acceptGoal();
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.flexButton,
                  (!state.canAccept || state.busy) && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>{t.goalAccept}</Text>
              </Pressable>
            </View>
          </View>
        );

      case 'guide': {
        const reading = state.reading ?? 'unknown';
        const readingTone =
          reading === 'quick_wash'
            ? styles.readingGood
            : reading === 'other'
              ? styles.readingAction
              : styles.readingUnknown;

        return (
          <View style={styles.sheet}>
            <View style={styles.guideStatusRow}>
              <View style={[styles.readingBadge, readingTone]}>
                <Text style={styles.readingBadgeText}>{t.readingLabel[reading]}</Text>
              </View>
              {state.busy && <ActivityIndicator size="small" color="#34D399" />}
            </View>

            <Text style={styles.instructionText}>
              {state.instruction || t.readingLabel[reading]}
            </Text>

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => {
                  void actions.recheck();
                }}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flexButton,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t.recheckButton}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => actions.retake()}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flexButton,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t.retakeButton}</Text>
              </Pressable>
            </View>

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => actions.stop()}
                style={({ pressed }) => [
                  styles.ghostButton,
                  styles.flexButton,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.ghostButtonText}>{t.stopButton}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={!state.canConfirm || state.busy}
                onPress={() => actions.confirm()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.flexButton,
                  (!state.canConfirm || state.busy) && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <IconCheck size={18} color="#06281E" />
                <Text style={styles.primaryButtonText}>{t.confirmButton}</Text>
              </Pressable>
            </View>
          </View>
        );
      }

      case 'reviewSave': {
        const review = state.review;
        return (
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{t.saveTitle}</Text>

            {review && (
              <View style={styles.transitionCard}>
                <Text style={styles.transitionLabel}>{t.saveTransitionLabel}</Text>
                <Text style={styles.transitionValue}>
                  {getReadingDisplay(state.locale, review.before)} →{' '}
                  {getReadingDisplay(state.locale, review.after)}
                </Text>
                <Text style={styles.transitionLabel}>{t.saveStepLabel}</Text>
                <Text style={styles.transitionStep}>{review.instruction}</Text>
              </View>
            )}

            <View style={styles.fieldRowHeader}>
              <Text style={styles.inputLabel}>{t.saveNameLabel}</Text>
              <Text style={styles.counterText}>{titleLen}/60</Text>
            </View>
            <TextInput
              value={draftTitle}
              onChangeText={setDraftTitle}
              placeholder={t.saveNamePlaceholder}
              placeholderTextColor="#94A3B8"
              maxLength={60}
              returnKeyType="next"
              editable={!state.busy}
              onFocus={() => setFocusedField('title')}
              onBlur={() => setFocusedField((prev) => (prev === 'title' ? null : prev))}
              style={[styles.textField, focusedField === 'title' && styles.inputFocused]}
              accessibilityLabel={t.saveNameLabel}
            />
            {!titleValid && (
              <Text style={styles.helperWarnText}>{t.saveNameRequired}</Text>
            )}

            <View style={styles.fieldRowHeader}>
              <Text style={styles.inputLabel}>{t.saveTipLabel}</Text>
              <Text style={styles.counterText}>{tipLen}/160</Text>
            </View>
            <TextInput
              value={draftTip}
              onChangeText={setDraftTip}
              placeholder={t.saveTipPlaceholder}
              placeholderTextColor="#94A3B8"
              maxLength={160}
              multiline
              editable={!state.busy}
              onFocus={() => setFocusedField('tip')}
              onBlur={() => setFocusedField((prev) => (prev === 'tip' ? null : prev))}
              style={[styles.textField, styles.tipField, focusedField === 'tip' && styles.inputFocused]}
              accessibilityLabel={t.saveTipLabel}
            />

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                disabled={state.busy}
                onPress={() => actions.cancel()}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flexButton,
                  state.busy && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t.cancelButton}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={!canSubmitSave}
                onPress={() => {
                  const trimmedTip = draftTip.trim();
                  void actions.save(
                    draftTitle.trim(),
                    trimmedTip.length > 0 ? trimmedTip : undefined,
                  );
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.flexButton,
                  !canSubmitSave && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
              >
                {state.busy ? (
                  <ActivityIndicator size="small" color="#06281E" />
                ) : (
                  <Text style={styles.primaryButtonText}>{t.saveButton}</Text>
                )}
              </Pressable>
            </View>

            {/* Family publish stays hidden when features.family is false */}
            {state.features.family &&
              review?.canPublish &&
              review.savedId &&
              actions.publish && (
                <Pressable
                  accessibilityRole="button"
                  disabled={state.busy}
                  onPress={() => {
                    if (review.savedId) void actions.publish?.(review.savedId);
                  }}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    state.busy && styles.disabledButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>{t.publishButton}</Text>
                </Pressable>
              )}
          </View>
        );
      }

      case 'done': {
        const saved = Boolean(state.review?.savedId);
        return (
          <View style={styles.doneCard}>
            <View style={styles.doneIconWrap}>
              <IconCheck size={30} color="#06281E" />
            </View>
            <Text style={styles.doneTitle}>
              {saved ? t.doneSavedTitle : t.doneNoTeachTitle}
            </Text>
            <Text style={styles.doneBody}>
              {saved ? t.doneSavedBody : t.doneNoTeachBody}
            </Text>

            {saved && state.review && (
              <View style={styles.transitionCard}>
                <Text style={styles.transitionValue}>{state.review.title}</Text>
                {state.review.tip ? (
                  <Text style={styles.transitionStep}>{state.review.tip}</Text>
                ) : null}
                <Text style={styles.transitionLabel}>
                  {getReadingDisplay(state.locale, state.review.before)} →{' '}
                  {getReadingDisplay(state.locale, state.review.after)}
                </Text>
              </View>
            )}

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => actions.stop()}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flexButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t.newScanButton}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  void actions.openRoutines();
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.flexButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>{t.openRoutinesButton}</Text>
              </Pressable>
            </View>
          </View>
        );
      }
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {renderHeader()}
        {renderErrorBanner()}

        <ScrollView
          style={styles.flexOne}
          contentContainerStyle={[
            styles.scrollContent,
            isLandscape && styles.scrollContentLandscape,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={isLandscape ? styles.landscapeLeft : styles.portraitBlock}>
            {renderChatGptBar()}
            {renderViewport()}
          </View>
          <View style={isLandscape ? styles.landscapeRight : styles.portraitBlock}>
            {renderPhaseSheet()}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  flexOne: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#1E293B',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    gap: 8,
    flexWrap: 'wrap',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  modelPill: {
    backgroundColor: '#0F766E',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  modelPillText: {
    color: '#F0FDFA',
    fontSize: 16,
    fontWeight: '800',
  },
  simBadge: {
    backgroundColor: '#451A03',
    borderWidth: 1,
    borderColor: '#D97706',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  simBadgeText: {
    color: '#FDE68A',
    fontSize: 13,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  iconButtonActive: {
    backgroundColor: '#FBBF24',
  },
  routinesButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#334155',
  },
  routinesButtonText: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#7F1D1D',
    borderBottomWidth: 1,
    borderBottomColor: '#EF4444',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  errorBannerText: {
    flex: 1,
    color: '#FEE2E2',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 14,
    gap: 14,
    paddingBottom: 28,
  },
  scrollContentLandscape: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  portraitBlock: {
    width: '100%',
    gap: 12,
  },
  landscapeLeft: {
    flex: 1.15,
    gap: 12,
  },
  landscapeRight: {
    flex: 1,
    gap: 12,
  },
  planCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  planTitleWrap: {
    flex: 1,
    minWidth: 170,
    gap: 2,
  },
  planTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  planStatusText: {
    color: '#E2E8F0',
    fontSize: 14,
    lineHeight: 20,
  },
  planErrorText: {
    color: '#FECACA',
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  planActionPrimary: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#34D399',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planActionPrimaryText: {
    color: '#06281E',
    fontSize: 15,
    fontWeight: '800',
  },
  planActionSecondary: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#64748B',
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planActionSecondaryText: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  modelSection: {
    gap: 8,
  },
  modelSectionLabel: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '700',
  },
  modelEmptyText: {
    color: '#CBD5E1',
    fontSize: 14,
  },
  modelChipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modelChip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#475569',
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelChipSelected: {
    backgroundColor: '#34D399',
    borderColor: '#6EE7B7',
  },
  modelChipText: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '700',
  },
  modelChipTextSelected: {
    color: '#06281E',
  },
  viewportOuter: {
    width: '100%',
    aspectRatio: 3 / 2,
    minHeight: 220,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
  },
  viewportOuterLandscape: {
    aspectRatio: 2,
    minHeight: 200,
  },
  viewportInner: {
    flex: 1,
    padding: 0,
    margin: 0,
    position: 'relative',
  },
  stillImage: {
    width: '100%',
    height: '100%',
  },
  cameraSlot: {
    flex: 1,
    position: 'relative',
  },
  framingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 12,
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#34D399',
  },
  cornerTL: {
    top: 12,
    left: 12,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: 12,
    right: 12,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: 12,
    left: 12,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: 12,
    right: 12,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 6,
  },
  frameHintPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: '90%',
  },
  frameHintText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  cameraFallback: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  cameraFallbackTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  cameraFallbackBody: {
    color: '#CBD5E1',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  targetRing: {
    position: 'absolute',
    borderWidth: 4,
    borderColor: '#FACC15',
    borderRadius: 12,
    backgroundColor: 'rgba(250, 204, 21, 0.14)',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  targetRingInner: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 2,
    borderColor: '#0F172A',
    borderRadius: 8,
  },
  targetTag: {
    position: 'absolute',
    top: -30,
    backgroundColor: '#FACC15',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  targetTagText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '900',
  },
  sheet: {
    backgroundColor: '#1E293B',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 16,
    gap: 12,
  },
  sheetTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '800',
  },
  sheetBody: {
    color: '#CBD5E1',
    fontSize: 15,
    lineHeight: 23,
  },
  inputLabel: {
    color: '#E2E8F0',
    fontSize: 15,
    fontWeight: '700',
  },
  questionInput: {
    minHeight: 68,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#475569',
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    lineHeight: 24,
    textAlignVertical: 'top',
  },
  textField: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#475569',
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 17,
    lineHeight: 24,
  },
  tipField: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  inputFocused: {
    borderColor: '#34D399',
  },
  scannerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  voiceDisabledPill: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  voiceDisabledText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  askButton: {
    flexGrow: 1,
    minWidth: 120,
  },
  quoteBox: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 12,
    gap: 4,
  },
  quoteLabel: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  quoteText: {
    color: '#F8FAFC',
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '600',
  },
  analysingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  analysingTextWrap: {
    flex: 1,
    gap: 4,
  },
  guideStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  readingBadge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  readingGood: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  readingAction: {
    backgroundColor: '#451A03',
    borderColor: '#F59E0B',
  },
  readingUnknown: {
    backgroundColor: '#7F1D1D',
    borderColor: '#EF4444',
  },
  readingBadgeText: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
  },
  instructionText: {
    color: '#F8FAFC',
    fontSize: 18,
    lineHeight: 27,
    fontWeight: '700',
  },
  transitionCard: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 14,
    gap: 6,
  },
  transitionLabel: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  transitionValue: {
    color: '#34D399',
    fontSize: 18,
    fontWeight: '800',
  },
  transitionStep: {
    color: '#E2E8F0',
    fontSize: 15,
    lineHeight: 22,
  },
  fieldRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  counterText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  helperWarnText: {
    color: '#FCD34D',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  doneCard: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#10B981',
    padding: 20,
    gap: 14,
  },
  doneIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#34D399',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
  },
  doneBody: {
    color: '#CBD5E1',
    fontSize: 16,
    lineHeight: 24,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  flexButton: {
    flex: 1,
    minWidth: 120,
  },
  primaryButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#34D399',
  },
  primaryButtonText: {
    color: '#06281E',
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#334155',
    borderWidth: 1,
    borderColor: '#475569',
  },
  secondaryButtonText: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  ghostButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#475569',
    backgroundColor: 'transparent',
  },
  ghostButtonText: {
    color: '#CBD5E1',
    fontSize: 15,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.82,
  },
});
