// Messages d'erreur d'authentification en français
export function friendlyAuthError(message: string | undefined): string {
  const m = (message || '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail ou mot de passe incorrect.';
  if (m.includes('email not confirmed')) return "Confirme d'abord ton e-mail : ouvre le lien reçu dans ta boîte de réception (pense aux spams).";
  if (m.includes('user already registered') || m.includes('already been registered')) return 'Un compte existe déjà avec cet e-mail. Connecte-toi ou utilise « Mot de passe oublié ».';
  if (m.includes('at least 6 characters')) return 'Le mot de passe doit contenir au moins 6 caractères.';
  if (m.includes('different from the old password')) return "Choisis un mot de passe différent de l'ancien.";
  if (m.includes('rate limit') || m.includes('too many') || m.includes('security purposes')) return 'Trop de tentatives. Patiente quelques minutes avant de réessayer.';
  if (m.includes('invalid email') || m.includes('unable to validate email')) return "Cette adresse e-mail n'est pas valide.";
  if (m.includes('failed to fetch') || m.includes('network')) return 'Problème de connexion internet. Vérifie ton réseau et réessaie.';
  if (m.includes('session') && m.includes('missing')) return 'Le lien a expiré. Demande un nouveau lien de réinitialisation.';
  return message || 'Une erreur est survenue. Réessaie.';
}
