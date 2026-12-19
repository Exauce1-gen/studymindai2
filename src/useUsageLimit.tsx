import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from './supabase';

type Feature = 'summary' | 'quiz' | 'exam' | 'chat';

interface UsageLimit {
  canUse: boolean;
  usageCount: number;
  maxUsage: number;
  resetTime: string;
  loading: boolean;
  incrementUsage: () => Promise<void>;
  grantBonus: () => Promise<boolean>;
}

const MAX_FREE_USAGE = 3; // 3 utilisations gratuites par jour (par fonctionnalité)

const todayStr = () => new Date().toISOString().split('T')[0];
const cacheKey = (uid: string, f: Feature) => `usage_${uid}_${f}_${todayStr()}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function readCache(uid: string, f: Feature): number | null {
  try {
    const v = localStorage.getItem(cacheKey(uid, f));
    return v === null ? null : parseInt(v, 10) || 0;
  } catch {
    return null;
  }
}
function writeCache(uid: string, f: Feature, n: number) {
  try {
    localStorage.setItem(cacheKey(uid, f), String(n));
  } catch {
    /* ignoré */
  }
}

interface Row {
  id: string | number;
  usage_count: number;
}

// Lit TOUTES les lignes du jour (il peut y en avoir plusieurs si un doublon a été créé)
// et renvoie null si la lecture échoue (jamais "0" par défaut : une erreur n'est pas "aucune utilisation").
async function readRows(uid: string, f: Feature): Promise<Row[] | null> {
  const { data, error } = await supabase
    .from('user_usage')
    .select('id, usage_count')
    .eq('user_id', uid)
    .eq('feature_type', f)
    .eq('date', todayStr())
    .order('id', { ascending: true });
  if (error) {
    console.error('Lecture du compteur impossible:', error.message);
    return null;
  }
  return (data as Row[]) ?? [];
}

const sum = (rows: Row[]) => rows.reduce((t, r) => t + (r.usage_count || 0), 0);

// Écrit le total du jour dans la première ligne et remet les éventuels doublons à 0.
async function writeTotal(uid: string, f: Feature, rows: Row[], total: number): Promise<boolean> {
  if (rows.length === 0) {
    if (total <= 0) return true;
    const { error } = await supabase
      .from('user_usage')
      .insert({ user_id: uid, feature_type: f, date: todayStr(), usage_count: total });
    return !error;
  }
  const { error } = await supabase
    .from('user_usage')
    .update({ usage_count: total })
    .eq('id', rows[0].id);
  if (error) return false;
  for (const extra of rows.slice(1)) {
    if (extra.usage_count > 0) {
      await supabase.from('user_usage').update({ usage_count: 0 }).eq('id', extra.id);
    }
  }
  return true;
}

// Lecture avec quelques nouvelles tentatives (réseau mobile, session en cours de renouvellement)
async function readRowsWithRetry(uid: string, f: Feature, attempts = 3): Promise<Row[] | null> {
  for (let i = 0; i < attempts; i++) {
    const rows = await readRows(uid, f);
    if (rows) return rows;
    if (i < attempts - 1) await wait(1200 * (i + 1));
  }
  return null;
}

export function useUsageLimit(featureType: Feature): UsageLimit {
  const { user, userProfile } = useAuth();
  const uid = user?.id;
  const isPremium = userProfile?.is_premium || false;

  const [usageCount, setUsageCount] = useState<number>(() =>
    uid ? readCache(uid, featureType) ?? 0 : 0
  );
  const [loading, setLoading] = useState(true);

  // Évite qu'une ancienne lecture (arrivée en retard) n'écrase une valeur plus récente
  const seq = useRef(0);
  const countRef = useRef(usageCount);
  countRef.current = usageCount;

  const apply = (n: number) => {
    setUsageCount(n);
    countRef.current = n;
    if (uid) writeCache(uid, featureType, n);
  };

  const checkUsage = useCallback(async () => {
    if (!uid) return;
    if (isPremium) {
      setUsageCount(0);
      setLoading(false);
      return;
    }
    const mine = ++seq.current;
    const rows = await readRowsWithRetry(uid, featureType);
    if (mine !== seq.current) return; // une action plus récente a eu lieu entre-temps
    if (rows) {
      apply(sum(rows));
    } else {
      // Lecture impossible : on garde la dernière valeur connue (jamais de remise à zéro)
      const cached = readCache(uid, featureType);
      if (cached !== null) setUsageCount(cached);
    }
    setLoading(false);
  }, [uid, featureType, isPremium]);

  useEffect(() => {
    if (!uid) return;
    const cached = readCache(uid, featureType);
    if (cached !== null) setUsageCount(cached);
    checkUsage();
  }, [uid, featureType, isPremium]);

  // Au retour dans l'onglet (ex : après une pub), on resynchronise avec la base
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkUsage();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [checkUsage]);

  const incrementUsage = async () => {
    if (!uid || isPremium) return;
    seq.current++;
    const rows = await readRowsWithRetry(uid, featureType);
    if (!rows) {
      // Base injoignable : on compte quand même localement pour ne pas offrir d'utilisation gratuite
      apply(countRef.current + 1);
      return;
    }
    const total = sum(rows) + 1;
    await writeTotal(uid, featureType, rows, total);
    apply(total);
  };

  // Bonus (pub regardée) : retire 1 utilisation du compteur du jour, sans passer sous 0.
  // Renvoie false si le bonus n'a pas pu être enregistré (pour pouvoir réessayer).
  const grantBonus = async (): Promise<boolean> => {
    if (!uid || isPremium) return true;
    seq.current++;
    const rows = await readRowsWithRetry(uid, featureType, 4);
    if (!rows) return false;
    const total = Math.max(0, sum(rows) - 1);
    const ok = await writeTotal(uid, featureType, rows, total);
    if (!ok) return false;
    apply(total);
    return true;
  };

  const getResetTime = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    return tomorrow.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  };

  return {
    canUse: isPremium || usageCount < MAX_FREE_USAGE,
    usageCount: isPremium ? 0 : usageCount,
    maxUsage: MAX_FREE_USAGE,
    resetTime: getResetTime(),
    loading,
    incrementUsage,
    grantBonus
  };
}

// Export aussi la fonction pour incrémenter depuis les composants
export async function incrementFeatureUsage(userId: string, featureType: Feature) {
  try {
    const rows = await readRowsWithRetry(userId, featureType);
    if (!rows) return;
    await writeTotal(userId, featureType, rows, sum(rows) + 1);
    writeCache(userId, featureType, sum(rows) + 1);
  } catch (error) {
    console.error('Error incrementing usage:', error);
  }
}
