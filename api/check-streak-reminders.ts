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

  // "Hier" en UTC : si le dernier jour actif d'un utilisateur est hier (pas
  // aujourd'hui), sa série est encore intacte mais sera perdue à minuit UTC
  // s'il ne revient pas.
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const todayStart = new Date().toISOString().split('T')[0] + 'T00:00:00Z';

  try {
    const { data: atRiskUsers, error: fetchError } = await supabase
      .from('user_stats')
      .select('user_id, streak_days')
      .eq('last_active_date', yesterday)
      .gt('streak_days', 0);

    if (fetchError) {
      return res.status(500).json({ error: fetchError });
    }

    if (!atRiskUsers || atRiskUsers.length === 0) {
      return res.status(200).json({ success: true, notified: 0 });
    }

    // Anti-doublon : pas de 2e rappel le même jour pour un même utilisateur.
    const { data: alreadySent } = await supabase
      .from('notifications')
      .select('user_id')
      .eq('type', 'streak')
      .gte('created_at', todayStart)
      .in('user_id', atRiskUsers.map((u: any) => u.user_id));
    const alreadyNotified = new Set((alreadySent || []).map((n: any) => n.user_id));

    const notifications = atRiskUsers
      .filter((u: any) => !alreadyNotified.has(u.user_id))
      .map((u: any) => ({
        user_id: u.user_id,
        type: 'streak',
        title: `🔥 Ta série de ${u.streak_days} jour${u.streak_days > 1 ? 's' : ''} est en danger !`,
        message: `Reviens aujourd'hui avant minuit pour ne pas la perdre.`,
      }));

    if (notifications.length > 0) {
      const { error: insertError } = await supabase.from('notifications').insert(notifications);
      if (insertError) {
        return res.status(500).json({ error: insertError });
      }
    }

    return res.status(200).json({ success: true, notified: notifications.length });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
