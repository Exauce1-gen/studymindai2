import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from '@supabase/supabase-js';

// Types minimaux (ce projet n'utilise pas Next.js) : Vercel ajoute status()/json() à la réponse.
type Req = IncomingMessage & { body?: any };
type Res = ServerResponse & { status(code: number): Res; json(body: unknown): void };

type Feature = 'summary' | 'quiz' | 'exam' | 'chat';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'openai/gpt-oss-120b';

// Le navigateur ne choisit NI le modèle NI la longueur maximale : c'est le serveur qui décide.
const MAX_TOKENS: Record<Feature, number> = { summary: 600, quiz: 2500, exam: 3000, chat: 1500 };

// Plafonds de sécurité par jour (en plus des 3 utilisations + bonus gérés dans l'app).
// Larges exprès : ils ne gênent pas un usage normal, ils bloquent seulement les abus.
const DAILY_CEILING_FREE = 30;
const DAILY_CEILING_PREMIUM = 300;

const MAX_MESSAGES = 40;
const MAX_TOTAL_CHARS = 60000;
const ROLES = ['system', 'user', 'assistant'];

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const groqKey = process.env.GROQ_API_KEY;
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!groqKey || !supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: 'Service IA non configuré' });
  }

  // 1) Identifier l'utilisateur à partir de sa session Supabase
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Connexion requise' });

  const supabase = createClient(supabaseUrl, serviceKey);
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData?.user) {
    return res.status(401).json({ error: 'Session invalide' });
  }
  const userId = userData.user.id;

  // 2) Valider la demande
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const feature = body?.feature as Feature;
  const messages = body?.messages;
  if (!['summary', 'quiz', 'exam', 'chat'].includes(feature)) {
    return res.status(400).json({ error: 'Fonctionnalité inconnue' });
  }
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return res.status(400).json({ error: 'Messages invalides' });
  }
  let totalChars = 0;
  for (const m of messages) {
    if (!m || !ROLES.includes(m.role) || typeof m.content !== 'string') {
      return res.status(400).json({ error: 'Messages invalides' });
    }
    totalChars += m.content.length;
  }
  if (totalChars > MAX_TOTAL_CHARS) {
    return res.status(413).json({ error: 'Texte trop long' });
  }
  const temperature = Math.min(1, Math.max(0, Number(body?.temperature ?? 0.7) || 0.7));

  // 3) Statut Premium (lu côté serveur, jamais fourni par le navigateur)
  const { data: profile } = await supabase
    .from('users')
    .select('is_premium')
    .eq('id', userId)
    .maybeSingle();
  const isPremium = !!profile?.is_premium;

  if (feature === 'exam' && !isPremium) {
    return res.status(403).json({ error: 'Les examens sont réservés aux abonnés Premium' });
  }

  // 4) Plafond quotidien, compté côté serveur (atomique, impossible à contourner depuis le navigateur)
  const today = new Date().toISOString().split('T')[0];
  const { data: allowed, error: usageError } = await supabase.rpc('increment_ai_usage', {
    p_user: userId,
    p_day: today,
    p_limit: isPremium ? DAILY_CEILING_PREMIUM : DAILY_CEILING_FREE,
  });
  if (usageError) {
    console.error('increment_ai_usage:', usageError.message);
    return res.status(503).json({ error: 'Compteur IA indisponible' });
  }
  if (!allowed) {
    return res.status(429).json({ error: 'Limite quotidienne atteinte' });
  }

  // 5) Appel à Groq avec la clé secrète du serveur
  try {
    const groqResponse = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: messages.map((m: any) => ({ role: m.role, content: m.content })),
        temperature,
        max_completion_tokens: MAX_TOKENS[feature],
        reasoning_effort: 'low',
      }),
    });
    const data = await groqResponse.json();
    return res.status(groqResponse.status).json(data);
  } catch (error: any) {
    console.error('Groq:', error?.message);
    return res.status(502).json({ error: 'Service IA injoignable' });
  }
}
