import { useState } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from './AuthContext';
import { Emoji, Rich } from './Emoji'

// Génère un code de parrainage court et lisible (évite 0/O et 1/I, ambigus)
function generateReferralCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const REFERRAL_BONUS_DAYS = 7;

export default function OnboardingPage() {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  // Step 1: Infos personnelles
  const [firstName, setFirstName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  
  // Step 2: Niveau scolaire
  const [grade, setGrade] = useState('');
  
  // Step 3: Matières
  const [subjects, setSubjects] = useState<string[]>([]);

  const grades = [
    { id: '6eme', name: '6ème' },
    { id: '5eme', name: '5ème' },
    { id: '4eme', name: '4ème' },
    { id: '3eme', name: '3ème' },
    { id: 'seconde', name: 'Seconde' },
    { id: 'premiere', name: 'Première' },
    { id: 'terminale', name: 'Terminale' },
    { id: 'superieur', name: 'Études supérieures' }
  ];

  const availableSubjects = [
    '📐 Mathématiques',
    '⚗️ Physique-Chimie',
    '🧬 SVT',
    '🌍 Histoire-Géographie',
    '📚 Français',
    '🗣️ Anglais',
    '🇪🇸 Espagnol',
    '🇩🇪 Allemand',
    '🤔 Philosophie',
    '💼 Économie',
    '💻 Informatique',
    '🎨 Arts'
  ];

  const toggleSubject = (subject: string) => {
    if (subjects.includes(subject)) {
      setSubjects(subjects.filter(s => s !== subject));
    } else {
      setSubjects([...subjects, subject]);
    }
  };

  const handleFinish = async () => {
    if (!user) {
      alert('Erreur: Pas d\'utilisateur connecté');
      return;
    }
    
    setLoading(true);

    try {
      // Vérifier si un code de parrainage est en attente (venant d'un lien ?ref=XXXXXX)
      const pendingCode = localStorage.getItem('pending_referral_code');
      let referrer: { id: string; premium_until: string | null } | null = null;

      if (pendingCode) {
        const { data: referrerData } = await supabase
          .from('users')
          .select('id, premium_until')
          .eq('referral_code', pendingCode)
          .maybeSingle();

        if (referrerData && referrerData.id !== user.id) {
          referrer = referrerData;
        }
      }

      const myReferralCode = generateReferralCode();
      const now = new Date();

      const dataToUpdate: any = {
        id: user.id,
        email: user.email,
        first_name: firstName,
        date_of_birth: dateOfBirth,
        grade: grade,
        subjects: subjects,
        onboarding_completed: true,
        referral_code: myReferralCode,
        created_at: now.toISOString()
      };

      if (referrer) {
        // Bonus de bienvenue pour le filleul : Premium offert
        const myPremiumUntil = new Date(now.getTime() + REFERRAL_BONUS_DAYS * 24 * 60 * 60 * 1000);
        dataToUpdate.referred_by = referrer.id;
        dataToUpdate.is_premium = true;
        dataToUpdate.premium_until = myPremiumUntil.toISOString();
      } else {
        dataToUpdate.is_premium = false;
      }

      // Utiliser upsert au lieu de vérifier puis insérer/mettre à jour
      const { error } = await supabase
        .from('users')
        .upsert(dataToUpdate, {
          onConflict: 'id'
        });

      if (error) {
        console.error('Erreur upsert:', error);
        alert(`Erreur: ${error.message}`);
        setLoading(false);
        return;
      }

      // Récompenser le parrain + le notifier (une fois l'inscription du filleul confirmée)
      if (referrer) {
        const currentUntil = referrer.premium_until ? new Date(referrer.premium_until) : now;
        const base = currentUntil > now ? currentUntil : now;
        const referrerPremiumUntil = new Date(base.getTime() + REFERRAL_BONUS_DAYS * 24 * 60 * 60 * 1000);

        await supabase
          .from('users')
          .update({
            is_premium: true,
            premium_until: referrerPremiumUntil.toISOString()
          })
          .eq('id', referrer.id);

        await supabase.from('notifications').insert({
          user_id: referrer.id,
          type: 'info',
          title: `🎉 Un ami a rejoint StudyMind AI grâce à toi !`,
          message: `Tu as gagné ${REFERRAL_BONUS_DAYS} jours de Premium offerts.`,
        });

        localStorage.removeItem('pending_referral_code');
      }

      // Attendre un peu avant de recharger
      setTimeout(() => {
        window.location.href = '/';
      }, 500);

    } catch (error: any) {
      console.error('Erreur:', error);
      alert(`Erreur: ${error.message}`);
      setLoading(false);
    }
  };

  const canProceedStep1 = firstName.trim() && dateOfBirth;
  const canProceedStep2 = grade;
  const canFinish = subjects.length >= 3;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--sm-bg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20
    }}>
      <div style={{
        width: '100%',
        maxWidth: 600,
        background: 'var(--sm-card)',
        border: '1px solid var(--sm-border)',
        borderRadius: 20,
        padding: 40
      }}>
        {/* Header */}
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
            Bienvenue sur Study<span style={{color: 'var(--sm-accent)'}}>Mind</span> AI
          </h1>
          <p style={{color: 'var(--sm-text-2)', fontSize: 14}}>
            Personnalisons votre expérience
          </p>
        </div>

        {/* Progress */}
        <div style={{display: 'flex', gap: 8, marginBottom: 32}}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{
              flex: 1,
              height: 4,
              background: i <= step ? '#0B8F63' : 'var(--sm-border)',
              borderRadius: 2,
              transition: 'all 0.3s'
            }} />
          ))}
        </div>

        {/* Step 1: Infos personnelles */}
        {step === 1 && (
          <div>
            <h2 style={{fontSize: 22, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 24}}>
              <Emoji e="📝" /> Vos informations
            </h2>
            
            <label style={{display: 'block', color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 8}}>
              Prénom
            </label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Entrez votre prénom"
              style={{
                width: '100%',
                padding: 16,
                borderRadius: 12,
                border: '1px solid var(--sm-border)',
                background: 'var(--sm-inner)',
                color: 'var(--sm-text)',
                fontSize: 15,
                outline: 'none',
                marginBottom: 20
              }}
            />

            <label style={{display: 'block', color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 8}}>
              Date de naissance
            </label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              style={{
                width: '100%',
                padding: 16,
                borderRadius: 12,
                border: '1px solid var(--sm-border)',
                background: 'var(--sm-inner)',
                color: 'var(--sm-text)',
                fontSize: 15,
                outline: 'none',
                marginBottom: 24
              }}
            />

            <button
              onClick={() => setStep(2)}
              disabled={!canProceedStep1}
              style={{
                width: '100%',
                padding: 16,
                borderRadius: 12,
                border: 'none',
                background: canProceedStep1 ? 'linear-gradient(135deg, #0B8F63, #0D9488)' : 'var(--sm-disabled)',
                color: '#fff',
                fontSize: 16,
                fontWeight: 700,
                cursor: canProceedStep1 ? 'pointer' : 'not-allowed'
              }}
            >
              Continuer →
            </button>
          </div>
        )}

        {/* Step 2: Niveau scolaire */}
        {step === 2 && (
          <div>
            <h2 style={{fontSize: 22, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 24}}>
              <Emoji e="🎓" /> Votre niveau scolaire
            </h2>

            <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 24}}>
              {grades.map(g => (
                <button
                  key={g.id}
                  onClick={() => setGrade(g.id)}
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    border: grade === g.id ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                    background: grade === g.id ? 'rgba(16,185,129,0.18)' : 'var(--sm-inner)',
                    color: grade === g.id ? 'var(--sm-accent)' : 'var(--sm-text-2)',
                    fontSize: 15,
                    fontWeight: grade === g.id ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  {g.name}
                </button>
              ))}
            </div>

            <div style={{display: 'flex', gap: 12}}>
              <button
                onClick={() => setStep(1)}
                style={{
                  flex: 1,
                  padding: 16,
                  borderRadius: 12,
                  border: '1px solid var(--sm-border)',
                  background: 'var(--sm-inner)',
                  color: 'var(--sm-text-2)',
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                ← Retour
              </button>
              <button
                onClick={() => setStep(3)}
                disabled={!canProceedStep2}
                style={{
                  flex: 2,
                  padding: 16,
                  borderRadius: 12,
                  border: 'none',
                  background: canProceedStep2 ? 'linear-gradient(135deg, #0B8F63, #0D9488)' : 'var(--sm-disabled)',
                  color: '#fff',
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: canProceedStep2 ? 'pointer' : 'not-allowed'
                }}
              >
                Continuer →
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Matières */}
        {step === 3 && (
          <div>
            <h2 style={{fontSize: 22, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 8}}>
              <Emoji e="📚" /> Vos matières
            </h2>
            <p style={{color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 24}}>
              Sélectionnez au moins 3 matières
            </p>

            <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 24}}>
              {availableSubjects.map(subject => (
                <button
                  key={subject}
                  onClick={() => toggleSubject(subject)}
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    border: subjects.includes(subject) ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                    background: subjects.includes(subject) ? 'rgba(16,185,129,0.18)' : 'var(--sm-inner)',
                    color: subjects.includes(subject) ? 'var(--sm-accent)' : 'var(--sm-text-2)',
                    fontSize: 15,
                    fontWeight: subjects.includes(subject) ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    textAlign: 'left'
                  }}
                >
                  <Rich>{subject}</Rich>
                </button>
              ))}
            </div>

            <div style={{
              padding: 12,
              background: canFinish ? 'rgba(16,185,129,0.1)' : 'rgba(59,130,246,0.1)',
              border: `1px solid ${canFinish ? '#10B981' : 'var(--sm-accent)'}`,
              borderRadius: 8,
              color: canFinish ? 'var(--sm-accent)' : 'var(--sm-accent)',
              fontSize: 14,
              marginBottom: 24,
              textAlign: 'center'
            }}>
              {subjects.length} / 3 matières minimum
            </div>

            <div style={{display: 'flex', gap: 12}}>
              <button
                onClick={() => setStep(2)}
                style={{
                  flex: 1,
                  padding: 16,
                  borderRadius: 12,
                  border: '1px solid var(--sm-border)',
                  background: 'var(--sm-inner)',
                  color: 'var(--sm-text-2)',
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                ← Retour
              </button>
              <button
                onClick={handleFinish}
                disabled={!canFinish || loading}
                style={{
                  flex: 2,
                  padding: 16,
                  borderRadius: 12,
                  border: 'none',
                  background: (canFinish && !loading) ? 'linear-gradient(135deg, #0B8F63, #0D9488)' : 'var(--sm-disabled)',
                  color: '#fff',
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: (canFinish && !loading) ? 'pointer' : 'not-allowed'
                }}
              >
                {loading ? <><Emoji e="⏳" />{' Enregistrement...'}</> : <><Emoji e="🚀" />{' Commencer à apprendre'}</>}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
