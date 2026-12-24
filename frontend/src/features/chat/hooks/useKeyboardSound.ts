export interface UseKeyboardSoundReturn {
    playRandomKeyStrokeSound: () => void;
}

// audio setup
const keyStrokeSounds: HTMLAudioElement[] = [
    new Audio("/sounds/keystroke1.mp3"),
    new Audio("/sounds/keystroke2.mp3"),
    new Audio("/sounds/keystroke3.mp3"),
    new Audio("/sounds/keystroke4.mp3"),
];

export function useKeyboardSound(): UseKeyboardSoundReturn {
    const playRandomKeyStrokeSound = (): void => {
        const randomSound = keyStrokeSounds[Math.floor(Math.random() * keyStrokeSounds.length)];

        if (randomSound) {
            randomSound.currentTime = 0; // this is for a better UX, def add this
            randomSound.play().catch((error: unknown) => console.log("Audio play failed:", error));
        }
    };

    return { playRandomKeyStrokeSound };
}
