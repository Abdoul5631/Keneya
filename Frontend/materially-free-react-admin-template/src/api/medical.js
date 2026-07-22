import API from './axios';

// Dossier médical
export const monDossier = () =>
  API.get('/medical/dossier/');

export const dossierPatient = (patientId) =>
  API.get('/medical/dossier/' + patientId + '/');

export const mettreAjourDossier = (data) =>
  API.put('/medical/dossier/', data);

// Constantes vitales
export const ajouterConstante = (patientId, data) =>
  API.post('/medical/constantes/' + patientId + '/ajouter/', data);

export const historiqueConstantes = (patientId) =>
  API.get('/medical/constantes/' + patientId + '/');

// Prescriptions
export const mesPrescriptions = () =>
  API.get('/medical/prescriptions/');

export const ajouterPrescription = (patientId, data) =>
  API.post('/medical/prescriptions/' + patientId + '/ajouter/', data);

export const prescriptionsPatient = (patientId) =>
  API.get('/medical/prescriptions/' + patientId + '/');

// États de santé (liés à une prescription active)
export const mesEtatsSante = () =>
  API.get('/medical/etats-sante/');

export const declarerEtatSante = (data) =>
  API.post('/medical/etats-sante/', data);

export const etatsSantePatient = (patientId) =>
  API.get('/medical/etats-sante/' + patientId + '/');

// Allergies
export const ajouterAllergie = (patientId, data) =>
  API.post('/medical/allergies/' + patientId + '/ajouter/', data);

export const supprimerAllergie = (patientId, id) =>
  API.delete('/medical/allergies/' + patientId + '/' + id + '/supprimer/');

// Antécédents médicaux
export const ajouterAntecedent = (patientId, data) =>
  API.post('/medical/antecedents/' + patientId + '/ajouter/', data);

export const supprimerAntecedent = (patientId, id) =>
  API.delete('/medical/antecedents/' + patientId + '/' + id + '/supprimer/');
