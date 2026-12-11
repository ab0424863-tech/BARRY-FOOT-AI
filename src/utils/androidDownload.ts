import { apiFetch } from './apiFetch';
export interface AndroidDownloadStatus {
  appName: string;
  packageId: string;
  apkAvailable: boolean;
  apkFilename: string;
  apkSizeMB: number | null;
  externalApkUrl: string | null;
  hasDistBuild: boolean;
  directApkEndpoint: string;
  directPackageEndpoint: string;
}

export async function fetchAndroidStatus(): Promise<AndroidDownloadStatus | null> {
  try {
    const res = await apiFetch('/api/android/status');
    if (!res.ok) return null;
    return (await res.json()) as AndroidDownloadStatus;
  } catch {
    return null;
  }
}

/**
 * Triggers a direct binary/file download onto the user's Android device or PC
 * via Blob stream without opening Chrome tabs, external URLs, or menus.
 */
export async function downloadAndroidDirect(mode: 'auto' | 'apk' | 'package' = 'auto'): Promise<{
  ok: boolean;
  downloadedType?: 'apk' | 'package';
  filename?: string;
  error?: string;
}> {
  try {
    let targetEndpoint = '/api/android/download-package';
    let targetFilename = 'BARRY-FOOT-AI-Android-Kit.zip';
    let downloadedType: 'apk' | 'package' = 'package';

    if (mode === 'apk') {
      targetEndpoint = '/api/android/download-apk';
      targetFilename = 'BARRY-FOOT-AI.apk';
      downloadedType = 'apk';
    } else if (mode === 'auto') {
      const status = await fetchAndroidStatus();
      if (!status?.apkAvailable) return { ok: false, error: 'APK non disponible. Aucun ZIP ne sera téléchargé à sa place.' };
      targetEndpoint = '/api/android/download-apk';
      targetFilename = 'BARRY-FOOT-AI.apk';
      downloadedType = 'apk';
    }

    const res = await apiFetch(targetEndpoint, { method: 'GET' });
    if (!res.ok) {
      let msg = `Échec du téléchargement (${res.status})`;
      try {
        const err = await res.json();
        if (err?.error) msg = err.error;
      } catch {}
      return { ok: false, error: msg };
    }

    const blob = await res.blob();
    if (downloadedType === 'apk' && (blob.type !== 'application/vnd.android.package-archive' || blob.size < 1024)) {
      return { ok: false, error: 'Le serveur n’a pas fourni un APK valide.' };
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = targetFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    return { ok: true, downloadedType, filename: targetFilename };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Erreur réseau lors du téléchargement Android.',
    };
  }
}

export async function uploadAndroidApk(
  file: File,
  authToken?: string | null
): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const token =
      authToken ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('BARRY_AUTH_TOKEN') : null) ||
      '';

    const buffer = await file.arrayBuffer();
    const res = await apiFetch('/api/admin/android-apk', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        ...(token ? { 'x-auth-token': token } : {}),
      },
      body: buffer,
    });

    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Impossible de publier le fichier APK.' };
    }

    return { ok: true, message: data.message };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Erreur réseau lors de l’envoi de l’APK.' };
  }
}
