import { supabase } from './supabase';

// ────────────────────────────────────────────────
// Mode « Défi un camarade »
// Les tables sont décrites dans supabase/defi_camarade.sql
// ────────────────────────────────────────────────

export interface SharedQuiz {
  code: string;
  creator_id: string | null;
  creator_name: string;
  subject: string | null;
  title: string | null;
  questions: any[];
  creator_score: number | null;
  created_at: string;
}

export interface RankRow {
  user_id: string;
  player_name: string;
  score: number;
}

// Sans I, O, 0, 1, L : pas de confusion quand on lit ou recopie un code
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newCode(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function cleanCode(raw: string): string {
  return (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

// Nettoie un texte venant de l'IA (titre du chapitre, matière)
export function cleanLabel(value: unknown, max = 60): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n"«»]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

// ── Défi en attente (le lien est ouvert avant la connexion / l'inscription) ──
const PENDING_KEY = 'pending_challenge';

export function getPendingChallenge(): string | null {
  try {
    return localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}

export function clearPendingChallenge() {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignoré */
  }
}

// Lit ?defi=CODE dans l'adresse et le garde en mémoire jusqu'à la connexion
export function captureChallengeFromUrl() {
  try {
    const raw = new URLSearchParams(window.location.search).get('defi');
    const code = raw ? cleanCode(raw) : '';
    if (code) localStorage.setItem(PENDING_KEY, code);
  } catch {
    /* ignoré */
  }
}

// Retire ?defi= de l'adresse (en gardant le reste, par exemple ?ref=)
export function removeChallengeFromUrl() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('defi')) {
      url.searchParams.delete('defi');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch {
    /* ignoré */
  }
}

// ── Base de données ──
export async function saveAttempt(code: string, userId: string, name: string, score: number): Promise<boolean> {
  const { error } = await supabase
    .from('challenge_attempts')
    .insert({ code, user_id: userId, player_name: name, score });
  if (error) console.error('Enregistrement du score impossible:', error.message);
  return !error;
}

// Enregistre le quiz et le score du créateur ; renvoie le code, ou null si ça échoue
export async function createChallenge(p: {
  userId: string;
  name: string;
  subject?: string;
  title?: string;
  questions: any[];
  score: number;
}): Promise<string | null> {
  for (let i = 0; i < 3; i++) {
    const code = newCode();
    const { error } = await supabase.from('shared_quizzes').insert({
      code,
      creator_id: p.userId,
      creator_name: p.name,
      subject: p.subject || null,
      title: p.title || null,
      questions: p.questions,
      creator_score: p.score,
    });
    if (!error) {
      await saveAttempt(code, p.userId, p.name, p.score);
      return code;
    }
    // 23505 = ce code existe déjà : on en tire un autre
    if (error.code !== '23505') {
      console.error('Création du défi impossible:', error.message);
      return null;
    }
  }
  return null;
}

export async function fetchChallenge(code: string): Promise<SharedQuiz | null> {
  const { data, error } = await supabase
    .from('shared_quizzes')
    .select('*')
    .eq('code', cleanCode(code))
    .maybeSingle();
  if (error) {
    console.error('Lecture du défi impossible:', error.message);
    return null;
  }
  if (!data || !Array.isArray((data as any).questions) || (data as any).questions.length === 0) return null;
  return data as SharedQuiz;
}

// Meilleur score de chaque joueur, du plus haut au plus bas
export async function fetchRanking(code: string): Promise<RankRow[]> {
  const { data, error } = await supabase
    .from('challenge_attempts')
    .select('user_id, player_name, score')
    .eq('code', code)
    .order('score', { ascending: false })
    .limit(200);
  if (error || !data) return [];
  const seen = new Set<string>();
  const best: RankRow[] = [];
  for (const r of data as any[]) {
    if (seen.has(r.user_id)) continue;
    seen.add(r.user_id);
    best.push({ user_id: r.user_id, player_name: r.player_name, score: Number(r.score) });
  }
  return best;
}

// ── Lien et message WhatsApp ──
export function formatScore(n: number): string {
  return Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

// « de SVT », « d'Histoire »
function deSubject(subject: string): string {
  return /^[aeiouyàâäéèêëîïôöûüh]/i.test(subject) ? `d'${subject}` : `de ${subject}`;
}

export function challengeLink(code: string | null, referralCode?: string): string {
  const url = new URL(window.location.origin + '/');
  if (code) url.searchParams.set('defi', code);
  // Le code de parrainage ouvre les 7 jours de Premium offerts au camarade et à toi
  if (referralCode) url.searchParams.set('ref', referralCode);
  return url.toString();
}

export function challengeMessage(p: { score: number; title?: string; subject?: string; link: string; hasQuizLink: boolean }): string {
  const what = p.title ? `sur le chapitre ${p.title}` : 'à un quiz';
  const subj = p.subject ? ` ${deSubject(p.subject)}` : '';
  const ending = p.hasQuizLink
    ? `Essaie de battre mon score ici : ${p.link}`
    : `Essaie de battre mon score sur StudyMind AI : ${p.link}`;
  return `J'ai eu ${formatScore(p.score)}/20 ${what}${subj} ! ${ending}`;
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
