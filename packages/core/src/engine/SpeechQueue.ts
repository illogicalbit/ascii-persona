export type VisemeCallback = (viseme: string, weight: number) => void;
export type StateCallback = (speaking: boolean) => void;

const VISEMES = ['viseme_aa', 'viseme_O', 'viseme_E', 'viseme_I', 'viseme_PP', 'viseme_FF', 'viseme_SS'];

export class SpeechQueue {
  private queue: string[] = [];
  private isSpeaking = false;
  private cadenceTimer: number | null = null;
  private endTimer: number | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private rafAudio: number | null = null;
  private onViseme: VisemeCallback;
  private onStateChange?: StateCallback;
  public selectedVoiceURI = '';
  public neuralVoice = 'en-US-AriaNeural';
  public ttsEndpoint = 'http://localhost:3001/tts';
  public muted = false;

  constructor(onViseme: VisemeCallback, onStateChange?: StateCallback) {
    this.onViseme = onViseme;
    this.onStateChange = onStateChange;
  }

  public enqueue(text: string, interrupt = false): void {
    const clean = text.replace(/[*_#`~]/g, '').trim();
    if (!clean) return;

    if (interrupt) {
      this.stop();
    }
    this.queue.push(clean);
    if (!this.isSpeaking) {
      this.processNext();
    }
  }

  public async playAudioUrl(url: string, interrupt = true): Promise<void> {
    if (interrupt) this.stop();
    this.isSpeaking = true;
    this.onStateChange?.(true);

    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    this.activeAudio = audio;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();

      const src = this.audioCtx.createMediaElementSource(audio);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      analyser.connect(this.audioCtx.destination);

      const bins = new Uint8Array(analyser.frequencyBinCount);
      const trackVolume = () => {
        if (!this.activeAudio) return;
        analyser.getByteFrequencyData(bins);
        let low = 0;
        let high = 0;
        for (let i = 2; i < 18; i++) low += bins.at(i) ?? 0;
        for (let i = 24; i < 56; i++) high += bins.at(i) ?? 0;

        const energy = Math.min(1, (low / 16) / 145);
        const sibilance = Math.min(1, (high / 32) / 110);

        if (energy < 0.06) {
          this.onViseme('viseme_sil', 0);
        } else if (sibilance > energy * 0.85) {
          this.onViseme('viseme_SS', Math.min(1, sibilance * 1.1));
        } else if (energy > 0.55) {
          this.onViseme('viseme_aa', energy);
        } else {
          this.onViseme('viseme_O', energy * 0.9);
        }
        this.rafAudio = requestAnimationFrame(trackVolume);
      };

      audio.onended = () => {
        if (this.rafAudio !== null) { cancelAnimationFrame(this.rafAudio); this.rafAudio = null; }
        this.activeAudio = null;
        this.onViseme('viseme_sil', 0);
        this.processNext();
      };
      audio.onerror = () => this.stop();
      await audio.play();
      trackVolume();
    } catch {
      this.stop();
    }
  }

  public stop(): void {
    this.queue = [];
    this.clearTimers();
    if (this.rafAudio !== null) {
      cancelAnimationFrame(this.rafAudio);
      this.rafAudio = null;
    }
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio = null;
    }
    this.isSpeaking = false;
    this.onStateChange?.(false);
    this.onViseme('viseme_sil', 0);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private clearTimers(): void {
    if (this.cadenceTimer !== null) {
      window.clearInterval(this.cadenceTimer);
      this.cadenceTimer = null;
    }
    if (this.endTimer !== null) {
      window.clearTimeout(this.endTimer);
      this.endTimer = null;
    }
  }

  private pickCleanVoice(): SpeechSynthesisVoice | null {
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    if (this.selectedVoiceURI) {
      const exact = voices.find((v) => v.voiceURI === this.selectedVoiceURI);
      if (exact) return exact;
    }

    // Prefer high-quality neural/natural voices first
    const neural = voices.find((v) => /natural|neural|google|samantha|victoria|zira|aria|jenny/i.test(v.name));
    if (neural) return neural;

    // On Linux espeak-ng, avoid distorted +f/+m formant variants and pick clean default English
    const cleanEnglish = voices.find(
      (v) => /^en(-|_|$)/i.test(v.lang) && !/\+(f|m|croak|whisper)/i.test(v.name)
    );
    return cleanEnglish ?? voices.at(0) ?? null;
  }

  private async processNext(): Promise<void> {
    const nextText = this.queue.shift();
    if (!nextText) {
      this.isSpeaking = false;
      this.onStateChange?.(false);
      this.onViseme('viseme_sil', 0);
      return;
    }

    this.isSpeaking = true;
    this.onStateChange?.(true);

    if (!this.muted && this.neuralVoice && this.ttsEndpoint) {
      const url = `${this.ttsEndpoint}?text=${encodeURIComponent(nextText)}&voice=${encodeURIComponent(this.neuralVoice)}`;
      try {
        const probe = await fetch(url);
        if (probe.ok) {
          const blob = await probe.blob();
          const objUrl = URL.createObjectURL(blob);
          await this.playAudioUrl(objUrl, false);
          return;
        }
      } catch {
        // Server offline — fall back to browser speech synthesis below
      }
    }

    this.isSpeaking = true;
    this.onStateChange?.(true);

    const estimatedMs = Math.max(1200, nextText.length * 75);
    let step = 0;

    const triggerSyllable = () => {
      const viseme = VISEMES.at(step % VISEMES.length) ?? 'viseme_aa';
      const weight = step % 2 === 0 ? 0.85 : 0.45;
      this.onViseme(viseme, weight);
      step++;
    };

    triggerSyllable();
    this.cadenceTimer = window.setInterval(triggerSyllable, 125);

    const finishUtterance = () => {
      this.clearTimers();
      this.onViseme('viseme_sil', 0);
      this.processNext();
    };

    this.endTimer = window.setTimeout(finishUtterance, estimatedMs);

    if (!this.muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(nextText);
        const voice = this.pickCleanVoice();
        if (voice) utter.voice = voice;
        utter.rate = 0.96;
        utter.pitch = 1.0;
        utter.volume = 0.9;

        const startedAt = performance.now();
        utter.onend = () => {
          if (performance.now() - startedAt >= estimatedMs * 0.65) {
            finishUtterance();
          }
        };
        utter.onerror = () => {};
        window.speechSynthesis.speak(utter);
      } catch {}
    }
  }
}
