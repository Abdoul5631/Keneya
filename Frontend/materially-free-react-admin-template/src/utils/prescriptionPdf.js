import { jsPDF } from 'jspdf';
import { formatDateLong, calcAge } from './medicalConstants';

// ── Palette ────────────────────────────────────────────────────────────────────
const C = {
  blue:        [21,  101, 192],   // #1565C0
  blueMid:     [25,  118, 210],   // #1976D2
  blueLight:   [227, 242, 253],   // #E3F2FD
  blueDark:    [13,  71,  161],   // #0D47A1
  white:       [255, 255, 255],
  bgPage:      [250, 252, 255],   // quasi-blanc bleuté
  textDark:    [26,  35,  50],    // #1A2332
  textMid:     [69,  90,  100],   // #455A64
  textLight:   [120, 144, 156],   // #78909C
  border:      [207, 226, 255],   // bleu très clair
  green:       [46,  125, 50],
  greenLight:  [232, 245, 233],
  orange:      [230, 81,  0],
  orangeLight: [255, 243, 224],
  divider:     [224, 231, 246],
};

const PAGE_W  = 210;
const PAGE_H  = 297;
const MARGIN  = 16;
const COL_W   = PAGE_W - MARGIN * 2;

// ── Helpers ────────────────────────────────────────────────────────────────────

function rgb(arr) { return arr; }

function setFill(doc, arr)   { doc.setFillColor(...arr); }
function setDraw(doc, arr)   { doc.setDrawColor(...arr); }
function setColor(doc, arr)  { doc.setTextColor(...arr); }

function rect(doc, x, y, w, h, fill, stroke, r = 0) {
  if (fill)   { setFill(doc, fill); }
  if (stroke) { setDraw(doc, stroke); } else { setDraw(doc, fill || C.white); }
  const style = fill && stroke ? 'FD' : fill ? 'F' : 'S';
  if (r > 0) {
    doc.roundedRect(x, y, w, h, r, r, style);
  } else {
    doc.rect(x, y, w, h, style);
  }
}

function text(doc, str, x, y, { size = 10, bold = false, italic = false, color = C.textDark, align = 'left', maxW } = {}) {
  doc.setFontSize(size);
  doc.setFont('helvetica', bold && italic ? 'bolditalic' : bold ? 'bold' : italic ? 'italic' : 'normal');
  setColor(doc, color);
  const opts = {};
  if (align !== 'left') opts.align = align;
  if (maxW) {
    const lines = doc.splitTextToSize(String(str || ''), maxW);
    doc.text(lines, x, y, opts);
    return lines.length;
  }
  doc.text(String(str || ''), x, y, opts);
  return 1;
}

function safeFilename(base) {
  return (base || 'ordonnance')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/_+/g, '_').slice(0, 80);
}

function patientLabel(p)   { return [p?.prenom, p?.nom].filter(Boolean).join(' ') || 'Patient'; }
function patientDetails(p) {
  const parts = [];
  const age = calcAge(p?.date_naissance);
  if (age != null) parts.push(`${age} ans`);
  if (p?.telephone) parts.push(`Tél. ${p.telephone}`);
  return parts.join('   ·   ');
}

function ensureSpace(doc, y, needed = 12) {
  if (y + needed > PAGE_H - MARGIN - 28) {
    doc.addPage();
    drawPageBg(doc);
    return MARGIN + 6;
  }
  return y;
}

// ── Background de page ────────────────────────────────────────────────────────

function drawPageBg(doc) {
  setFill(doc, C.bgPage);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');

  // Cercles décoratifs discrets coin bas-droit
  doc.setFillColor(207, 226, 255, 0.18);
  doc.circle(PAGE_W - 10, PAGE_H - 10, 38, 'F');
  doc.circle(PAGE_W - 5,  PAGE_H - 5,  22, 'F');
}

// ── Header ────────────────────────────────────────────────────────────────────

