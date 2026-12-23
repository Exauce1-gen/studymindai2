import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import LoginPage from './LoginPage';
import ResetPasswordPage from './ResetPasswordPage';
import OnboardingPage from './OnboardingPage';
import DashboardPage from './DashboardPage';
import LearningPage from './LearningPage';
import PremiumPage from './PremiumPage';
import { useDailyActivity } from './useDailyActivity';
import { Emoji } from './Emoji'
import {
  captureChallengeFromUrl,
  getPendingChallenge,
  clearPendingChallenge,
  removeChallengeFromUrl
} from './challenge';

// Lien de défi ouvert (?defi=CODE) : on le garde en mémoire jusqu'à la connexion
captureChallengeFromUrl();

function AppContent() {
  const { user, userProfile, loading, passwordRecovery } = useAuth();
  const [showLearning, setShowLearning] = useState(false);
  const [challengeCode, setChallengeCode] = useState<string | null>(() => getPendingChallenge());

  // Capture le code de parrainage depuis l'URL (ex: ?ref=AB3K9F) et le garde
  // en mémoire jusqu'à ce qu'une inscription se termine (voir OnboardingPage.tsx)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      localStorage.setItem('pending_referral_code', ref.toUpperCase());
    }
  }, []);

  // Dès qu'une session existe, on masque la landing (ex : retour d'un lien de confirmation)
  useEffect(() => {
    if (user) document.body.classList.remove('show-landing');
  }, [user]);

  // Suivi des utilisateurs actifs par jour (une ligne par utilisateur et par jour)
  useDailyActivity(user?.id, userProfile?.onboarding_completed, userProfile?.is_premium);

  // 🔄 Loading
  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'var(--sm-bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ color: '#fff',
            width: 80,
            height: 80,
            background: 'linear-gradient(135deg, #10B981, #3B82F6)',
            borderRadius: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 40,
            margin: '0 auto 20px',
            animation: 'pulse 1.5s infinite'
          }}>
            <Emoji e="🧠" />
          </div>
          <p style={{ color: 'var(--sm-accent)', fontSize: 16, fontWeight: 600 }}>
            Chargement de StudyMind AI...
          </p>
        </div>

        <style>{`
          @keyframes pulse {
            0%, 100% { transform: scale(1); opacity: 1; }
            50% { transform: scale(1.1); opacity: 0.8; }
          }
        `}</style>
      </div>
    );
  }

  // Lien « mot de passe oublié » ouvert : choisir un nouveau mot de passe
  if (passwordRecovery && user) {
    return <ResetPasswordPage />;
  }

  // 🔐 Non connecté
  if (!user) {
    return <LoginPage />;
  }

  // 🧠 Onboarding non terminé
  if (!userProfile?.onboarding_completed) {
    return <OnboardingPage />;
  }

  // 💎 Page Premium via URL
  if (window.location.pathname === '/premium') {
    return <PremiumPage />;
  }

  // 📚 Mode apprentissage (ou défi d'un camarade ouvert depuis un lien)
  if (showLearning || challengeCode) {
    return (
      <LearningPage
        onBack={() => {
          setShowLearning(false);
          setChallengeCode(null);
        }}
        challengeCode={challengeCode}
        onChallengeLoaded={() => {
          clearPendingChallenge();
          removeChallengeFromUrl();
          setShowLearning(true);
          setChallengeCode(null);
        }}
      />
    );
  }

  // 🏠 Dashboard principal
  return (
    <DashboardPage onStartLearning={() => setShowLearning(true)} />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
