// 浏览器端：把 webm 录音转成 16-bit PCM mono WAV
// 避免依赖 ffmpeg / WebM 解码服务
// 参考 MDN: https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData

const TARGET_SR = 16000; // 与后端 sampleRate 对齐

export interface WavResult {
  blob: Blob;
  filename: string;
  durationSec: number;
}

/**
 * 把任意浏览器录音 Blob（webm/opus）转成 16kHz mono 16-bit PCM WAV
 */
export async function blobToWav(input: Blob): Promise<WavResult> {
  const arrayBuffer = await input.arrayBuffer();

  // 用 OfflineAudioContext 强制 16kHz 重采样到 mono
  // 先用临时 AudioContext 解码出原始 PCM
  const tmpCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await tmpCtx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    try { await tmpCtx.close(); } catch {}
  }

  // 重采样到 16kHz + 单声道
  const numSamples = Math.ceil(audioBuffer.duration * TARGET_SR);
  const offlineCtx = new OfflineAudioContext(1, numSamples, TARGET_SR);
  const src = offlineCtx.createBufferSource();
  src.buffer = audioBuffer;
  src.connect(offlineCtx.destination);
  src.start(0);
  const rendered = await offlineCtx.startRendering();
  const mono = rendered.getChannelData(0);

  // 编码成 16-bit PCM WAV
  const wavBuffer = encodeWav16(mono, TARGET_SR);
  const blob = new Blob([wavBuffer], { type: "audio/wav" });

  return {
    blob,
    filename: `recording-${Date.now()}.wav`,
    durationSec: audioBuffer.duration,
  };
}

function encodeWav16(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = samples.length * (bitsPerSample / 8);
  const bufferSize = 44 + dataSize;
  const buffer = new ArrayBuffer(bufferSize);
  const view = new DataView(buffer);

  // RIFF header
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  // fmt chunk
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  // data chunk
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  // PCM samples
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return buffer;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}
