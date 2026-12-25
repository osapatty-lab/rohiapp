const fs = require('fs');
const env = require('../config/env');

function isSupabaseStorageConfigured() {
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

/**
 * Uploads a multer file to Supabase Storage when configured (permanent cloud storage,
 * immune to Render free-tier restarts). Falls back cleanly to local disk when not configured.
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
  const fileBuffer = fs.readFileSync(file.path);

  try {
    const response = await fetch(uploadEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.supabaseServiceRoleKey}`,
        apikey: env.supabaseServiceRoleKey,
        'Content-Type': file.mimetype || 'application/octet-stream',
        'x-upsert': 'true'
      },
      body: fileBuffer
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

    // Remove temporary local file once safely persisted in Supabase Storage
    fs.unlink(file.path, () => {});

    const publicUrl = `${env.supabaseUrl}/storage/v1/object/public/${env.supabaseStorageBucket}/${objectPath}`;
    return {
      url: publicUrl,
      fullUrl: publicUrl,
      storage: 'supabase'
    };
  } catch (err) {
    console.error('[StorageService] Supabase upload error:', err.message);
    return {
      url: localUrl,
      fullUrl: `${baseUrl}${localUrl}`,
      storage: 'local',
      warning: 'Cloud storage unreachable, saved locally'
    };
  }
}

module.exports = {
  isSupabaseStorageConfigured,
  uploadFileToStorage
};
