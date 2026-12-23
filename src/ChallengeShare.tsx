import { useState } from 'react';
import { Emoji } from './Emoji';
import {
  RankRow,
  challengeLink,
  challengeMessage,
  formatScore,
  whatsappUrl,
} from './challenge';

interface Props {
  score: number; // sur 20
  title?: string;
  subject?: string;
  code: string | null; // code du défi (null = pas encore prêt ou échec)
  state: 'idle' | 'creating' | 'ready' | 'failed';
  ranking: RankRow[];
  myUserId?: string;
  referralCode?: string;
  // Renseigné quand la personne joue le défi d'un camarade
  versus?: { name: string; score: number | null } | null;
}

export default function ChallengeShare({
  score, title, subject, code, state, ranking, myUserId, referralCode, versus,
}: Props) {
  const [copied, setCopied] = useState(false);

  const hasQuizLink = state === 'ready' && !!code;
  const link = challengeLink(hasQuizLink ? code : null, referralCode);
  const message = challengeMessage({ score, title, subject, link, hasQuizLink });
  const waHref = whatsappUrl(message);
  const preparing = state === 'creating' || state === 'idle';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* copie impossible : le bouton WhatsApp reste disponible */
    }
  };

  // Verdict face au score du camarade
  let verdict: { text: string; color: string } | null = null;
  if (versus && versus.score !== null) {
    const diff = Math.round((score - versus.score) * 10) / 10;
    if (diff > 0) verdict = { text: `Tu as battu ${versus.name} de ${formatScore(diff)} point${diff > 1 ? 's' : ''} !`, color: 'var(--sm-accent)' };
    else if (diff === 0) verdict = { text: `Égalité parfaite avec ${versus.name} !`, color: 'var(--sm-yellow-text)' };
    else verdict = { text: `Il te manque ${formatScore(-diff)} point${-diff > 1 ? 's' : ''} pour battre ${versus.name}. Retente ta chance !`, color: 'var(--sm-danger)' };
  }

  // Classement : les 5 premiers, plus ta place si tu es plus bas
  const myIndex = ranking.findIndex((r) => r.user_id === myUserId);
  const top = ranking.slice(0, 5);
  const showMyRow = myIndex >= 5;

  const row = (r: RankRow, i: number) => {
    const me = r.user_id === myUserId;
    return (
      <div
        key={r.user_id}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 12px',
          borderRadius: 8,
          background: me ? 'rgba(16,185,129,0.15)' : 'transparent',
          border: me ? '1px solid rgba(var(--sm-accent-rgb), 0.5)' : '1px solid transparent',
          color: 'var(--sm-text)',
          fontSize: 14,
        }}
      >
        <span style={{ width: 26, fontWeight: 800, color: i === 0 ? 'var(--sm-yellow-text)' : 'var(--sm-text-2)' }}>
          {i === 0 ? <Emoji e="🏆" /> : `${i + 1}.`}
        </span>
        <span style={{ flex: 1, fontWeight: me ? 800 : 500 }}>{me ? 'Toi' : r.player_name}</span>
        <span style={{ fontWeight: 800, color: 'var(--sm-accent)' }}>{formatScore(r.score)}/20</span>
      </div>
    );
  };

  return (
    <div
      style={{
        marginTop: 24,
        padding: 24,
        background: 'var(--sm-card)',
        border: '1px solid var(--sm-border)',
        borderRadius: 12,
      }}
    >
      {verdict && (
        <div style={{ textAlign: 'center', fontSize: 17, fontWeight: 800, color: verdict.color, marginBottom: 18 }}>
          {verdict.text}
        </div>
      )}

      {ranking.length >= 2 && (
        <div style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8 }}>
            <Emoji e="🏆" /> Classement du défi
          </div>
          {top.map((r, i) => row(r, i))}
          {showMyRow && (
            <>
              <div style={{ textAlign: 'center', color: 'var(--sm-text-2)', fontSize: 12 }}>…</div>
              {row(ranking[myIndex], myIndex)}
            </>
          )}
        </div>
      )}

      <h3 style={{ fontSize: 18, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 6, textAlign: 'center' }}>
        <Emoji e="🎯" /> Défie un camarade !
      </h3>
      <p style={{ fontSize: 13, color: 'var(--sm-text-2)', textAlign: 'center', marginBottom: 16 }}>
        Il joue le même quiz que toi. Qui aura la meilleure note ?
      </p>

      {preparing ? (
        <div
          style={{
            padding: '14px 24px',
            background: 'var(--sm-border)',
            borderRadius: 10,
            color: 'var(--sm-text-2)',
            fontSize: 15,
            fontWeight: 700,
            textAlign: 'center',
          }}
        >
          <Emoji e="⏳" /> Préparation du lien...
        </div>
      ) : (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: '14px 24px',
            background: '#25D366',
            borderRadius: 10,
            color: '#fff',
            fontSize: 16,
            fontWeight: 800,
            textDecoration: 'none',
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
          </svg>
          Défier sur WhatsApp
        </a>
      )}

      {state === 'failed' && (
        <p style={{ fontSize: 12, color: 'var(--sm-text-2)', textAlign: 'center', marginTop: 10 }}>
          Le lien direct vers ce quiz n'a pas pu être créé : le message invite ton ami à essayer StudyMind AI.
        </p>
      )}

      {!preparing && (
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <button
            onClick={copy}
            style={{
              background: 'none',
              border: 'none',
              color: copied ? 'var(--sm-accent)' : 'var(--sm-text-2)',
              cursor: 'pointer',
              fontSize: 13,
              textDecoration: 'underline',
            }}
          >
            {copied ? 'Message copié !' : 'Copier le message (autre application)'}
          </button>
        </div>
      )}
    </div>
  );
}
