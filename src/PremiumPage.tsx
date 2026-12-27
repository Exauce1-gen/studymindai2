import { useState } from 'react';
import { useAuth } from './AuthContext';
import { usePremium } from './usePremium';
import { Emoji, Rich } from './Emoji'

// Taux de conversion approximatifs depuis le FCFA (XOF).
// Le FCFA (XOF) est arrimé à taux fixe à l'euro : 1 EUR = 655.957 FCFA.
// Le taux USD fluctue ; à ajuster périodiquement si besoin.
const CURRENCY_RATES: Record<'FCFA' | 'USD' | 'EUR', number> = {
  FCFA: 1,
  EUR: 1 / 655.957,
  USD: 1 / 610,
};

const CURRENCY_SYMBOLS: Record<'FCFA' | 'USD' | 'EUR', string> = {
  FCFA: 'FCFA',
  EUR: '€',
  USD: '$',
};

// Formate un montant exprimé en FCFA dans la devise sélectionnée.
// Le paiement réel est TOUJOURS effectué en FCFA via FedaPay ;
// les autres devises ne sont qu'un affichage indicatif ("≈").
function formatPrice(amountFCFA: number, currency: 'FCFA' | 'USD' | 'EUR'): string {
  if (currency === 'FCFA') {
    return `${amountFCFA.toLocaleString('fr-FR')} FCFA`;
  }
  const converted = amountFCFA * CURRENCY_RATES[currency];
  const symbol = CURRENCY_SYMBOLS[currency];
  return currency === 'USD'
    ? `≈ ${symbol}${converted.toFixed(2)}`
    : `≈ ${converted.toFixed(2)} ${symbol}`;
}

