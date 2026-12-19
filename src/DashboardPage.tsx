import { useState, useRef, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { useStats } from './useStats';
import AdBanner300x250 from './AdBanner300x250';
import AdNativeBanner from './AdNativeBanner';
import AdSocialBar from './AdSocialBar';
import SponsoredLink from './SponsoredLink';
import BadgeDisplay from './BadgeDisplay';
import PremiumPage from './PremiumPage';
import SettingsPage from './SettingsPage';
import NotificationBell from './NotificationBell';
import InstallBanner from './InstallBanner';
import { Emoji, Rich } from './Emoji'

interface DashboardPageProps {
  onStartLearning: () => void;
}

export default function DashboardPage({ onStartLearning }: DashboardPageProps) {
  const { userProfile, signOut } = useAuth();
  const { stats, badges, loading: statsLoading, getAverageScore } = useStats();
  const [showPremium, setShowPremium] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    }
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  if (!userProfile) return null;

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Bonjour';
    if (hour < 18) return 'Bon après-midi';
    return 'Bonsoir';
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0A1A33',
      color: '#F2F7FF',
      fontFamily: 'system-ui',
      overflowX: 'hidden'
    }}>
      {/* Media query pour le header responsive */}
      <style>{`
        @media (max-width: 480px) {
          .dash-grade-badge { display: none; }
        }
      `}</style>

      {/* Header */}
      <div style={{
        padding: '18px 20px',
        borderBottom: '1px solid rgba(52,211,153,0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(7,7,15,0.95)',
        backdropFilter: 'blur(12px)',
        gap: 8
      }}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, minWidth: 0}}>
          <div style={{
            width: 40,
            height: 40,
            background: 'linear-gradient(135deg, #10B981, #3B82F6)',
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 20,
            flexShrink: 0
          }}>
            <Emoji e="🧠" />
          </div>
          <div style={{fontWeight: 800, fontSize: 19, letterSpacing: '-0.4px', whiteSpace: 'nowrap'}}>
            Study<span style={{color: '#34D399'}}>Mind</span> AI
          </div>
        </div>

        <div style={{display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0}}>
          <div className="dash-grade-badge" style={{
            background: 'rgba(16,185,129,0.14)',
            border: '1px solid rgba(52,211,153,0.3)',
            padding: '6px 14px',
            borderRadius: 20,
            fontSize: 11,
            fontWeight: 700,
            color: '#34D399',
            whiteSpace: 'nowrap'
          }}>
            {userProfile.grade}
          </div>

          <NotificationBell />

          {/* Menu hamburger : regroupe Paramètres + Déconnexion */}
          <div ref={menuRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setShowMenu(!showMenu)}
              title="Menu"
              style={{
                background: 'rgba(16,185,129,0.14)',
                border: '1px solid rgba(52,211,153,0.3)',
                width: 36,
                height: 36,
                borderRadius: '50%',
                fontSize: 16,
                color: '#F2F7FF',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                zIndex: 999
              }}
            >
              <Emoji e="☰" />
            </button>

            {showMenu && (
              <div style={{
                position: 'absolute',
                top: 46,
                right: 0,
                background: '#0E2142',
                border: '1px solid #1D3560',
                borderRadius: 14,
                overflow: 'hidden',
                minWidth: 190,
                boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                zIndex: 999
              }}>
                <button
                  onClick={() => { setShowMenu(false); setShowPremium(true); }}
                  style={{
                    width: '100%',
                    padding: '14px 18px',
                    background: 'linear-gradient(135deg, rgba(16,185,129,0.22), rgba(59,130,246,0.18))',
                    border: 'none',
                    borderBottom: '1px solid #1D3560',
                    color: '#fff',
                    fontSize: 14,
                    fontWeight: 800,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  <Emoji e="✨" /> Premium
                </button>
                <button
                  onClick={() => { setShowMenu(false); setShowSettings(true); }}
                  style={{
                    width: '100%',
                    padding: '14px 18px',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: '1px solid #1D3560',
                    color: '#F2F7FF',
                    fontSize: 14,
                    fontWeight: 600,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  <Emoji e="⚙" /> Paramètres
                </button>
                <button
                  onClick={() => { setShowMenu(false); signOut(); }}
                  style={{
                    width: '100%',
                    padding: '14px 18px',
                    background: 'transparent',
                    border: 'none',
                    color: '#34D399',
                    fontSize: 14,
                    fontWeight: 600,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  <Emoji e="🚪" /> Déconnexion
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main content */}
      <div style={{
        maxWidth: 1000,
        margin: '0 auto',
        padding: '40px 20px'
      }}>
        {/* Greeting */}
        <div style={{marginBottom: 48}}>
          <h1 style={{
            fontSize: 36,
            fontWeight: 800,
            marginBottom: 8,
            background: 'linear-gradient(135deg, #fff, #34D399)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text'
          }}>
            {getGreeting()}, {userProfile.first_name} ! <Emoji e="👋" />
          </h1>
          <p style={{color: '#9DB2D3', fontSize: 16}}>
            Prêt à apprendre quelque chose de nouveau aujourd'hui ?
          </p>
        </div>

        {/* Stats cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 16,
          marginBottom: 32
        }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(16,185,129,0.18), rgba(16,185,129,0.06))',
            border: '1px solid rgba(52,211,153,0.3)',
            borderRadius: 16,
            padding: 20
          }}>
            <div style={{fontSize: 32, marginBottom: 8}}><Emoji e="📄" /></div>
            <div style={{fontSize: 24, fontWeight: 800, color: '#34D399', marginBottom: 4}}>
              {stats?.summaries_count || 0}
            </div>
            <div style={{fontSize: 13, color: '#9DB2D3'}}>Résumés créés</div>
          </div>

          <div style={{
            background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(59,130,246,0.05))',
            border: '1px solid rgba(52,211,153,0.3)',
            borderRadius: 16,
            padding: 20
          }}>
            <div style={{fontSize: 32, marginBottom: 8}}><Emoji e="🧩" /></div>
            <div style={{fontSize: 24, fontWeight: 800, color: '#34D399', marginBottom: 4}}>
              {stats?.quizzes_completed || 0}
            </div>
            <div style={{fontSize: 13, color: '#9DB2D3'}}>Quiz complétés</div>
          </div>

          <div style={{
            background: 'linear-gradient(135deg, rgba(20,184,166,0.15), rgba(20,184,166,0.05))',
            border: '1px solid rgba(20,184,166,0.3)',
            borderRadius: 16,
            padding: 20
          }}>
            <div style={{fontSize: 32, marginBottom: 8}}><Emoji e="🔥" /></div>
            <div style={{fontSize: 24, fontWeight: 800, color: '#14B8A6', marginBottom: 4}}>
              {stats?.streak_days || 0}j
            </div>
            <div style={{fontSize: 13, color: '#9DB2D3'}}>Série active</div>
          </div>
        </div>

        {/* Publicité avant le CTA (plan gratuit uniquement) */}
        <AdBanner300x250 />

        {/* Main CTA */}
        <div style={{
          background: 'linear-gradient(135deg, #0B8F63, #0D9488)',
          borderRadius: 20,
          padding: 40,
          textAlign: 'center',
          marginBottom: 32,
          boxShadow: '0 20px 60px rgba(52,211,153,0.3)'
        }}>
          <h2 style={{fontSize: 28, fontWeight: 800, marginBottom: 12}}>
            <Emoji e="🚀" /> Commence à apprendre
          </h2>
          <p style={{fontSize: 16, marginBottom: 24, opacity: 0.9}}>
            Résumés IA, Quiz personnalisés, Chat intelligent et plus encore !
          </p>
          <button
            onClick={onStartLearning}
            style={{
              padding: '16px 40px',
              border: 'none',
              borderRadius: 14,
              background: '#fff',
              color: '#087F5B',
              fontSize: 17,
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
              transition: 'transform 0.2s'
            }}
            onMouseOver={e => e.currentTarget.style.transform = 'scale(1.05)'}
            onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
          >
            <Emoji e="✨" /> Commencer maintenant
          </button>
        </div>

        {/* Subjects */}
        <div>
          <h3 style={{fontSize: 18, fontWeight: 800, marginBottom: 16, color: '#F2F7FF'}}>
            <Emoji e="📚" /> Tes matières
          </h3>
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10
          }}>
            {userProfile.subjects.map(subject => (
              <div
                key={subject}
                style={{
                  padding: '10px 16px',
                  background: 'rgba(16,185,129,0.14)',
                  border: '1px solid rgba(52,211,153,0.3)',
                  borderRadius: 20,
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#34D399'
                }}
              >
                <Rich>{subject}</Rich>
              </div>
            ))}
          </div>
        </div>

        {/* Publicité (plan gratuit uniquement) */}
        <AdBanner300x250 />

        {/* Statistiques détaillées */}
        {stats && (
          <div style={{
            background: '#0F2444',
            border: '1px solid #1D3560',
            borderRadius: 16,
            padding: 24,
            marginTop: 32
          }}>
            <h3 style={{
              fontSize: 18,
              fontWeight: 800,
              color: '#F2F7FF',
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}>
              <Emoji e="📊" /> Vos statistiques complètes
            </h3>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: 16
            }}>
              {[
                { icon: '📄', label: 'Résumés', value: stats.summaries_count, color: '#34D399' },
                { icon: '🧩', label: 'Quiz', value: stats.quizzes_completed, color: '#34D399' },
                { icon: '📝', label: 'Examens', value: stats.exams_taken, color: '#14B8A6' },
                { icon: '📊', label: 'Moyenne', value: `${getAverageScore()}/20`, color: '#34D399' },
                { icon: '🔥', label: 'Série', value: `${stats.streak_days} jours`, color: '#ff6b6b' },
                { icon: '⏱️', label: 'Temps', value: `${Math.floor(stats.study_time_minutes / 60)}h ${stats.study_time_minutes % 60}m`, color: '#14B8A6' },
              ].map((stat, i) => (
                <div
                  key={i}
                  style={{
                    background: '#10264A',
                    border: '1px solid #1D3560',
                    borderRadius: 12,
                    padding: 16,
                    textAlign: 'center',
                    transition: 'all 0.2s'
                  }}
                  onMouseOver={e => {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.borderColor = stat.color;
                  }}
                  onMouseOut={e => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.borderColor = '#333';
                  }}
                >
                  <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e={stat.icon} /></div>
                  <div style={{
                    fontSize: 20,
                    fontWeight: 800,
                    color: stat.color,
                    marginBottom: 4
                  }}>
                    {stat.value}
                  </div>
                  <div style={{ fontSize: 11, color: '#9DB2D3', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Publicité avant les badges (plan gratuit uniquement) */}
        <AdBanner300x250 />

        {/* Badges */}
        <BadgeDisplay badges={badges} />

        {/* Publicités du bas (plan gratuit uniquement) */}
        <AdNativeBanner />
        <SponsoredLink />
      </div>

      {/* Premium Modal */}
      {showPremium && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.8)',
          zIndex: 1000,
          overflowY: 'auto'
        }}>
          <button
            onClick={() => setShowPremium(false)}
            style={{
              position: 'fixed',
              top: 20,
              right: 20,
              width: 40,
              height: 40,
              borderRadius: '50%',
              border: '1px solid #1D3560',
              background: '#10264A',
              color: '#F2F7FF',
              fontSize: 20,
              cursor: 'pointer',
              zIndex: 1001,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ×
          </button>
          <PremiumPage />
        </div>
      )}

      {/* Paramètres Modal */}
      {showSettings && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.8)',
          zIndex: 1000,
          overflowY: 'auto'
        }}>
          <button
            onClick={() => setShowSettings(false)}
            style={{
              position: 'fixed',
              top: 20,
              right: 20,
              width: 40,
              height: 40,
              borderRadius: '50%',
              border: '1px solid #1D3560',
              background: '#10264A',
              color: '#F2F7FF',
              fontSize: 20,
              cursor: 'pointer',
              zIndex: 1001,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ×
          </button>
          <SettingsPage />
        </div>
      )}

      {/* Social Bar : comptes gratuits uniquement, masquée pendant Premium/Paramètres */}
      {!showPremium && !showSettings && <AdSocialBar />}

      <InstallBanner />
    </div>
  );
}
