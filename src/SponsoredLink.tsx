import { useAuth } from './AuthContext';
import { usePremium } from './usePremium';
import { DIRECT_LINK, isAdult } from './adConfig';

/**
 * Lien sponsorisé (lien direct). Le contenu de destination est choisi par le
 * réseau et ne peut pas être contrôlé finement : il n'est donc proposé qu'aux
 * utilisateurs majeurs du plan gratuit, jamais aux abonnés Premium.
 * Libellé volontairement neutre : on ne demande pas de cliquer pour "soutenir".
 */
export default function SponsoredLink() {
  const { userProfile } = useAuth();
  const { isPremium, loading } = usePremium();

  if (loading || isPremium || !isAdult(userProfile?.date_of_birth)) return null;

  return (
    <a
      href={DIRECT_LINK}
      target="_blank"
      rel="noopener noreferrer sponsored nofollow"
      style={{
        display: 'block',
        margin: '32px auto 0',
        maxWidth: 480,
        padding: '14px 16px',
        background: 'var(--sm-card)',
        border: '1px solid var(--sm-border)',
        borderRadius: 14,
        textDecoration: 'none'
      }}
    >
      <div style={{ fontSize: 11, color: 'var(--sm-text-3)', letterSpacing: 1, marginBottom: 4 }}>
        SPONSORISÉ
      </div>
      <div style={{ fontSize: 14, color: 'var(--sm-text)', fontWeight: 600 }}>
        Découvrir un contenu sponsorisé
      </div>
      <div style={{ fontSize: 12, color: 'var(--sm-text-2)', marginTop: 2 }}>
        S'ouvre dans un nouvel onglet
      </div>
    </a>
  );
}
