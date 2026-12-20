import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from './supabase';
import { fetchQuotaStatus } from './quotaApi';

type Feature = 'summary' | 'quiz' | 'exam' | 'chat';
export type UsageMode = 'unknown' | 'server' | 'legacy';

interface UsageLimit {
  canUse: boolean;
  usageCount: number;
  maxUsage: number;
  resetTime: string;
  loading: boolean;
  mode: UsageMode;
  bonusLeft?: number; // mode serveur : bonus pub encore disponibles aujourd'hui
  incrementUsage: () => Promise<void>;
  refreshUsage: () => Promise<void>;
  grantBonus: () => Promise<boolean>; // ancien mode uniquement
}

const MAX_FREE_USAGE = 3; // 3 utilisations gratuites par jour (par fonctionnalité)

const todayStr = () => new Date().toISOString().split('T')[0];
const cacheKey = (uid: string, f: Feature) => `usage_${uid}_${f}_${todayStr()}`;
const srvCacheKey = (uid: string, f: Feature) => `usage_srv_${uid}_${f}_${todayStr()}`;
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
function readSrvCache(uid: string, f: Feature): { used: number; bonus: number } | null {
  try {
    const v = localStorage.getItem(srvCacheKey(uid, f));
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}
function writeSrvCache(uid: string, f: Feature, used: number, bonus: number) {
  try {
    localStorage.setItem(srvCacheKey(uid, f), JSON.stringify({ used, bonus }));
  } catch {
    /* ignoré */
  }
}

// ───────────── Ancien mode (compteur tenu par le navigateur) ─────────────
// Utilisé seulement tant que le SQL du compteur serveur n'est pas installé.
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

async function readRowsWithRetry(uid: string, f: Feature, attempts = 3): Promise<Row[] | null> {
  for (let i = 0; i < attempts; i++) {
    const rows = await readRows(uid, f);
    if (rows) return rows;
    if (i < attempts - 1) await wait(1200 * (i + 1));
  }
  return null;
}

async function fetchStatusWithRetry(attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    const st = await fetchQuotaStatus();
    if (st) return st;
    if (i < attempts - 1) await wait(1200 * (i + 1));
  }
  return null;
}

export function useUsageLimit(featureType: Feature): UsageLimit {
  const { user, userProfile } = useAuth();
  const uid = user?.id;
  const isPremium = userProfile?.is_premium || false;

  // Mode connu d'une visite précédente du jour : évite un affichage faux au chargement
  const initial = (() => {
    if (!uid) return { mode: 'unknown' as UsageMode, used: 0, bonus: 0 };
    const srv = readSrvCache(uid, featureType);
    if (srv) return { mode: 'server' as UsageMode, used: srv.used, bonus: srv.bonus };
    const leg = readCache(uid, featureType);
    return { mode: (leg !== null ? 'legacy' : 'unknown') as UsageMode, used: leg ?? 0, bonus: 0 };
  })();

  const [mode, setMode] = useState<UsageMode>(initial.mode);
  const [usageCount, setUsageCount] = useState<number>(initial.used);
  const [bonus, setBonus] = useState<number>(initial.bonus);
  const [limit, setLimit] = useState<number>(MAX_FREE_USAGE);
  const [maxBonus, setMaxBonus] = useState<number>(2);
  const [loading, setLoading] = useState(true);

  // Évite qu'une ancienne lecture (arrivée en retard) n'écrase une valeur plus récente
  const seq = useRef(0);
  const countRef = useRef(usageCount);
  countRef.current = usageCount;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const applyLegacy = (n: number) => {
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
    const status = await fetchStatusWithRetry();
    if (mine !== seq.current) return; // une action plus récente a eu lieu entre-temps

    if (status && status.legacy === false) {
      // Le serveur tient le compteur : on ne fait que l'afficher
      const f = status.features[featureType] || { used: 0, bonus: 0 };
      setMode('server');
      setLimit(status.limit);
      setMaxBonus(status.maxBonus);
      setUsageCount(f.used);
      setBonus(f.bonus);
      writeSrvCache(uid, featureType, f.used, f.bonus);
      setLoading(false);
      return;
    }

    if (status && status.legacy === true) {
      setMode('legacy');
      const rows = await readRowsWithRetry(uid, featureType);
      if (mine !== seq.current) return;
      if (rows) applyLegacy(sum(rows));
      else {
        const cached = readCache(uid, featureType);
        if (cached !== null) setUsageCount(cached);
      }
      setLoading(false);
      return;
    }

    // Serveur injoignable : on garde la dernière valeur connue (jamais de remise à zéro)
    const srv = readSrvCache(uid, featureType);
    if (srv) {
      setMode('server');
      setUsageCount(srv.used);
      setBonus(srv.bonus);
    } else {
      const cached = readCache(uid, featureType);
      if (cached !== null) setUsageCount(cached);
    }
    setLoading(false);
  }, [uid, featureType, isPremium]);

  useEffect(() => {
    if (!uid) return;
    checkUsage();
  }, [uid, featureType, isPremium]);

  // Au retour dans l'onglet (ex : après une pub), on resynchronise
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkUsage();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [checkUsage]);

  // Mode serveur : l'utilisation a déjà été comptée par le serveur pendant l'appel IA, on relit.
  // Ancien mode : on compte ici.
  const incrementUsage = async () => {
    if (!uid || isPremium) return;
    if (modeRef.current === 'server') {
      await checkUsage();
      return;
    }
    seq.current++;
    const rows = await readRowsWithRetry(uid, featureType);
    if (!rows) {
      applyLegacy(countRef.current + 1);
      return;
    }
    const total = sum(rows) + 1;
    await writeTotal(uid, featureType, rows, total);
    applyLegacy(total);
  };

  // Ancien mode uniquement : retire 1 utilisation du compteur du jour, sans passer sous 0.
  // Renvoie false si le bonus n'a pas pu être enregistré (pour pouvoir réessayer).
  const grantBonus = async (): Promise<boolean> => {
    if (!uid || isPremium) return true;
    seq.current++;
    const rows = await readRowsWithRetry(uid, featureType, 4);
    if (!rows) return false;
    const total = Math.max(0, sum(rows) - 1);
    const ok = await writeTotal(uid, featureType, rows, total);
    if (!ok) return false;
    applyLegacy(total);
    return true;
  };

  const getResetTime = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    return tomorrow.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  };

  const allowed = mode === 'server' ? limit + bonus : MAX_FREE_USAGE;

  return {
    canUse: isPremium || usageCount < allowed,
    usageCount: isPremium ? 0 : usageCount,
    maxUsage: allowed,
    resetTime: getResetTime(),
    loading,
    mode,
    bonusLeft: mode === 'server' ? Math.max(0, maxBonus - bonus) : undefined,
    incrementUsage,
    refreshUsage: checkUsage,
    grantBonus,
  };
}
