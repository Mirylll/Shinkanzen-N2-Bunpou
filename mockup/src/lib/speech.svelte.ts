/** Trạng thái đọc tiếng Nhật bằng Web Speech API (chỉ chạy phía trình duyệt). */
export const speech = $state({
  supported: false,
  speakingKey: null as string | null,
});

let initialized = false;
let safetyTimer: ReturnType<typeof setTimeout> | undefined;

function clearSafetyTimer() {
  if (safetyTimer) {
    clearTimeout(safetyTimer);
    safetyTimer = undefined;
  }
}

function pickJapaneseVoice(): SpeechSynthesisVoice | null {
  try {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((voice) => voice.lang?.toLowerCase() === 'ja-jp' && voice.localService) ??
      voices.find((voice) => voice.lang?.toLowerCase() === 'ja-jp') ??
      voices.find((voice) => voice.lang?.toLowerCase().startsWith('ja')) ??
      null
    );
  } catch {
    return null;
  }
}

export function initSpeech() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  try {
    speech.supported =
      'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
    if (speech.supported) {
      window.speechSynthesis.getVoices();
    }
  } catch {
    speech.supported = false;
  }
}

export function stopSpeech() {
  clearSafetyTimer();
  speech.speakingKey = null;
  if (typeof window === 'undefined') return;
  try {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch {
    /* bỏ qua */
  }
}

export function speakJapanese(text: string, key: string) {
  initSpeech();
  if (!speech.supported) return;
  const clean = text.trim();
  if (!clean) return;

  if (speech.speakingKey === key) {
    stopSpeech();
    return;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    clearSafetyTimer();

    const utterance = new window.SpeechSynthesisUtterance(clean);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    const voice = pickJapaneseVoice();
    if (voice) utterance.voice = voice;

    const finish = () => {
      if (speech.speakingKey !== key) return;
      clearSafetyTimer();
      speech.speakingKey = null;
    };

    utterance.onend = finish;
    utterance.onerror = finish;

    speech.speakingKey = key;
    synth.speak(utterance);
    // Một số trình duyệt không bắn onend khi giọng đọc không khả dụng.
    safetyTimer = setTimeout(finish, Math.min(30000, 2500 + clean.length * 260));
  } catch {
    speech.speakingKey = null;
  }
}
