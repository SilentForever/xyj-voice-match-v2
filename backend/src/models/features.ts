// 声学特征（Node 纯 JS 等价于 librosa 的 rms / zcr / pyin / centroid / mfcc）
import { decodeWav, type DecodedAudio } from "./wav.js";
import { config } from "../core/config.js";

export interface Features {
  rms: number;
  zcr: number;
  f0_mean: number;
  spectral_centroid: number;
  mfcc: number[];
}

function rms(samples: Float32Array): number {
  let s = 0;
  for (let i = 0; i < samples.length; i++) s += samples[i] * samples[i];
  return Math.sqrt(s / samples.length);
}

function zcr(samples: Float32Array): number {
  let c = 0;
  for (let i = 1; i < samples.length; i++) {
    if ((samples[i] >= 0) !== (samples[i - 1] >= 0)) c++;
  }
  return c / (samples.length - 1);
}

// 自相关法估算基频 F0（简化 YIN，适配 2C2G）
function estimateF0(samples: Float32Array, sr: number): number {
  const minHz = 70;
  const maxHz = 500;
  const minLag = Math.floor(sr / maxHz);
  const maxLag = Math.floor(sr / minHz);
  const buf = samples.subarray(0, Math.min(samples.length, Math.floor(sr * config.fftDurationSeconds)));
  const N = buf.length;
  if (N < maxLag * 2) return 0;

  const tauMin = minLag;
  const tauMax = Math.min(maxLag, Math.floor(N / 2));
  const d = new Float32Array(tauMax + 1);
  for (let tau = tauMin; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < N - tau; i++) {
      const diff = buf[i] - buf[i + tau];
      sum += diff * diff;
    }
    d[tau] = sum;
  }
  let bestTau = 0;
  let bestVal = Infinity;
  for (let tau = tauMin + 1; tau < tauMax; tau++) {
    if (d[tau] < d[tau - 1] && d[tau] < d[tau + 1] && d[tau] < bestVal) {
      bestVal = d[tau];
      bestTau = tau;
    }
  }
  if (bestTau === 0) return 0;
  return sr / bestTau;
}

// FFT（迭代版 Cooley-Tukey, 2 的幂长度）
function fftPow2(re: Float64Array, im: Float64Array): void {
  const N = re.length;
  let j = 0;
  for (let i = 1; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let curRe = 1, curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const tRe = curRe * re[i + k + len / 2] - curIm * im[i + k + len / 2];
        const tIm = curRe * im[i + k + len / 2] + curIm * re[i + k + len / 2];
        re[i + k + len / 2] = re[i + k] - tRe;
        im[i + k + len / 2] = im[i + k] - tIm;
        re[i + k] += tRe;
        im[i + k] += tIm;
        const nRe = curRe * wRe - curIm * wIm;
        const nIm = curRe * wIm + curIm * wRe;
        curRe = nRe;
        curIm = nIm;
      }
    }
  }
}

function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

function hannWindow(n: number): Float64Array {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return w;
}

// DCT-II (for MFCC)
function dct(x: Float64Array): Float64Array {
  const N = x.length;
  const out = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    let s = 0;
    for (let n = 0; n < N; n++) s += x[n] * Math.cos((Math.PI * (2 * n + 1) * k) / (2 * N));
    out[k] = s;
  }
  return out;
}

// Mel 滤波器组（HTK 风格）
function melFilterBank(numFilters: number, fftSize: number, sr: number): { centers: number[]; weights: number[][] } {
  const melMax = 2595 * Math.log10(1 + sr / 2 / 700);
  const melPts = new Array(numFilters + 2).fill(0).map((_, i) => (melMax * i) / (numFilters + 1));
  const hzPts = melPts.map((m) => 700 * (Math.pow(10, m / 2595) - 1));
  const binPts = hzPts.map((h) => Math.floor((fftSize + 1) * h / sr));
  const weights: number[][] = [];
  for (let m = 1; m <= numFilters; m++) {
    const w = new Array(fftSize / 2 + 1).fill(0);
    const start = binPts[m - 1], center = binPts[m], end = binPts[m + 1];
    for (let k = start; k < center; k++) w[k] = (k - start) / (center - start);
    for (let k = center; k < end; k++) w[k] = (end - k) / (end - center);
    weights.push(w);
  }
  return { centers: binPts, weights };
}

function extract(audio: DecodedAudio): Features {
  const { samples, sampleRate } = audio;
  const _rms = rms(samples);
  const _zcr = zcr(samples);
  const _f0 = estimateF0(samples, sampleRate);

  const fftN = nextPow2(Math.min(samples.length, Math.floor(sampleRate * config.fftDurationSeconds)));
  const win = hannWindow(fftN);
  const re = new Float64Array(fftN);
  const im = new Float64Array(fftN);
  const start = Math.max(0, Math.floor(samples.length / 2 - fftN / 2));
  for (let i = 0; i < fftN; i++) {
    re[i] = (start + i < samples.length ? samples[start + i] : 0) * win[i];
  }
  fftPow2(re, im);
  const mag = new Float64Array(fftN / 2 + 1);
  let centroidSum = 0, magSum = 0;
  for (let k = 0; k <= fftN / 2; k++) {
    const m = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
    mag[k] = m;
    centroidSum += k * m;
    magSum += m;
  }
  const centroid = magSum > 0 ? (centroidSum / magSum) * (sampleRate / fftN) : 0;

  const mfb = melFilterBank(config.mfccNumFilters, fftN, sampleRate);
  const melE = mfb.weights.map((w) => {
    let s = 0;
    for (let k = 0; k < w.length; k++) s += w[k] * mag[k];
    return Math.log(Math.max(s, 1e-10));
  });
  const dctRes = dct(Float64Array.from(melE));
  const mfcc = new Array(config.mfccNumCoeffs).fill(0).map((_, i) => dctRes[i]);

  return {
    rms: _rms,
    zcr: _zcr,
    f0_mean: _f0,
    spectral_centroid: centroid,
    mfcc,
  };
}

export function extractFromWavPath(path: string): Features {
  return extract(decodeWav(path));
}

export function isSilent(samples: Float32Array, threshold: number): boolean {
  if (samples.length === 0) return true;
  return rms(samples) < threshold;
}
