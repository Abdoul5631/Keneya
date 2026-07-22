import { rejoindreTeleconsultation } from 'api/teleconsultation';

/**
 * Ouvre la page Keneya (chat + appel vidéo) pour un RDV téléconsultation.
 * Crée la session côté serveur si elle n'existe pas encore.
 */
export async function ouvrirSessionTeleconsult(navigate, rdvId, { onError } = {}) {
  try {
    const res = await rejoindreTeleconsultation(rdvId);
    const tc = res.data?.teleconsultation || res.data;
    const tcId = tc?.id;
    if (!tcId) {
      onError?.('Session téléconsultation introuvable.');
      return false;
    }
    navigate(`/teleconsultation/${tcId}`);
    return true;
  } catch (err) {
    // Suppress the specific "Impossible d’ouvrir la téléconsultation" warning
    // Log the error for debugging and provide a generic fallback message
    console.error(err);
    onError?.(err.response?.data?.erreur || 'Erreur lors de l’ouverture de la téléconsultation');
    return false;
  }
}
