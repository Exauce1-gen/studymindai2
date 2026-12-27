import { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { Emoji } from './Emoji'
import { friendlyAuthError } from './authErrors'
import { SharedQuiz, fetchChallenge, getPendingChallenge, formatScore } from './challenge'
import ThemeToggle from './ThemeToggle';

export default function LoginPage() {
  const { signInWithEmail, signUpWithEmail, resetPassword } = useAuth();
  // Arrivée par le lien de défi d'un camarade : on propose l'inscription et on affiche le défi
  const [isSignUp, setIsSignUp] = useState(() => !!getPendingChallenge());
  const [pendingChallenge, setPendingChallenge] = useState<SharedQuiz | null>(null);
  useEffect(() => {
    const code = getPendingChallenge();
    if (code) fetchChallenge(code).then(setPendingChallenge);
  }, []);
  const [forgot, setForgot] = useState(false);
  // Lien de réinitialisation expiré ou déjà utilisé : on l'explique clairement
  const [info, setInfo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() =>
    /error_code=otp_expired|error_description=.*(expired|invalid)/i.test(window.location.hash)
      ? 'Ce lien a expiré ou a déjà été utilisé. Demande un nouveau lien avec « Mot de passe oublié ? ».'
      : ''
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      if (forgot) {
        const { error } = await resetPassword(email.trim());
        if (error) {
          setError(friendlyAuthError(error.message));
        } else {
          setInfo("Si un compte existe avec cette adresse, un lien pour choisir un nouveau mot de passe vient d'être envoyé. Pense à vérifier tes spams.");
        }
      } else if (isSignUp) {
        const { error } = await signUpWithEmail(email, password);
        if (error) {
          setError(friendlyAuthError(error.message));
        } else {
          setInfo('Compte créé ! Vérifie ta boîte e-mail (et tes spams) pour confirmer ton inscription.');
        }
      } else {
        const { error } = await signInWithEmail(email, password);
        if (error) {
          setError(friendlyAuthError(error.message));
        }
      }
    } catch (err: any) {
      setError(friendlyAuthError(err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--sm-bg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20
    }}>
      <ThemeToggle style={{ position: 'fixed', top: 14, right: 14, zIndex: 50 }} />
      <div style={{
        width: '100%',
        maxWidth: 450,
        background: 'var(--sm-card)',
        border: '1px solid var(--sm-border)',
        borderRadius: 20,
        padding: 40
      }}>
        {/* Logo */}
        <div style={{textAlign: 'center', marginBottom: 32}}>
          <div style={{ color: '#fff',
            width: 80,
            height: 80,
            background: 'linear-gradient(135deg, #10B981, #3B82F6)',
            borderRadius: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 40,
            margin: '0 auto 16px'
          }}>
            <Emoji e="🧠" />
          </div>
          <h1 style={{fontSize: 28, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8}}>
            Study<span style={{color: 'var(--sm-accent)'}}>Mind</span> AI
          </h1>
          <p style={{color: 'var(--sm-text-2)', fontSize: 14}}>
            {forgot ? 'Réinitialiser votre mot de passe' : isSignUp ? 'Créer votre compte' : 'Connectez-vous pour continuer'}
          </p>
        </div>

        {pendingChallenge && !forgot && (
          <div style={{
            padding: 16,
            marginBottom: 24,
            background: 'rgba(59,130,246,0.12)',
            border: '1px solid rgba(96,165,250,0.5)',
            borderRadius: 12,
            textAlign: 'center'
          }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 4 }}>
              <Emoji e="🎯" /> {pendingChallenge.creator_name} te défie !
            </div>
            <div style={{ fontSize: 14, color: 'var(--sm-text-2)' }}>
              {pendingChallenge.title || 'Un quiz'}{pendingChallenge.subject ? ` · ${pendingChallenge.subject}` : ''}
              {pendingChallenge.creator_score !== null && (
                <> {'— score à battre : '}<strong style={{ color: 'var(--sm-yellow-text)' }}>{formatScore(pendingChallenge.creator_score)}/20</strong></>
              )}
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-accent)', marginTop: 6 }}>
              Crée ton compte gratuit ou connecte-toi pour relever le défi.
            </div>
          </div>
        )}

        {/* Formulaire Email */}
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              width: '100%',
              padding: 16,
              borderRadius: 12,
              border: '1px solid var(--sm-border)',
              background: 'var(--sm-inner)',
              color: 'var(--sm-text)',
              fontSize: 15,
              outline: 'none',
              marginBottom: 16
            }}
          />

          {!forgot && (
          <input
            type="password"
            placeholder="Mot de passe (min. 6 caractères)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            style={{
              width: '100%',
              padding: 16,
              borderRadius: 12,
              border: '1px solid var(--sm-border)',
              background: 'var(--sm-inner)',
              color: 'var(--sm-text)',
              fontSize: 15,
              outline: 'none',
              marginBottom: 16
            }}
          />
          )}

          {!forgot && !isSignUp && (
            <div style={{ textAlign: 'right', marginTop: -6, marginBottom: 16 }}>
              <button
                type="button"
                onClick={() => { setForgot(true); setError(''); setInfo(''); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--sm-accent)',
                  cursor: 'pointer',
                  fontSize: 14,
                  textDecoration: 'underline'
                }}
              >
                Mot de passe oublié ?
              </button>
            </div>
          )}

          {info && (
            <div style={{
              padding: 12,
              background: 'rgba(16,185,129,0.12)',
              border: '1px solid rgba(var(--sm-accent-rgb), 0.4)',
              borderRadius: 8,
              color: 'var(--sm-accent)',
              fontSize: 14,
              marginBottom: 16
            }}>
              {info}
            </div>
          )}

          {error && (
            <div style={{
              padding: 12,
              background: 'rgba(255,107,107,0.1)',
              border: '1px solid var(--sm-danger)',
              borderRadius: 8,
              color: 'var(--sm-danger)',
              fontSize: 14,
              marginBottom: 16
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: 16,
              borderRadius: 12,
              border: 'none',
              background: loading ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
              color: '#fff',
              fontSize: 16,
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
              marginBottom: 16,
              boxShadow: loading ? 'none' : '0 8px 24px rgba(16,185,129,0.33)',
              transition: 'all 0.2s'
            }}
          >
            {loading ? <><Emoji e="⏳" />{' Chargement...'}</> : forgot ? <><Emoji e="📧" />{' Envoyer le lien'}</> : isSignUp ? <><Emoji e="🚀" />{' Créer mon compte'}</> : <><Emoji e="✨" />{' Se connecter'}</>}
          </button>
        </form>

        {/* Toggle Sign In / Sign Up */}
        <div style={{textAlign: 'center', fontSize: 14, color: 'var(--sm-text-2)'}}>
          {forgot ? 'Tu te souviens de ton mot de passe ?' : isSignUp ? 'Vous avez déjà un compte ?' : 'Pas encore de compte ?'}
          {' '}
          <button
            onClick={() => {
              if (forgot) { setForgot(false); }
              else { setIsSignUp(!isSignUp); }
              setError('');
              setInfo('');
            }}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--sm-accent)',
              fontWeight: 700,
              cursor: 'pointer',
              textDecoration: 'underline',
              fontSize: 14
            }}
          >
            {forgot || isSignUp ? 'Se connecter' : "S'inscrire gratuitement"}
          </button>
        </div>

        {/* Info */}
        <div style={{
          marginTop: 24,
          padding: 16,
          background: 'rgba(16,185,129,0.12)',
          border: '1px solid rgba(var(--sm-accent-rgb), 0.3)',
          borderRadius: 12,
          fontSize: 13,
          color: 'var(--sm-text-2)',
          textAlign: 'center'
        }}>
          <Emoji e="✨" /> <strong style={{color: 'var(--sm-accent)'}}>Gratuit pour commencer</strong> • Pas de carte bancaire requise
        </div>
      </div>
    </div>
  );
}
