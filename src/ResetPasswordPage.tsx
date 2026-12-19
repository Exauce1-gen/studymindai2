import { useState } from 'react';
import { useAuth } from './AuthContext';
import { friendlyAuthError } from './authErrors';
import { Emoji } from './Emoji';

export default function ResetPasswordPage() {
  const { updatePassword, finishPasswordRecovery, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password !== confirm) {
      setError('Les deux mots de passe ne sont pas identiques.');
      return;
    }

    setLoading(true);
    const { error } = await updatePassword(password);
    setLoading(false);

    if (error) {
      setError(friendlyAuthError(error.message));
      return;
    }

    setDone(true);
    // Après un court message, on entre dans l'app (la session de récupération est déjà ouverte)
    setTimeout(() => finishPasswordRecovery(), 1500);
  };

  const input = {
    width: '100%',
    padding: 16,
    borderRadius: 12,
    border: '1px solid #1D3560',
    background: '#10264A',
    color: '#fff',
    fontSize: 15,
    outline: 'none',
    marginBottom: 16
  } as const;

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0A1A33',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20
    }}>
      <div style={{
        width: '100%',
        maxWidth: 450,
        background: '#0F2444',
        border: '1px solid #1D3560',
        borderRadius: 20,
        padding: 40
      }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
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
            <Emoji e="🔐" />
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: '#F2F7FF', marginBottom: 8 }}>
            Nouveau mot de passe
          </h1>
          <p style={{ color: '#9DB2D3', fontSize: 14 }}>
            Choisis un mot de passe d'au moins 6 caractères.
          </p>
        </div>

        {done ? (
          <div style={{
            padding: 16,
            background: 'rgba(16,185,129,0.12)',
            border: '1px solid rgba(52,211,153,0.4)',
            borderRadius: 12,
            color: '#34D399',
            fontSize: 15,
            fontWeight: 600,
            textAlign: 'center'
          }}>
            <Emoji e="✅" /> Mot de passe mis à jour. Connexion en cours...
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <input
              type="password"
              placeholder="Nouveau mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
              style={input}
            />
            <input
              type="password"
              placeholder="Confirmer le mot de passe"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
              style={input}
            />

            {error && (
              <div style={{
                padding: 12,
                background: 'rgba(255,107,107,0.1)',
                border: '1px solid #ff6b6b',
                borderRadius: 8,
                color: '#ff6b6b',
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
                background: loading ? '#444' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
                color: '#fff',
                fontSize: 16,
                fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                marginBottom: 16
              }}
            >
              {loading ? 'Enregistrement...' : 'Enregistrer le mot de passe'}
            </button>

            <div style={{ textAlign: 'center' }}>
              <button
                type="button"
                onClick={signOut}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#9DB2D3',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  fontSize: 14
                }}
              >
                Annuler
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