export default function PremiumPage() {
  const { userProfile } = useAuth();
  const { isPremium } = usePremium();
  const [selectedPlan, setSelectedPlan] = useState<'weekly' | 'monthly'>('monthly');
  const [currency, setCurrency] = useState<'FCFA' | 'USD' | 'EUR'>('FCFA');

  // LIENS DE PAIEMENT FEDAPAY
  const PAYMENT_LINKS = {
    weekly: 'https://me.fedapay.com/knJScWvE',  // 500 FCFA / $0.80
    monthly: 'https://me.fedapay.com/WWF27joO'  // 2000 FCFA / $3.20
  };

  const plans = {
    weekly: {
      price: 500,
      priceUSD: 0.80,
      duration: '7 jours',
      paymentLink: PAYMENT_LINKS.weekly,
      features: [
        '✨ Résumés illimités',
        '🎯 Quiz illimités',
        '📝 Examens complets type BAC/BEPC',
        '💬 Chat IA illimité',
        '🚫 Sans publicité',
      ]
    },
    monthly: {
      price: 2000,
      priceUSD: 3.20,
      duration: '30 jours',
      paymentLink: PAYMENT_LINKS.monthly,
      popular: true,
      savings: 'Économisez 1000 FCFA !',
      features: [
        '✨ Résumés illimités',
        '🎯 Quiz illimités',
        '📝 Examens complets type BAC/BEPC',
        '💬 Chat IA illimité',
        '🚫 Sans publicité',
        '🎁 Nouvelles fonctionnalités en avant-première',
        '⚡ Support prioritaire'
      ]
    }
  };

  const handleSubscribe = () => {
    const plan = plans[selectedPlan];
    
    // Ouvrir la page de paiement FedaPay dans un nouvel onglet
    window.open(plan.paymentLink, '_blank');
    
    // Afficher un message à l'utilisateur
    setTimeout(() => {
      alert('✅ Une page de paiement FedaPay s\'est ouverte.\n\n📱 Complétez votre paiement et votre compte sera automatiquement activé Premium !\n\n⏱️ L\'activation est automatique : elle peut prendre quelques minutes après le paiement.');
    }, 500);
  };

  // SI UTILISATEUR EST DÉJÀ PREMIUM
  if (isPremium) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'var(--sm-bg)',
        padding: 20
      }}>
        {/* Header avec bouton retour */}
        <div style={{
          maxWidth: 1200,
          margin: '0 auto 40px',
          display: 'flex',
          alignItems: 'center',
          gap: 16
        }}>
          <button
            onClick={() => window.location.href = '/'}
            style={{
              padding: '12px 24px',
              background: 'var(--sm-inner)',
              border: '1px solid var(--sm-border)',
              borderRadius: 12,
              color: 'var(--sm-text-2)',
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            onMouseOver={(e) => e.currentTarget.style.background = 'var(--sm-border)'}
            onMouseOut={(e) => e.currentTarget.style.background = 'var(--sm-inner)'}
          >
            ← Tableau de bord
          </button>
        </div>

        {/* Statut Premium */}
        <div style={{
          maxWidth: 800,
          margin: '0 auto',
          textAlign: 'center',
          padding: 60
        }}>
          <div style={{ color: '#fff',
            width: 140,
            height: 140,
            background: 'linear-gradient(135deg, #10B981, #3B82F6)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 70,
            margin: '0 auto 32px',
            boxShadow: '0 20px 60px rgba(var(--sm-accent-rgb), 0.4)',
            animation: 'float 3s ease-in-out infinite'
          }}>
            <Emoji e="💎" />
          </div>

          <h1 style={{
            fontSize: 48,
            fontWeight: 900,
            color: 'var(--sm-text)',
            marginBottom: 16,
            background: 'linear-gradient(135deg, var(--sm-text), var(--sm-accent))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent'
          }}>
            Vous êtes Premium ! <Emoji e="🎉" />
          </h1>

          <p style={{
            fontSize: 20,
            color: 'var(--sm-text-2)',
            marginBottom: 40,
            maxWidth: 500,
            margin: '0 auto 40px'
          }}>
            Profitez de toutes les fonctionnalités illimitées de StudyMind AI
          </p>

          <div style={{
            display: 'inline-block',
            padding: '12px 28px',
            background: 'rgba(16,185,129,0.18)',
            border: '1px solid var(--sm-accent)',
            borderRadius: 30,
            fontSize: 15,
            fontWeight: 700,
            color: 'var(--sm-accent)',
            marginBottom: 48
          }}>
            <Emoji e="✨" /> Membre Premium Actif
          </div>

          <div style={{
            background: 'var(--sm-card)',
            border: '1px solid var(--sm-border)',
            borderRadius: 20,
            padding: 40,
            textAlign: 'left'
          }}>
            <h3 style={{
              fontSize: 24,
              fontWeight: 800,
              color: 'var(--sm-accent)',
              marginBottom: 24,
              textAlign: 'center'
            }}>
              <Emoji e="✨" /> Vos avantages Premium
            </h3>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: 16
            }}>
              {plans.monthly.features.map((feature, i) => (
                <div key={i} style={{
                  padding: 16,
                  background: 'var(--sm-inner)',
                  borderRadius: 12,
                  color: 'var(--sm-text)',
                  fontSize: 15,
                  fontWeight: 600,
                  border: '1px solid var(--sm-border)'
                }}>
                  <Rich>{feature}</Rich>
                </div>
              ))}
            </div>
          </div>

          <div style={{
            marginTop: 40,
            padding: 24,
            background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(59,130,246,0.05))',
            border: '1px solid rgba(var(--sm-accent-rgb), 0.3)',
            borderRadius: 16,
            textAlign: 'center'
          }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}><Emoji e="🚀" /></div>
            <h3 style={{
              fontSize: 20,
              fontWeight: 700,
              color: 'var(--sm-text)',
              marginBottom: 8
            }}>
              Prêt à réviser ?
            </h3>
            <p style={{ color: 'var(--sm-text-2)', fontSize: 15, marginBottom: 20 }}>
              Toutes les fonctionnalités sont débloquées pour vous !
            </p>
            <button
              onClick={() => window.location.href = '/learning'}
              style={{
                padding: '14px 32px',
                background: 'linear-gradient(135deg, #0B8F63, #0D9488)',
                border: 'none',
                borderRadius: 12,
                color: '#fff',
                fontSize: 16,
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(var(--sm-accent-rgb), 0.4)',
                transition: 'all 0.3s'
              }}
              onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              <Emoji e="📚" /> Commencer à apprendre
            </button>
          </div>
        </div>

        <style>{`
          @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-20px); }
          }
        `}</style>
      </div>
    );
  }


  // SI UTILISATEUR N'EST PAS PREMIUM
  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--sm-bg)',
      padding: 20
    }}>
      {/* Header avec bouton retour */}
      <div style={{
        maxWidth: 1200,
        margin: '0 auto 40px',
        display: 'flex',
        alignItems: 'center',
        gap: 16
      }}>
        <button
          onClick={() => window.location.href = '/'}
          style={{
            padding: '12px 24px',
            background: 'var(--sm-inner)',
            border: '1px solid var(--sm-border)',
            borderRadius: 12,
            color: 'var(--sm-text-2)',
            fontSize: 15,
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
          onMouseOver={(e) => e.currentTarget.style.background = 'var(--sm-border)'}
          onMouseOut={(e) => e.currentTarget.style.background = 'var(--sm-inner)'}
        >
          ← Tableau de bord
        </button>
      </div>

      {/* Hero Section */}
      <div style={{
        maxWidth: 1200,
        margin: '0 auto',
        textAlign: 'center',
        marginBottom: 60
      }}>
        <div style={{
          display: 'inline-block',
          padding: '10px 24px',
          background: 'rgba(16,185,129,0.18)',
          border: '1px solid rgba(var(--sm-accent-rgb), 0.3)',
          borderRadius: 30,
          fontSize: 14,
          fontWeight: 700,
          color: 'var(--sm-accent)',
          marginBottom: 28
        }}>
          <Emoji e="💎" /> Passez à la vitesse supérieure
        </div>

        <h1 className="premium-hero-title" style={{
          fontSize: 64,
          fontWeight: 900,
          color: 'var(--sm-text)',
          marginBottom: 24,
          lineHeight: 1.1
        }}>
          Devenez{' '}
          <span style={{ color: '#fff',
            background: 'linear-gradient(135deg, #10B981, #3B82F6)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent'
          }}>
            Premium
          </span>
        </h1>

        <p className="premium-hero-subtitle" style={{
          fontSize: 22,
          color: 'var(--sm-text-2)',
          maxWidth: 650,
          margin: '0 auto 48px',
          lineHeight: 1.6
        }}>
          Débloquez toutes les fonctionnalités et révisez sans limites.<br/>
          Résumés, quiz et examens illimités pour réussir vos examens !
        </p>

        {/* Sélecteur de devise */}
        <div style={{
          display: 'inline-flex',
          gap: 8,
          padding: 6,
          background: 'var(--sm-card)',
          border: '1px solid var(--sm-border)',
          borderRadius: 14,
          marginBottom: 8
        }}>
          {(['FCFA', 'USD', 'EUR'] as const).map((cur) => (
            <button
              key={cur}
              onClick={() => setCurrency(cur)}
              style={{
                padding: '10px 22px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 800,
                fontSize: 14,
                letterSpacing: '0.5px',
                background: currency === cur ? 'linear-gradient(135deg, #0B8F63, #0D9488)' : 'transparent',
                color: currency === cur ? '#fff' : 'var(--sm-text-3)',
                transition: 'all 0.2s'
              }}
            >
              {cur}
            </button>
          ))}
        </div>

        {currency !== 'FCFA' && (
          <p style={{ fontSize: 13, color: 'var(--sm-text-2)', marginTop: 12 }}>
            <Emoji e="💡" /> Les prix en {currency} sont indicatifs. Le paiement est toujours effectué en FCFA via FedaPay.
          </p>
        )}
      </div>

      {/* Plans de prix */}
      <div style={{
        maxWidth: 1100,
        margin: '0 auto 80px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: 32
      }}>
        {/* Plan Hebdomadaire */}
        <div
          onClick={() => setSelectedPlan('weekly')}
          style={{
            background: selectedPlan === 'weekly' ? 'rgba(16,185,129,0.12)' : 'var(--sm-card)',
            border: selectedPlan === 'weekly' ? '2px solid var(--sm-accent)' : '2px solid var(--sm-border)',
            borderRadius: 24,
            padding: 36,
            cursor: 'pointer',
            transition: 'all 0.3s',
            position: 'relative',
            transform: selectedPlan === 'weekly' ? 'scale(1.02)' : 'scale(1)',
            boxShadow: selectedPlan === 'weekly' ? '0 12px 40px rgba(var(--sm-accent-rgb), 0.3)' : 'none'
          }}
        >
          <h3 style={{
            fontSize: 26,
            fontWeight: 800,
            color: 'var(--sm-text)',
            marginBottom: 12
          }}>
            Premium Hebdomadaire
          </h3>

          <div style={{
            fontSize: 56,
            fontWeight: 900,
            color: 'var(--sm-accent)',
            marginBottom: 8,
            lineHeight: 1
          }}>
            {currency === 'FCFA' ? (
              <>500 <span style={{fontSize: 26, color: 'var(--sm-text-2)'}}>FCFA</span></>
            ) : (
              formatPrice(plans.weekly.price, currency)
            )}
          </div>

          <div style={{
            fontSize: 15,
            color: 'var(--sm-text-2)',
            marginBottom: 28
          }}>
            {currency === 'FCFA'
              ? `${formatPrice(plans.weekly.price, 'USD')} • Pour ${plans.weekly.duration}`
              : `Pour ${plans.weekly.duration}`}
          </div>

          <div style={{
            borderTop: '1px solid var(--sm-border)',
            paddingTop: 24,
            marginBottom: 8
          }}>
            {plans.weekly.features.map((feature, i) => (
              <div key={i} style={{
                padding: '12px 0',
                color: 'var(--sm-text)',
                fontSize: 15,
                borderBottom: i < plans.weekly.features.length - 1 ? '1px solid var(--sm-border)' : 'none'
              }}>
                <Rich>{feature}</Rich>
              </div>
            ))}
          </div>

          {selectedPlan === 'weekly' && (
            <div style={{
              position: 'absolute',
              top: 20,
              right: 20,
              width: 36,
              height: 36,
              background: '#0B8F63',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
              color: '#fff',
              boxShadow: '0 4px 12px rgba(var(--sm-accent-rgb), 0.4)'
            }}>
              <Emoji e="✓" />
            </div>
          )}
        </div>

        {/* Plan Mensuel (Populaire) */}
        <div
          onClick={() => setSelectedPlan('monthly')}
          style={{
            background: selectedPlan === 'monthly' ? 'rgba(16,185,129,0.12)' : 'var(--sm-card)',
            border: selectedPlan === 'monthly' ? '2px solid var(--sm-accent)' : '2px solid var(--sm-border)',
            borderRadius: 24,
            padding: 36,
            cursor: 'pointer',
            transition: 'all 0.3s',
            position: 'relative',
            transform: selectedPlan === 'monthly' ? 'scale(1.02)' : 'scale(1)',
            boxShadow: selectedPlan === 'monthly' ? '0 12px 40px rgba(var(--sm-accent-rgb), 0.3)' : 'none'
          }}
        >
          {plans.monthly.popular && (
            <div style={{
              position: 'absolute',
              top: -16,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '8px 20px',
              background: 'linear-gradient(135deg, #10B981, #3B82F6)',
              borderRadius: 24,
              fontSize: 13,
              fontWeight: 800,
              color: '#fff',
              boxShadow: '0 8px 24px rgba(var(--sm-accent-rgb), 0.4)'
            }}>
              <Emoji e="⭐" /> PLUS POPULAIRE
            </div>
          )}

          <h3 style={{
            fontSize: 26,
            fontWeight: 800,
            color: 'var(--sm-text)',
            marginBottom: 12
          }}>
            Premium Mensuel
          </h3>

          <div style={{
            fontSize: 56,
            fontWeight: 900,
            color: 'var(--sm-accent)',
            marginBottom: 8,
            lineHeight: 1
          }}>
            {currency === 'FCFA' ? (
              <>2000 <span style={{fontSize: 26, color: 'var(--sm-text-2)'}}>FCFA</span></>
            ) : (
              formatPrice(plans.monthly.price, currency)
            )}
          </div>

          <div style={{
            fontSize: 15,
            color: 'var(--sm-text-2)',
            marginBottom: 8
          }}>
            {currency === 'FCFA'
              ? `${formatPrice(plans.monthly.price, 'USD')} • Pour ${plans.monthly.duration}`
              : `Pour ${plans.monthly.duration}`}
          </div>

          <div style={{
            fontSize: 15,
            color: 'var(--sm-accent)',
            fontWeight: 700,
            marginBottom: 28
          }}>
            {plans.monthly.savings}
          </div>

          <div style={{
            borderTop: '1px solid var(--sm-border)',
            paddingTop: 24,
            marginBottom: 8
          }}>
            {plans.monthly.features.map((feature, i) => (
              <div key={i} style={{
                padding: '12px 0',
                color: 'var(--sm-text)',
                fontSize: 15,
                borderBottom: i < plans.monthly.features.length - 1 ? '1px solid var(--sm-border)' : 'none'
              }}>
                <Rich>{feature}</Rich>
              </div>
            ))}
          </div>

          {selectedPlan === 'monthly' && (
            <div style={{
              position: 'absolute',
              top: 20,
              right: 20,
              width: 36,
              height: 36,
              background: '#0B8F63',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
              color: '#fff',
              boxShadow: '0 4px 12px rgba(var(--sm-accent-rgb), 0.4)'
            }}>
              <Emoji e="✓" />
            </div>
          )}
        </div>
      </div>

      {/* CTA Button */}
      <div style={{
        maxWidth: 550,
        margin: '0 auto 80px',
        textAlign: 'center'
      }}>
        <button
          onClick={handleSubscribe}
          style={{
            width: '100%',
            padding: 22,
            background: 'linear-gradient(135deg, #0B8F63, #0D9488)',
            border: 'none',
            borderRadius: 16,
            color: '#fff',
            fontSize: 19,
            fontWeight: 900,
            cursor: 'pointer',
            boxShadow: '0 16px 48px rgba(var(--sm-accent-rgb), 0.5)',
            transition: 'all 0.3s',
            textTransform: 'uppercase',
            letterSpacing: '0.5px'
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = '0 20px 60px rgba(16,185,129,0.33)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 16px 48px rgba(16,185,129,0.33)';
          }}
        >
          <Emoji e="🚀" /> Souscrire maintenant - {formatPrice(plans[selectedPlan].price, currency)}
        </button>

        <p style={{
          fontSize: 14,
          color: 'var(--sm-text-2)',
          marginTop: 20,
          lineHeight: 1.6
        }}>
          <Emoji e="🔒" /> Paiement sécurisé par FedaPay<br/>
          <Emoji e="💳" /> Mobile Money (MTN, Moov) & Carte bancaire acceptés<br/>
          <Emoji e="✅" /> Activation automatique après paiement
        </p>

        <div style={{
          marginTop: 24,
          padding: 20,
          background: 'rgba(16,185,129,0.1)',
          border: '1px solid rgba(16,185,129,0.3)',
          borderRadius: 12
        }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}><Emoji e="⚡" /></div>
          <div style={{ fontSize: 15, color: 'var(--sm-accent)', fontWeight: 700 }}>
            Activation automatique !
          </div>
          <div style={{ fontSize: 13, color: 'var(--sm-text-2)', marginTop: 8 }}>
            Votre compte sera automatiquement mis à jour après le paiement
          </div>
        </div>
      </div>

      {/* Responsive pour les zones à padding/grille fixes */}
      <style>{`
        @media (max-width: 640px) {
          .premium-compare-card { padding: 20px !important; }
          .premium-compare-grid { grid-template-columns: 1fr !important; }
          .premium-cta-card { padding: 28px 20px !important; }
          .premium-cta-title { font-size: 26px !important; }
          .premium-cta-text { font-size: 15px !important; }
          .premium-cta-button { padding: 16px 28px !important; font-size: 16px !important; }
          .premium-hero-title { font-size: 36px !important; }
          .premium-hero-subtitle { font-size: 17px !important; }
        }
        /* Empêche une colonne de grille de refuser de rétrécir sous la taille
           naturelle de son contenu (cause classique de texte "coupé" en CSS Grid) */
        .premium-compare-grid > div { min-width: 0; }
      `}</style>

      {/* Comparaison Gratuit vs Premium */}
      <div className="premium-compare-card" style={{
        maxWidth: 900,
        margin: '0 auto 60px',
        background: 'var(--sm-card)',
        border: '2px solid var(--sm-border)',
        borderRadius: 24,
        padding: 48,
        overflow: 'hidden',
        position: 'relative'
      }}>
        <div style={{ color: '#fff',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 4,
          background: 'linear-gradient(90deg, #0B8F63, #F6C945, #0B8F63)',
          backgroundSize: '200% 100%',
          animation: 'gradient 3s ease infinite'
        }} />

        <h2 style={{
          fontSize: 32,
          fontWeight: 900,
          color: 'var(--sm-text)',
          marginBottom: 40,
          textAlign: 'center'
        }}>
          Gratuit vs Premium <Emoji e="💎" />
        </h2>

        <div className="premium-compare-grid" style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 20
        }}>
          {/* Headers */}
          <div style={{
            textAlign: 'center',
            fontSize: 20,
            fontWeight: 800,
            color: 'var(--sm-text-2)',
            paddingBottom: 16,
            borderBottom: '2px solid var(--sm-border)'
          }}>
            Version Gratuite
          </div>
          <div style={{
            textAlign: 'center',
            fontSize: 20,
            fontWeight: 800,
            color: 'var(--sm-accent)',
            paddingBottom: 16,
            borderBottom: '2px solid var(--sm-accent)',
            background: 'linear-gradient(135deg, rgba(16,185,129,0.12), transparent)',
            borderRadius: '12px 12px 0 0',
            marginLeft: -16,
            marginRight: -16,
            paddingLeft: 16,
            paddingRight: 16
          }}>
            Version Premium <Emoji e="💎" />
          </div>

          {/* Résumés */}
          <div style={{
            padding: 20,
            background: 'var(--sm-inner)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-border)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="📄" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 4 }}>
              3 résumés/jour
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Limite quotidienne
            </div>
          </div>
          <div style={{
            padding: 20,
            background: 'rgba(16,185,129,0.18)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-accent)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="✨" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 4 }}>
              Résumés ILLIMITÉS
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Aucune limite !
            </div>
          </div>

          {/* Quiz */}
          <div style={{
            padding: 20,
            background: 'var(--sm-inner)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-border)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="🎯" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 4 }}>
              Quiz basiques
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Fonctionnalités limitées
            </div>
          </div>
          <div style={{
            padding: 20,
            background: 'rgba(16,185,129,0.18)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-accent)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="🎯" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 4 }}>
              Quiz ILLIMITÉS
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Toutes fonctionnalités
            </div>
          </div>

          {/* Examens */}
          <div style={{
            padding: 20,
            background: 'var(--sm-inner)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-border)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="📝" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 4 }}>
              1 examen basic
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Format simplifié
            </div>
          </div>
          <div style={{
            padding: 20,
            background: 'rgba(16,185,129,0.18)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-accent)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="📝" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 4 }}>
              Examens complets BAC/BEPC
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Format officiel
            </div>
          </div>

          {/* Chat IA */}
          <div style={{
            padding: 20,
            background: 'var(--sm-inner)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-border)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="💬" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 4 }}>
              Chat limité
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Quelques messages/jour
            </div>
          </div>
          <div style={{
            padding: 20,
            background: 'rgba(16,185,129,0.18)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-accent)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="💬" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 4 }}>
              Chat ILLIMITÉ
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Discutez sans limite
            </div>
          </div>

          {/* Publicités */}
          <div style={{
            padding: 20,
            background: 'var(--sm-inner)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-border)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="📺" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 4 }}>
              Avec publicités
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Pubs affichées
            </div>
          </div>
          <div style={{
            padding: 20,
            background: 'rgba(16,185,129,0.18)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-accent)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="🚫" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 4 }}>
              SANS publicités
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Zéro distraction
            </div>
          </div>

          {/* Support */}
          <div style={{
            padding: 20,
            background: 'var(--sm-inner)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-border)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="📧" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-text)', marginBottom: 4 }}>
              Support standard
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Réponse sous 48h
            </div>
          </div>
          <div style={{
            padding: 20,
            background: 'rgba(16,185,129,0.18)',
            borderRadius: 12,
            textAlign: 'center',
            border: '1px solid var(--sm-accent)'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}><Emoji e="⚡" /></div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 4 }}>
              Support PRIORITAIRE
            </div>
            <div style={{ fontSize: 13, color: 'var(--sm-text-2)' }}>
              Réponse sous 24h
            </div>
          </div>
        </div>

        <div style={{
          marginTop: 40,
          textAlign: 'center',
          padding: 24,
          background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(59,130,246,0.05))',
          borderRadius: 16
        }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--sm-accent)', marginBottom: 12 }}>
            <Emoji e="🎯" /> Verdict : Premium change TOUT !
          </div>
          <div style={{ fontSize: 15, color: 'var(--sm-text-2)' }}>
            Révisez sans limites et sans publicités.<br/>
            Rejoignez les élèves qui préparent leurs examens avec Premium !
          </div>
        </div>
      </div>

      {/* CTA Final */}
      <div style={{ color: '#fff',
        maxWidth: 700,
        margin: '80px auto 60px',
        padding: 60,
        background: 'linear-gradient(135deg, #0B8F63, #0D9488)',
        borderRadius: 28,
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 24px 80px rgba(var(--sm-accent-rgb), 0.5)'
      }}
      className="premium-cta-card"
      >
        <div style={{
          position: 'absolute',
          top: -50,
          left: -50,
          width: 200,
          height: 200,
          background: 'rgba(255,255,255,0.1)',
          borderRadius: '50%',
          filter: 'blur(40px)'
        }} />

        <h2 className="premium-cta-title" style={{
          fontSize: 40,
          fontWeight: 900,
          color: '#fff',
          marginBottom: 20,
          position: 'relative',
          zIndex: 1
        }}>
          Prêt à CARTONNER ? <Emoji e="🔥" />
        </h2>

        <p className="premium-cta-text" style={{
          fontSize: 19,
          color: '#fff',
          opacity: 0.95,
          marginBottom: 36,
          position: 'relative',
          zIndex: 1,
          lineHeight: 1.6
        }}>
          Rejoins les élèves qui préparent leurs examens<br/>
          avec StudyMind AI Premium !
        </p>

        <button
          onClick={handleSubscribe}
          className="premium-cta-button"
          style={{
            padding: '20px 48px',
            background: '#fff',
            color: '#087F5B',
            border: 'none',
            borderRadius: 16,
            fontSize: 19,
            fontWeight: 900,
            cursor: 'pointer',
            boxShadow: '0 16px 48px rgba(0,0,0,0.3)',
            position: 'relative',
            zIndex: 1,
            transition: 'all 0.3s',
            textTransform: 'uppercase'
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'scale(1.08)';
            e.currentTarget.style.boxShadow = '0 20px 60px rgba(0,0,0,0.4)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
            e.currentTarget.style.boxShadow = '0 16px 48px rgba(0,0,0,0.3)';
          }}
        >
          <Emoji e="🚀" /> Devenir Premium Maintenant
        </button>

        <p style={{
          fontSize: 13,
          color: '#fff',
          opacity: 0.8,
          marginTop: 24,
          position: 'relative',
          zIndex: 1
        }}>
          Paiement sécurisé • Activation automatique • Sans abonnement automatique
        </p>
      </div>

      <style>{`
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
      `}</style>
    </div>
  );
}
