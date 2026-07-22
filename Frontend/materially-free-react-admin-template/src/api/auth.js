import API from './axios';

export const login          = (data) => API.post('/auth/login/', data);
export const register       = (data) => API.post('/auth/register/', data);
export const logout         = (data) => API.post('/auth/logout/', data);
export const monProfil      = ()     => API.get('/auth/me/');
export const modifierProfil = (data) => API.put('/auth/me/', data);
export const changerMotDePasse = (data) => API.post('/auth/me/password/', data);
export const listeUtilisateurs = () => API.get('/auth/utilisateurs/');
export const creerUtilisateur = (data) => API.post('/auth/utilisateurs/', data);
export const inscrireUtilisateur = (data) => API.post('/auth/register/', data);