function drawHeader(doc, patient, subtitle) {
  const hH = 44; // hauteur header

  // Fond dégradé simulé : deux bandes
  setFill(doc, C.blueDark);
  doc.rect(0, 0, PAGE_W, hH, 'F');
  setFill(doc, C.blue);
  doc.rect(0, hH - 18, PAGE_W, 18, 'F');

  // Cercles décoratifs
  setFill(doc, [255, 255, 255]);
  doc.setFillColor(255, 255, 255, 0.06);
  doc.circle(PAGE_W - 18, -6, 32, 'F');
  doc.setFillColor(255, 255, 255, 0.04);
  doc.circle(PAGE_W - 4,  20, 18, 'F');

  // Logo carré arrondi
  setFill(doc, C.white);
  doc.roundedRect(MARGIN, 7, 22, 22, 3, 3, 'F');
  setColor(doc, C.blue);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('K', MARGIN + 7, 22);

  // Titre appli
  setColor(doc, C.white);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('Keneya', MARGIN + 27, 16);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(180, 210, 255);
  doc.text('Télésanté · Burkina Faso', MARGIN + 27, 23);

  // Tag ORDONNANCE — droite
  setFill(doc, [255, 255, 255]);
  doc.setFillColor(255, 255, 255, 0.15);
  doc.roundedRect(PAGE_W - MARGIN - 62, 9, 62, 14, 2, 2, 'F');
  setColor(doc, C.white);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('ORDONNANCE MÉDICALE', PAGE_W - MARGIN - 62 + 31, 18, { align: 'center' });

  // Ligne séparatrice blanche subtile
  setFill(doc, C.white);
  doc.setFillColor(255, 255, 255, 0.3);
  doc.rect(0, hH, PAGE_W, 0.6, 'F');

  return hH + 6;
}

// ── Carte patient ─────────────────────────────────────────────────────────────

function drawPatientCard(doc, patient, subtitle, y) {
  const cardH = 30;

  // Fond carte patient
  rect(doc, MARGIN, y, COL_W, cardH, C.blueLight, C.border, 3);

  // Barre bleue gauche
  setFill(doc, C.blue);
  doc.roundedRect(MARGIN, y, 4, cardH, 2, 2, 'F');

  // Titre ordonnance
  text(doc, subtitle || 'ORDONNANCE — MÉDICAMENT', MARGIN + 8, y + 7, {
    size: 11, bold: true, color: C.blueDark,
  });

  // Nom patient
  const nomPat = patientLabel(patient);
  text(doc, `Patient :  ${nomPat}`, MARGIN + 8, y + 15, {
    size: 9.5, bold: true, color: C.textDark,
  });

  // Détails + date
  const details = patientDetails(patient);
  if (details) {
    text(doc, details, MARGIN + 8, y + 21, { size: 8.5, color: C.textMid });
  }

  const dateStr = `Émis le ${formatDateLong(new Date().toISOString())}`;
  text(doc, dateStr, MARGIN + COL_W - 4, y + 21, {
    size: 8, color: C.textLight, align: 'right',
  });

  return y + cardH + 8;
}

// ── Bloc prescription ─────────────────────────────────────────────────────────

function drawPrescriptionBlock(doc, p, startY, index) {
  const medName = String(p.medicament || 'Médicament');
  const lines   = [
    ['Dosage',              p.dosage || '—'],
    ['Fréquence',           p.frequence || '—'],
    ['Instructions',        p.instructions || '—'],
    ['Prescrit par',        p.medecin ? `Dr. ${p.medecin}` : '—'],
    ['Date de prescription',formatDateLong(p.date_prescription)],
    ['Fin de traitement',   p.date_fin_traitement ? formatDateLong(p.date_fin_traitement) : 'Non précisée'],
    ['Renouvellement',      p.renouvellement ? 'Oui — Autorisé' : 'Non'],
  ];

  // Estimer la hauteur du bloc
  let estH = 22 + lines.length * 7 + 10;
  const instrLines = doc.splitTextToSize(String(p.instructions || '—'), COL_W - 52);
  estH += Math.max(0, (instrLines.length - 1) * 5);

  let y = ensureSpace(doc, startY, estH + 4);

  // Fond carte
  rect(doc, MARGIN, y, COL_W, estH, C.white, C.divider, 3);

  // Bande de couleur en haut
  setFill(doc, C.blue);
  doc.roundedRect(MARGIN, y, COL_W, 10, 3, 3, 'F');
  doc.rect(MARGIN, y + 5, COL_W, 5, 'F');  // coin bas carré

  // Numéro de prescription dans la bande
  setColor(doc, C.white);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`Prescription n° ${index + 1}`, MARGIN + 4, y + 7);

  // Statut (actif/terminé)
  const isActive = p.active !== false;
  const badge = isActive ? '● Actif' : '● Terminé';
  const badgeColor = isActive ? C.green : C.orange;
  // Badge statut en haut à droite
  setFill(doc, isActive ? C.greenLight : C.orangeLight);
  doc.roundedRect(MARGIN + COL_W - 28, y + 12, 26, 7, 2, 2, 'F');
  setColor(doc, isActive ? C.green : C.orange);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text(badge, MARGIN + COL_W - 15, y + 17, { align: 'center' });

  // Nom du médicament
  y += 14;
  text(doc, medName, MARGIN + 4, y, { size: 13, bold: true, color: C.blue });

  // ID
  text(doc, `Réf. #${p.id || '—'}`, MARGIN + 4, y + 7, {
    size: 7.5, italic: true, color: C.textLight,
  });

  y += 14;

  // Séparateur léger
  setDraw(doc, C.divider);
  doc.setLineWidth(0.3);
  doc.line(MARGIN + 4, y, MARGIN + COL_W - 4, y);
  y += 5;

  // Lignes label / valeur
  const labelX = MARGIN + 5;
  const valueX = MARGIN + 50;
  const maxValW = COL_W - 52;

  lines.forEach(([label, value]) => {
    y = ensureSpace(doc, y, 8);
    text(doc, `${label} :`, labelX, y, { size: 8.5, bold: true, color: C.textMid });
    const nLines = text(doc, String(value), valueX, y, {
      size: 8.5, color: C.textDark, maxW: maxValW,
    });
    y += Math.max(6, nLines * 5);
  });

  return y + 10;
}

