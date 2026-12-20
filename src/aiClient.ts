import { supabase } from './supabase';

export type AIFeature = 'summary' | 'quiz' | 'exam' | 'chat';

interface AIPayload {
  messages: { role: string; content: string }[];
  temperature?: number;
  max_completion_tokens?: number;
  reasoning_effort?: string;
}

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    return body?.error || 'Requête refusée';
  } catch {
    return 'Requête refusée';
  }
}

/**
 * Appelle l'IA via le serveur (/api/ai) : la clé Groq n'est jamais envoyée au navigateur.
 * Renvoie la réponse Groq telle quelle (data.choices[0].message.content).
 */
export async function callAI(feature: AIFeature, payload: AIPayload): Promise<any> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;

  let proxyResponse: Response | null = null;
  try {
    proxyResponse = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        feature,
        messages: payload.messages,
        temperature: payload.temperature,
      }),
    });
  } catch {
    proxyResponse = null;
  }

  if (proxyResponse && proxyResponse.ok) return proxyResponse.json();

  // Refus voulus du serveur (non connecté, Premium requis, limite atteinte) : on ne contourne pas.
  if (proxyResponse && [401, 403, 429].includes(proxyResponse.status)) {
    const err: any = new Error(await readError(proxyResponse));
    err.status = proxyResponse.status;
    throw err;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // REPLI TEMPORAIRE : tant que le serveur n'est pas configuré (GROQ_API_KEY +
  // SQL du compteur), on garde l'ancien appel direct pour ne pas casser l'IA.
  // À SUPPRIMER quand VITE_GROQ_API_KEY est retirée de Vercel.
  // ─────────────────────────────────────────────────────────────────────────
  const legacyKey = import.meta.env.VITE_GROQ_API_KEY;
  if (!legacyKey) throw new Error('Service IA indisponible');

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${legacyKey}`,
    },
    body: JSON.stringify({ model: 'openai/gpt-oss-120b', ...payload }),
  });
  return response.json();
}
