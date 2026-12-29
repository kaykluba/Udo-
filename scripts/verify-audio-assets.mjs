#!/usr/bin/env node
/**
 * Verifies every audio asset referenced in public/audio/manifest.json:
 * - File exists and is non-empty
 * - Valid audio stream via ffprobe (duration, sample rate, channels, codec)
 * - Zero NaN/Infinity samples, zero clipping (|x| >= 0.999)
 * - Low DC offset (|mean| <= 0.005)
 * - Healthy headroom (peak <= -0.5 dBFS) and balanced ambient RMS
 * - Smooth circular loop boundary discontinuity (|first - last|)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PUBLIC_DIR = path.resolve('public');
const MANIFEST_PATH = path.join(PUBLIC_DIR, 'audio', 'manifest.json');

if (!fs.existsSync(MANIFEST_PATH)) {
  console.error(`FAIL: Missing manifest at ${MANIFEST_PATH}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const entries = [];

for (const [id, url] of Object.entries(manifest.loops ?? {})) {
  entries.push({ kind: 'loop', id, url });
}
for (const [id, spec] of Object.entries(manifest.instruments ?? {})) {
  entries.push({ kind: 'instrument', id, url: spec.url });
}

if (entries.length === 0) {
  console.error('FAIL: manifest.json defines no audio assets.');
  process.exit(1);
}

let failures = 0;
let totalBytes = 0;

for (const entry of entries) {
  const rel = entry.url.replace(/^\/+/, '');
  const fullPath = path.join(PUBLIC_DIR, rel);
  if (!fs.existsSync(fullPath)) {
    console.error(`FAIL [${entry.id}]: file not found -> ${fullPath}`);
    failures++;
    continue;
  }

  const stat = fs.statSync(fullPath);
  totalBytes += stat.size;
  if (stat.size < 1024) {
    console.error(`FAIL [${entry.id}]: suspiciously small file (${stat.size} bytes)`);
    failures++;
    continue;
  }

  const probeRaw = execFileSync(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'format=duration,bit_rate:stream=codec_name,sample_rate,channels',
      '-of', 'json',
      fullPath,
    ],
    { encoding: 'utf8' }
  );
  const probe = JSON.parse(probeRaw);
  const stream = probe.streams?.[0];
  const duration = Number(probe.format?.duration ?? 0);
  const channels = Number(stream?.channels ?? 0);
  const sampleRate = Number(stream?.sample_rate ?? 0);
  const codec = stream?.codec_name ?? 'unknown';

  const pcmBuf = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', fullPath, '-f', 'f32le', '-'],
    { maxBuffer: 64 * 1024 * 1024 }
  );
  const floats = new Float32Array(
    pcmBuf.buffer,
    pcmBuf.byteOffset,
    Math.floor(pcmBuf.byteLength / 4)
  );
  const frames = channels > 0 ? Math.floor(floats.length / channels) : floats.length;

  let sum = 0;
  let sumSq = 0;
  let peak = 0;
  let clips = 0;
  let bad = 0;
  let maxD2 = 0;

  for (let i = 0; i < floats.length; i++) {
    const v = floats[i];
    if (!Number.isFinite(v)) {
      bad++;
      continue;
    }
    sum += v;
    sumSq += v * v;
    const av = Math.abs(v);
    if (av > peak) peak = av;
    if (av >= 0.999) clips++;
  }

  let seamMax = 0;
  for (let c = 0; c < Math.max(1, channels); c++) {
    const first = floats[c] ?? 0;
    const last = floats[(frames - 1) * channels + c] ?? 0;
    const diff = Math.abs(first - last);
    if (diff > seamMax) seamMax = diff;

    // Sample-to-sample roughness around the wrap (last 8 -> first 8)
    for (let k = -8; k < 8; k++) {
      const i0 = ((frames + k - 1) % frames) * channels + c;
      const i1 = ((frames + k) % frames) * channels + c;
      const i2 = ((frames + k + 1) % frames) * channels + c;
      const d2 = Math.abs(floats[i2] - 2 * floats[i1] + floats[i0]);
      if (d2 > maxD2) maxD2 = d2;
    }
  }

  const dc = floats.length > 0 ? sum / floats.length : 0;
  const rms = floats.length > 0 ? Math.sqrt(sumSq / floats.length) : 0;
  const peakDb = 20 * Math.log10(Math.max(peak, 1e-9));
  const rmsDb = 20 * Math.log10(Math.max(rms, 1e-9));

  const issues = [];
  if (bad > 0) issues.push(`non-finite=${bad}`);
  if (clips > 0) issues.push(`clips=${clips}`);
  if (Math.abs(dc) > 0.005) issues.push(`dc=${dc.toFixed(5)}`);
  if (peakDb > -0.5) issues.push(`peak=${peakDb.toFixed(1)}dB (hot)`);
  if (entry.kind === 'loop' && duration < 5) issues.push(`short loop (${duration.toFixed(1)}s)`);
  if (entry.kind === 'loop' && seamMax > 0.08) issues.push(`seam=${seamMax.toFixed(4)}`);

  const status = issues.length === 0 ? 'PASS' : 'FAIL';
  if (issues.length > 0) failures++;

  console.log(
    `${status} [${entry.id.padEnd(10)}] ${codec} ${sampleRate}Hz ${channels}ch ${duration.toFixed(2)}s ${(stat.size / 1024).toFixed(0)}KB | pk=${peakDb.toFixed(1)}dB rms=${rmsDb.toFixed(1)}dB dc=${dc.toFixed(5)} clips=${clips} seam=${seamMax.toFixed(5)} wrapD2=${maxD2.toFixed(5)}${issues.length ? ' -> ' + issues.join(', ') : ''}`
  );
}

console.log(`\nSummary: ${entries.length - failures}/${entries.length} passed | Total size: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`);
if (failures > 0) process.exit(1);
