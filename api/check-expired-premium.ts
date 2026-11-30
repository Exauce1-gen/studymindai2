import type { IncomingMessage, ServerResponse } from 'http';

// Types minimaux (ce projet n'utilise pas Next.js) : Vercel ajoute status()/json() à la réponse.
type Req = IncomingMessage & { body?: any };
type Res = ServerResponse & { status(code: number): Res; json(body: unknown): void };
import { createClient } from '@supabase/supabase-js';

// Vercel envoie "Authorization: Bearer <CRON_SECRET>" lors des exécutions planifiées.
// Sans ce contrôle, n'importe qui pourrait déclencher la tâche en visitant l'adresse.
function authorizedCron(req: Req, res: Res): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'CRON_SECRET non configuré' });
    return false;
  }
  if (req.headers.authorization !== `Bearer ${secret}`) {
    res.status(401).json({ error: 'Non autorisé' });
    return false;
  }
  return true;
}

export default async function handler(req: Req, res: Res) {
  if (!authorizedCron(req, res)) return;

  const supabase = createClient(
    process.env.VITE_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data, error } = await supabase.rpc('check_expired_premium');

  if (error) {
    return res.status(500).json({ error });
  }

  return res.status(200).json({ success: true, data });
}
