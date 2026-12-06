import React, { useEffect, useRef } from 'react';
import { SYLLABLE_META } from '../data/solresolDictionary';
import { PitchSample } from '../types/solresol';

interface LiveSpectrumCanvasProps {
  analyser: AnalyserNode | null;
  isListening: boolean;
  latestSample: PitchSample | null;
  noiseGateDb: number;
}

export const LiveSpectrumCanvas: React.FC<LiveSpectrumCanvasProps> = ({
  analyser,
  isListening,
  latestSample,
  noiseGateDb,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleRef = useRef<PitchSample | null>(latestSample);
  sampleRef.current = latestSample;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const timeBuf = analyser ? new Float32Array(analyser.fftSize) : null;
    const freqBuf = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(300, Math.floor(rect.width));
      const height = Math.max(160, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const isDark = document.documentElement.classList.contains('dark');
      ctx.fillStyle = isDark ? '#090D16' : '#F1F5F9';
      ctx.fillRect(0, 0, width, height);

      // Subtle reference grid
      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < width; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 0; gy < height; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // Center baseline
      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      if (isListening && analyser && timeBuf && freqBuf) {
        analyser.getFloatTimeDomainData(timeBuf);
        analyser.getByteFrequencyData(freqBuf);

        // Draw low-frequency spectrum bars (first ~140 bins cover ~0-3kHz musical range)
        const visibleBins = Math.min(96, freqBuf.length);
        const barW = width / visibleBins;
        const activeColor = sampleRef.current?.syllable
          ? SYLLABLE_META[sampleRef.current.syllable].colorHex
          : '#06B6D4';

        for (let i = 0; i < visibleBins; i++) {
          const val = freqBuf[i] / 255;
          const barH = val * (height * 0.65);
          ctx.fillStyle = isDark ? 'rgba(6, 182, 212, 0.16)' : 'rgba(8, 145, 178, 0.14)';
          ctx.fillRect(i * barW, height - barH, Math.max(1, barW - 1), barH);
        }

        // Draw real-time oscilloscope waveform
        ctx.beginPath();
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 2;
        const step = Math.max(1, Math.floor(timeBuf.length / width));
        for (let x = 0; x < width; x++) {
          const idx = Math.min(timeBuf.length - 1, x * step);
          const y = height / 2 + timeBuf[idx] * (height * 0.42);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Idle standby calibration trace
        ctx.beginPath();
        ctx.strokeStyle = isDark ? 'rgba(100, 116, 139, 0.45)' : 'rgba(100, 116, 139, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [analyser, isListening]);

  const activeMeta = latestSample?.syllable ? SYLLABLE_META[latestSample.syllable] : null;
  const rmsClamped = latestSample ? Math.max(-80, Math.min(0, latestSample.rmsDb)) : -80;
  const levelPct = Math.round(((rmsClamped + 80) / 80) * 100);
  const gatePct = Math.round(((noiseGateDb + 80) / 80) * 100);

  return (
    <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-100 dark:bg-[#090D16]">
      <canvas
        ref={canvasRef}
        className="w-full h-44 sm:h-52 block cursor-crosshair"
        aria-label="Real-time audio waveform and frequency spectrum"
      />

      {/* Precision Telemetry HUD Overlay */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between pointer-events-none gap-4">
        <div className="bg-white/90 dark:bg-[#07090E]/90 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Detected Pitch
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-white">
              {latestSample?.syllable ?? '—'}
            </span>
            <span className="text-sm font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
              {latestSample?.noteName ?? '--'}
            </span>
            {activeMeta && (
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Cipher {activeMeta.digit}
              </span>
            )}
          </div>
        </div>

        <div className="bg-white/90 dark:bg-[#07090E]/90 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-right">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Frequency · Deviation
          </div>
          <div className="mt-0.5 text-sm sm:text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {latestSample?.hz ? `${latestSample.hz.toFixed(1)} Hz` : '0.0 Hz'}
            <span className="text-slate-400 mx-1.5">/</span>
            <span
              className={
                Math.abs(latestSample?.cents ?? 0) <= 12
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }
            >
              {latestSample?.hz
                ? `${latestSample.cents >= 0 ? '+' : ''}${latestSample.cents}¢`
                : '0¢'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Input Signal Level Bar */}
      <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B101B] flex items-center gap-3">
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          Signal
        </span>
        <div className="relative flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-cyan-500 transition-[width] duration-75"
            style={{ width: `${levelPct}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-500"
            style={{ left: `${gatePct}%` }}
            title={`Noise gate at ${noiseGateDb} dBFS`}
          />
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          {latestSample ? `${Math.round(latestSample.rmsDb)} dBFS` : '-80 dBFS'}
        </span>
      </div>
    </div>
  );
};
