import { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from './AuthContext';
import { Emoji, Rich } from './Emoji'
import { Sun, Moon } from 'lucide-react';
import { useTheme } from './theme';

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

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, userProfile, refreshUserProfile } = useAuth();

  const [firstName, setFirstName] = useState(userProfile?.first_name || '');
  const [dateOfBirth, setDateOfBirth] = useState(userProfile?.date_of_birth || '');
  const [grade, setGrade] = useState(userProfile?.grade || '');
  const [subjects, setSubjects] = useState<string[]>(userProfile?.subjects || []);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [referralCount, setReferralCount] = useState<number | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const referralLink = userProfile?.referral_code
    ? `${window.location.origin}/?ref=${userProfile.referral_code}`
    : '';

  useEffect(() => {
    if (!user) return;
    supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('referred_by', user.id)
      .then(({ count }) => setReferralCount(count ?? 0));
  }, [user]);

  const copyReferralLink = () => {
    navigator.clipboard.writeText(referralLink);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };
  const [error, setError] = useState('');

  const toggleSubject = (subject: string) => {
    if (subjects.includes(subject)) {
      setSubjects(subjects.filter(s => s !== subject));
    } else {
      setSubjects([...subjects, subject]);
    }
  };

  const canSave = firstName.trim() && dateOfBirth && grade && subjects.length >= 3;

  const handleSave = async () => {
    if (!user) return;
    setError('');
    setSaved(false);

    if (!canSave) {
      setError('Merci de remplir tous les champs et de sélectionner au moins 3 matières.');
      return;
    }

    setSaving(true);
    try {
      const { error: updateError } = await supabase
        .from('users')
        .update({
          first_name: firstName.trim(),
          date_of_birth: dateOfBirth,
          grade: grade,
          subjects: subjects
        })
        .eq('id', user.id);

      if (updateError) {
        setError(`Erreur: ${updateError.message}`);
        setSaving(false);
        return;
      }

      await refreshUserProfile();
      setSaved(true);
      setSaving(false);

      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setError(`Erreur: ${err.message}`);
      setSaving(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--sm-bg)',
      color: 'var(--sm-text)',
      fontFamily: 'system-ui',
      padding: '80px 20px 60px'
    }}>
      <div style={{
        maxWidth: 600,
        margin: '0 auto',
        background: 'var(--sm-card)',
        border: '1px solid var(--sm-border)',
        borderRadius: 20,
        padding: 40
      }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ color: '#fff',
            width: 70,
            height: 70,
            background: 'linear-gradient(135deg, #10B981, #3B82F6)',
            borderRadius: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 34,
            margin: '0 auto 14px'
          }}>
            <Emoji e="⚙" />
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 6 }}>
            Paramètres du compte
          </h1>
          <p style={{ color: 'var(--sm-text-2)', fontSize: 14 }}>
            Modifiez vos informations personnelles
          </p>
        </div>

        {/* Parrainage */}
        {userProfile?.referral_code && (
          <div style={{
            padding: 20,
            borderRadius: 14,
            background: 'linear-gradient(135deg, rgba(16,185,129,0.14), rgba(59,130,246,0.12))',
            border: '1px solid rgba(var(--sm-accent-rgb), 0.3)',
            marginBottom: 24
          }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 4 }}>
              <Emoji e="🎁" /> Invite tes amis
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)', marginBottom: 14 }}>
              7 jours de Premium offerts pour toi et ton ami dès qu'il termine son inscription.
              {referralCount !== null && referralCount > 0 && (
                <> &nbsp;Déjà <strong style={{ color: 'var(--sm-accent)' }}>{referralCount}</strong> ami{referralCount > 1 ? 's' : ''} parrainé{referralCount > 1 ? 's' : ''} !</>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{
                flex: 1,
                padding: '12px 14px',
                background: 'var(--sm-card)',
                border: '1px solid var(--sm-border)',
                borderRadius: 10,
                color: 'var(--sm-text)',
                fontSize: 13,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}>
                {referralLink}
              </div>
              <button
                onClick={copyReferralLink}
                style={{
                  padding: '12px 18px',
                  borderRadius: 10,
                  border: 'none',
                  background: linkCopied ? '#10B981' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {linkCopied ? <><Emoji e="✅" />{' Copié'}</> : <><Emoji e="📋" />{' Copier'}</>}
              </button>
            </div>
          </div>
        )}

        {/* Email (lecture seule) */}
        <label style={{ display: 'block', color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 8 }}>
          Email
        </label>
        <div style={{
          width: '100%',
          padding: 16,
          borderRadius: 12,
          border: '1px solid var(--sm-border)',
          background: 'var(--sm-inner)',
          color: 'var(--sm-text-3)',
          fontSize: 15,
          marginBottom: 20
        }}>
          {user?.email}
        </div>

        {/* Prénom */}
        <label style={{ display: 'block', color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 8 }}>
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
            marginBottom: 20,
            boxSizing: 'border-box'
          }}
        />

        {/* Date de naissance */}
        <label style={{ display: 'block', color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 8 }}>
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
            marginBottom: 24,
            boxSizing: 'border-box'
          }}
        />

        {/* Apparence */}
        <label style={{ display: 'block', color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 8 }}>
          Apparence
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 24 }}>
          {([
            { id: 'dark', name: 'Sombre', Icon: Moon },
            { id: 'light', name: 'Clair', Icon: Sun }
          ] as const).map(({ id, name, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id)}
              style={{
                padding: 14,
                borderRadius: 12,
                border: theme === id ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                background: theme === id ? 'rgba(16,185,129,0.18)' : 'var(--sm-inner)',
                color: theme === id ? 'var(--sm-accent)' : 'var(--sm-text-2)',
                fontSize: 14,
                fontWeight: theme === id ? 700 : 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8
              }}
            >
              <Icon size={18} /> {name}
            </button>
          ))}
        </div>

        {/* Classe */}
        <label style={{ display: 'block', color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 8 }}>
          Classe
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 24 }}>
          {grades.map(g => (
            <button
              key={g.id}
              onClick={() => setGrade(g.id)}
              style={{
                padding: 14,
                borderRadius: 12,
                border: grade === g.id ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                background: grade === g.id ? 'rgba(16,185,129,0.18)' : 'var(--sm-inner)',
                color: grade === g.id ? 'var(--sm-accent)' : 'var(--sm-text-2)',
                fontSize: 14,
                fontWeight: grade === g.id ? 700 : 500,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {g.name}
            </button>
          ))}
        </div>

        {/* Matières */}
        <label style={{ display: 'block', color: 'var(--sm-text-2)', fontSize: 14, marginBottom: 8 }}>
          Matières préférées (minimum 3)
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 8 }}>
          {availableSubjects.map(subject => (
            <button
              key={subject}
              onClick={() => toggleSubject(subject)}
              style={{
                padding: 14,
                borderRadius: 12,
                border: subjects.includes(subject) ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                background: subjects.includes(subject) ? 'rgba(16,185,129,0.18)' : 'var(--sm-inner)',
                color: subjects.includes(subject) ? 'var(--sm-accent)' : 'var(--sm-text-2)',
                fontSize: 14,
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
          fontSize: 13,
          color: subjects.length >= 3 ? 'var(--sm-accent)' : 'var(--sm-accent)',
          marginBottom: 24
        }}>
          {subjects.length} / 3 matières minimum
        </div>

        {error && (
          <div style={{
            padding: 12,
            background: 'rgba(59,130,246,0.1)',
            border: '1px solid var(--sm-accent)',
            borderRadius: 8,
            color: 'var(--sm-accent)',
            fontSize: 14,
            marginBottom: 20
          }}>
            {error}
          </div>
        )}

        {saved && (
          <div style={{
            padding: 12,
            background: 'rgba(16,185,129,0.1)',
            border: '1px solid #10B981',
            borderRadius: 8,
            color: 'var(--sm-accent)',
            fontSize: 14,
            marginBottom: 20,
            textAlign: 'center'
          }}>
            <Emoji e="✅" /> Modifications enregistrées !
          </div>
        )}

        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            width: '100%',
            padding: 16,
            borderRadius: 12,
            border: 'none',
            background: saving ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
            color: '#fff',
            fontSize: 16,
            fontWeight: 700,
            cursor: saving ? 'not-allowed' : 'pointer'
          }}
        >
          {saving ? <><Emoji e="⏳" />{' Enregistrement...'}</> : <><Emoji e="💾" />{' Enregistrer les modifications'}</>}
        </button>
      </div>
    </div>
  );
}
