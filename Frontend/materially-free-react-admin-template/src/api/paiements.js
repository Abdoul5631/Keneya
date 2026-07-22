import API from './axios';

export const mesPaiements              = ()     => API.get('/payments/');
export const tousLesPaiements          = ()     => API.get('/payments/tous/');
export const initierPaiement           = (data) => API.post('/payments/initier/', data);
export const validerPaiement           = (id)   => API.put(`/payments/${id}/valider/`);
export const rembourserPaiement        = (id)   => API.put(`/payments/${id}/rembourser/`);
export const verifierPaiement          = (id)   => API.get(`/payments/${id}/verifier/`);
export const confirmerPaiement         = (id)   => API.post(`/payments/${id}/confirmer/`);
export const initierPaiementLigdiCash  = (data) => API.post('/payments/ligdicash/initier/', data);