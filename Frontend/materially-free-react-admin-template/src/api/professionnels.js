import API from './axios';

export const listeProfessionnels = (params) => API.get('/auth/professionnels/', { params });
export const modifierProfessionnel = (id, data) => API.patch(`/auth/professionnels/${id}/`, data);
export const changerStatutUtilisateur = (id, statut) => API.patch(`/auth/utilisateurs/${id}/statut/`, { statut });
