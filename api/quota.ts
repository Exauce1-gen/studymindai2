import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from '@supabase/supabase-js';

// Point d'entrée du compteur gratuit et des bonus pub.
// Tout est décidé ici, côté serveur (voir supabase/quota_serveur.sql) :
// le navigateur ne peut ni choisir l'heure, ni modifier un compteur.

type Req = IncomingMessage & { body?: any };
type Res = ServerResponse & { status(code: number): Res; json(body: unknown): void };

const FREE_LIMIT = 3;          // utilisations gratuites par jour et par fonction
const MAX_BONUS = 2;           // bonus pub par jour et par fonction
const WAIT_SECONDS = 30;       // délai minimum avant de récupérer un bonus (mesuré par le serveur)
const MAX_AGE_SECONDS = 3600;  // une demande de bonus expire après 1 h
const FEATURES = ['summary', 'quiz', 'chat'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isMissingFunction(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    /could not find the function|function .* does not exist/i.test(error.message || '')
  );
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: 'Service non configuré' });
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Connexion requise' });

  const supabase = createClient(supabaseUrl, serviceKey);
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData?.user) return res.status(401).json({ error: 'Session invalide' });
  const userId = userData.user.id;

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const action = body?.action;
  const today = new Date().toISOString().split('T')[0];

  // ── État du jour ──
  if (action === 'status') {
    const { data, error } = await supabase.rpc('quota_status', { p_user: userId, p_day: today });
    if (error) {
      if (isMissingFunction(error)) return res.status(200).json({ legacy: true });
      console.error('quota_status:', error.message);
      return res.status(503).json({ error: 'Compteur indisponible' });
    }
    const features: Record<string, { used: number; bonus: number }> = {};
    for (const f of FEATURES) features[f] = { used: 0, bonus: 0 };
    for (const row of (data as any[]) || []) {
      if (features[row.feature]) features[row.feature] = { used: row.used, bonus: row.bonus };
    }
    return res.status(200).json({
      legacy: false, limit: FREE_LIMIT, maxBonus: MAX_BONUS, wait: WAIT_SECONDS, features,
    });
  }

  // ── Début d'un bonus pub ──
  if (action === 'start') {
    const feature = body?.feature;
    if (!FEATURES.includes(feature)) return res.status(400).json({ error: 'Fonctionnalité inconnue' });

    const { data, error } = await supabase.rpc('start_ad_bonus', {
      p_user: userId, p_day: today, p_feature: feature, p_max: MAX_BONUS,
    });
    if (error) {
      if (isMissingFunction(error)) return res.status(200).json({ legacy: true });
      console.error('start_ad_bonus:', error.message);
      return res.status(503).json({ error: 'Compteur indisponible' });
    }
    if (!data) return res.status(429).json({ error: 'Bonus du jour déjà utilisés', code: 'LIMIT' });
    return res.status(200).json({ id: data, wait: WAIT_SECONDS });
  }

  // ── Récupération du bonus ──
  if (action === 'claim') {
    const id = body?.id;
    if (typeof id !== 'string' || !UUID.test(id)) return res.status(400).json({ error: 'Demande invalide' });

    const { data, error } = await supabase.rpc('claim_ad_bonus', {
      p_user: userId, p_request: id, p_wait: WAIT_SECONDS, p_max: MAX_BONUS, p_max_age: MAX_AGE_SECONDS,
    });
    if (error) {
      console.error('claim_ad_bonus:', error.message);
      return res.status(503).json({ error: 'Compteur indisponible' });
    }
    const result = String(data || 'unknown');
    if (result.startsWith('too_early:')) {
      return res.status(200).json({ result: 'too_early', secondsLeft: parseInt(result.split(':')[1], 10) || 1 });
    }
    return res.status(200).json({ result });
  }

  return res.status(400).json({ error: 'Action inconnue' });
}
