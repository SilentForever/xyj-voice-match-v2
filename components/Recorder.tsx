"use client";
import { useEffect, useRef, useState } from "react";

interface RecorderProps {
  active: boolean;
  durationMs: number;
  onDone: (blob: Blob) => void;
  onError?: (msg: string) => void;
}

export default function Recorder({ active, durationMs, onDone, onError }: RecorderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const acRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const [remaining, setRemaining] = useState<number>(0);

  useEffect(() => {
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (active) {
      start();
    } else {
      stopAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  async function start() {
    try {
      chunksRef.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
      acRef.current = ac;
      const src = ac.createMediaStreamSource(stream);
      sourceRef.current = src;
      const analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      src.connect(analyser);
      analyserRef.current = analyser;
      draw();

      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const rec = new MediaRecorder(stream, { mimeType: mime });
      recRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        onDone(blob);
      };
      rec.start(100);
      startedAtRef.current = performance.now();
      setRemaining(durationMs);
      const tick = () => {
        if (!recRef.current || recRef.current.state !== "recording") return;
        const elapsed = performance.now() - startedAtRef.current;
        setRemaining(Math.max(0, durationMs - elapsed));
        if (elapsed >= durationMs) {
          recRef.current.stop();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch (e: any) {
      onError?.(e?.message || "无法访问麦克风");
    }
  }

  function stopAll() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    try {
      recRef.current?.state === "recording" && recRef.current.stop();
    } catch {}
    try {
      sourceRef.current?.disconnect();
    } catch {}
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {}
    try {
      acRef.current?.close();
    } catch {}
    recRef.current = null;
    sourceRef.current = null;
    analyserRef.current = null;
    streamRef.current = null;
    acRef.current = null;
  }

  function draw() {
    const cvs = canvasRef.current;
    const an = analyserRef.current;
    if (!cvs || !an) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;
    const buf = new Uint8Array(an.fftSize);
    const W = cvs.width;
    const H = cvs.height;

    const loop = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteTimeDomainData(buf);
      ctx.clearRect(0, 0, W, H);
      // 中心线
      ctx.strokeStyle = "rgba(232,185,107,0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, H / 2);
      ctx.lineTo(W, H / 2);
      ctx.stroke();

      // 波形
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#c9302c";
      ctx.shadowColor = "rgba(201,48,44,0.5)";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      const slice = W / buf.length;
      for (let i = 0; i < buf.length; i++) {
        const v = buf[i] / 128.0; // 0..2
        const y = (v * H) / 2;
        const x = i * slice;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      rafRef.current = requestAnimationFrame(loop);
    };
    loop();
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={520} height={120} className="rounded-lg bg-rice/60 border border-gold/40" />
      {active && (
        <div className="text-vermilion font-seal text-lg tracking-widest">
          录音中 · 剩余 {(remaining / 1000).toFixed(1)}s
        </div>
      )}
    </div>
  );
}
