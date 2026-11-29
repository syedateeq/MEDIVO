import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const apkOutputsDir = path.join(frontendDir, 'android', 'app', 'build', 'outputs', 'apk');
const publicDownloadsDir = path.join(frontendDir, 'public', 'downloads');
const targetApkPath = path.join(publicDownloadsDir, 'medivo-latest.apk');
const metaPath = path.join(publicDownloadsDir, 'apk-meta.json');

const CANDIDATES = [
  { path: path.join(apkOutputsDir, 'release', 'app-release.apk'), buildType: 'release' },
  { path: path.join(apkOutputsDir, 'release', 'app-release-unsigned.apk'), buildType: 'release-unsigned' },
  { path: path.join(apkOutputsDir, 'debug', 'app-debug.apk'), buildType: 'debug' },
];

function findLatestApk() {
  const existing = CANDIDATES
    .filter((c) => fs.existsSync(c.path))
    .map((c) => ({ ...c, stat: fs.statSync(c.path) }));

  if (existing.length === 0) return null;

  // Prefer release if present, otherwise most recently modified APK
  const release = existing.find((e) => e.buildType === 'release');
  if (release) return release;

  existing.sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
  return existing[0];
}

const latest = findLatestApk();
if (!latest) {
  if (fs.existsSync(targetApkPath)) {
    console.log('[sync-apk] No new APK in android/build/outputs, keeping existing public/downloads/medivo-latest.apk');
    process.exit(0);
  }
  console.warn('[sync-apk] No Android APK found in android/app/build/outputs/apk/. Skipping copy.');
  process.exit(0);
}

fs.mkdirSync(publicDownloadsDir, { recursive: true });
fs.copyFileSync(latest.path, targetApkPath);

const meta = {
  fileName: 'MEDIVO.apk',
  downloadUrl: '/downloads/medivo-latest.apk',
  buildType: latest.buildType,
  sizeBytes: latest.stat.size,
  sizeMB: (latest.stat.size / (1024 * 1024)).toFixed(2),
  updatedAt: new Date(latest.stat.mtimeMs).toISOString(),
};

fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
console.log(`[sync-apk] Published ${latest.buildType} APK (${meta.sizeMB} MB) -> public/downloads/medivo-latest.apk`);