// ── Footer ────────────────────────────────────────────────────────────────────

function drawFooter(doc) {
  const fY = PAGE_H - MARGIN - 24;

  // Fond footer
  rect(doc, 0, fY - 3, PAGE_W, 27 + MARGIN, C.blueLight, null);

  // Ligne bleue en haut du footer
  setFill(doc, C.blue);
  doc.rect(0, fY - 3, PAGE_W, 1.5, 'F');

  // Picto + texte principal
  text(doc, '📋  À présenter en pharmacie', MARGIN, fY + 6, {
    size: 9, bold: true, color: C.blueDark,
  });

  // Ligne signature
  setDraw(doc, C.textMid);
  doc.setLineWidth(0.5);
  doc.line(PAGE_W - MARGIN - 55, fY + 4, PAGE_W - MARGIN, fY + 4);
  text(doc, 'Signature / cachet du prescripteur', PAGE_W - MARGIN - 27, fY + 8, {
    size: 7, italic: true, color: C.textLight, align: 'center',
  });

  // Note légale
  const note =
    'Ce document a été généré via la plateforme Keneya. ' +
    'Il récapitule la prescription établie par votre professionnel de santé. ' +
    'Présentez-le en pharmacie pour l\'achat des médicaments prescrits. ' +
    'En cas de doute, contactez votre médecin.';
  text(doc, note, MARGIN, fY + 14, {
    size: 7.5, color: C.textLight, maxW: COL_W,
  });

  // URL + copyright
  text(doc, 'keneya.bf  ·  Téléconsultation médicale au Burkina Faso', PAGE_W / 2, PAGE_H - 6, {
    size: 7, color: C.textLight, align: 'center',
  });
}

// ── Exports ───────────────────────────────────────────────────────────────────

export function downloadPrescriptionPdf(prescription, patient = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawPageBg(doc);
  let y = drawHeader(doc, patient);
  y = drawPatientCard(doc, patient, 'ORDONNANCE — MÉDICAMENT', y);
  drawPrescriptionBlock(doc, prescription, y, 0);
  drawFooter(doc);

  const med = safeFilename(prescription.medicament || 'ordonnance');
  doc.save(`ordonnance_${med}_${prescription.id || 'keneya'}.pdf`);
}

export function downloadPrescriptionsPdf(prescriptions, patient = {}, options = {}) {
  if (!prescriptions?.length) return;

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawPageBg(doc);
  const title = options.title || 'ORDONNANCE — TRAITEMENTS EN COURS';
  let y = drawHeader(doc, patient);
  y = drawPatientCard(doc, patient, title, y);

  prescriptions.forEach((p, i) => {
    if (i > 0) y += 2;
    y = drawPrescriptionBlock(doc, p, y, i);
  });

  drawFooter(doc);

  const suffix = options.suffix || 'actives';
  const name   = safeFilename(patientLabel(patient));
  doc.save(`ordonnance_${name}_${suffix}.pdf`);
}
