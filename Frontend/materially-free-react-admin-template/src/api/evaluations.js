import API from './axios';

// ── Évaluations RDV (existant) ────────────────────────────────────────────────
export const mesEvaluations            = ()     => API.get('/evaluations/');
export const creerEvaluation           = (data) => API.post('/evaluations/creer/', data);
export const evaluationsProfessionnel  = (id)   => API.get(`/evaluations/professionnel/${id}/`);
export const supprimerEvaluation       = (id)   => API.delete(`/evaluations/${id}/supprimer/`);

// ── Évaluations prescription ──────────────────────────────────────────────────
export const prescriptionsAEvaluer         = ()     => API.get('/evaluations/prescriptions/a-evaluer/');
export const evaluerPrescription           = (data) => API.post('/evaluations/prescriptions/evaluer/', data);
export const mesEvaluationsPrescriptions   = ()     => API.get('/evaluations/prescriptions/mes-evaluations/');
export const mesEvaluationsRecues          = ()     => API.get('/evaluations/prescriptions/mes-retours/');
export const statsNotesProfessionnels      = ()     => API.get('/evaluations/prescriptions/stats-admin/');
