/** Génération locale d'aperçu de créneaux (miroir backend). */

export function parseTimeToMinutes(timeStr) {
  const [h, m] = String(timeStr).slice(0, 5).split(':').map(Number);
  return h * 60 + (m || 0);
}

export function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function genererApercuPlage(heureDebut, heureFin, dureeMinutes, pauseMinutes = 0) {
  if (!heureDebut || !heureFin || !dureeMinutes) return [];

  const debut = parseTimeToMinutes(heureDebut);
  const fin = parseTimeToMinutes(heureFin);
  const duree = Number(dureeMinutes);
  const pause = Math.max(0, Number(pauseMinutes) || 0);

  if (debut >= fin || duree <= 0) return [];

  const slots = [];
  let current = debut;
  while (current + duree <= fin) {
    slots.push({
      heure_debut: minutesToTime(current),
      heure_fin: minutesToTime(current + duree),
      label: `${minutesToTime(current)}-${minutesToTime(current + duree)}`
    });
    current += duree + pause;
  }
  return slots;
}

export function getMondayOfWeek(refDate = new Date()) {
  const d = new Date(refDate);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function toDateInput(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatWeekLabel(monday) {
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const opts = { day: 'numeric', month: 'long', year: 'numeric' };
  const d1 = monday.toLocaleDateString('fr-FR', opts);
  const d2 = sunday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  return `Semaine du ${d1.split(' ')[0]} au ${d2}`;
}

export function getWeekDays(monday) {
  const noms = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const today = toDateInput(new Date());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = toDateInput(d);
    return {
      key,
      nom: noms[i],
      jour: d.getDate(),
      isToday: key === today
    };
  });
}

export function formatHeure(h) {
  if (!h) return '—';
  return String(h).slice(0, 5);
}

export function dureeMinutes(debut, fin) {
  return parseTimeToMinutes(fin) - parseTimeToMinutes(debut);
}
