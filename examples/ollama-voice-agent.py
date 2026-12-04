#!/usr/bin/env python3
"""
Stream local Ollama LLM responses directly to the ASCII Persona bridge.
Usage:
  python3 examples/ollama-voice-agent.py --demo
  python3 examples/ollama-voice-agent.py "Tell me a short story about space" --model llama3.2
"""

import json
import sys
import time
import urllib.request

BRIDGE_URL = "http://localhost:3001/speak"
OLLAMA_URL = "http://localhost:11434/api/chat"


def send_to_avatar(text: str, interrupt: bool = False) -> None:
    clean = text.strip()
    if not clean:
        return
    payload = json.dumps({"text": clean, "interrupt": interrupt}).encode("utf-8")
    req = urllib.request.Request(
        BRIDGE_URL,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        resp.read()
    print(f"[Avatar <-] {clean}")


def run_demo() -> None:
    sample_sentences = [
        "Hello! This is a simulated streaming response from a local language model.",
        "Each sentence is dispatched to the ASCII persona bridge the moment punctuation completes.",
        "That keeps conversation latency low while your avatar speaks naturally.",
    ]
    for idx, sentence in enumerate(sample_sentences):
        send_to_avatar(sentence, interrupt=(idx == 0))
        time.sleep(0.4)


def stream_ollama(prompt: str, model: str = "llama3.2") -> None:
    body = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "stream": True,
    }).encode("utf-8")

    req = urllib.request.Request(
        OLLAMA_URL,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    buffer = ""
    first_sentence = True
    with urllib.request.urlopen(req, timeout=60) as resp:
        for raw_line in resp:
            if not raw_line.strip():
                continue
            chunk = json.loads(raw_line.decode("utf-8"))
            token = chunk.get("message", {}).get("content", "")
            buffer += token
            print(token, end="", flush=True)

            for sep in (". ", "! ", "? ", "\n"):
                if sep in buffer:
                    sentence, buffer = buffer.split(sep, 1)
                    send_to_avatar(sentence + sep.strip(), interrupt=first_sentence)
                    first_sentence = False

    if buffer.strip():
        send_to_avatar(buffer, interrupt=first_sentence)
    print()


if __name__ == "__main__":
    args = sys.argv[1:]
    if "--demo" in args:
        run_demo()
    else:
        model_name = "llama3.2"
        if "--model" in args:
            m_idx = args.index("--model")
            if m_idx + 1 < len(args):
                model_name = args[m_idx + 1]
                del args[m_idx : m_idx + 2]
        user_prompt = " ".join(args) or "Introduce yourself in two short sentences."
        stream_ollama(user_prompt, model=model_name)
