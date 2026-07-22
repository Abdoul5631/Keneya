import API from './axios';

// ── Diagnostics ────────────────────────────────────────────────────────────
export const getDiagnosticsRdv   = (rdvId)       => API.get(`/medical/diagnostics/rdv/${rdvId}/`);
export const ajouterDiagnostic   = (rdvId, data)  => API.post(`/medical/diagnostics/rdv/${rdvId}/`, data);
export const supprimerDiagnostic = (id)            => API.delete(`/medical/diagnostics/${id}/supprimer/`);

// ── Statistiques ────────────────────────────────────────────────────────────
const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => { if (v) p.set(k, v); });
  return p.toString() ? `?${p.toString()}` : '';
};

export const getStatsResume              = (params) => API.get(`/medical/stats/resume/${qs(params)}`);
export const getStatsTopMaladies        = (params) => API.get(`/medical/stats/top-maladies/${qs(params)}`);
export const getStatsEvolution          = (params) => API.get(`/medical/stats/evolution/${qs(params)}`);
export const getStatsParSecteur         = (params) => API.get(`/medical/stats/par-secteur/${qs(params)}`);
export const getStatsConsultationsParCentre = (params) => API.get(`/medical/stats/consultations-par-centre/${qs(params)}`);
export const getStatsFiltres            = ()       => API.get('/medical/stats/filtres/');
