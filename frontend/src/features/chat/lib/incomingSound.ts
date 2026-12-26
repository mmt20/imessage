let audioContext: AudioContext | undefined;

export function playIncomingSound() {
    try {
        audioContext ??= new AudioContext();
        const context = audioContext;
        if (context.state !== "running") {
            if (context.state === "suspended") void context.resume().catch(() => undefined);
            return;
        }
        const start = context.currentTime;
        for (const [offset, frequency] of [[0, 587.33], [0.11, 880]]) {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            const time = start + offset;
            oscillator.type = "sine";
            oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(0.06, time + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
            oscillator.connect(gain);
            gain.connect(context.destination);
            oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
            oscillator.start(time);
            oscillator.stop(time + 0.12);
        }
    } catch {
        // Audio may be unavailable or blocked by the browser.
    }
}
