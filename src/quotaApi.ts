import { supabase } from './supabase';

// Client du compteur gratuit / bonus pub tenu par le serveur (api/quota.ts)

export type QuotaFeature = 'summary' | 'quiz' | 'chat';

export interface QuotaStatus {
  legacy: false;
  limit: number;
  maxBonus: number;
  wait: number;
  features: Record<string, { used: number; bonus: number }>;
}

async function post(body: object): Promise<{ status: number; data: any } | null> {
  try {
    const { data: s } = await supabase.auth.getSession();
    const token = s.session?.access_token;
    const res = await fetch('/api/quota', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      /* réponse non JSON */
    }
    return { status: res.status, data };
  } catch {
    return null; // réseau indisponible
  }
}

// { legacy: true } = le serveur n'a pas (encore) le compteur : on garde l'ancien fonctionnement.
// null = serveur injoignable pour l'instant.
export async function fetchQuotaStatus(): Promise<QuotaStatus | { legacy: true } | null> {
  const r = await post({ action: 'status' });
  if (!r) return null;
  if (r.status === 404) return { legacy: true }; // pas de serveur (développement local)
  if (r.status !== 200 || !r.data) return null;
  if (r.data.legacy) return { legacy: true };
  return r.data as QuotaStatus;
}

export type StartResult =
  | { kind: 'legacy' }
  | { kind: 'ok'; id: string; wait: number }
  | { kind: 'limit' }
  | { kind: 'error' };

export async function startServerBonus(feature: QuotaFeature): Promise<StartResult> {
  const r = await post({ action: 'start', feature });
  if (!r) return { kind: 'error' };
  if (r.status === 404 || r.data?.legacy) return { kind: 'legacy' };
  if (r.status === 429) return { kind: 'limit' };
  if (r.status === 200 && r.data?.id) return { kind: 'ok', id: r.data.id, wait: r.data.wait || 30 };
  return { kind: 'error' };
}

export type ClaimResult =
  | { result: 'ok' | 'used' | 'expired' | 'limit' | 'unknown' | 'error' }
  | { result: 'too_early'; secondsLeft: number };

export async function claimServerBonus(id: string): Promise<ClaimResult> {
  const r = await post({ action: 'claim', id });
  if (!r || r.status >= 500 || !r.data) return { result: 'error' };
  if (r.status !== 200) return { result: 'unknown' };
  if (r.data.result === 'too_early') return { result: 'too_early', secondsLeft: Number(r.data.secondsLeft) || 1 };
  const known = ['ok', 'used', 'expired', 'limit', 'unknown'];
  return { result: known.includes(r.data.result) ? r.data.result : 'unknown' };
}
