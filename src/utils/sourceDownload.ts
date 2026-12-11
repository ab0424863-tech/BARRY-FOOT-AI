import { apiFetch } from './apiFetch';
/**
 * Triggers a secure client-side download of the clean BARRY FOOT AI source code ZIP archive.
 */
export async function downloadSourceCodeArchive(authToken?: string | null): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const token =
      authToken ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('BARRY_AUTH_TOKEN') : null) ||
      '';

    const res = await apiFetch('/api/admin/download-source', {
      method: 'GET',
      headers: token ? { 'x-auth-token': token } : {},
    });

    if (!res.ok) {
      let errMsg = `Échec du téléchargement (${res.status})`;
      try {
        const errData = await res.json();
        if (errData?.error) errMsg = errData.error;
      } catch {}
      return { ok: false, error: errMsg };
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BARRY-FOOT-AI-source.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Erreur réseau lors du téléchargement.' };
  }
}
