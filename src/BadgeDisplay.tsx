import { Emoji } from './Emoji'
interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
}

interface BadgeDisplayProps {
  badges: Badge[];
}

export default function BadgeDisplay({ badges }: BadgeDisplayProps) {
  const unlockedBadges = badges.filter(b => b.unlocked);
  const lockedBadges = badges.filter(b => !b.unlocked);

  return (
    <div style={{
      background: 'var(--sm-card)',
      border: '1px solid var(--sm-border)',
      borderRadius: 16,
      padding: 20,
      marginTop: 24
    }}>
      <h3 style={{
        fontSize: 18,
        fontWeight: 800,
        color: 'var(--sm-text)',
        marginBottom: 16,
        display: 'flex',
        alignItems: 'center',
        gap: 8
      }}>
        <Emoji e="🏆" /> Badges ({unlockedBadges.length}/{badges.length})
      </h3>

      {/* Badges débloqués */}
      {unlockedBadges.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{
            fontSize: 12,
            color: 'var(--sm-accent)',
            fontWeight: 700,
            marginBottom: 10,
            textTransform: 'uppercase'
          }}>
            <Emoji e="✨" /> Débloqués
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
            gap: 12
          }}>
            {unlockedBadges.map(badge => (
              <div
                key={badge.id}
                style={{
                  background: 'linear-gradient(135deg, rgba(16,185,129,0.24), rgba(59,130,246,0.15))',
                  border: '1px solid rgba(var(--sm-accent-rgb), 0.5)',
                  borderRadius: 12,
                  padding: 12,
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                title={badge.description}
                onMouseOver={e => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.borderColor = 'var(--sm-accent)';
                }}
                onMouseOut={e => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.borderColor = 'rgba(16,185,129,0.33)';
                }}
              >
                <div style={{ fontSize: 32, marginBottom: 6 }}><Emoji e={badge.icon} /></div>
                <div style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--sm-text)',
                  marginBottom: 2
                }}>
                  {badge.name}
                </div>
                <div style={{
                  fontSize: 9,
                  color: 'var(--sm-text-2)',
                  lineHeight: 1.3
                }}>
                  {badge.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Badges verrouillés */}
      {lockedBadges.length > 0 && (
        <div>
          <div style={{
            fontSize: 12,
            color: 'var(--sm-text-3)',
            fontWeight: 700,
            marginBottom: 10,
            textTransform: 'uppercase'
          }}>
            <Emoji e="🔒" /> À débloquer
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
            gap: 12
          }}>
            {lockedBadges.map(badge => (
              <div
                key={badge.id}
                style={{
                  background: 'var(--sm-inner)',
                  border: '1px solid var(--sm-border)',
                  borderRadius: 12,
                  padding: 12,
                  textAlign: 'center',
                  opacity: 0.5,
                  cursor: 'pointer'
                }}
                title={badge.description}
              >
                <div style={{ fontSize: 32, marginBottom: 6, filter: 'grayscale(1)' }}>
                  <Emoji e={badge.icon} />
                </div>
                <div style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--sm-text-3)',
                  marginBottom: 2
                }}>
                  {badge.name}
                </div>
                <div style={{
                  fontSize: 9,
                  color: 'var(--sm-text-3)',
                  lineHeight: 1.3
                }}>
                  {badge.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {unlockedBadges.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '40px 20px',
          color: 'var(--sm-text-3)'
        }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}><Emoji e="🎯" /></div>
          <div style={{ fontSize: 14, marginBottom: 6 }}>
            Aucun badge débloqué pour le moment
          </div>
          <div style={{ fontSize: 12, color: 'var(--sm-text-3)' }}>
            Continuez à apprendre pour débloquer des badges !
          </div>
        </div>
      )}
    </div>
  );
}
