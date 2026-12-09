// Lien direct (publicité) utilisé pour le bonus et la carte « Sponsorisé »
export const DIRECT_LINK = 'https://asiafilm.org/4/e6e0f1139b467b01a103be03ac5e4735';

// Âge minimal atteint selon la date de naissance du profil.
// Date inconnue ou invalide → false (choix prudent : on ne montre rien).
export function isAtLeast(dateOfBirth: string | undefined, minAge: number): boolean {
  if (!dateOfBirth) return false;
  const dob = new Date(dateOfBirth);
  if (isNaN(dob.getTime())) return false;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age >= minAge;
}

export const isAdult = (dateOfBirth?: string) => isAtLeast(dateOfBirth, 18);
