let audioCtx: AudioContext | null = null;

// Two-tone "ding" played when a new chat message arrives, generated with the
// Web Audio API so no audio asset needs to ship with the app.
export function playMessageSound(): void {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const ctx = audioCtx;
    const now = ctx.currentTime;

    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);

      const start = now + i * 0.12;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  } catch { /* audio not available / blocked until user interacts with page */ }
}

// Plays a sustained dual-tone burst, used by the ringtone/ringback loops below.
function playTone(freqs: number[], duration: number): void {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const ctx = audioCtx;
    const now = ctx.currentTime;

    freqs.forEach(freq => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.15, now + 0.05);
      gain.gain.setValueAtTime(0.15, now + duration - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.start(now);
      osc.stop(now + duration);
    });
  } catch { /* audio not available / blocked until user interacts with page */ }
}

let ringtoneInterval: ReturnType<typeof setInterval> | null = null;
let ringbackInterval: ReturnType<typeof setInterval> | null = null;

// Repeating "phone ringing" pattern for an incoming call - a dual-tone burst
// every 2 seconds until stopRingtone() is called.
export function playRingtone(): void {
  if (ringtoneInterval) return;
  playTone([480, 620], 1);
  ringtoneInterval = setInterval(() => playTone([480, 620], 1), 2000);
}

export function stopRingtone(): void {
  if (ringtoneInterval) {
    clearInterval(ringtoneInterval);
    ringtoneInterval = null;
  }
}

// Repeating "calling…" ringback tone for an outgoing call - a longer
// dual-tone burst every 3 seconds until stopRingback() is called.
export function playRingback(): void {
  if (ringbackInterval) return;
  playTone([440, 480], 1.5);
  ringbackInterval = setInterval(() => playTone([440, 480], 1.5), 3000);
}

export function stopRingback(): void {
  if (ringbackInterval) {
    clearInterval(ringbackInterval);
    ringbackInterval = null;
  }
}
