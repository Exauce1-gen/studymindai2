import { useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from './supabase';
import { DIRECT_LINK } from './adConfig';
import { QuotaFeature, startServerBonus, claimServerBonus } from './quotaApi';
import type { UsageMode } from './useUsageLimit';
import { Emoji } from './Emoji'

const WAIT_SECONDS = 30;
const MAX_BONUS_PER_DAY = 2; // par fonction (résumé, quiz, chat) et par jour
const PENDING_MAX_AGE_MS = 60 * 60 * 1000; // une demande de bonus expire après 1 h

// ---- Compteur de bonus du jour (stocké dans le navigateur) ----
function countKey(userId: string | undefined, label: string) {
  return `bonus_${userId}_${label}_${new Date().toISOString().split('T')[0]}`;
}
function bonusUsed(userId: string | undefined, label: string): number {
  try {
    return parseInt(localStorage.getItem(countKey(userId, label)) || '0', 10) || 0;
  } catch {
    return 0;
  }
}
function removeBonusUsed(userId: string | undefined, label: string) {
  try {
    localStorage.setItem(countKey(userId, label), String(Math.max(0, bonusUsed(userId, label) - 1)));
  } catch {
    /* ignoré */
  }
}
function addBonusUsed(userId: string | undefined, label: string) {
  try {
    localStorage.setItem(countKey(userId, label), String(bonusUsed(userId, label) + 1));
  } catch {
    /* stockage indisponible : sans conséquence */
  }
}

// ---- Demande de bonus en cours (survit à un rechargement ou à un départ de l'app) ----
interface Pending {
  startedAt: number;
  label: string;
  requestId?: string; // mode serveur : identifiant de la demande de bonus
}
const pendingKey = (userId?: string) => `bonus_pending_${userId}`;
function readPending(userId?: string): Pending | null {
  try {
    const raw = localStorage.getItem(pendingKey(userId));
    return raw ? (JSON.parse(raw) as Pending) : null;
  } catch {
    return null;
  }
}
function writePending(userId: string | undefined, p: Pending) {
  try {
    localStorage.setItem(pendingKey(userId), JSON.stringify(p));
  } catch {
    /* ignoré */
  }
}
function clearPending(userId?: string) {
  try {
    localStorage.removeItem(pendingKey(userId));
  } catch {
    /* ignoré */
  }
}

interface Props {
  label: string; // ex: "résumé", "quiz", "message"
  feature: QuotaFeature;
  mode: UsageMode;
  bonusLeft?: number; // mode serveur : bonus encore disponibles aujourd'hui
  // Ancien mode : renvoie false si le bonus n'a pas pu être enregistré (on pourra alors réessayer)
  onGrant: () => Promise<void | boolean>;
  // Mode serveur : relit le compteur après un bonus accordé
  onRefresh: () => Promise<void>;
}

/**
 * Bonus contre une pub : le lien direct Monetag s'ouvre dans un nouvel onglet,
 * on attend 30 s. Si l'élève reste dans l'app, un message "Bonus gagné" apparaît
 * (croix = récupérer). S'il quitte l'app ou si la page est rechargée, le bonus
 * s'active automatiquement à son retour une fois les 30 s écoulées.
 * Le temps écoulé est mesuré, mais on ne peut pas prouver que la pub a été regardée.
 */
export default function RewardedUnlock({ label, feature, mode, bonusLeft, onGrant, onRefresh }: Props) {
  const { user } = useAuth();
  const uid = user?.id;

  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<'waiting' | 'done'>('waiting');
  const [secondsLeft, setSecondsLeft] = useState(WAIT_SECONDS);
  const [used, setUsed] = useState(0);
  const [error, setError] = useState('');
  const startRef = useRef(0);
  const claimingRef = useRef(false);

  const serverMode = mode === 'server';
  const remaining = serverMode ? Math.max(0, bonusLeft ?? 0) : Math.max(0, MAX_BONUS_PER_DAY - used);

  useEffect(() => {
    setUsed(bonusUsed(uid, label));
  }, [uid, label]);

  // Crédite le bonus (une seule fois : la demande en cours sert de jeton).
  const grant = async (announce: boolean) => {
    if (!uid || claimingRef.current) return;
    claimingRef.current = true;

    const pending = readPending(uid);
    if (!pending) return; // déjà crédité

    // ── Mode serveur : c'est le serveur qui vérifie le délai et le maximum du jour ──
    if (pending.requestId) {
      const r = await claimServerBonus(pending.requestId);

      if (r.result === 'ok') {
        clearPending(uid);
        setError('');
        setOpen(false);
        await onRefresh();
        if (announce) {
          try {
            await supabase.from('notifications').insert({
              user_id: uid,
              type: 'info',
              title: '🎁 Bonus activé',
              message: `+1 ${label} offert grâce à la pub.`,
            });
          } catch {
            /* notification facultative */
          }
        }
        return;
      }
      if (r.result === 'too_early') {
        // Le serveur n'a pas encore atteint 30 s : on reprend le compte à rebours là où il en est
        claimingRef.current = false;
        startRef.current = Date.now() - (WAIT_SECONDS - r.secondsLeft) * 1000;
        setPhase('waiting');
        setOpen(true);
        return;
      }
      if (r.result === 'error') {
        // Connexion instable : on garde la demande pour réessayer
        claimingRef.current = false;
        setError("Connexion instable : ton bonus n'a pas pu être activé. Touche « Réessayer ».");
        setPhase('done');
        setOpen(true);
        return;
      }
      // used / expired / unknown / limit : définitif
      clearPending(uid);
      setOpen(false);
      setError(
        r.result === 'limit'
          ? 'Tu as déjà utilisé tous tes bonus du jour.'
          : 'Ce bonus a expiré. Relance une pub pour en gagner un.'
      );
      await onRefresh();
      return;
    }

    // ── Ancien mode (compteur dans le navigateur) ──
    clearPending(uid);
    if (bonusUsed(uid, label) >= MAX_BONUS_PER_DAY) return;

    addBonusUsed(uid, label);
    setUsed(bonusUsed(uid, label));
    setOpen(false);
    const ok = await onGrant();

    if (ok === false) {
      // Le bonus n'a pas pu être enregistré (réseau instable au retour de la pub) :
      // on ne le "consomme" pas, on garde la demande pour réessayer.
      removeBonusUsed(uid, label);
      setUsed(bonusUsed(uid, label));
      writePending(uid, pending);
      claimingRef.current = false;
      setError("Connexion instable : ton bonus n'a pas pu être activé. Touche « Réessayer ».");
      setPhase('done');
      setOpen(true);
      return;
    }
    setError('');

    if (announce) {
      try {
        await supabase.from('notifications').insert({
          user_id: uid,
          type: 'info',
          title: '🎁 Bonus activé',
          message: `+1 ${label} offert grâce à la pub.`,
        });
      } catch {
        /* notification facultative */
      }
    }
  };

  // Retour dans l'app (après un départ ou un rechargement) avec une demande en cours.
  useEffect(() => {
    if (!uid || mode === 'unknown') return;
    const pending = readPending(uid);
    if (!pending || pending.label !== label) return;
    // Une demande sans identifiant serveur n'a plus de sens en mode serveur
    if (serverMode && !pending.requestId) {
      clearPending(uid);
      return;
    }

    const elapsed = Date.now() - pending.startedAt;
    if (elapsed > PENDING_MAX_AGE_MS) {
      clearPending(uid);
    } else if (elapsed >= WAIT_SECONDS * 1000) {
      grant(true);
    } else {
      // Revenu trop tôt : on reprend le compte à rebours là où il en était.
      startRef.current = pending.startedAt;
      claimingRef.current = false;
      setPhase('waiting');
      setOpen(true);
    }
  }, [uid, mode]);

  // Compte à rebours basé sur l'heure réelle (robuste quand l'onglet est en pause).
  useEffect(() => {
    if (!open || phase !== 'waiting') return;

    const tick = () => {
      const elapsed = Math.floor((Date.now() - startRef.current) / 1000);
      const left = Math.max(0, WAIT_SECONDS - elapsed);
      setSecondsLeft(left);
      if (left === 0) setPhase('done');
    };

    const id = window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    tick();
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [open, phase]);

  const start = () => {
    if (!uid) return;
    startRef.current = Date.now();
    claimingRef.current = false;
    if (!serverMode) writePending(uid, { startedAt: startRef.current, label });
    setError('');
    setSecondsLeft(WAIT_SECONDS);
    setPhase('waiting');
    setOpen(true);
    // Doit être appelé directement dans le clic, sinon le navigateur bloque la fenêtre.
    window.open(DIRECT_LINK, '_blank', 'noopener,noreferrer');

    if (serverMode) {
      // Le serveur note l'heure de départ ; le compte à rebours repart de cet instant
      startServerBonus(feature).then(async (r) => {
        if (r.kind === 'ok') {
          startRef.current = Date.now();
          writePending(uid, { startedAt: startRef.current, label, requestId: r.id });
        } else if (r.kind === 'legacy') {
          writePending(uid, { startedAt: startRef.current, label });
        } else if (r.kind === 'limit') {
          clearPending(uid);
          setOpen(false);
          setError('Tu as déjà utilisé tous tes bonus du jour.');
          await onRefresh();
        } else {
          clearPending(uid);
          setOpen(false);
          setError('Connexion impossible pour le moment. Réessaie dans un instant.');
        }
      });
    }
  };

  const cancel = () => {
    clearPending(uid);
    setOpen(false);
  };

  return (
    <>
      <div style={{ marginBottom: 14 }}>
        {remaining > 0 ? (
          <>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)', marginBottom: 10, lineHeight: 1.5 }}>
              Clique sur le bouton, regarde la pub et reviens 30s après pour gagner ton bonus.
            </div>
            <button
              onClick={start}
              style={{
                padding: '12px 24px',
                background: 'rgba(16,185,129,0.15)',
                border: '1px solid #10B981',
                borderRadius: 10,
                color: 'var(--sm-accent)',
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Emoji e="🎁" /> Gagner +1 {label}
            </button>
            <div style={{ fontSize: 11, color: 'var(--sm-text-3)', marginTop: 6 }}>
              {remaining} bonus restant{remaining > 1 ? 's' : ''} aujourd'hui
            </div>
            {error && !open && (
              <div style={{ fontSize: 12, color: 'var(--sm-danger)', marginTop: 8 }}>{error}</div>
            )}
          </>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
            Tu as utilisé tes {MAX_BONUS_PER_DAY} bonus {label === 'quiz' ? 'quiz' : label + 's'} du jour. Reviens demain ou passe à Premium.
          </div>
        )}
      </div>

      {open && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.85)',
          zIndex: 1100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16
        }}>
          <div style={{
            position: 'relative',
            width: '100%',
            maxWidth: 380,
            maxHeight: '92vh',
            overflowY: 'auto',
            background: 'var(--sm-inner-2)',
            border: '1px solid var(--sm-border)',
            borderRadius: 18,
            padding: '28px 20px 22px',
            textAlign: 'center'
          }}>
            <button
              onClick={phase === 'done' ? () => grant(false) : cancel}
              aria-label={phase === 'done' ? 'Récupérer mon bonus' : 'Annuler'}
              style={{
                position: 'absolute',
                top: 8,
                right: 12,
                background: 'none',
                border: 'none',
                color: 'var(--sm-text-2)',
                fontSize: 26,
                cursor: 'pointer',
                lineHeight: 1
              }}
            >
              ×
            </button>

            {phase === 'waiting' ? (
              <>
                <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8 }}>
                  Bonus dans {secondsLeft}s
                </div>
                <div style={{
                  height: 6,
                  background: 'var(--sm-border)',
                  borderRadius: 3,
                  overflow: 'hidden',
                  marginBottom: 14
                }}>
                  <div style={{ color: '#fff',
                    width: `${((WAIT_SECONDS - secondsLeft) / WAIT_SECONDS) * 100}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #10B981, #3B82F6)',
                    transition: 'width 0.5s linear'
                  }} />
                </div>
                <div style={{ fontSize: 14, color: 'var(--sm-text-2)', lineHeight: 1.5 }}>
                  Une page de pub s'est ouverte dans un nouvel onglet. Regarde-la, puis reviens ici :
                  ton bonus s'active automatiquement.
                </div>
                <a
                  href={DIRECT_LINK}
                  target="_blank"
                  rel="noopener noreferrer sponsored nofollow"
                  style={{ display: 'inline-block', marginTop: 12, fontSize: 12, color: 'var(--sm-accent)' }}
                >
                  La pub ne s'est pas ouverte ? Touche ici
                </a>
              </>
            ) : (
              <>
                <div style={{ fontSize: 40, marginBottom: 8 }}><Emoji e="🎉" /></div>
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 6 }}>
                  Bonus gagné !
                </div>
                <div style={{ fontSize: 14, color: error ? 'var(--sm-danger)' : 'var(--sm-text-2)', marginBottom: 18 }}>
                  {error || `+1 ${label} offert. Touche la croix ou le bouton pour l'activer.`}
                </div>
                <button
                  onClick={() => grant(false)}
                  style={{
                    padding: '12px 28px',
                    background: 'linear-gradient(135deg, #0B8F63, #0D9488)',
                    border: 'none',
                    borderRadius: 10,
                    color: '#fff',
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {error ? 'Réessayer' : 'Récupérer mon bonus'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
