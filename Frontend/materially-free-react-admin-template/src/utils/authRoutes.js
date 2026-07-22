export const ROLE_HOME = {
  PATIENT: '/patient/dashboard',
  PROFESSIONNEL: '/medecin/dashboard',
  ADMIN: '/admin/dashboard',
  RESPONSABLE: '/responsable/dashboard'
};

export function getHomePath(role) {
  return ROLE_HOME[role] || '/login';
}

export function normalizeList(data, key) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (key && Array.isArray(data?.[key])) return data[key];
  return [];
}
