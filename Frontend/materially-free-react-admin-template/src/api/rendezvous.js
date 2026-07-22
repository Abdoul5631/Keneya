import API from './axios';

export const mesRendezVous      = ()           => API.get('/appointments/rdv/');
export const prendreRendezVous  = (data)       => API.post('/appointments/rdv/prendre/', data);
export const detailRendezVous   = (id)         => API.get(`/appointments/rdv/${id}/`);
export const changerStatutRdv   = (id, statut) => API.put(`/appointments/rdv/${id}/statut/`, { statut });
export const mesCreneaux = (params) => API.get('/appointments/creneaux/', { params });
export const detailCreneau = (id) => API.get(`/appointments/creneaux/${id}/detail/`);
export const creerCreneau = (data) => API.post('/appointments/creneaux/creer/', data);
export const creerPlageCreneaux = (data) => API.post('/appointments/creneaux/plage/', data);
export const creneauxDisponibles = (proId) => API.get(`/appointments/creneaux/disponibles/${proId}/`);
export const professionnelsDisponibles = (params) => API.get('/appointments/professionnels-disponibles/', { params });
export const modifierCreneau = (id, data) => API.put(`/appointments/creneaux/${id}/`, data);
export const bloquerCreneau = (id) => API.put(`/appointments/creneaux/${id}/`, { statut: 'BLOQUE' });
export const debloquerCreneau = (id) => API.put(`/appointments/creneaux/${id}/`, { statut: 'DISPONIBLE' });
export const supprimerCreneau = (id) => API.delete(`/appointments/creneaux/${id}/`);