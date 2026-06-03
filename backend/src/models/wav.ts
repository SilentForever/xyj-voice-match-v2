// 极简 WAV 解码（仅支持 16-bit PCM + 32-bit float），无外部依赖
import fs from "node:fs";

export interface DecodedAudio {
  samples: Float32Array; // mono, [-1, 1]
  sampleRate: number;
}

function readFourCC(buf: Buffer, off: number): string {
  return buf.toString("ascii", off, off + 4);
}

function readUint32LE(buf: Buffer, off: number): number {
  return buf.readUInt32LE(off);
}
function readUint16LE(buf: Buffer, off: number): number {
  return buf.readUInt16LE(off);
}
function readInt32LE(buf: Buffer, off: number): number {
  return buf.readInt32LE(off);
}

export function decodeWav(filePath: string): DecodedAudio {
  const buf = fs.readFileSync(filePath);
  if (readFourCC(buf, 0) !== "RIFF" || readFourCC(buf, 8) !== "WAVE") {
    throw new Error(`not a WAV file: RIFF=${readFourCC(buf, 0)} WAVE=${readFourCC(buf, 8)}`);
  }

  let off = 12;
  let fmt: { channels: number; sampleRate: number; bitsPerSample: number; audioFormat: number } | null = null;
  let dataOff = 0;
  let dataSize = 0;

  while (off + 8 <= buf.length) {
    const id = readFourCC(buf, off);
    const size = readUint32LE(buf, off + 4);
    const payloadOff = off + 8;
    if (id === "fmt ") {
      const audioFormat = readUint16LE(buf, payloadOff);
      const channels = readUint16LE(buf, payloadOff + 2);
      const sampleRate = readUint32LE(buf, payloadOff + 4);
      const bitsPerSample = readUint16LE(buf, payloadOff + 14);
      fmt = { channels, sampleRate, bitsPerSample, audioFormat };
      off = payloadOff + size + (size % 2);
    } else if (id === "data") {
      dataOff = payloadOff;
      dataSize = size;
      break;
    } else {
      // 跳过 LIST / INFO / JUNK / bext 等未知块
      off = payloadOff + size + (size % 2);
    }
  }

  if (!fmt) throw new Error("fmt chunk missing");
  if (dataOff === 0) throw new Error("data chunk missing");

  const { audioFormat, channels, sampleRate, bitsPerSample } = fmt;
  const totalSamples = dataSize / (bitsPerSample / 8);
  const frames = totalSamples / channels;
  const samples = new Float32Array(frames);

  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) {
      const sampleOff = dataOff + (i * channels + c) * (bitsPerSample / 8);
      let v = 0;
      if (audioFormat === 1 && bitsPerSample === 16) {
        v = buf.readInt16LE(sampleOff) / 32768;
      } else if (audioFormat === 3 && bitsPerSample === 32) {
        v = buf.readFloatLE(sampleOff);
      } else if (audioFormat === 1 && bitsPerSample === 8) {
        v = (buf.readUInt8(sampleOff) - 128) / 128;
      } else if (audioFormat === 1 && bitsPerSample === 24) {
        const b0 = buf.readUInt8(sampleOff);
        const b1 = buf.readUInt8(sampleOff + 1);
        const b2 = buf.readInt8(sampleOff + 2);
        v = ((b2 << 16) | (b1 << 8) | b0) / 8388608;
      } else if (audioFormat === 1 && bitsPerSample === 32) {
        v = buf.readInt32LE(sampleOff) / 2147483648;
      } else {
        throw new Error(`unsupported WAV format=${audioFormat} bits=${bitsPerSample}`);
      }
      sum += v;
    }
    samples[i] = sum / channels;
  }

  return { samples, sampleRate };
}

// 简易 WebM/Opus 解码占位：检测到非 WAV 时回退到静音特征
// 真实部署建议用 ffmpeg 转码；此处用 ffmpeg 子进程
import { spawn } from "node:child_process";

export function decodeAnyToWav(srcPath: string): Promise<string> {
  // 用 ffmpeg 转为 16k mono wav
  return new Promise((resolve, reject) => {
    const out = srcPath + ".decoded.wav";
    const ff = spawn("ffmpeg", ["-y", "-i", srcPath, "-ac", "1", "-ar", "16000", "-f", "wav", out]);
    let stderr = "";
    ff.stderr.on("data", (d) => (stderr += d.toString()));
    ff.on("error", reject);
    ff.on("close", (code) => {
      if (code === 0) resolve(out);
      else reject(new Error(`ffmpeg failed (${code}): ${stderr.slice(-200)}`));
    });
  });
}
