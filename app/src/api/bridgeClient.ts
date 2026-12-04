export interface BridgeCommand {
  type: 'speak' | 'stop';
  text?: string;
  interrupt?: boolean;
}

export function connectBridge(onCommand: (cmd: BridgeCommand) => void): () => void {
  let ws: WebSocket | null = null;
  let retryTimer: number | null = null;
  let closed = false;

  const connect = () => {
    if (closed) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.hostname}:3001`;

    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as BridgeCommand;
          onCommand(data);
        } catch {
          // Ignore malformed external frames
        }
      };
      ws.onclose = () => {
        if (!closed) {
          retryTimer = window.setTimeout(connect, 3000);
        }
      };
      ws.onerror = () => {
        ws?.close();
      };
    } catch {
      retryTimer = window.setTimeout(connect, 3000);
    }
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer !== null) window.clearTimeout(retryTimer);
    ws?.close();
  };
}
