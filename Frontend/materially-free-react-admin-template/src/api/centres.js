import API from './axios';

export const listeCentres  = ()         => API.get('/centres/');
export const detailCentre  = (id)       => API.get(`/centres/${id}/`);
export const creerCentre   = (data)     => API.post('/centres/creer/', data);
export const modifierCentre = (id, data) => API.put(`/centres/${id}/modifier/`, data);
export const validerCentre = (id) => API.post(`/centres/${id}/valider/`);
export const rejeterCentre = (id, data) => API.post(`/centres/${id}/rejeter/`, data);