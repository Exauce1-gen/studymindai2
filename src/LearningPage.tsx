import { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import FileUpload from './FileUpload';
import { useUsageLimit } from './useUsageLimit';
import { usePremium } from './usePremium';
import { renderMarkdown } from './markdownUtils';
import { useStats } from './useStats';
import ShareScore from './Sharescore';
import RewardedUnlock from './RewardedUnlock';
import { callAI } from './aiClient';
import { Emoji, Rich } from './Emoji'
import ChallengeShare from './ChallengeShare';
import ThemeToggle from './ThemeToggle';
import {
  SharedQuiz, RankRow, fetchChallenge, createChallenge, saveAttempt, fetchRanking,
  cleanLabel, formatScore
} from './challenge';

interface LearningPageProps {
  onBack: () => void;
  challengeCode?: string | null; // défi ouvert depuis un lien
  onChallengeLoaded?: () => void;
}

export default function LearningPage({ onBack, challengeCode, onChallengeLoaded }: LearningPageProps) {
  const { user, userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'summary' | 'quiz' | 'exam' | 'chat' | 'fiches' | 'planning'>(challengeCode ? 'quiz' : 'summary');

  const tabs = [
    { id: 'summary' as const, name: '✨ Résumé', icon: '✨' },
    { id: 'quiz' as const, name: '🎯 Quiz', icon: '🎯' },
    { id: 'exam' as const, name: '📝 Examen', icon: '📝' },
    { id: 'chat' as const, name: '💬 Chat', icon: '💬' },
    { id: 'fiches' as const, name: '📋 Fiches', icon: '📋' },
    { id: 'planning' as const, name: '📅 Planning', icon: '📅' }
  ];

  // Fonctions pas encore prêtes : onglets masqués (retirer l'identifiant d'ici pour les réactiver)
  const HIDDEN_TABS: string[] = ['fiches', 'planning'];
  const visibleTabs = tabs.filter(t => !HIDDEN_TABS.includes(t.id));

  return (
    <div style={{ minHeight: '100vh', background: 'var(--sm-bg)', padding: 20 }}>
      {/* Header avec bouton retour */}
      <div style={{
        maxWidth: 1200,
        margin: '0 auto 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16
      }}>
        <button
          onClick={onBack}
          style={{
            padding: '12px 24px',
            background: 'var(--sm-inner)',
            border: '1px solid var(--sm-border)',
            borderRadius: 12,
            color: 'var(--sm-text-2)',
            fontSize: 15,
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          ← Tableau de bord
        </button>

        <div style={{
          fontSize: 18,
          fontWeight: 700,
          color: 'var(--sm-text)'
        }}>
          Bonjour {userProfile?.first_name || 'Étudiant'} <Emoji e="👋" />
        </div>

        <ThemeToggle />
      </div>

      {/* Tabs */}
      <div style={{
        maxWidth: 1200,
        margin: '0 auto 30px',
        display: 'flex',
        gap: 12,
        overflowX: 'auto',
        padding: '0 4px'
      }}>
        {visibleTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '14px 24px',
              background: activeTab === tab.id ? 'linear-gradient(135deg, #0B8F63, #0D9488)' : 'var(--sm-inner)',
              border: activeTab === tab.id ? 'none' : '1px solid var(--sm-border)',
              borderRadius: 12,
              color: activeTab === tab.id ? '#fff' : 'var(--sm-text-2)',
              fontSize: 15,
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s'
            }}
          >
            <Rich>{tab.name}</Rich>
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        {activeTab === 'summary' && <SummaryScreen />}
        {activeTab === 'quiz' && <QuizScreen challengeCode={challengeCode} onChallengeLoaded={onChallengeLoaded} />}
        {activeTab === 'exam' && <ExamScreen />}
        {activeTab === 'chat' && <ChatScreen />}
        {activeTab === 'fiches' && <FichesScreen />}
        {activeTab === 'planning' && <PlanningScreen />}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// SUMMARY SCREEN
// ════════════════════════════════════════════════════════════════════

function SummaryScreen() {
  const { user } = useAuth();
  const [courseContent, setCourseContent] = useState('');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [summaryLength, setSummaryLength] = useState<'short' | 'detailed'>('short');
  
  const { canUse, usageCount, maxUsage, resetTime, incrementUsage, grantBonus, mode, bonusLeft, refreshUsage } = useUsageLimit('summary');
  const { incrementStat } = useStats();
  const { isPremium } = usePremium();

  const handleFileUpload = (extractedText: string) => {
    setCourseContent(extractedText);
  };

  const generateSummary = async () => {
    if (!courseContent.trim()) {
      alert('Veuillez coller votre cours ou importer un fichier !');
      return;
    }

    // Vérifier limite gratuite
    if (!canUse && !isPremium) {
      alert(`Limite gratuite atteinte (${maxUsage}/jour). Réinitialisation à ${resetTime}.\n\nPassez à Premium pour des résumés illimités !`);
      return;
    }

    setLoading(true);
    setSummary('');

    try {

      const data = await callAI('summary', {
          messages: [
            {
              role: 'system',
              content: `Tu es un assistant pédagogique expert pour des élèves de BAC/BEPC.

Règles impératives :
${summaryLength === 'short'
  ? "1. CONCISION EXTRÊME : le résumé doit se lire en 20 secondes. 50 à 80 mots au total, jamais plus de 100, même si le cours est long : ne garde que l'essentiel absolu. Pas de titre : seulement 5 puces maximum, chaque puce = une seule idée en 10 mots maximum. Termine par une ligne « **À retenir :** » avec une seule phrase de 15 mots maximum. Aucune introduction, aucune phrase de remplissage."
  : "1. RÉSUMÉ STRUCTURÉ : 150 à 220 mots (jamais plus de 260). Regroupe les idées sous 2 à 4 titres courts avec des puces, ajoute les définitions et formules importantes et un exemple si utile. Pas de remplissage, pas de répétition."}
2. ADAPTATION À LA MATIÈRE : identifie d'abord la matière du cours.
   - Mathématiques, Physique-Chimie, SVT : utilise les formules et notations précises quand elles sont pertinentes.
   - Français, Histoire-Géographie, Philosophie, Anglais, et autres matières littéraires : N'utilise PAS de formules. Explique avec du texte clair, des définitions précises et des exemples concrets.
3. FORMULES SANS LATEX : n'utilise JAMAIS de syntaxe LaTeX (interdits : \\(, \\), \\[, \\], \\frac, \\mathbb, \\in, $, $$, etc.). Écris toujours les formules en texte simple lisible avec des caractères normaux/unicode : indices en toutes lettres ou collés (un, u0, un+1), puissances avec ^ ou unicode (q^n ou qⁿ), et symboles courants (×, ÷, ≤, ≥, √, π, ∈, →).
4. STRUCTURE : utilise des titres courts (## Titre) et des listes à puces (- point) pour les idées clés, sans surcharger.
5. Ne répète jamais la même idée deux fois.`
            },
            {
              role: 'user',
              content: `${summaryLength === 'short' ? 'Fais un résumé EXTRÊMEMENT court (50-80 mots, 5 puces maximum, puis « À retenir : » en une phrase)' : 'Fais un résumé structuré (150-220 mots)'} de ce cours, adapté à sa matière (formules si scientifique, explications textuelles claires sinon).\n\nCours:\n${courseContent}`
            }
          ],
          temperature: summaryLength === 'short' ? 0.4 : 0.7,
          max_completion_tokens: 600,
          reasoning_effort: 'low'
      });
      const generatedSummary = data.choices[0]?.message?.content?.trim()
        || 'Le résumé généré était vide. Réessaie, ou avec un texte de cours plus court.';
      
      setSummary(generatedSummary);

      // Statistique : nombre de résumés créés
      if (user) {
        await incrementStat('summaries_count');
      }

      // Incrémenter l'utilisation si gratuit
      if (!isPremium && user) {
        await incrementUsage();
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Erreur:', error);
      alert((error as any)?.status === 429 ? (error as Error).message : 'Erreur lors de la génération. Réessayez.');
      refreshUsage();
      setLoading(false);
    }
  };

  return (
    <div style={{
      background: 'var(--sm-card)',
      border: '1px solid var(--sm-border)',
      borderRadius: 16,
      padding: 32
    }}>
      <h2 style={{ fontSize: 28, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8 }}>
        <Emoji e="✨" /> Générateur de Résumés
      </h2>
      <p style={{ color: 'var(--sm-text-2)', marginBottom: 24, fontSize: 15 }}>
        Collez votre cours ou importez un PDF, et obtenez un résumé clair en quelques secondes
      </p>

      {/* Usage counter pour gratuit */}
      {!isPremium && (
        <div style={{
          marginBottom: 20,
          padding: 16,
          background: canUse ? 'rgba(16,185,129,0.1)' : 'rgba(59,130,246,0.1)',
          border: `1px solid ${canUse ? '#10B981' : 'var(--sm-accent)'}`,
          borderRadius: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ fontSize: 14, color: canUse ? 'var(--sm-accent)' : 'var(--sm-accent)', fontWeight: 700 }}>
              {canUse ? `${usageCount}/${maxUsage} résumés utilisés aujourd'hui` : <><Emoji e="⚠" />{' Limite gratuite atteinte'}</>}
            </div>
            {!canUse && (
              <div style={{ fontSize: 13, color: 'var(--sm-text-2)', marginTop: 4 }}>
                Réinitialisation à {resetTime}
              </div>
            )}
          </div>
          <button
            onClick={() => window.location.href = '/premium'}
            style={{
              padding: '10px 20px',
              background: 'linear-gradient(135deg, #10B981, #3B82F6)',
              border: 'none',
              borderRadius: 8,
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Emoji e="💎" /> Premium Illimité
          </button>
        </div>
      )}

      {!isPremium && !canUse ? (
        /* Zone de saisie verrouillée : limite gratuite atteinte */
        <div style={{
          padding: 40,
          background: 'var(--sm-inner)',
          border: '2px dashed var(--sm-accent)',
          borderRadius: 12,
          textAlign: 'center',
          marginBottom: 20
        }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}><Emoji e="🔒" /></div>
          <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 8 }}>
            Limite gratuite atteinte ({maxUsage}/{maxUsage} résumés aujourd'hui)
          </div>
          <div style={{ fontSize: 14, color: 'var(--sm-text-2)', marginBottom: 20 }}>
            Réinitialisation à {resetTime}, ou passez à Premium pour continuer maintenant.
          </div>
          <RewardedUnlock label="résumé" feature="summary" mode={mode} bonusLeft={bonusLeft} onGrant={grantBonus} onRefresh={refreshUsage} />
          <button
            onClick={() => window.location.href = '/premium'}
            style={{
              padding: '12px 28px',
              background: 'linear-gradient(135deg, #10B981, #3B82F6)',
              border: 'none',
              borderRadius: 10,
              color: '#fff',
              fontSize: 15,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Emoji e="💎" /> Passer à Premium
          </button>
        </div>
      ) : (
        <>
          {/* FileUpload Component */}
          <FileUpload onTextExtracted={handleFileUpload} />

          {/* Textarea */}
          <textarea
            value={courseContent}
            onChange={(e) => setCourseContent(e.target.value)}
            placeholder="Collez votre cours ici... ou importez un PDF ci-dessus"
            style={{
              width: '100%',
              minHeight: 200,
              padding: 16,
              background: 'var(--sm-inner)',
              border: '1px solid var(--sm-border)',
              borderRadius: 12,
              color: 'var(--sm-text)',
              fontSize: 15,
              fontFamily: 'inherit',
              resize: 'vertical',
              outline: 'none',
              marginBottom: 20
            }}
          />

          {/* Longueur du résumé */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 16 }}>
            {([
              { id: 'short', name: 'Court', hint: '≈ 60 mots' },
              { id: 'detailed', name: 'Détaillé', hint: '≈ 200 mots' }
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSummaryLength(opt.id)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: summaryLength === opt.id ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                  background: summaryLength === opt.id ? 'rgba(16,185,129,0.18)' : 'var(--sm-inner)',
                  color: summaryLength === opt.id ? 'var(--sm-accent)' : 'var(--sm-text-2)',
                  fontSize: 14,
                  fontWeight: summaryLength === opt.id ? 700 : 500,
                  cursor: 'pointer'
                }}
              >
                <div>{opt.name}</div>
                <div style={{ fontSize: 12, fontWeight: 400, opacity: 0.8 }}>{opt.hint}</div>
              </button>
            ))}
          </div>

          {/* Generate Button */}
          <button
            onClick={generateSummary}
            disabled={loading || !courseContent.trim()}
            style={{
              width: '100%',
              padding: 16,
              background: (loading || !courseContent.trim()) ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
              border: 'none',
              borderRadius: 12,
              color: '#fff',
              fontSize: 16,
              fontWeight: 700,
              cursor: (loading || !courseContent.trim()) ? 'not-allowed' : 'pointer',
              marginBottom: 20
            }}
          >
            {loading ? <><Emoji e="⏳" />{' Génération en cours...'}</> : <><Emoji e="✨" />{' Générer le résumé'}</>}
          </button>
        </>
      )}

      {/* Summary Result */}
      {summary && (
        <div style={{
          padding: 24,
          background: 'var(--sm-inner)',
          border: '1px solid var(--sm-accent)',
          borderRadius: 12,
          marginTop: 20
        }}>
          <h3 style={{ fontSize: 20, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 16 }}>
            <Emoji e="📄" /> Votre Résumé
          </h3>
          <div style={{
            color: 'var(--sm-text)',
            fontSize: 15,
            lineHeight: 1.8
          }}>
            {renderMarkdown(summary)}
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// QUIZ SCREEN
// ════════════════════════════════════════════════════════════════════

function QuizScreen({ challengeCode, onChallengeLoaded }: { challengeCode?: string | null; onChallengeLoaded?: () => void }) {
  const { user, userProfile } = useAuth();
  const [courseContent, setCourseContent] = useState('');
  const [quiz, setQuiz] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [userAnswers, setUserAnswers] = useState<{ [key: number]: string }>({});
  const [showResults, setShowResults] = useState(false);

  // ── Défi un camarade ──
  const [challenge, setChallenge] = useState<SharedQuiz | null>(null);
  const [challengeError, setChallengeError] = useState('');
  const [shareCode, setShareCode] = useState<string | null>(null);
  const [shareState, setShareState] = useState<'idle' | 'creating' | 'ready' | 'failed'>('idle');
  const [ranking, setRanking] = useState<RankRow[]>([]);
  const [finalScore, setFinalScore] = useState(0);
  const playerName = userProfile?.first_name || 'Un camarade';

  const resetChallengeState = () => {
    setChallenge(null);
    setShareCode(null);
    setShareState('idle');
    setRanking([]);
  };

  // Ouverture du défi envoyé par un camarade : même quiz, sans consommer ta limite gratuite
  useEffect(() => {
    if (!challengeCode) return;
    let cancelled = false;
    (async () => {
      const c = await fetchChallenge(challengeCode);
      if (cancelled) return;
      if (c) {
        setChallenge(c);
        setChallengeError('');
        setQuiz({ title: c.title, subject: c.subject, questions: c.questions });
        setUserAnswers({});
        setShowResults(false);
        setShareCode(null);
        setShareState('idle');
        setRanking([]);
      } else {
        setChallengeError("Ce défi est introuvable ou a expiré. Tu peux générer ton propre quiz ci-dessous.");
      }
      onChallengeLoaded?.();
    })();
    return () => { cancelled = true; };
  }, [challengeCode]);

  const { canUse, usageCount, maxUsage, resetTime, incrementUsage, grantBonus, mode, bonusLeft, refreshUsage } = useUsageLimit('quiz');
  const { addQuizScore } = useStats();
  const { isPremium } = usePremium();

  const handleFileUpload = (extractedText: string) => {
    setCourseContent(extractedText);
  };

  const generateQuiz = async () => {
    if (!courseContent.trim()) {
      alert('Veuillez coller votre cours ou importer un fichier !');
      return;
    }

    // Vérifier limite gratuite
    if (!canUse && !isPremium) {
      alert(`Limite gratuite atteinte (${maxUsage}/jour). Réinitialisation à ${resetTime}.\n\nPassez à Premium pour des quiz illimités !`);
      return;
    }

    setLoading(true);
    setQuiz(null);
    setUserAnswers({});
    setShowResults(false);
    resetChallengeState();
    setChallengeError('');

    try {

      const data = await callAI('quiz', {
          messages: [
            {
              role: 'system',
              content: 'Tu es un créateur de quiz pédagogiques. Génère des quiz au format JSON avec 10 questions QCM, 4 choix par question (A, B, C, D), et indique la bonne réponse. Si une formule mathématique/scientifique est nécessaire, écris-la en texte simple lisible (jamais de syntaxe LaTeX comme \\(, \\frac, \\mathbb) : utilise des caractères normaux/unicode (un, q^n, ×, ÷, √, π, ≤, ≥).'
            },
            {
              role: 'user',
              content: `Crée un quiz de 10 questions QCM sur ce cours. Format JSON strict (title = nom court du chapitre, 6 mots maximum ; subject = matière scolaire en 1 à 3 mots, par exemple SVT, Mathématiques, Histoire) :\n\n{"title": "...", "subject": "...", "questions": [{"question": "...", "choices": {"A": "...", "B": "...", "C": "...", "D": "..."}, "correct": "A"}]}\n\nCours:\n${courseContent}`
            }
          ],
          temperature: 0.8,
          max_completion_tokens: 2500,
          reasoning_effort: 'low'
      });
      const quizText = data.choices[0]?.message?.content || '';
      
      // Extraire le JSON
      const jsonMatch = quizText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const quizData = JSON.parse(jsonMatch[0]);
        // Nom du chapitre et matière (pour le message de défi) ; à défaut, première ligne du cours
        const firstLine = courseContent.trim().split('\n')[0].replace(/\s+/g, ' ').slice(0, 50);
        quizData.title = cleanLabel(quizData.title) || cleanLabel(firstLine);
        quizData.subject = cleanLabel(quizData.subject, 30);
        setQuiz(quizData);

        // Incrémenter l'utilisation si gratuit
        if (!isPremium && user) {
          await incrementUsage();
        }
      } else {
        throw new Error('Format invalide');
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Erreur:', error);
      alert((error as any)?.status === 429 ? (error as Error).message : 'Erreur lors de la génération. Réessayez.');
      refreshUsage();
      setLoading(false);
    }
  };

  const handleAnswerChange = (questionIndex: number, answer: string) => {
    setUserAnswers({ ...userAnswers, [questionIndex]: answer });
  };

  const calculateScore = () => {
    let correct = 0;
    quiz.questions.forEach((q: any, i: number) => {
      if (userAnswers[i] === q.correct) correct++;
    });
    return correct;
  };

  const submitQuiz = () => {
    setShowResults(true);

    // Statistique : normaliser le score sur 20 (le quiz compte 10 questions)
    const correct = calculateScore();
    const total = quiz.questions.length || 1;
    const score20 = Math.round((correct / total) * 20 * 10) / 10;
    addQuizScore(score20, 20);
    void shareAfterSubmit(score20);
  };

  // Enregistre le quiz (ou ton score sur le défi) pour pouvoir défier un camarade
  const shareAfterSubmit = async (score20: number) => {
    if (!user) return;
    setFinalScore(score20);
    setShareState('creating');
    try {
      let code: string | null = null;
      if (challenge) {
        await saveAttempt(challenge.code, user.id, playerName, score20);
        code = challenge.code;
      } else {
        code = await createChallenge({
          userId: user.id,
          name: playerName,
          subject: quiz.subject || undefined,
          title: quiz.title || undefined,
          questions: quiz.questions,
          score: score20,
        });
      }
      if (!code) {
        setShareState('failed');
        return;
      }
      setShareCode(code);
      setShareState('ready');
      setRanking(await fetchRanking(code));
    } catch (e) {
      console.error('Défi:', e);
      setShareState('failed');
    }
  };

  return (
    <div style={{
      background: 'var(--sm-card)',
      border: '1px solid var(--sm-border)',
      borderRadius: 16,
      padding: 32
    }}>
      <h2 style={{ fontSize: 28, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8 }}>
        <Emoji e="🎯" /> Générateur de Quiz
      </h2>
      <p style={{ color: 'var(--sm-text-2)', marginBottom: 24, fontSize: 15 }}>
        Créez un quiz personnalisé pour tester vos connaissances
      </p>

      {challengeError && (
        <div style={{
          padding: 12,
          marginBottom: 20,
          background: 'rgba(255,107,107,0.1)',
          border: '1px solid var(--sm-danger)',
          borderRadius: 8,
          color: 'var(--sm-danger)',
          fontSize: 14
        }}>
          {challengeError}
        </div>
      )}

      {/* Usage counter pour gratuit */}
      {!isPremium && (
        <div style={{
          marginBottom: 20,
          padding: 16,
          background: canUse ? 'rgba(16,185,129,0.1)' : 'rgba(59,130,246,0.1)',
          border: `1px solid ${canUse ? '#10B981' : 'var(--sm-accent)'}`,
          borderRadius: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ fontSize: 14, color: canUse ? 'var(--sm-accent)' : 'var(--sm-accent)', fontWeight: 700 }}>
              {canUse ? `${usageCount}/${maxUsage} quiz utilisés aujourd'hui` : <><Emoji e="⚠" />{' Limite gratuite atteinte'}</>}
            </div>
            {!canUse && (
              <div style={{ fontSize: 13, color: 'var(--sm-text-2)', marginTop: 4 }}>
                Réinitialisation à {resetTime}
              </div>
            )}
          </div>
          <button
            onClick={() => window.location.href = '/premium'}
            style={{
              padding: '10px 20px',
              background: 'linear-gradient(135deg, #10B981, #3B82F6)',
              border: 'none',
              borderRadius: 8,
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Emoji e="💎" /> Premium Illimité
          </button>
        </div>
      )}

      {!quiz ? (
        !isPremium && !canUse ? (
          /* Zone de saisie verrouillée : limite gratuite atteinte */
          <div style={{
            padding: 40,
            background: 'var(--sm-inner)',
            border: '2px dashed var(--sm-accent)',
            borderRadius: 12,
            textAlign: 'center'
          }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}><Emoji e="🔒" /></div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 8 }}>
              Limite gratuite atteinte ({maxUsage}/{maxUsage} quiz aujourd'hui)
            </div>
            <div style={{ fontSize: 14, color: 'var(--sm-text-2)', marginBottom: 20 }}>
              Réinitialisation à {resetTime}, ou passez à Premium pour continuer maintenant.
            </div>
            <RewardedUnlock label="quiz" feature="quiz" mode={mode} bonusLeft={bonusLeft} onGrant={grantBonus} onRefresh={refreshUsage} />
            <button
              onClick={() => window.location.href = '/premium'}
              style={{
                padding: '12px 28px',
                background: 'linear-gradient(135deg, #10B981, #3B82F6)',
                border: 'none',
                borderRadius: 10,
                color: '#fff',
                fontSize: 15,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Emoji e="💎" /> Passer à Premium
            </button>
          </div>
        ) : (
        <>
          {/* FileUpload Component */}
          <FileUpload onTextExtracted={handleFileUpload} />

          {/* Textarea */}
          <textarea
            value={courseContent}
            onChange={(e) => setCourseContent(e.target.value)}
            placeholder="Collez votre cours ici... ou importez un PDF ci-dessus"
            style={{
              width: '100%',
              minHeight: 200,
              padding: 16,
              background: 'var(--sm-inner)',
              border: '1px solid var(--sm-border)',
              borderRadius: 12,
              color: 'var(--sm-text)',
              fontSize: 15,
              fontFamily: 'inherit',
              resize: 'vertical',
              outline: 'none',
              marginBottom: 20
            }}
          />

          {/* Generate Button */}
          <button
            onClick={generateQuiz}
            disabled={loading || !courseContent.trim()}
            style={{
              width: '100%',
              padding: 16,
              background: (loading || !courseContent.trim()) ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
              border: 'none',
              borderRadius: 12,
              color: '#fff',
              fontSize: 16,
              fontWeight: 700,
              cursor: (loading || !courseContent.trim()) ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? <><Emoji e="⏳" />{' Génération en cours...'}</> : <><Emoji e="🎯" />{' Générer le quiz'}</>}
          </button>
        </>
        )
      ) : (
        <>
          {challenge && (
            <div style={{
              padding: 16,
              marginBottom: 20,
              background: 'rgba(59,130,246,0.12)',
              border: '1px solid rgba(96,165,250,0.5)',
              borderRadius: 12,
              color: 'var(--sm-text)'
            }}>
              <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>
                <Emoji e="🎯" /> Défi de {challenge.creator_name}
              </div>
              <div style={{ fontSize: 14, color: 'var(--sm-text-2)' }}>
                {challenge.title || 'Quiz'}{challenge.subject ? ` · ${challenge.subject}` : ''}
                {challenge.creator_score !== null && (
                  <> {' — score à battre : '}<strong style={{ color: 'var(--sm-yellow-text)' }}>{formatScore(challenge.creator_score)}/20</strong></>
                )}
              </div>
            </div>
          )}

          {/* Quiz Questions */}
          <div style={{ marginBottom: 24 }}>
            {quiz.questions.map((q: any, i: number) => (
              <div key={i} style={{
                padding: 24,
                background: 'var(--sm-inner)',
                border: '1px solid var(--sm-border)',
                borderRadius: 12,
                marginBottom: 16
              }}>
                <div style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color: 'var(--sm-text)',
                  marginBottom: 16
                }}>
                  {i + 1}. {q.question}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {Object.entries(q.choices).map(([key, value]: [string, any]) => (
                    <label
                      key={key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: 14,
                        background: userAnswers[i] === key ? 'rgba(16,185,129,0.18)' : 'var(--sm-card)',
                        border: userAnswers[i] === key ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                        borderRadius: 8,
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      <input
                        type="radio"
                        name={`question-${i}`}
                        value={key}
                        checked={userAnswers[i] === key}
                        onChange={() => handleAnswerChange(i, key)}
                        disabled={showResults}
                        style={{ cursor: 'pointer' }}
                      />
                      <span style={{
                        color: showResults && key === q.correct ? 'var(--sm-accent)' : 
                               showResults && userAnswers[i] === key && key !== q.correct ? 'var(--sm-danger)' : 'var(--sm-text)',
                        fontSize: 15
                      }}>
                        {key}. {value}
                        {showResults && key === q.correct && <>{' '}<Emoji e="✅" /></>}
                        {showResults && userAnswers[i] === key && key !== q.correct && <>{' '}<Emoji e="❌" /></>}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Submit/Results */}
          {!showResults ? (
            <button
              onClick={submitQuiz}
              disabled={Object.keys(userAnswers).length !== quiz.questions.length}
              style={{
                width: '100%',
                padding: 16,
                background: Object.keys(userAnswers).length !== quiz.questions.length ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
                border: 'none',
                borderRadius: 12,
                color: '#fff',
                fontSize: 16,
                fontWeight: 700,
                cursor: Object.keys(userAnswers).length !== quiz.questions.length ? 'not-allowed' : 'pointer'
              }}
            >
              <Emoji e="✅" /> Soumettre mes réponses
            </button>
          ) : (
            <div style={{
              padding: 24,
              background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(16,185,129,0.1))',
              border: '2px solid var(--sm-accent)',
              borderRadius: 12,
              textAlign: 'center'
            }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>
                {calculateScore() >= 7 ? <Emoji e="🎉" /> : calculateScore() >= 5 ? <Emoji e="👍" /> : <Emoji e="📚" />}
              </div>
              <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--sm-accent)', marginBottom: 8 }}>
                {calculateScore()}/{quiz.questions.length}
              </div>
              <div style={{ fontSize: 18, color: 'var(--sm-text)', marginBottom: 20 }}>
                {calculateScore() >= 7 ? 'Excellent !' : calculateScore() >= 5 ? 'Bien !' : 'Continue à réviser !'}
              </div>
              <button
                onClick={() => {
                  setQuiz(null);
                  setUserAnswers({});
                  setShowResults(false);
                  resetChallengeState();
                }}
                style={{
                  padding: '12px 24px',
                  background: 'var(--sm-inner)',
                  border: '1px solid var(--sm-border)',
                  borderRadius: 8,
                  color: 'var(--sm-text-2)',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Emoji e="🔄" /> Nouveau quiz
              </button>
            </div>
          )}
          {showResults && (
            <ChallengeShare
              score={finalScore}
              title={quiz.title || undefined}
              subject={quiz.subject || undefined}
              code={shareCode}
              state={shareState}
              ranking={ranking}
              myUserId={user?.id}
              referralCode={userProfile?.referral_code}
              versus={challenge ? { name: challenge.creator_name, score: challenge.creator_score } : null}
            />
          )}
        </>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// EXAM SCREEN (début)
// ════════════════════════════════════════════════════════════════════

function ExamScreen() {
  const { isPremium } = usePremium();
  const { addExamScore } = useStats();
  const [selectedSubject, setSelectedSubject] = useState('');
  const [exam, setExam] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [userAnswers, setUserAnswers] = useState<{ [key: number]: string }>({});
  const [showResults, setShowResults] = useState(false);

  // Fonctionnalité exclusive Premium : blocage total pour les utilisateurs gratuits
  if (!isPremium) {
    return (
      <div style={{
        background: 'var(--sm-card)',
        border: '1px solid var(--sm-border)',
        borderRadius: 16,
        padding: 48,
        textAlign: 'center'
      }}>
        <div style={{ fontSize: 56, marginBottom: 20 }}><Emoji e="🔒" /></div>
        <h2 style={{ fontSize: 28, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 12 }}>
          Examens type BAC/BEPC
        </h2>
        <p style={{ color: 'var(--sm-text-2)', marginBottom: 28, fontSize: 15, maxWidth: 480, margin: '0 auto 28px' }}>
          Les examens complets sont une fonctionnalité exclusive à l'abonnement Premium.
          Passez à Premium pour générer des examens illimités dans toutes les matières.
        </p>
        <button
          onClick={() => window.location.href = '/premium'}
          style={{
            padding: '14px 32px',
            background: 'linear-gradient(135deg, #10B981, #3B82F6)',
            border: 'none',
            borderRadius: 10,
            color: '#fff',
            fontSize: 16,
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <Emoji e="💎" /> Passer à Premium
        </button>
      </div>
    );
  }

  const subjects = [
    { id: 'maths', name: '📐 Mathématiques', emoji: '📐' },
    { id: 'physique', name: '⚗️ Physique-Chimie', emoji: '⚗️' },
    { id: 'svt', name: '🧬 SVT', emoji: '🧬' },
    { id: 'philo', name: '🤔 Philosophie', emoji: '🤔' },
    { id: 'histoire', name: '🌍 Histoire-Géo', emoji: '🌍' },
    { id: 'francais', name: '📚 Français', emoji: '📚' },
    { id: 'anglais', name: '🗣️ Anglais', emoji: '🗣️' }
  ];

  const generateExam = async () => {
    if (!selectedSubject) {
      alert('Sélectionnez une matière !');
      return;
    }

    setLoading(true);
    setExam(null);
    setUserAnswers({});
    setShowResults(false);

    try {
      const subjectName = subjects.find(s => s.id === selectedSubject)?.name || '';

      const data = await callAI('exam', {
          messages: [
            {
              role: 'system',
              content: 'Tu es un créateur d\'examens type BAC/BEPC. Génère des épreuves réalistes avec questions structurées. Si une formule mathématique/scientifique est nécessaire, écris-la en texte simple lisible (jamais de syntaxe LaTeX comme \\(, \\frac, \\mathbb) : utilise des caractères normaux/unicode (un, q^n, ×, ÷, √, π, ≤, ≥).'
            },
            {
              role: 'user',
              content: `Crée une épreuve type BAC en ${subjectName} avec 15 questions QCM (4 choix A/B/C/D). Format JSON:\n\n{"title": "...", "duration": "...", "questions": [{"question": "...", "choices": {"A": "...", "B": "...", "C": "...", "D": "..."}, "correct": "A", "points": 1}]}`
            }
          ],
          temperature: 0.8,
          max_completion_tokens: 3000,
          reasoning_effort: 'low'
      });
      const examText = data.choices[0]?.message?.content || '';
      
      const jsonMatch = examText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const examData = JSON.parse(jsonMatch[0]);
        setExam(examData);
      } else {
        throw new Error('Format invalide');
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Erreur:', error);
      alert('Erreur lors de la génération. Réessayez.');
      setLoading(false);
    }
  };

  const handleAnswerChange = (questionIndex: number, answer: string) => {
    setUserAnswers({ ...userAnswers, [questionIndex]: answer });
  };

  const calculateScore = () => {
    let totalPoints = 0;
    let earnedPoints = 0;
    
    exam.questions.forEach((q: any, i: number) => {
      totalPoints += q.points || 1;
      if (userAnswers[i] === q.correct) {
        earnedPoints += q.points || 1;
      }
    });
    
    return { earnedPoints, totalPoints };
  };

  const submitExam = () => {
    setShowResults(true);

    // Statistique : normaliser le score sur 20
    const { earnedPoints, totalPoints } = calculateScore();
    const score20 = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 20 * 10) / 10 : 0;
    addExamScore(score20, 20);
  };

  return (
    <div style={{
      background: 'var(--sm-card)',
      border: '1px solid var(--sm-border)',
      borderRadius: 16,
      padding: 32
    }}>
      <h2 style={{ fontSize: 28, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8 }}>
        <Emoji e="📝" /> Examens Type BAC/BEPC
      </h2>
      <p style={{ color: 'var(--sm-text-2)', marginBottom: 24, fontSize: 15 }}>
        Entraînez-vous avec des épreuves réalistes
      </p>

      {!exam ? (
        <>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 16,
            marginBottom: 24
          }}>
            {subjects.map(subject => (
              <button
                key={subject.id}
                onClick={() => setSelectedSubject(subject.id)}
                style={{
                  padding: 20,
                  background: selectedSubject === subject.id ? 'rgba(16,185,129,0.18)' : 'var(--sm-inner)',
                  border: selectedSubject === subject.id ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                  borderRadius: 12,
                  color: selectedSubject === subject.id ? 'var(--sm-accent)' : 'var(--sm-text)',
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <Rich>{subject.name}</Rich>
              </button>
            ))}
          </div>

          <button
            onClick={generateExam}
            disabled={loading || !selectedSubject}
            style={{
              width: '100%',
              padding: 16,
              background: (loading || !selectedSubject) ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
              border: 'none',
              borderRadius: 12,
              color: '#fff',
              fontSize: 16,
              fontWeight: 700,
              cursor: (loading || !selectedSubject) ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? <><Emoji e="⏳" />{' Génération en cours...'}</> : <><Emoji e="📝" />{' Générer l\'examen'}</>}
          </button>
        </>
      ) : (
        <>
          <div style={{
            padding: 20,
            background: 'var(--sm-inner)',
            border: '1px solid var(--sm-accent)',
            borderRadius: 12,
            marginBottom: 24
          }}>
            <h3 style={{ fontSize: 20, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 8 }}>
              {exam.title}
            </h3>
            <p style={{ color: 'var(--sm-text-2)', fontSize: 14 }}>
              Durée: {exam.duration} • {exam.questions.length} questions
            </p>
          </div>

          {exam.questions.map((q: any, i: number) => (
            <div key={i} style={{
              padding: 24,
              background: 'var(--sm-inner)',
              border: '1px solid var(--sm-border)',
              borderRadius: 12,
              marginBottom: 16
            }}>
              <div style={{
                fontSize: 16,
                fontWeight: 700,
                color: 'var(--sm-text)',
                marginBottom: 16
              }}>
                Question {i + 1} ({q.points || 1} point{(q.points || 1) > 1 ? 's' : ''})
              </div>
              <div style={{ color: 'var(--sm-text)', marginBottom: 16, fontSize: 15 }}>
                {q.question}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {Object.entries(q.choices).map(([key, value]: [string, any]) => (
                  <label
                    key={key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: 14,
                      background: userAnswers[i] === key ? 'rgba(16,185,129,0.18)' : 'var(--sm-card)',
                      border: userAnswers[i] === key ? '2px solid var(--sm-accent)' : '1px solid var(--sm-border)',
                      borderRadius: 8,
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="radio"
                      name={`question-${i}`}
                      value={key}
                      checked={userAnswers[i] === key}
                      onChange={() => handleAnswerChange(i, key)}
                      disabled={showResults}
                      style={{ cursor: 'pointer' }}
                    />
                    <span style={{
                      color: showResults && key === q.correct ? 'var(--sm-accent)' : 
                             showResults && userAnswers[i] === key && key !== q.correct ? 'var(--sm-danger)' : 'var(--sm-text)',
                      fontSize: 15
                    }}>
                      {key}. {value}
                      {showResults && key === q.correct && <>{' '}<Emoji e="✅" /></>}
                      {showResults && userAnswers[i] === key && key !== q.correct && <>{' '}<Emoji e="❌" /></>}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}

          {!showResults ? (
            <button
              onClick={submitExam}
              disabled={Object.keys(userAnswers).length !== exam.questions.length}
              style={{
                width: '100%',
                padding: 16,
                background: Object.keys(userAnswers).length !== exam.questions.length ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
                border: 'none',
                borderRadius: 12,
                color: '#fff',
                fontSize: 16,
                fontWeight: 700,
                cursor: Object.keys(userAnswers).length !== exam.questions.length ? 'not-allowed' : 'pointer'
              }}
            >
              <Emoji e="✅" /> Soumettre mon examen
            </button>
          ) : (
            <div style={{
              padding: 32,
              background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(16,185,129,0.1))',
              border: '2px solid var(--sm-accent)',
              borderRadius: 12,
              textAlign: 'center'
            }}>
              <div style={{ fontSize: 56, marginBottom: 16 }}>
                {(calculateScore().earnedPoints / calculateScore().totalPoints) * 20 >= 14 ? <Emoji e="🎉" /> : 
                 (calculateScore().earnedPoints / calculateScore().totalPoints) * 20 >= 10 ? <Emoji e="👍" /> : <Emoji e="📚" />}
              </div>
              <div style={{ fontSize: 42, fontWeight: 900, color: 'var(--sm-accent)', marginBottom: 8 }}>
                {((calculateScore().earnedPoints / calculateScore().totalPoints) * 20).toFixed(1)}/20
              </div>
              <div style={{ fontSize: 18, color: 'var(--sm-text)', marginBottom: 24 }}>
                {calculateScore().earnedPoints}/{calculateScore().totalPoints} points
              </div>
              <button
                onClick={() => {
                  setExam(null);
                  setUserAnswers({});
                  setShowResults(false);
                }}
                style={{
                  padding: '12px 24px',
                  background: 'var(--sm-inner)',
                  border: '1px solid var(--sm-border)',
                  borderRadius: 8,
                  color: 'var(--sm-text-2)',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Emoji e="🔄" /> Nouvel examen
              </button>
            </div>
          )}
          {showResults && (
            <ShareScore
              score={Math.round((calculateScore().earnedPoints / calculateScore().totalPoints) * 20 * 10) / 10}
              total={20}
              subject={subjects.find(s => s.id === selectedSubject)?.name}
              type="exam"
            />
          )}
        </>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// CHAT SCREEN
// ════════════════════════════════════════════════════════════════════

function ChatScreen() {
  const { user } = useAuth();
  const [courseContent, setCourseContent] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant', content: string }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const { canUse, usageCount, maxUsage, resetTime, incrementUsage, grantBonus, mode, bonusLeft, refreshUsage } = useUsageLimit('chat');
  const { isPremium } = usePremium();

  const handleFileUpload = (extractedText: string) => {
    setCourseContent(extractedText);
  };

  const sendMessage = async () => {
    if (!input.trim()) return;

    // Vérifier limite gratuite (chaque message envoyé compte)
    if (!canUse && !isPremium) {
      alert(`Limite gratuite atteinte (${maxUsage} messages/jour). Réinitialisation à ${resetTime}.\n\nPassez à Premium pour un chat illimité !`);
      return;
    }

    const userMessage = { role: 'user' as const, content: input };
    setMessages([...messages, userMessage]);
    setInput('');
    setLoading(true);

    try {

      const data = await callAI('chat', {
          messages: [
            {
              role: 'system',
              content: `Tu es un professeur particulier bienveillant pour un(e) élève de BAC/BEPC.

Adapte ta réponse à la matière abordée :
- Mathématiques, Physique-Chimie, SVT : utilise les formules et notations précises quand elles sont pertinentes.
- Français, Histoire-Géographie, Philosophie, Anglais, et autres matières littéraires : n'utilise PAS de formules. Explique avec du texte clair, des exemples concrets et des définitions précises.

FORMULES SANS LATEX : n'utilise JAMAIS de syntaxe LaTeX (interdits : \\(, \\), \\[, \\], \\frac, \\mathbb, \\in, $, $$, etc.). Écris toujours les formules en texte simple lisible avec des caractères normaux/unicode : indices en toutes lettres ou collés (un, u0, un+1), puissances avec ^ ou unicode (q^n ou qⁿ), et symboles courants (×, ÷, ≤, ≥, √, π, ∈, →).

Sois clair et concis, va droit au but sans te répéter. ${courseContent ? `Voici le cours de référence:\n${courseContent}` : 'Aide l\'étudiant avec ses questions.'}`
            },
            ...messages.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: input }
          ],
          temperature: 0.7,
          max_completion_tokens: 1500,
          reasoning_effort: 'low'
      });
      const aiResponse = data.choices[0]?.message?.content || 'Erreur de réponse';
      
      setMessages([...messages, userMessage, { role: 'assistant', content: aiResponse }]);

      // Incrémenter l'utilisation si gratuit (1 message = 1 usage)
      if (!isPremium && user) {
        await incrementUsage();
      }

      setLoading(false);
    } catch (error) {
      console.error('Erreur:', error);
      if ((error as any)?.status === 429) alert((error as Error).message);
      refreshUsage();
      setLoading(false);
    }
  };

  return (
    <div style={{
      background: 'var(--sm-card)',
      border: '1px solid var(--sm-border)',
      borderRadius: 16,
      padding: 32
    }}>
      <h2 style={{ fontSize: 28, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8 }}>
        <Emoji e="💬" /> Chat avec l'IA
      </h2>
      <p style={{ color: 'var(--sm-text-2)', marginBottom: 24, fontSize: 15 }}>
        Posez vos questions, l'IA vous aide à comprendre
      </p>

      {/* Usage counter pour gratuit */}
      {!isPremium && (
        <div style={{
          marginBottom: 20,
          padding: 16,
          background: canUse ? 'rgba(16,185,129,0.1)' : 'rgba(59,130,246,0.1)',
          border: `1px solid ${canUse ? '#10B981' : 'var(--sm-accent)'}`,
          borderRadius: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ fontSize: 14, color: canUse ? 'var(--sm-accent)' : 'var(--sm-accent)', fontWeight: 700 }}>
              {canUse ? `${usageCount}/${maxUsage} messages envoyés aujourd'hui` : <><Emoji e="⚠" />{' Limite gratuite atteinte'}</>}
            </div>
            {!canUse && (
              <div style={{ fontSize: 13, color: 'var(--sm-text-2)', marginTop: 4 }}>
                Réinitialisation à {resetTime}
              </div>
            )}
          </div>
          <button
            onClick={() => window.location.href = '/premium'}
            style={{
              padding: '10px 20px',
              background: 'linear-gradient(135deg, #10B981, #3B82F6)',
              border: 'none',
              borderRadius: 8,
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Emoji e="💎" /> Premium Illimité
          </button>
        </div>
      )}

      {messages.length === 0 && <FileUpload onTextExtracted={handleFileUpload} />}

      <div style={{
        minHeight: 300,
        maxHeight: 500,
        overflowY: 'auto',
        marginBottom: 20,
        padding: 16,
        background: 'var(--sm-inner)',
        borderRadius: 12
      }}>
        {messages.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--sm-text-2)', padding: 40 }}>
            <Emoji e="💬" /> Posez votre première question...
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} style={{
              marginBottom: 16,
              padding: 16,
              background: msg.role === 'user' ? 'rgba(16,185,129,0.18)' : 'var(--sm-card)',
              border: msg.role === 'user' ? '1px solid var(--sm-accent)' : '1px solid var(--sm-border)',
              borderRadius: 12,
              color: 'var(--sm-text)',
              fontSize: 15,
              whiteSpace: msg.role === 'user' ? 'pre-wrap' : 'normal'
            }}>
              <strong style={{ color: msg.role === 'user' ? 'var(--sm-accent)' : '#10B981', marginBottom: 8, display: 'block' }}>
                {msg.role === 'user' ? <><Emoji e="👤" />{' Vous'}</> : <><Emoji e="🤖" />{' IA'}</>}
              </strong>
              {msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
            </div>
          ))
        )}
        {loading && (
          <div style={{ textAlign: 'center', color: 'var(--sm-text-2)' }}>
            <Emoji e="⏳" /> L'IA réfléchit...
          </div>
        )}
      </div>

      {!isPremium && !canUse ? (
        /* Zone de saisie verrouillée : limite gratuite atteinte */
        <div style={{
          padding: 32,
          background: 'var(--sm-inner)',
          border: '2px dashed var(--sm-accent)',
          borderRadius: 12,
          textAlign: 'center'
        }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}><Emoji e="🔒" /></div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 6 }}>
            Limite gratuite atteinte ({maxUsage}/{maxUsage} messages aujourd'hui)
          </div>
          <div style={{ fontSize: 14, color: 'var(--sm-text-2)', marginBottom: 18 }}>
            Réinitialisation à {resetTime}, ou passez à Premium pour continuer maintenant.
          </div>
          <RewardedUnlock label="message" feature="chat" mode={mode} bonusLeft={bonusLeft} onGrant={grantBonus} onRefresh={refreshUsage} />
          <button
            onClick={() => window.location.href = '/premium'}
            style={{
              padding: '12px 28px',
              background: 'linear-gradient(135deg, #10B981, #3B82F6)',
              border: 'none',
              borderRadius: 10,
              color: '#fff',
              fontSize: 15,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Emoji e="💎" /> Passer à Premium
          </button>
        </div>
      ) : (
      <div style={{ display: 'flex', gap: 12 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Posez votre question..."
          style={{
            flex: 1,
            minWidth: 0,
            padding: 16,
            background: 'var(--sm-inner)',
            border: '1px solid var(--sm-border)',
            borderRadius: 12,
            color: 'var(--sm-text)',
            fontSize: 15,
            outline: 'none'
          }}
        />
        <button
          onClick={sendMessage}
          disabled={loading || !input.trim()}
          style={{
            padding: '16px 32px',
            background: (loading || !input.trim()) ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
            border: 'none',
            borderRadius: 12,
            color: '#fff',
            fontSize: 15,
            fontWeight: 700,
            cursor: (loading || !input.trim()) ? 'not-allowed' : 'pointer'
          }}
        >
          <Emoji e="➤" />
        </button>
      </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// FICHES SCREEN + PLANNING SCREEN (Simplified)
// ════════════════════════════════════════════════════════════════════

function FichesScreen() {
  return (
    <div style={{ background: 'var(--sm-card)', border: '1px solid var(--sm-border)', borderRadius: 16, padding: 32, textAlign: 'center' }}>
      <div style={{ fontSize: 64, marginBottom: 16 }}><Emoji e="📋" /></div>
      <h2 style={{ fontSize: 28, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8 }}>
        Fiches de Révision
      </h2>
      <p style={{ color: 'var(--sm-text-2)', fontSize: 15 }}>
        Fonctionnalité en cours de développement
      </p>
    </div>
  );
}

function PlanningScreen() {
  return (
    <div style={{ background: 'var(--sm-card)', border: '1px solid var(--sm-border)', borderRadius: 16, padding: 32, textAlign: 'center' }}>
      <div style={{ fontSize: 64, marginBottom: 16 }}><Emoji e="📅" /></div>
      <h2 style={{ fontSize: 28, fontWeight: 800, color: 'var(--sm-text)', marginBottom: 8 }}>
        Planning de Révision
      </h2>
      <p style={{ color: 'var(--sm-text-2)', fontSize: 15 }}>
        Fonctionnalité en cours de développement
      </p>
    </div>
  );
}
