import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SpeechQueue } from '../../packages/core/src/engine/SpeechQueue';

describe('SpeechQueue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('ignores empty or markdown-only strings', () => {
    const states: boolean[] = [];
    const sq = new SpeechQueue(() => {}, (s) => states.push(s));
    sq.muted = true;
    sq.enqueue('   *** ``   ');
    expect(states).toHaveLength(0);
  });

  it('sanitizes markdown symbols and drives syllable visemes sequentially', async () => {
    const visemes: Array<{ v: string; w: number }> = [];
    const states: boolean[] = [];
    const sq = new SpeechQueue((v, w) => visemes.push({ v, w }), (s) => states.push(s));
    sq.muted = true;

    sq.enqueue('**Hello** _world_!');
    sq.enqueue('Second sentence.');
    await vi.advanceTimersByTimeAsync(10);
    expect(states.at(0)).toBe(true);
    expect(visemes.length).toBeGreaterThan(0);

    await vi.advanceTimersByTimeAsync(4500);
    expect(states.at(-1)).toBe(false);
    expect(visemes.at(-1)?.v).toBe('viseme_sil');
  });

  it('interrupts active speech when interrupt flag is true', async () => {
    const states: boolean[] = [];
    const sq = new SpeechQueue(() => {}, (s) => states.push(s));
    sq.muted = true;

    sq.enqueue('First long sentence');
    await vi.advanceTimersByTimeAsync(50);
    sq.enqueue('Second urgent sentence', true);
    await vi.advanceTimersByTimeAsync(50);

    expect(states.filter((s) => s === true).length).toBeGreaterThanOrEqual(2);
    sq.stop();
    expect(states.at(-1)).toBe(false);
  });

  it('streams neural TTS audio through Web Audio AnalyserNode when server is online', async () => {
    const visemes: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        blob: async () => new Blob(['fake-mp3'], { type: 'audio/mpeg' })
      })
    );
    URL.createObjectURL = vi.fn(() => 'blob:mock-audio');

    class MockAnalyser {
      fftSize = 256;
      frequencyBinCount = 128;
      connect = vi.fn();
      getByteFrequencyData = vi.fn((arr: Uint8Array) => {
        arr.fill(140, 2, 18);
      });
    }
    class MockAudioCtx {
      state = 'running';
      destination = {};
      resume = vi.fn();
      createMediaElementSource = vi.fn(() => ({ connect: vi.fn() }));
      createAnalyser = vi.fn(() => new MockAnalyser());
    }
    vi.stubGlobal('AudioContext', MockAudioCtx);

    let capturedAudio: { onended?: () => void; play: () => Promise<void>; pause: () => void } | null = null;
    vi.stubGlobal(
      'Audio',
      class {
        crossOrigin = '';
        onended?: () => void;
        onerror?: () => void;
        pause = vi.fn();
        play = vi.fn(async () => {});
        constructor() {
          capturedAudio = this;
        }
      }
    );

    const sq = new SpeechQueue((v) => visemes.push(v));
    sq.enqueue('Neural test');
    await vi.advanceTimersByTimeAsync(30);

    expect(visemes).toContain('viseme_aa');
    capturedAudio!.onended?.();
    expect(visemes.at(-1)).toBe('viseme_sil');
  });
});
