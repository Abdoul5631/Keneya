export const TYPES_CONSTANTES = [
  { id: 'TEMPERATURE', label: 'Température', icon: '🌡️', unite: '°C' },
  { id: 'TENSION_SYSTOLIQUE', label: 'Tension systolique', icon: '❤️', unite: 'mmHg' },
  { id: 'TENSION_DIASTOLIQUE', label: 'Tension diastolique', icon: '❤️', unite: 'mmHg' },
  { id: 'FREQUENCE_CARDIAQUE', label: 'Fréquence cardiaque', icon: '💓', unite: 'bpm' },
  { id: 'SATURATION_O2', label: 'Saturation O2 (SpO2)', icon: '🫁', unite: '%' },
  { id: 'POIDS', label: 'Poids', icon: '⚖️', unite: 'kg' },
  { id: 'TAILLE', label: 'Taille', icon: '📏', unite: 'cm' },
  { id: 'GLYCEMIE', label: 'Glycémie', icon: '🩸', unite: 'g/L' }
];

export const ETATS_SANTE_OPTIONS = [
  { id: 'tres_bien', label: 'Très bien', emoji: '😊', color: 'success.main' },
  { id: 'bien', label: 'Bien', emoji: '🙂', color: 'success.light' },
  { id: 'moyen', label: 'Moyen', emoji: '😐', color: 'warning.main' },
  { id: 'pas_bien', label: 'Pas bien', emoji: '😔', color: 'warning.dark' },
  { id: 'tres_mal', label: 'Très mal', emoji: '😰', color: 'error.main' }
];

export const CONSTANTE_DISPLAY = Object.fromEntries(
  TYPES_CONSTANTES.map((t) => [t.id, { label: t.label, icon: t.icon }])
);

export function getUniteConstante(typeId) {
  return TYPES_CONSTANTES.find((t) => t.id === typeId)?.unite || '';
}

export function formatDateMedical(value) {
  if (!value) return '—';
  try {
    const hasTime = String(value).includes('T');
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      ...(hasTime ? { hour: '2-digit', minute: '2-digit' } : {})
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export function formatDateLong(value) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export function calcAge(dateNaissance) {
  if (!dateNaissance) return null;
  const birth = new Date(dateNaissance);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age;
}

export function extractMedicalError(err) {
  const d = err.response?.data;
  if (d?.erreur) return d.erreur;
  if (typeof d === 'string') return d;
  if (d && typeof d === 'object') {
    const v = Object.values(d)[0];
    if (Array.isArray(v)) return v[0];
    if (typeof v === 'string') return v;
  }
  return err.message || 'Erreur de communication avec le serveur.';
}

export function derniereMesure(constantes, type) {
  return [...constantes]
    .filter((c) => c.type_constante === type)
    .sort((a, b) => String(b.date_mesure).localeCompare(String(a.date_mesure)))[0];
}

export function couleurTemperature(v) {
  const val = Number(v);
  if (val >= 36.1 && val <= 37.5) return 'success.main';
  if (val >= 37.6 && val <= 38.5) return 'warning.main';
  if (val > 38.5) return 'error.main';
  return 'text.primary';
}

export function couleurSpO2(v) {
  const val = Number(v);
  if (val >= 98) return 'success.main';
  if (val >= 95) return 'warning.main';
  return 'error.main';
}

export function filtrerPrescriptions(list, filtre) {
  const today = new Date().toISOString().slice(0, 10);
  if (filtre === 'ACTIVES') {
    return list.filter(
      (p) => !p.date_fin_traitement || p.date_fin_traitement >= today
    );
  }
  if (filtre === 'EXPIREES') {
    return list.filter(
      (p) => p.date_fin_traitement && p.date_fin_traitement < today
    );
  }
  return list;
}

export function prescriptionActive(p) {
  const today = new Date().toISOString().slice(0, 10);
  return !p.date_fin_traitement || p.date_fin_traitement >= today;
}

export const EMOJI_ETAT_SANTE = {
  tres_bien: '😊',
  bien: '🙂',
  moyen: '😐',
  pas_bien: '😔',
  tres_mal: '😰'
};

export function labelEtatSante(etatId) {
  return ETATS_SANTE_OPTIONS.find((o) => o.id === etatId)?.label || etatId;
}

/** Regroupe les déclarations par prescription pour affichage patient / médecin. */
export function groupEtatsParPrescription(etats) {
  const map = new Map();
  for (const e of etats || []) {
    const key = e.prescription_id ?? e.prescription ?? 'sans';
    if (!map.has(key)) {
      map.set(key, {
        prescriptionId: key,
        medicament: e.medicament || 'Prescription',
        dosage: e.dosage || '',
        medecin: e.medecin || '',
        declarations: []
      });
    }
    map.get(key).declarations.push(e);
  }
  return Array.from(map.values()).map((g) => ({
    ...g,
    declarations: [...g.declarations].sort((a, b) =>
      String(b.date_declaration || b.date).localeCompare(
        String(a.date_declaration || a.date)
      )
    )
  }));
}

export function buildChartData(constantes, types, periodeJours = 90) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - periodeJours);
  const filtered = constantes.filter((c) => new Date(c.date_mesure) >= cutoff);
  const byDate = {};
  filtered.forEach((c) => {
    const key = formatDateMedical(c.date_mesure);
    if (!byDate[key]) byDate[key] = { date: key };
    if (types.includes(c.type_constante)) {
      byDate[key][c.type_constante] = Number(c.valeur);
      if (c.type_constante === 'TENSION_SYSTOLIQUE') byDate[key].sys = Number(c.valeur);
      if (c.type_constante === 'TENSION_DIASTOLIQUE') byDate[key].dia = Number(c.valeur);
      if (c.type_constante === 'POIDS') byDate[key].valeur = Number(c.valeur);
      if (c.type_constante === 'GLYCEMIE') byDate[key].valeur = Number(c.valeur);
      if (c.type_constante === 'TEMPERATURE') byDate[key].valeur = Number(c.valeur);
    }
  });
  return Object.values(byDate).sort((a, b) =>
    a.date.localeCompare(b.date, 'fr-FR')
  );
}

export const PERIODES = [
  { id: 7, label: '1 semaine' },
  { id: 30, label: '1 mois' },
  { id: 90, label: '3 mois' },
  { id: 180, label: '6 mois' }
];
