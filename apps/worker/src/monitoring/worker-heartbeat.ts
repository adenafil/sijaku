const DEFAULT_HEARTBEAT_INTERVAL_MS = 60_000;

type FetchLike = typeof fetch;

type HeartbeatOptions = {
  url?: string;
  intervalMs?: number;
  fetchImpl?: FetchLike;
  warn?: (message: string, error?: unknown) => void;
};

export async function sendWorkerHeartbeat(
  url: string,
  fetchImpl: FetchLike = fetch,
): Promise<boolean> {
  try {
    const response = await fetchImpl(url, { method: 'GET' });
    return response.ok;
  } catch {
    return false;
  }
}

export function startWorkerHeartbeat({
  url = process.env.WORKER_HEARTBEAT_URL,
  intervalMs = Number(process.env.WORKER_HEARTBEAT_INTERVAL_MS ?? DEFAULT_HEARTBEAT_INTERVAL_MS),
  fetchImpl = fetch,
  warn = (message, error) => console.warn(message, error),
}: HeartbeatOptions = {}): () => void {
  if (!url) {
    warn('Worker heartbeat is disabled because WORKER_HEARTBEAT_URL is not configured');
    return () => undefined;
  }

  const normalizedInterval = Number.isFinite(intervalMs) && intervalMs > 0
    ? intervalMs
    : DEFAULT_HEARTBEAT_INTERVAL_MS;

  const emitHeartbeat = async () => {
    const delivered = await sendWorkerHeartbeat(url, fetchImpl);

    if (!delivered) {
      warn('Worker heartbeat delivery failed');
    }
  };

  void emitHeartbeat();

  const intervalId = setInterval(() => {
    void emitHeartbeat();
  }, normalizedInterval);

  return () => {
    clearInterval(intervalId);
  };
}
