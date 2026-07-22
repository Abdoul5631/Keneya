import API from './axios';

export const mesTeleconsultations = ()      => API.get('/consultations/');
export const teleconsultationParRdv = (rdvId) => API.get(`/consultations/rdv/${rdvId}/`);
export const rejoindreTeleconsultation = (rdvId) => API.post(`/consultations/rdv/${rdvId}/rejoindre/`);
export const detailTeleconsultation = (id)  => API.get(`/consultations/${id}/`);
export const creerTeleconsultation = (rdvId) => API.post(`/consultations/creer/${rdvId}/`);
export const demarrerSession       = (id)   => API.put(`/consultations/${id}/demarrer/`);
export const terminerSession       = (id, data) => API.put(`/consultations/${id}/terminer/`, data || {});
export const listeMessages         = (tcId) => API.get(`/consultations/${tcId}/messages/`);
export const envoyerMessage        = (tcId, data) => API.post(`/consultations/${tcId}/messages/envoyer/`, data);
export const marquerMessagesLus    = (tcId) => API.put(`/consultations/${tcId}/messages/lus/`);

export const getVideoTeleconsultation = (tcId) =>
  API.get(`/consultations/${tcId}/video/`, { responseType: 'blob' });

export const uploadVideoTeleconsultation = (tcId, blob, onProgress) => {
  const form = new FormData();
  form.append('video', blob, `consultation-${tcId}.webm`);
  return API.post(`/consultations/${tcId}/upload-video/`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => onProgress && onProgress(Math.round((e.loaded * 100) / e.total)),
  });
};