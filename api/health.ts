import type { IncomingMessage, ServerResponse } from 'http';

// Page de diagnostic : indique seulement SI chaque réglage serveur est présent (oui/non).
// Elle ne montre jamais une valeur secrète.
type Res = ServerResponse & { status(code: number): Res; json(body: unknown): void };

export default function handler(_req: IncomingMessage, res: Res) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    serveur: 'ok',
    supabase_url: Boolean(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL),
    cle_serveur_supabase: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    cle_groq: Boolean(process.env.GROQ_API_KEY),
    secret_webhook_fedapay: Boolean(process.env.FEDAPAY_WEBHOOK_SECRET),
    secret_taches_auto: Boolean(process.env.CRON_SECRET),
  });
}
