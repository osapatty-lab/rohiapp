import api from './api';

/**
 * Uploads an admin media file with live byte-level progress tracking
 * and AbortController cancellation support.
 */
export async function uploadAdminFile(file, { onProgress, signal } = {}) {
  const formData = new FormData();
  formData.append('file', file);

  const totalFallback = file?.size || 0;
  if (onProgress) {
    onProgress({
      fileName: file?.name || 'file',
      loaded: 0,
      total: totalFallback,
      percent: 0,
      stage: 'uploading'
    });
  }

  const res = await api.post('/admin/upload', formData, {
    timeout: 300000,
    signal,
    onUploadProgress: (evt) => {
      if (!onProgress) return;
      const total = evt.total || totalFallback || 1;
      const loaded = Math.min(evt.loaded || 0, total);
      const rawPct = Math.round((loaded / total) * 100);
      const percent = Math.min(rawPct, 99);
      const stage = loaded >= total ? 'processing' : 'uploading';
      onProgress({
        fileName: file?.name || 'file',
        loaded,
        total,
        percent: stage === 'processing' ? 99 : percent,
        stage
      });
    }
  });

  if (onProgress) {
    onProgress({
      fileName: file?.name || 'file',
      loaded: totalFallback,
      total: totalFallback,
      percent: 100,
      stage: 'done'
    });
  }

  return res.data;
}
