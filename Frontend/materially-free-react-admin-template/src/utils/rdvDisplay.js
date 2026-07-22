/** Normalise un RDV API pour l'affichage tableau patient. */
export function mapRdvForDisplay(rdv) {
  return {
    ...rdv,
    date: rdv.date_rdv || rdv.date,
    heure: rdv.heure_rdv || rdv.heure,
    medecin: rdv.professionnel_nom || rdv.medecin,
    patient_nom: rdv.patient_nom,
    professionnel_nom: rdv.professionnel_nom,
    specialite: rdv.specialite || '',
    centre: rdv.centre_nom || rdv.centre,
    type: rdv.type_rdv || rdv.type,
    statut: rdv.statut,
    teleconsultation_id: rdv.teleconsultation_id
  };
}

export function mapCreneauForDisplay(creneau) {
  return {
    ...creneau,
    date: creneau.date_creneau || creneau.date,
    heure_debut: creneau.heure_debut,
    heure_fin: creneau.heure_fin
  };
}

/** Normalise un RDV API pour l'agenda professionnel. */
export function mapRdvForMedecin(rdv) {
  return {
    ...rdv,
    date: rdv.date_rdv || rdv.date,
    heure: rdv.heure_rdv || rdv.heure,
    patient_id: rdv.patient,
    patient_nom: rdv.patient_nom,
    patient: rdv.patient_nom || rdv.patient,
    type: rdv.type_rdv || rdv.type,
    statut: rdv.statut,
    motif: rdv.motif,
    centre: rdv.centre_nom || rdv.centre
  };
}

/** Liste unique des patients ayant au moins un RDV avec ce professionnel. */
export function buildPatientsFromRdvs(rdvs) {
  const map = new Map();

  for (const rdv of rdvs) {
    const pid = rdv.patient_id ?? rdv.patient;
    if (!pid || typeof pid === 'string') continue;

    const nomComplet = (rdv.patient_nom || rdv.patient || '').trim();
    const parts = nomComplet.split(/\s+/).filter(Boolean);
    const prenom = parts[0] || 'Patient';
    const nom = parts.slice(1).join(' ') || `#${pid}`;
    const date = rdv.date || '';

    const existing = map.get(pid);
    if (!existing) {
      map.set(pid, {
        id: pid,
        prenom,
        nom,
        nom_complet: nomComplet || `${prenom} ${nom}`,
        email: '',
        nb_consultations: 1,
        derniere_visite: date,
        dernier_motif: rdv.motif || '',
        rdvs: [rdv]
      });
    } else {
      existing.nb_consultations += 1;
      if (date && (!existing.derniere_visite || date > existing.derniere_visite)) {
        existing.derniere_visite = date;
        existing.dernier_motif = rdv.motif || '';
      }
      existing.rdvs.push(rdv);
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    (b.derniere_visite || '').localeCompare(a.derniere_visite || '')
  );
}

export function mapProfessionnelForDisplay(pro) {
  const initials = `${(pro.prenom || '')[0] || ''}${(pro.nom || '')[0] || ''}`.toUpperCase();
  return {
    ...pro,
    nom: pro.nom_complet || `Dr. ${pro.prenom} ${pro.nom}`,
    photo: initials || 'DR',
    tarif: pro.tarif ?? pro.tarif_consultation
  };
}
