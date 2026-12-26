const fs = require('fs');
const env = require('../config/env');

function isSupabaseStorageConfigured() {
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

// Lightweight in-process semaphore to bound concurrent outbound cloud uploads
// so burst uploads queue gracefully instead of exhausting sockets or RAM.
const maxConcurrent = Math.max(1, Number(env.maxConcurrentUploads) || 4);
let activeUploads = 0;
const uploadWaitQueue = [];

function acquireUploadSlot() {
  if (activeUploads < maxConcurrent) {
    activeUploads += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    uploadWaitQueue.push(resolve);
  });
}

function releaseUploadSlot() {
  activeUploads = Math.max(0, activeUploads - 1);
  if (uploadWaitQueue.length > 0 && activeUploads < maxConcurrent) {
    activeUploads += 1;
    const next = uploadWaitQueue.shift();
    next();
  }
}

/**
 * Streams a multer file from disk to Supabase Storage when configured
 * (permanent cloud storage, immune to Render free-tier restarts).
 * Uses async disk streaming instead of fs.readFileSync to keep event loop
 * responsive and RAM flat even under 100+ concurrent users.
 * Falls back cleanly to local disk when not configured.
 */
async function uploadFileToStorage(file, folder = 'media', req = null) {
  const localUrl = `/uploads/${folder}/${file.filename}`;
  const baseUrl = req ? `${req.protocol}://${req.get('host')}` : env.apiBaseUrl;

  if (!isSupabaseStorageConfigured()) {
    return {
      url: localUrl,
      fullUrl: `${baseUrl}${localUrl}`,
      storage: 'local'
    };
  }

  const objectPath = `${folder}/${file.filename}`;
  const uploadEndpoint = `${env.supabaseUrl}/storage/v1/object/${env.supabaseStorageBucket}/${objectPath}`;

  await acquireUploadSlot();
  let fileStream = null;
  try {
    const stat = await fs.promises.stat(file.path);
    fileStream = fs.createReadStream(file.path);

    const response = await fetch(uploadEndpoint, {
      method: 'POST',
      duplex: 'half',
      signal: AbortSignal.timeout(120000),
      headers: {
        Authorization: `Bearer ${env.supabaseServiceRoleKey}`,
        apikey: env.supabaseServiceRoleKey,
        'Content-Type': file.mimetype || 'application/octet-stream',
        'Content-Length': String(stat.size),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'x-upsert': 'true'
      },
      body: fileStream
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      console.error('[StorageService] Supabase upload failed:', response.status, text);
      return {
        url: localUrl,
        fullUrl: `${baseUrl}${localUrl}`,
        storage: 'local',
        warning: `Cloud storage fallback (HTTP ${response.status})`
      };
    }

    // Remove temporary local file asynchronously once safely persisted in Supabase Storage
    await fs.promises.unlink(file.path).catch(() => {});

    const publicUrl = `${env.supabaseUrl}/storage/v1/object/public/${env.supabaseStorageBucket}/${objectPath}`;
    return {
      url: publicUrl,
      fullUrl: publicUrl,
      storage: 'supabase'
    };
  } catch (err) {
    if (fileStream && !fileStream.destroyed) {
      fileStream.destroy();
    }
    console.error('[StorageService] Supabase upload error:', err.message);
    return {
      url: localUrl,
      fullUrl: `${baseUrl}${localUrl}`,
      storage: 'local',
      warning: 'Cloud storage unreachable, saved locally'
    };
  } finally {
    releaseUploadSlot();
  }
}

module.exports = {
  isSupabaseStorageConfigured,
  uploadFileToStorage
};
