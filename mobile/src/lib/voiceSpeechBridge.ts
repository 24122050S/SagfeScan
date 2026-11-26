import * as Speech from "expo-speech";

let cachedViVoiceId: string | undefined;
let voiceLookupDone = false;

async function resolveBestVietnameseVoice(): Promise<string | undefined> {
  if (voiceLookupDone) return cachedViVoiceId;
  voiceLookupDone = true;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const viVoices = voices.filter((v) =>
      String(v.language || "")
        .toLowerCase()
        .startsWith("vi")
    );
    const enhanced = viVoices.find(
      (v) => String(v.quality || "").toLowerCase() === "enhanced"
    );
    cachedViVoiceId = (enhanced || viVoices[0])?.identifier;
  } catch {
    cachedViVoiceId = undefined;
  }
  return cachedViVoiceId;
}

export async function speakVietnameseText(
  text: string,
  callbacks?: {
    onStart?: () => void;
    onFinishOrStop?: () => void;
  }
): Promise<void> {
  try {
    await Speech.stop();
    const voiceId = await resolveBestVietnameseVoice();
    Speech.speak(text, {
      language: "vi-VN",
      voice: voiceId,
      // Tốc độ 0.94 rõ chữ, trầm ấm và dễ nghe cho ông bà lớn tuổi
      rate: 0.94,
      pitch: 1.0,
      onStart: () => callbacks?.onStart?.(),
      onDone: () => callbacks?.onFinishOrStop?.(),
      onStopped: () => callbacks?.onFinishOrStop?.(),
      onError: () => callbacks?.onFinishOrStop?.(),
    });
  } catch {
    callbacks?.onFinishOrStop?.();
  }
}

export async function stopSpeakingNow(): Promise<void> {
  try {
    await Speech.stop();
  } catch {
    // ignore
  }
}
