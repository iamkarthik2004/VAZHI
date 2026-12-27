import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { AccessViewProps } from '../contracts/views';
import { COPY, getMessage } from './copy';
import { IconAlert, IconBookmark, IconCamera, IconCheck } from './icons';

export function AccessView({ state, actions }: AccessViewProps) {
  const t = COPY[state.locale] ?? COPY.en;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const passwordInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const canSignIn =
    !state.busy && email.trim().length > 0 && password.length > 0;

  const handleSignIn = () => {
    if (!canSignIn) return;
    const submittedEmail = email.trim();
    const submittedPassword = password;
    setPassword('');
    void actions.signIn(submittedEmail, submittedPassword);
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerTextWrap}>
        <Text style={styles.headerTitle}>{t.accessTitle}</Text>
        <Text style={styles.headerSubtitle}>{t.accessSubtitle}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={state.busy}
        onPress={() => actions.newScan()}
        style={({ pressed }) => [
          styles.primaryButton,
          state.busy && styles.disabledButton,
          pressed && styles.pressed,
        ]}
      >
        <IconCamera size={18} color="#06281E" />
        <Text style={styles.primaryButtonText}>{t.newScanButton}</Text>
      </Pressable>
    </View>
  );

  const renderError = () => {
    if (!state.error) return null;
    return (
      <View style={styles.errorBanner} accessibilityRole="alert">
        <IconAlert size={20} color="#FCA5A5" />
        <Text style={styles.errorBannerText}>{state.error}</Text>
      </View>
    );
  };

  // Signed-out users never see another account's local routines.
  const renderSignedOut = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t.signInTitle}</Text>
      <Text style={styles.cardBody}>{t.signInBody}</Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.inputLabel}>{t.emailLabel}</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder={t.emailPlaceholder}
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          returnKeyType="next"
          onFocus={() => setFocusedField('email')}
          onBlur={() => setFocusedField((prev) => (prev === 'email' ? null : prev))}
          onSubmitEditing={() => passwordInputRef.current?.focus()}
          editable={!state.busy}
          style={[styles.textField, focusedField === 'email' && styles.textFieldFocused]}
          accessibilityLabel={t.emailLabel}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.inputLabel}>{t.passwordLabel}</Text>
        <View style={[styles.passwordWrap, focusedField === 'password' && styles.textFieldFocused]}>
          <TextInput
            ref={passwordInputRef}
            value={password}
            onChangeText={setPassword}
            placeholder={t.passwordPlaceholder}
            placeholderTextColor="#94A3B8"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password"
            returnKeyType="done"
            onFocus={() => setFocusedField('password')}
            onBlur={() => setFocusedField((prev) => (prev === 'password' ? null : prev))}
            onSubmitEditing={handleSignIn}
            editable={!state.busy}
            style={styles.passwordInput}
            accessibilityLabel={t.passwordLabel}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword((prev) => !prev)}
            style={styles.passwordToggle}
          >
            <Text style={styles.passwordToggleText}>
              {showPassword
                ? state.locale === 'ml-IN'
                  ? 'മറയ്ക്കുക'
                  : 'Hide'
                : state.locale === 'ml-IN'
                  ? 'കാണിക്കുക'
                  : 'Show'}
            </Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={!canSignIn}
        onPress={handleSignIn}
        style={({ pressed }) => [
          styles.primaryButton,
          !canSignIn && styles.disabledButton,
          pressed && styles.pressed,
        ]}
      >
        {state.busy ? (
          <ActivityIndicator size="small" color="#06281E" />
        ) : (
          <Text style={styles.primaryButtonText}>{t.signInButton}</Text>
        )}
      </Pressable>
    </View>
  );

  // Guest Mode is hidden when features.guest is false.
  // When enabled in preview/future builds, never display family items, tips, or downloads.
  const renderGuest = () => {
    if (!state.features.guest) {
      return (
        <View style={styles.card}>
          <Text style={styles.cardBody}>{t.guestHiddenNotice}</Text>
        </View>
      );
    }

    if (state.guestStatus === 'ended') {
      return (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t.guestEndedTitle}</Text>
          <Text style={styles.cardBody}>{t.guestEndedBody}</Text>
          {actions.exitGuest && (
            <Pressable
              accessibilityRole="button"
              onPress={() => actions.exitGuest?.()}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryButtonText}>{t.guestExitButton}</Text>
            </Pressable>
          )}
        </View>
      );
    }

    if (state.guestStatus === 'offline') {
      return (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t.guestOfflineTitle}</Text>
          <Text style={styles.cardBody}>{t.guestOfflineBody}</Text>
          <View style={styles.buttonRow}>
            {actions.refresh && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  void actions.refresh?.();
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.flexButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>{t.guestRefreshButton}</Text>
              </Pressable>
            )}
            {actions.exitGuest && (
              <Pressable
                accessibilityRole="button"
                onPress={() => actions.exitGuest?.()}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flexButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t.guestExitButton}</Text>
              </Pressable>
            )}
          </View>
        </View>
      );
    }

    if (state.guestStatus === 'allowed' && state.guestGuide) {
      return (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t.guestAllowedTitle}</Text>
          {state.guestGuide.guide.steps.map((step) => (
            <View key={step.when} style={styles.guestStepRow}>
              <Text style={styles.guestStepText}>
                {getMessage(state.locale, step.instruction)}
              </Text>
            </View>
          ))}
          {actions.exitGuest && (
            <Pressable
              accessibilityRole="button"
              onPress={() => actions.exitGuest?.()}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryButtonText}>{t.guestExitButton}</Text>
            </Pressable>
          )}
        </View>
      );
    }

    return (
      <View style={styles.card}>
        <ActivityIndicator size="small" color="#34D399" />
        <Text style={styles.cardBody}>{t.busyLabel}</Text>
      </View>
    );
  };

  // Local saved routines first; Family Sharing controls remain hidden while features.family is false.
  const renderLocalRoutines = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <IconBookmark size={20} color="#34D399" />
          <Text style={styles.sectionTitle}>{t.localRoutinesHeading}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={state.busy}
          onPress={() => {
            void actions.signOut();
          }}
          style={({ pressed }) => [
            styles.ghostButton,
            state.busy && styles.disabledButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.ghostButtonText}>{t.signOutButton}</Text>
        </Pressable>
      </View>

      {state.busy && state.items.length === 0 ? (
        <View style={styles.emptyCard}>
          <ActivityIndicator size="large" color="#34D399" />
          <Text style={styles.cardBody}>{t.busyLabel}</Text>
        </View>
      ) : state.items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>{t.emptyRoutinesTitle}</Text>
          <Text style={styles.cardBody}>{t.emptyRoutinesBody}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => actions.newScan()}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <IconCamera size={18} color="#06281E" />
            <Text style={styles.primaryButtonText}>{t.newScanButton}</Text>
          </Pressable>
        </View>
      ) : (
        state.items.map((item) => {
          const isReady = item.availability === 'ready';
          const isDownloading = item.availability === 'downloading';

          return (
            <View key={item.id} style={styles.routineCard}>
              <View style={styles.routineTopRow}>
                <Text style={styles.routineTitle}>{item.title}</Text>
                {isReady && (
                  <View style={styles.readyBadge}>
                    <IconCheck size={14} color="#A7F3D0" />
                    <Text style={styles.readyBadgeText}>{t.readyBadge}</Text>
                  </View>
                )}
              </View>

              {item.tip ? <Text style={styles.routineTip}>{item.tip}</Text> : null}

              {isReady && <Text style={styles.routineMeta}>{t.offlineReadyNote}</Text>}

              {isReady ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={state.busy}
                  onPress={() => {
                    void actions.open(item.id);
                  }}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    state.busy && styles.disabledButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>{t.openRoutineButton}</Text>
                </Pressable>
              ) : isDownloading ? (
                <View style={styles.downloadingRow}>
                  <ActivityIndicator size="small" color="#34D399" />
                  <Text style={styles.routineMeta}>{t.downloadingLabel}</Text>
                </View>
              ) : item.availability === 'download' && actions.download ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={state.busy}
                  onPress={() => {
                    void actions.download?.(item.id);
                  }}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    state.busy && styles.disabledButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>{t.downloadButton}</Text>
                </Pressable>
              ) : item.availability === 'retry' && actions.retry ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={state.busy}
                  onPress={() => {
                    void actions.retry?.(item.id);
                  }}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    state.busy && styles.disabledButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>{t.retryButton}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {renderHeader()}
        {renderError()}

        <ScrollView
          style={styles.flexOne}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {state.mode === 'signedOut'
            ? renderSignedOut()
            : state.mode === 'guest'
              ? renderGuest()
              : renderLocalRoutines()}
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
    gap: 12,
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#1E293B',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: '#94A3B8',
    fontSize: 14,
    lineHeight: 20,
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
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '800',
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 18,
    gap: 14,
  },
  emptyCard: {
    backgroundColor: '#1E293B',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 22,
    gap: 12,
    alignItems: 'flex-start',
  },
  cardTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '800',
  },
  cardBody: {
    color: '#CBD5E1',
    fontSize: 15,
    lineHeight: 23,
  },
  fieldGroup: {
    gap: 6,
  },
  inputLabel: {
    color: '#E2E8F0',
    fontSize: 15,
    fontWeight: '700',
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
  },
  textFieldFocused: {
    borderColor: '#34D399',
  },
  passwordWrap: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#475569',
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
  },
  passwordInput: {
    flex: 1,
    minHeight: 48,
    color: '#F8FAFC',
    fontSize: 17,
    paddingVertical: 10,
  },
  passwordToggle: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passwordToggleText: {
    color: '#34D399',
    fontSize: 14,
    fontWeight: '700',
  },
  routineCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 16,
    gap: 10,
  },
  routineTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  routineTitle: {
    color: '#F8FAFC',
    fontSize: 19,
    fontWeight: '800',
    flexShrink: 1,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#064E3B',
    borderWidth: 1,
    borderColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  readyBadgeText: {
    color: '#A7F3D0',
    fontSize: 13,
    fontWeight: '700',
  },
  routineTip: {
    color: '#E2E8F0',
    fontSize: 15,
    lineHeight: 22,
  },
  routineMeta: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  downloadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
  },
  guestStepRow: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 12,
  },
  guestStepText: {
    color: '#F8FAFC',
    fontSize: 15,
    lineHeight: 22,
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
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#475569',
  },
  ghostButtonText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.82,
  },
});
