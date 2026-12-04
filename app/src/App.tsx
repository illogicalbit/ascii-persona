import React, { useEffect, useRef, useState } from 'react';
import { AvatarScene } from '@ascii-persona/core';
import { connectBridge } from './api/bridgeClient';

export function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<AvatarScene | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [text, setText] = useState(
    'Hello! Import or drop any portrait photo to auto-rig a full-color ASCII speaking face, and toggle Landmarks to fine-tune eye and lip alignment.'
  );
  const [cellSize, setCellSize] = useState(7);
  const [saturation, setSaturation] = useState(1.18);
  const [contrast, setContrast] = useState(1.15);
  const [colorMode, setColorMode] = useState(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('neural:en-US-AriaNeural');
  const activeKeyRef = useRef('default-portrait.png');
  const [status, setStatus] = useState('Initializing MediaPipe 478-point auto-rigger...');
  const [hudVisible, setHudVisible] = useState(true);
  const [eyeOffsetX, setEyeOffsetX] = useState(0);
  const [eyeOffsetY, setEyeOffsetY] = useState(0);
  const [eyeScale, setEyeScale] = useState(1.0);
  const [mouthOffsetY, setMouthOffsetY] = useState(0);
  const [debugLandmarks, setDebugLandmarks] = useState(() => new URLSearchParams(window.location.search).get("debug") === "landmarks");

  const BUILTIN_CALIBRATIONS: Record<string, { eyeOffsetX: number; eyeOffsetY: number; eyeScale: number; mouthOffsetY: number }> = {
    'default-1.png': { eyeOffsetX: 0.01, eyeOffsetY: 0.006, eyeScale: 1, mouthOffsetY: 0.072 },
    'default-2.png': { eyeOffsetX: 0.012, eyeOffsetY: 0.01, eyeScale: 0.96, mouthOffsetY: 0.056 },
    'default-portrait.png': { eyeOffsetX: 0.01, eyeOffsetY: 0.006, eyeScale: 1, mouthOffsetY: 0.072 },
  };

  const applySavedCalibration = (key: string, scene: AvatarScene | null) => {
    activeKeyRef.current = key;
    const fallback = BUILTIN_CALIBRATIONS[key] ?? { eyeOffsetX: 0, eyeOffsetY: 0, eyeScale: 1.0, mouthOffsetY: 0 };
    try {
      const raw = localStorage.getItem('ascii-persona-cal:' + key);
      if (raw) {
        const saved = JSON.parse(raw);
        const merged = {
          eyeOffsetX: saved.eyeOffsetX ?? fallback.eyeOffsetX,
          eyeOffsetY: saved.eyeOffsetY ?? fallback.eyeOffsetY,
          eyeScale: saved.eyeScale ?? fallback.eyeScale,
          mouthOffsetY: saved.mouthOffsetY ?? fallback.mouthOffsetY,
        };
        setEyeOffsetX(merged.eyeOffsetX);
        setEyeOffsetY(merged.eyeOffsetY);
        setEyeScale(merged.eyeScale);
        setMouthOffsetY(merged.mouthOffsetY);
        scene?.setCalibration(merged);
        return;
      }
    } catch {}
    setEyeOffsetX(fallback.eyeOffsetX);
    setEyeOffsetY(fallback.eyeOffsetY);
    setEyeScale(fallback.eyeScale);
    setMouthOffsetY(fallback.mouthOffsetY);
    scene?.setCalibration(fallback);
  };

  const updateAndSaveCalibration = (next: { eyeOffsetX: number; eyeOffsetY: number; eyeScale: number; mouthOffsetY: number }) => {
    sceneRef.current?.setCalibration(next);
    try {
      localStorage.setItem('ascii-persona-cal:' + activeKeyRef.current, JSON.stringify(next));
    } catch {}
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const params = new URLSearchParams(window.location.search);
    const deterministic = params.get('deterministic') === 'true';
    const initialDebug = params.get('debug') === 'landmarks';

    const avatarScene = new AvatarScene({
      container: containerRef.current,
      deterministic,
      debugLandmarks: initialDebug,
      ascii: { cellSize, saturation, contrast },
      onStatusChange: (speaking, activeText) => {
        setStatus(speaking ? `Speaking: "${activeText.slice(0, 48)}..."` : 'Ready');
      }
    });
    sceneRef.current = avatarScene;

    // Load default bundled portrait automatically
    avatarScene
      .loadPortraitUrl('/default-portrait.png')
      .finally(() => {
        applySavedCalibration('default-portrait.png', avatarScene);
        setStatus('Ready — Drop any portrait photo or .GLB to swap face');
      })
      .catch((err) => setStatus(`Notice: ${err.message}`));

    const disconnect = connectBridge((cmd) => {
      if (cmd.type === 'speak' && cmd.text) {
        avatarScene.speak(cmd.text, cmd.interrupt ?? true);
      } else if (cmd.type === 'stop') {
        avatarScene.stop();
      }
    });

    const loadVoices = () => {
      if ('speechSynthesis' in window) {
        const list = window.speechSynthesis.getVoices().filter((v) => !/\+(f|m|croak|whisper)/i.test(v.name));
        setVoices(list);
      }
    };
    loadVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Escape') {
        avatarScene.stop();
      } else if ((e.key === 'h' || e.key === 'H') && tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
        setHudVisible((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      disconnect();
      avatarScene.dispose();
    };
  }, []);

  // Auto-hide HUD after 4.5s of inactivity unless typing
  useEffect(() => {
    let timer: number;
    const resetTimer = () => {
      setHudVisible(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.activeElement?.tagName !== 'INPUT') {
          setHudVisible(false);
        }
      }, 4500);
    };
    window.addEventListener('mousemove', resetTimer);
    window.addEventListener('keydown', resetTimer);
    resetTimer();
    return () => {
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('keydown', resetTimer);
      window.clearTimeout(timer);
    };
  }, []);

  const handleImportFile = async (file: File) => {
    if (!sceneRef.current) return;
    setStatus(`Auto-rigging ${file.name}...`);
    try {
      if (file.name.toLowerCase().endsWith('.glb') || file.name.toLowerCase().endsWith('.gltf')) {
        await sceneRef.current.loadGlbFile(file);
      } else {
        await sceneRef.current.loadPortraitFile(file);
        applySavedCalibration(file.name, sceneRef.current);
      }
      setStatus(`Loaded & Auto-Rigged: ${file.name}`);
    } catch (err) {
      setStatus(`Import Error: ${(err as Error).message}`);
    }
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (file) handleImportFile(file);
      }}
      style={{
        width: '100vw',
        height: '100vh',
        background: '#050505',
        position: 'relative',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        color: '#f1f1f3'
      }}
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Top Status Pill */}
      <div
        style={{
          position: 'fixed',
          top: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(14, 14, 18, 0.78)',
          border: '1px solid rgba(255,255,255,0.12)',
          padding: '6px 14px',
          borderRadius: 999,
          fontSize: 12,
          color: '#bbb',
          opacity: hudVisible ? 1 : 0,
          transition: 'opacity 0.35s ease',
          pointerEvents: 'none'
        }}
      >
        {status}
      </div>

      {/* Interactive Landmark Calibration Drawer (Visible when Landmarks: ON) */}
      {debugLandmarks && (
        <div
          style={{
            position: 'fixed',
            top: 56,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(14, 14, 18, 0.88)',
            border: '1px solid rgba(0, 245, 212, 0.35)',
            borderRadius: 12,
            padding: '10px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 14,
            fontSize: 12,
            color: '#d8f3ee',
            zIndex: 20
          }}
        >
          <label>
            Eye Spacing{' '}
            <input
              type="range"
              min={-0.06}
              max={0.06}
              step={0.002}
              value={eyeOffsetX}
              onChange={(e) => {
                const v = Number(e.target.value);
                setEyeOffsetX(v);
                updateAndSaveCalibration({ eyeOffsetX: v, eyeOffsetY, eyeScale, mouthOffsetY });
              }}
            />
          </label>
          <label>
            Eye Height{' '}
            <input
              type="range"
              min={-0.08}
              max={0.08}
              step={0.002}
              value={eyeOffsetY}
              onChange={(e) => {
                const v = Number(e.target.value);
                setEyeOffsetY(v);
                updateAndSaveCalibration({ eyeOffsetX, eyeOffsetY: v, eyeScale, mouthOffsetY });
              }}
            />
          </label>
          <label>
            Eye Size{' '}
            <input
              type="range"
              min={0.6}
              max={1.5}
              step={0.02}
              value={eyeScale}
              onChange={(e) => {
                const v = Number(e.target.value);
                setEyeScale(v);
                updateAndSaveCalibration({ eyeOffsetX, eyeOffsetY, eyeScale: v, mouthOffsetY });
              }}
            />
          </label>
          <label>
            Mouth Height{' '}
            <input
              type="range"
              min={-0.08}
              max={0.08}
              step={0.002}
              value={mouthOffsetY}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMouthOffsetY(v);
                updateAndSaveCalibration({ eyeOffsetX, eyeOffsetY, eyeScale, mouthOffsetY: v });
              }}
            />
          </label>
          <button
            onClick={() => {
              const zero = BUILTIN_CALIBRATIONS[activeKeyRef.current] ?? { eyeOffsetX: 0, eyeOffsetY: 0, eyeScale: 1.0, mouthOffsetY: 0 };
              setEyeOffsetX(0);
              setEyeOffsetY(0);
              setEyeScale(1.0);
              setMouthOffsetY(0);
              sceneRef.current?.setCalibration(zero);
              try { localStorage.removeItem('ascii-persona-cal:' + activeKeyRef.current); } catch {}
            }}
            style={{
              background: '#22222b',
              color: '#00f5d4',
              border: '1px solid rgba(0, 245, 212, 0.4)',
              borderRadius: 6,
              padding: '2px 8px',
              fontSize: 11,
              cursor: 'pointer'
            }}
          >
            Reset
          </button>
        </div>
      )}

      {/* Bottom Auto-Hiding Control Bar */}
      <div
        style={{
          position: 'fixed',
          bottom: 22,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(880px, 95vw)',
          background: 'rgba(15, 15, 20, 0.86)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: 14,
          padding: '12px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          alignItems: 'center',
          opacity: hudVisible ? 1 : 0,
          transition: 'opacity 0.35s ease',
          boxShadow: '0 14px 42px rgba(0,0,0,0.75)'
        }}
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sceneRef.current?.speak(text, true)}
          placeholder="Type text for the ASCII persona to speak..."
          style={{
            flex: 1,
            minWidth: 230,
            background: '#0e0e12',
            border: '1px solid #333',
            color: '#fff',
            padding: '9px 13px',
            borderRadius: 8,
            fontSize: 14,
            outline: 'none'
          }}
        />

        <button
          onClick={() => sceneRef.current?.speak(text, true)}
          style={{
            background: '#d98a6c',
            color: '#09090b',
            border: 'none',
            padding: '9px 16px',
            borderRadius: 8,
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          Speak
        </button>

        <select
          value={selectedVoice}
          onChange={(e) => {
            const val = e.target.value;
            setSelectedVoice(val);
            if (val === '__mute__') {
              sceneRef.current?.setMuted(true);
            } else if (val.startsWith('neural:')) {
              sceneRef.current?.setMuted(false);
              sceneRef.current?.setNeuralVoice(val.replace('neural:', ''));
            } else {
              sceneRef.current?.setMuted(false);
              sceneRef.current?.setNeuralVoice('');
              sceneRef.current?.setVoice(val);
            }
          }}
          style={{
            background: '#22222b',
            color: '#eee',
            border: '1px solid #3a3a46',
            padding: '9px 10px',
            borderRadius: 8,
            fontSize: 13,
            maxWidth: 165,
            cursor: 'pointer'
          }}
        >
          <option value="neural:en-US-AriaNeural">Neural: Aria (Female)</option>
          <option value="neural:en-US-JennyNeural">Neural: Jenny (Female)</option>
          <option value="neural:en-US-AndrewNeural">Neural: Andrew (Male)</option>
          <option value="neural:en-US-GuyNeural">Neural: Guy (Male)</option>
          <option value="">Browser: System Default</option>
          <option value="__mute__">Voice: Visual Only (Mute)</option>
          
        </select>

        <select
          value={colorMode}
          onChange={(e) => {
            const m = Number(e.target.value);
            setColorMode(m);
            sceneRef.current?.setColorMode(m);
          }}
          style={{
            background: '#22222b',
            color: '#eee',
            border: '1px solid #3a3a46',
            padding: '9px 10px',
            borderRadius: 8,
            fontSize: 13,
            cursor: 'pointer'
          }}
        >
          <option value={0}>Theme: Full Color</option>
          <option value={1}>Theme: Phosphor Green</option>
          <option value={2}>Theme: Amber CRT</option>
          <option value={3}>Theme: Mono White</option>
        </select>

        <button
          onClick={() => fileInputRef.current?.click()}
          style={{
            background: '#22222b',
            color: '#eee',
            border: '1px solid #3a3a46',
            padding: '9px 13px',
            borderRadius: 8,
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          Import Photo / .GLB
        </button>

        <button
          onClick={() => {
            const next = !debugLandmarks;
            setDebugLandmarks(next);
            sceneRef.current?.setDebugLandmarks(next);
          }}
          style={{
            background: debugLandmarks ? "#00f5d4" : "#22222b",
            color: debugLandmarks ? "#050505" : "#eee",
            border: "1px solid #3a3a46",
            padding: "9px 13px",
            borderRadius: 8,
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          Landmarks: {debugLandmarks ? "ON" : "OFF"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.glb,.gltf"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleImportFile(file);
          }}
        />

        <div style={{ display: 'flex', gap: 12, fontSize: 12, color: '#aaa', alignItems: 'center' }}>
          <label>
            Size{' '}
            <input
              type="range"
              min={5}
              max={15}
              step={1}
              value={cellSize}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCellSize(v);
                sceneRef.current?.setCellSize(v);
              }}
            />
          </label>
          <label>
            Color{' '}
            <input
              type="range"
              min={0.6}
              max={1.8}
              step={0.05}
              value={saturation}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSaturation(v);
                sceneRef.current?.setSaturation(v);
              }}
            />
          </label>
          <label>
            Contrast{' '}
            <input
              type="range"
              min={0.8}
              max={1.6}
              step={0.05}
              value={contrast}
              onChange={(e) => {
                const v = Number(e.target.value);
                setContrast(v);
                sceneRef.current?.setContrast(v);
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}
