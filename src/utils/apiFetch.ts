import { Capacitor } from '@capacitor/core';
export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (!path.startsWith('/api/')) return Promise.reject(new Error('Adresse API invalide'));
  const base = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (Capacitor.isNativePlatform() && !base) return Promise.reject(new Error('Serveur HTTPS non configuré.'));
  if (base && !/^https:\/\/[^/]+$/.test(base)) return Promise.reject(new Error('Adresse HTTPS du serveur invalide.'));
  return fetch(base + path, init);
}
