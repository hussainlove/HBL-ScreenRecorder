import type { AudioSettings, NoiseCancellationStrength } from '../types/recorder';

function getFilterParams(strength: NoiseCancellationStrength) {
  switch (strength) {
    case 'light':
      return {
        highpassFreq: 65,
        lowpassFreq: 12500,
        notchGain: -2,
        threshold: -42,
        ratio: 2.5,
        knee: 28,
      };
    case 'balanced':
      return {
        highpassFreq: 95,
        lowpassFreq: 9800,
        notchGain: -5,
        threshold: -34,
        ratio: 4.5,
        knee: 22,
      };
    case 'studio':
      return {
        highpassFreq: 130,
        lowpassFreq: 7800,
        notchGain: -8,
        threshold: -28,
        ratio: 8.0,
        knee: 16,
      };
  }
}

export class AudioMixerEngine {
  private ctx: AudioContext | null = null;
  private destination: MediaStreamAudioDestinationNode | null = null;

  private systemSource: MediaStreamAudioSourceNode | null = null;
  private systemGain: GainNode | null = null;
  private systemAnalyser: AnalyserNode | null = null;

  private micSource: MediaStreamAudioSourceNode | null = null;
  private micHighpass: BiquadFilterNode | null = null;
  private micLowpass: BiquadFilterNode | null = null;
  private micPresence: BiquadFilterNode | null = null;
  private micCompressor: DynamicsCompressorNode | null = null;
  private micGain: GainNode | null = null;
  private micAnalyser: AnalyserNode | null = null;

  private micStream: MediaStream | null = null;
  private currentStrength: NoiseCancellationStrength = 'balanced';
  private noiseEnabled = true;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.destination = this.ctx.createMediaStreamDestination();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getOutputAudioTrack(): MediaStreamTrack | null {
    if (!this.destination) return null;
    const tracks = this.destination.stream.getAudioTracks();
    return tracks.length > 0 ? tracks[0] : null;
  }

  public attachSystemStream(stream: MediaStream | null, settings: AudioSettings): boolean {
    this.detachSystem();
    if (!stream) return false;
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return false;

    const ctx = this.ensureContext();
    const audioOnlyStream = new MediaStream(audioTracks);
    this.systemSource = ctx.createMediaStreamSource(audioOnlyStream);
    this.systemGain = ctx.createGain();
    this.systemAnalyser = ctx.createAnalyser();
    this.systemAnalyser.fftSize = 256;
    this.systemAnalyser.smoothingTimeConstant = 0.72;

    this.systemGain.gain.value = settings.systemAudioEnabled ? settings.systemVolume : 0;

    this.systemSource.connect(this.systemGain);
    this.systemGain.connect(this.systemAnalyser);
    if (this.destination) {
      this.systemGain.connect(this.destination);
    }
    return true;
  }

