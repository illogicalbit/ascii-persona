# ASCII Persona

![ASCII Persona Preview](docs/preview.png)

An experimental real-time, full-color 3D ASCII speaking avatar engine built with **Three.js**, **GLSL shaders**, **MediaPipe 478-point face landmarks**, and **Web Audio API lip-sync**. Drop in any portrait photo (or rigged `.glb` head) to auto-rig an expressive, terminal-styled persona that speaks via neural TTS or connects directly to local LLMs like **Ollama**.

## Key Features

* **Instant Photo Auto-Rigging:** Drag and drop any `.png`, `.jpg`, or `.webp` portrait onto the window to detect 478 facial landmarks offline via bundled MediaPipe WASM and generate an animated 3D talking mesh.
* **Interactive Landmark Calibration:** Toggle **Landmarks: ON** in the bottom HUD to display live eye and lip contours with real-time sliders (**Eye Spacing**, **Eye Height**, **Eye Size**, **Mouth Height**). Custom calibrations save automatically per image in `localStorage`.
* **Neural TTS & Audio-Reactive Lip-Sync:** Built-in `GET /tts` endpoint (`msedge-tts`) with female and male neural voices (**Aria**, **Jenny**, **Andrew**, **Guy**) analyzed in real time via the Web Audio API to drive natural lip separation and inner-mouth articulation.
* **CRT Color Themes:** Switch live between **Full Color**, **Phosphor Green**, **Amber CRT**, and **Mono White** in the GPU fragment shader.
* **LLM & Agent Bridge (`POST /speak`):** Local HTTP + WebSocket bridge on port `3001` with a ready-to-run streaming Python integration in `examples/ollama-voice-agent.py`.
* **Keyboard Shortcuts:** Press `Enter` in the text box to speak, `Escape` to stop speech immediately, and `H` to toggle the auto-hiding HUD.

## Quickstart

```bash
npm install
npm run dev
```

* **Frontend UI:** `http://localhost:5173`
* **Bridge & Neural TTS Server:** `http://localhost:3001` (`POST /speak`, `GET /tts`)

## Connect to Ollama or Any Local Agent

Run the included zero-dependency Python streamer:

```bash
# Test streaming sentence dispatch without Ollama installed
python3 examples/ollama-voice-agent.py --demo

# Stream live responses from a local Ollama model
python3 examples/ollama-voice-agent.py "Introduce yourself in two sentences." --model llama3.2
```

Or trigger speech from any language via `curl`:

```bash
curl -X POST http://localhost:3001/speak \
  -H "Content-Type: application/json" \
  -d '{"text": "Hello from your local AI assistant!", "interrupt": true}'
```

## Testing & Coverage

This project uses **Vitest** for unit and backend integration testing (with V8 code coverage) and **Playwright** for headless Chromium WebGL end-to-end verification.

### Unit, Integration & Coverage Tests (Vitest)
```bash
# Run all 19 unit & API integration tests
npx vitest run

# Run tests with V8 code coverage summary table
npx vitest run --coverage

# Open the interactive HTML coverage report
xdg-open coverage/index.html
```

### End-to-End WebGL & UI Tests (Playwright)
```bash
# Install Chromium browser binary (first-time setup)
npx playwright install chromium

# Run all 5 end-to-end WebGL & UI verification tests
npx playwright test
```

## License

MIT
