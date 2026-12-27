import { CameraView, useCameraPermissions } from 'expo-camera';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import type { CameraStatus, GuideViewProps } from '../contracts/views.ts';
import { preparePanelPhoto, releaseTemporaryFile } from './panelPhoto';

export function usePanelCamera(active: boolean, mounted: boolean) {
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [requested, setRequested] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [torch, setTorch] = useState(false);

  useEffect(() => {
    if (active && permission && !permission.granted && permission.canAskAgain && !requested) {
      setRequested(true);
      void requestPermission().catch(() => setFailed(true));
    }
  }, [active, permission, requested, requestPermission]);

  useEffect(() => {
    if (!active || !mounted) {
      setReady(false);
      setTorch(false);
    }
  }, [active, mounted]);

  let status: CameraStatus = 'loading';
  if (failed) status = 'unavailable';
  else if (permission) status = permission.granted ? 'ready' : 'permissionDenied';

  const preview: GuideViewProps['cameraPreview'] = active && mounted && status === 'ready' ? (
    <CameraView
      ref={camera}
      facing="back"
      mode="picture"
      enableTorch={torch}
      style={StyleSheet.absoluteFill}
      onCameraReady={() => setReady(true)}
      onMountError={() => { setFailed(true); setReady(false); }}
    />
  ) : null;

  return {
    preview,
    status,
    ready: active && mounted && status === 'ready' && ready,
    torchEnabled: status === 'ready' && mounted ? torch : null,
    toggleTorch() { if (active && mounted && ready) setTorch((on) => !on); },
    async capture() {
      if (!camera.current || !ready) throw new Error('Camera not ready');
      const photo = await camera.current.takePictureAsync({ quality: 0.9, skipProcessing: false });
      if (!photo) throw new Error('Camera did not capture an image');
      try {
        return await preparePanelPhoto(photo.uri, 'camera_pixels');
      } finally {
        releaseTemporaryFile(photo.uri);
      }
    },
    async pick() {
      const selected = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false });
      return selected.canceled ? null : preparePanelPhoto(selected.assets[0].uri, 'sample_pixels');
    },
  };
}
