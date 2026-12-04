// Entry point of the background clock worker: posts a beat every N milliseconds while started. Timers in a worker are
// not paused with a hidden tab the way animation frames are, so the game keeps stepping its simulation.

/** What the page sends: start beating every `intervalMs`, or stop. */
export type BackgroundClockRequest = { readonly type: 'start'; readonly intervalMs: number } | { readonly type: 'stop' };

/** The parts of the worker's global scope used here (the DOM lib types `self` as a window). */
interface WorkerScope {
  onmessage: ((event: MessageEvent<BackgroundClockRequest>) => void) | null;
  postMessage(message: 'beat'): void;
}

const scope = self as unknown as WorkerScope;
let timer: ReturnType<typeof setInterval> | null = null;

scope.onmessage = (event: MessageEvent<BackgroundClockRequest>): void => {
  if (timer !== null) clearInterval(timer);
  timer = null;
  const request = event.data;
  if (request.type === 'start') timer = setInterval(() => scope.postMessage('beat'), request.intervalMs);
};
