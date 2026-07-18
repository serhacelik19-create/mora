import * as FileSystem from 'expo-file-system/legacy';
import { ApiError, apiBaseUrl, accessToken, unwrapData } from './client';

type UploadResponse = { url?: unknown };

function imageType(uri: string, supplied?: string | null) {
  if (supplied && /^image\/(jpeg|png|webp|heic|heif)$/i.test(supplied)) return supplied.toLowerCase();
  const extension = uri.split('?')[0].split('.').pop()?.toLowerCase();
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  if (extension === 'heic') return 'image/heic';
  if (extension === 'heif') return 'image/heif';
  return 'image/jpeg';
}

/** Uploads a device-local photo and returns a backend URL safe to persist in PostgreSQL. */
export async function uploadImage(uri: string, mimeType?: string | null): Promise<string> {
  const token = await accessToken();
  if (!token) throw new ApiError('Fotoğraf yüklemek için oturum açmalısın.', 401, 'UNAUTHENTICATED');

  const result = await FileSystem.uploadAsync(`${apiBaseUrl()}/api/media/images`, uri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': imageType(uri, mimeType) },
  });
  let payload: unknown;
  try { payload = result.body ? JSON.parse(result.body) : undefined; } catch { payload = undefined; }
  if (result.status < 200 || result.status >= 300) {
    const message = payload && typeof payload === 'object' && 'error' in payload
      ? (payload as { error?: { message?: unknown } }).error?.message
      : undefined;
    throw new ApiError(typeof message === 'string' ? message : 'Fotoğraf sunucuya yüklenemedi.', result.status);
  }
  const data = unwrapData<UploadResponse>(payload);
  if (!data || typeof data.url !== 'string' || !/^https?:\/\//i.test(data.url)) throw new ApiError('Sunucu geçerli bir medya adresi döndürmedi.');
  return data.url;
}