  public async startMicrophone(settings: AudioSettings): Promise<{ ok: boolean; error?: string }> {
    this.detachMic();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, error: 'Microphone capture is unavailable in this browser.' };
    }

    try {
      const constraints: MediaTrackConstraints = {
        echoCancellation: settings.echoCancellation,
        noiseSuppression: settings.noiseCancellation,
        autoGainControl: settings.autoGainControl,
      };
      if (settings.selectedMicId) {
        constraints.deviceId = { ideal: settings.selectedMicId };
      }

      this.micStream = await navigator.mediaDevices.getUserMedia({ audio: constraints });
      const ctx = this.ensureContext();

      this.micSource = ctx.createMediaStreamSource(this.micStream);
      this.micHighpass = ctx.createBiquadFilter();
      this.micHighpass.type = 'highpass';

      this.micLowpass = ctx.createBiquadFilter();
      this.micLowpass.type = 'lowpass';

      this.micPresence = ctx.createBiquadFilter();
      this.micPresence.type = 'peaking';
      this.micPresence.frequency.value = 3200;
      this.micPresence.Q.value = 1.1;

      this.micCompressor = ctx.createDynamicsCompressor();
      this.micGain = ctx.createGain();
      this.micAnalyser = ctx.createAnalyser();
      this.micAnalyser.fftSize = 256;
      this.micAnalyser.smoothingTimeConstant = 0.68;

      this.applyMicNoiseChain(settings);

      this.micSource.connect(this.micHighpass);
      this.micHighpass.connect(this.micLowpass);
      this.micLowpass.connect(this.micPresence);
      this.micPresence.connect(this.micCompressor);
      this.micCompressor.connect(this.micGain);
      this.micGain.connect(this.micAnalyser);
      if (this.destination) {
        this.micGain.connect(this.destination);
      }

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone permission denied.';
      return { ok: false, error: msg };
    }
  }

  private applyMicNoiseChain(settings: AudioSettings): void {
    this.noiseEnabled = settings.noiseCancellation;
    this.currentStrength = settings.noiseStrength;
    if (!this.ctx || !this.micHighpass || !this.micLowpass || !this.micPresence || !this.micCompressor || !this.micGain) {
      return;
    }

    const now = this.ctx.currentTime;
    if (this.noiseEnabled) {
      const p = getFilterParams(this.currentStrength);
      this.micHighpass.frequency.setTargetAtTime(p.highpassFreq, now, 0.04);
      this.micLowpass.frequency.setTargetAtTime(p.lowpassFreq, now, 0.04);
      this.micPresence.gain.setTargetAtTime(2.5, now, 0.04);
      this.micCompressor.threshold.setTargetAtTime(p.threshold, now, 0.04);
      this.micCompressor.ratio.setTargetAtTime(p.ratio, now, 0.04);
      this.micCompressor.knee.setTargetAtTime(p.knee, now, 0.04);
      this.micCompressor.attack.setTargetAtTime(0.008, now, 0.04);
      this.micCompressor.release.setTargetAtTime(0.18, now, 0.04);
    } else {
      this.micHighpass.frequency.setTargetAtTime(20, now, 0.04);
      this.micLowpass.frequency.setTargetAtTime(20000, now, 0.04);
      this.micPresence.gain.setTargetAtTime(0, now, 0.04);
      this.micCompressor.threshold.setTargetAtTime(0, now, 0.04);
      this.micCompressor.ratio.setTargetAtTime(1, now, 0.04);
    }

    this.micGain.gain.setTargetAtTime(settings.micEnabled ? settings.micVolume : 0, now, 0.03);
  }

  public updateSettings(settings: AudioSettings): void {
    if (this.ctx && this.systemGain) {
      const target = settings.systemAudioEnabled ? settings.systemVolume : 0;
      this.systemGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
    }
    this.applyMicNoiseChain(settings);
  }

  public getLevels(): { systemLevel: number; micLevel: number } {
    return {
      systemLevel: this.computeRms(this.systemAnalyser),
      micLevel: this.computeRms(this.micAnalyser),
    };
  }

  private computeRms(analyser: AnalyserNode | null): number {
    if (!analyser) return 0;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(data);
    let sumSq = 0;
    for (let i = 0; i < data.length; i++) {
      const centered = (data[i] - 128) / 128;
      sumSq += centered * centered;
    }
    const rms = Math.sqrt(sumSq / data.length);
    return Math.min(1, rms * 3.4);
  }

  public detachSystem(): void {
    try {
      this.systemSource?.disconnect();
      this.systemGain?.disconnect();
      this.systemAnalyser?.disconnect();
    } catch {
      // Ignore already disconnected nodes
    }
    this.systemSource = null;
    this.systemGain = null;
    this.systemAnalyser = null;
  }

  public detachMic(): void {
    try {
      this.micSource?.disconnect();
      this.micHighpass?.disconnect();
      this.micLowpass?.disconnect();
      this.micPresence?.disconnect();
      this.micCompressor?.disconnect();
      this.micGain?.disconnect();
      this.micAnalyser?.disconnect();
    } catch {
      // Ignore already disconnected nodes
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    this.micSource = null;
    this.micHighpass = null;
    this.micLowpass = null;
    this.micPresence = null;
    this.micCompressor = null;
    this.micGain = null;
    this.micAnalyser = null;
  }

  public dispose(): void {
    this.detachSystem();
    this.detachMic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.destination = null;
  }
}

export async function listAudioInputDevices(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'audioinput');
  } catch {
    return [];
  }
}
