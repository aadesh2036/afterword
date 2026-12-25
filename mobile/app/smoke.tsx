import {
  RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync,
  useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState,
} from 'expo-audio';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Image, Linking, ScrollView, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckButton } from '../components/CheckButton';
import { apiFetch } from '../services/api';

async function checkBackend() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await apiFetch('/health', { signal: controller.signal });
    return response.ok
      ? `Health check passed (HTTP ${response.status}).`
      : `Server reachable, but /health returned HTTP ${response.status}.`;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Connection timed out. Check Wi-Fi and firewall.', { cause: error });
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export default function Smoke() {
  const { bottom } = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [, requestCamera] = useCameraPermissions();
  const [preview, setPreview] = useState(false);
  const [ready, setReady] = useState(false);
  const [image, setImage] = useState<string>();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const { isRecording, durationMillis } = useAudioRecorderState(recorder);
  const [clip, setClip] = useState<string>();
  const player = useAudioPlayer(clip ?? null);
  const playback = useAudioPlayerStatus(player);
  const [message, setMessage] = useState('Photos and recordings stay on this device.');
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState(false);

  useEffect(() => () => {
    void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
  }, []);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setSettings(false);
    setMessage('Checking…');
    try {
      setMessage(await action());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Check failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function openCamera() {
    const permission = await requestCamera();
    if (!permission.granted) {
      setSettings(!permission.canAskAgain);
      return 'Camera permission denied. Allow camera access in Expo Go to take a photo.';
    }
    setReady(false);
    setPreview(true);
    return 'Frame a photo and tap Capture.';
  }

  async function capture() {
    const photo = await camera.current?.takePictureAsync();
    if (!photo) throw new Error('No photo captured. Try again.');
    setImage(photo.uri);
    setPreview(false);
    return 'Photo captured.';
  }

  async function selectImage() {
    const result = await launchImageLibraryAsync({ mediaTypes: ['images'] });
    if (result.canceled) return 'Selection canceled.';
    setImage(result.assets[0].uri);
    return 'Image selected.';
  }

  async function record() {
    if (isRecording) {
      try {
        await recorder.stop();
        if (!recorder.uri) throw new Error('No clip saved. Record for a few seconds.');
        setClip(recorder.uri);
        return 'Recording saved locally.';
      } finally {
        await setAudioModeAsync({ allowsRecording: false });
      }
    }
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setSettings(!permission.canAskAgain);
      return 'Microphone permission denied. Allow microphone access in Expo Go to record.';
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      return 'Speak for a few seconds, then stop.';
    } catch (error) {
      await setAudioModeAsync({ allowsRecording: false });
      throw error;
    }
  }

  async function play() {
    if (playback.playing) {
      player.pause();
      return 'Playback paused.';
    }
    await player.seekTo(0);
    player.play();
    return 'Check that you can hear your recording.';
  }

  const locked = busy || isRecording || playback.playing;
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: bottom + 24 }}>
      <Text accessibilityLiveRegion="polite" className="font-body text-base text-primary">
        {message}
      </Text>
      {settings && <CheckButton label="Open app settings" onPress={() => Linking.openSettings()} />}
      {preview ? (
        <>
          <CameraView
            ref={camera}
            style={{ height: 300 }}
            onCameraReady={() => setReady(true)}
            onMountError={(error) => {
              setPreview(false);
              setMessage(error.message);
            }}
          />
          <CheckButton label="Capture" disabled={!ready || busy} onPress={() => run(capture)} />
          <CheckButton label="Cancel" disabled={busy} onPress={() => {
            setPreview(false);
            setMessage('Camera closed.');
          }} />
        </>
      ) : (
        <>
          <CheckButton label="Open camera" disabled={locked} onPress={() => run(openCamera)} />
          <CheckButton label="Choose from gallery" disabled={locked} onPress={() => run(selectImage)} />
          {image && <Image source={{ uri: image }} resizeMode="contain" className="h-48 w-full" />}
          <CheckButton
            label={isRecording ? `Stop recording · ${Math.floor(durationMillis / 1000)}s` : 'Record audio'}
            disabled={busy || playback.playing}
            onPress={() => run(record)}
          />
          <CheckButton
            label={playback.playing ? 'Pause' : 'Play from start'}
            disabled={busy || isRecording || !clip || !playback.isLoaded}
            onPress={() => run(play)}
          />
          <CheckButton label="Check backend" disabled={locked} onPress={() => run(checkBackend)} />
        </>
      )}
    </ScrollView>
  );
}
