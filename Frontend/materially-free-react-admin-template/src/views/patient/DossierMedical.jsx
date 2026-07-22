import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';

import {
  IconAlertTriangle,
  IconClipboardList,
  IconDownload,
  IconHeartRateMonitor,
  IconLock,
  IconMessageCircle,
  IconMicroscope,
  IconPill,
  IconPlus,
  IconTrash
} from '@tabler/icons-react';

import { useAuth } from 'context/AuthContext';
import {
  downloadPrescriptionPdf,
  downloadPrescriptionsPdf
} from 'utils/prescriptionPdf';
import {
  monDossier,
  mettreAjourDossier,
  ajouterConstante,
  historiqueConstantes,
  mesPrescriptions,
  mesEtatsSante,
  declarerEtatSante,
  ajouterAllergie,
  supprimerAllergie,
  ajouterAntecedent,
  supprimerAntecedent
} from 'api/medical';
import {
  TYPES_CONSTANTES,
  CONSTANTE_DISPLAY,
  extractMedicalError,
  formatDateMedical,
  getUniteConstante,
  groupEtatsParPrescription,
  labelEtatSante
} from 'utils/medicalConstants';
import { mesRendezVous } from 'api/rendezvous';
import { getDiagnosticsRdv } from 'api/statistiques';

const MALADIE_COLORS = {
  PALUDISME: '#e53935', IRA: '#fb8c00', DIARRHEE: '#43a047',
  HYPERTENSION: '#1976d2', DIABETE: '#8e24aa', ANEMIE: '#f4511e',
  MALNUTRITION: '#6d4c41', TUBERCULOSE: '#3949ab', CHOLERA: '#00897b',
  MENINGITE: '#00acc1', IST: '#7cb342', AUTRES: '#546e7a',
};

const MALADIES_LABELS = {
  PALUDISME: 'Paludisme', IRA: 'Infections Respiratoires Aiguës', DIARRHEE: 'Diarrhées',
  HYPERTENSION: 'Hypertension', DIABETE: 'Diabète', ANEMIE: 'Anémie',
  MALNUTRITION: 'Malnutrition', TUBERCULOSE: 'Tuberculose', CHOLERA: 'Choléra',
  MENINGITE: 'Méningite', IST: 'IST/VIH', AUTRES: 'Autres',
};

// ── DONNÉES MOCKÉES (fallback) ────────────────────────────────────────────────
const dossierMock = {
  groupe_sanguin: 'O+',
  allergies_list: [],
  antecedents_list: [],
  maladies_chroniques: 'Hypertension artérielle',
  traitements_en_cours: 'Amlodipine 5mg/jour'
};

const constantesMock = [
  { id: 1, type_constante: 'TEMPERATURE', valeur: 37.2, unite: '°C', date_mesure: '2026-05-20', note: 'Normal', saisi_par: 'Moi-même' },
  { id: 2, type_constante: 'TENSION_SYSTOLIQUE', valeur: 130, unite: 'mmHg', date_mesure: '2026-05-20', note: '', saisi_par: 'Dr. Ouédraogo' },
  { id: 3, type_constante: 'TENSION_DIASTOLIQUE', valeur: 80, unite: 'mmHg', date_mesure: '2026-05-20', note: '', saisi_par: 'Dr. Ouédraogo' },
  { id: 4, type_constante: 'POIDS', valeur: 72, unite: 'kg', date_mesure: '2026-05-15', note: '', saisi_par: 'Moi-même' },
  { id: 5, type_constante: 'SATURATION_O2', valeur: 98, unite: '%', date_mesure: '2026-05-20', note: 'Normal', saisi_par: 'Moi-même' }
];

const prescriptionsMock = [
  {
    id: 1,
    medicament: 'Amlodipine',
    dosage: '5mg',
    frequence: '1 fois par jour le matin',
    instructions: "Prendre avec un verre d'eau",
    medecin: 'Dr. Ouédraogo Ibrahim',
    date_prescription: '2026-05-01',
    date_fin_traitement: '2026-06-01',
    renouvellement: true
  },
  {
    id: 2,
    medicament: 'Paracétamol',
    dosage: '500mg',
    frequence: '3 fois par jour si douleur',
    instructions: 'Maximum 3g par jour',
    medecin: 'Dr. Traoré Aminata',
    date_prescription: '2026-05-18',
    date_fin_traitement: '2026-05-25',
    renouvellement: false
  }
];

const getConstanteStatus = (type, valeur) => {
  const val = parseFloat(valeur);
  if (isNaN(val)) return { label: 'Inconnu', color: 'default' };

  switch (type) {
    case 'TEMPERATURE':
      if (val >= 36.1 && val <= 37.5) return { label: 'Normal', color: 'success' };
      if (val >= 37.6 && val <= 38.5) return { label: 'Légère fièvre', color: 'warning' };
      return { label: 'Fièvre', color: 'error' };
    case 'TENSION_SYSTOLIQUE':
      if (val >= 100 && val <= 140) return { label: 'Normale', color: 'success' };
      return { label: 'Anormale', color: 'warning' };
    case 'TENSION_DIASTOLIQUE':
      if (val >= 60 && val <= 90) return { label: 'Normale', color: 'success' };
      return { label: 'Anormale', color: 'warning' };
    case 'FREQUENCE_CARDIAQUE':
      if (val >= 60 && val <= 100) return { label: 'Normale', color: 'success' };
      return { label: 'Anormale', color: 'warning' };
    case 'SATURATION_O2':
      if (val >= 98) return { label: 'Normal', color: 'success' };
      if (val >= 95 && val <= 97) return { label: 'Attention', color: 'warning' };
      return { label: 'Dangereux', color: 'error' };
    case 'GLYCEMIE':
      if (val >= 0.70 && val <= 1.1) return { label: 'Normale', color: 'success' };
      return { label: 'Anormale', color: 'warning' };
    default:
      return { label: 'Normale', color: 'success' };
  }
};

// ==============================|| DOSSIER MEDICAL COMPONENT ||============================== //

export default function DossierMedical() {
  const theme = useTheme();
  const { user, profil } = useAuth();

  // State
  const [tab, setTab] = useState(0);
  const [dossier, setDossier] = useState(dossierMock);
  const [constantes, setConstantes] = useState(constantesMock);
  const [prescriptions, setPrescriptions] = useState(prescriptionsMock);
  const [etatsSante, setEtatsSante] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [patientId, setPatientId] = useState(null);

  // Diagnostics
  const [diagnostics, setDiagnostics] = useState([]);
  const [loadingDiags, setLoadingDiags] = useState(false);

  // Informations (mode édition)
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    groupe_sanguin: '',
    maladies_chroniques: '',
    traitements_en_cours: ''
  });

  // Allergies & antécédents
  const [openAllergie, setOpenAllergie] = useState(false);
  const [newAllergie, setNewAllergie] = useState('');
  const [openAntecedent, setOpenAntecedent] = useState(false);
  const [newAntecedent, setNewAntecedent] = useState('');

  // Constantes
  const [openConstante, setOpenConstante] = useState(false);
  const [formConstante, setFormConstante] = useState({
    type_constante: 'TEMPERATURE',
    valeur: '',
    note: ''
  });

  // Prescriptions
  const [filtrePresc, setFiltrePresc] = useState('TOUTES'); // TOUTES | ACTIVES | EXPIREES

  // État de santé (lié à une prescription active)
  const [openEtat, setOpenEtat] = useState(false);
  const [etatStep, setEtatStep] = useState(0);
  const [selectedPrescEtat, setSelectedPrescEtat] = useState(null);
  const [etatForm, setEtatForm] = useState({
    etat: 'bien',
    commentaire: ''
  });

  useEffect(() => {
    loadMedicalData();
  }, []);

  const chargerDiagnostics = useCallback(async () => {
    setLoadingDiags(true);
    try {
      const rdvRes = await mesRendezVous();
      const rdvs = rdvRes.data || [];
      const termines = rdvs.filter((r) => r.statut === 'TERMINE');
      const results = await Promise.all(
        termines.map((r) => getDiagnosticsRdv(r.id).catch(() => ({ data: [] })))
      );
      const all = results.flatMap((r) => r.data || []);
      all.sort((a, b) => new Date(b.date_diagnostic) - new Date(a.date_diagnostic));
      setDiagnostics(all);
    } catch {
      setDiagnostics([]);
    } finally {
      setLoadingDiags(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 4) chargerDiagnostics();
  }, [tab, chargerDiagnostics]);

  const loadMedicalData = async () => {
    setLoading(true);
    setError('');
    try {
      const [dossierRes, prescriptionsRes, etatsRes] = await Promise.all([
        monDossier(),
        mesPrescriptions(),
        mesEtatsSante().catch(() => ({ data: [] }))
      ]);

      const dossierData = dossierRes.data;
      setPatientId(dossierData.patient);

      const [constantsRes] = await Promise.allSettled([
        historiqueConstantes(dossierData.patient)
      ]);
      const constantsData =
        constantsRes.status === 'fulfilled'
          ? (constantsRes.value.data || [])
          : (dossierData.constantes || []);

      setDossier({
        groupe_sanguin: dossierData.groupe_sanguin || '',
        allergies_list: dossierData.allergies_list || [],
        antecedents_list: dossierData.antecedents_list || [],
        maladies_chroniques: dossierData.maladies_chroniques || '',
        traitements_en_cours: dossierData.traitements_en_cours || ''
      });

      setConstantes(constantsData);
      setEtatsSante(etatsRes.data || []);

      setPrescriptions(
        prescriptionsRes.data.map((p) => ({
          id: p.id,
          medicament: p.medicament,
          dosage: p.dosage,
          frequence: p.frequence,
          instructions: p.instructions_prise || p.instructions || '',
          medecin: p.medecin || p.professionnel_nom || 'Médecin',
          date_prescription: p.date_prescription,
          date_fin_traitement: p.date_fin_traitement || '',
          renouvellement: p.renouvellement
        }))
      );
    } catch (err) {
      setError(extractMedicalError(err));
      // fallback mock (spécification)
      setDossier(dossierMock);
      setConstantes(constantesMock);
      setPrescriptions(prescriptionsMock);
      setEtatsSante([]);
    } finally {
      setLoading(false);
    }
  };

  const handleStartEdit = () => {
    setEditForm({
      groupe_sanguin: dossier.groupe_sanguin || '',
      maladies_chroniques: dossier.maladies_chroniques || '',
      traitements_en_cours: dossier.traitements_en_cours || ''
    });
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    setSaving(true);
    setError('');
    try {
      await mettreAjourDossier(editForm);
      setDossier(editForm);
      setSuccess('Informations médicales enregistrées.');
      setIsEditing(false);
    } catch (err) {
      setError(extractMedicalError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddConstante = async () => {
    if (!patientId) return;
    if (!formConstante.type_constante || formConstante.valeur === '') {
      setError('Veuillez choisir un type et saisir une valeur.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await ajouterConstante(patientId, {
        type_constante: formConstante.type_constante,
        valeur: Number(formConstante.valeur),
        unite: getUniteConstante(formConstante.type_constante),
        note: formConstante.note || ''
      });
      setOpenConstante(false);
      setFormConstante({ type_constante: 'TEMPERATURE', valeur: '', note: '' });
      await loadMedicalData();
      setSuccess('Mesure enregistrée.');
    } catch (err) {
      setError(extractMedicalError(err));
    } finally {
      setSaving(false);
    }
  };

  const resetEtatDialog = () => {
    setOpenEtat(false);
    setEtatStep(0);
    setSelectedPrescEtat(null);
    setEtatForm({ etat: 'bien', commentaire: '' });
  };

  const handleOpenEtatDialog = () => {
    setEtatStep(0);
    setSelectedPrescEtat(null);
    setEtatForm({ etat: 'bien', commentaire: '' });
    setOpenEtat(true);
  };

  const handleAddEtat = async () => {
    if (!selectedPrescEtat?.id) {
      setError('Choisissez une prescription active.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await declarerEtatSante({
        prescription: selectedPrescEtat.id,
        etat: etatForm.etat,
        commentaire: etatForm.commentaire || ''
      });
      setEtatsSante((prev) => [res.data, ...prev]);
      resetEtatDialog();
      setSuccess('État de santé enregistré pour ce traitement.');
    } catch (err) {
      setError(extractMedicalError(err));
    } finally {
      setSaving(false);
    }
  };

  const allergiesList = dossier.allergies_list || [];
  const antecedentsList = dossier.antecedents_list || [];

  const handleAjouterAllergie = async () => {
    if (!newAllergie.trim() || !patientId) return;
    setSaving(true);
    try {
      const res = await ajouterAllergie(patientId, { nom: newAllergie.trim() });
      setDossier((d) => ({ ...d, allergies_list: res.data }));
      setNewAllergie('');
      setOpenAllergie(false);
      setSuccess('Allergie ajoutée.');
    } catch {
      setError('Erreur lors de l\'ajout.');
    } finally {
      setSaving(false);
    }
  };

  const handleSupprimerAllergie = async (id) => {
    if (!patientId) return;
    try {
      const res = await supprimerAllergie(patientId, id);
      setDossier((d) => ({ ...d, allergies_list: res.data }));
    } catch {
      setError('Erreur lors de la suppression.');
    }
  };

  const handleAjouterAntecedent = async () => {
    if (!newAntecedent.trim() || !patientId) return;
    setSaving(true);
    try {
      const res = await ajouterAntecedent(patientId, { description: newAntecedent.trim() });
      setDossier((d) => ({ ...d, antecedents_list: res.data }));
      setNewAntecedent('');
      setOpenAntecedent(false);
      setSuccess('Antécédent ajouté.');
    } catch {
      setError('Erreur lors de l\'ajout.');
    } finally {
      setSaving(false);
    }
  };

  const handleSupprimerAntecedent = async (id) => {
    if (!patientId) return;
    try {
      const res = await supprimerAntecedent(patientId, id);
      setDossier((d) => ({ ...d, antecedents_list: res.data }));
    } catch {
      setError('Erreur lors de la suppression.');
    }
  };

  // Mappe types constantes
  const getConstanteDisplay = (type) => {
    const cfg = CONSTANTE_DISPLAY[type];
    if (!cfg) return { label: type, icon: '❓' };
    return cfg;
  };

  const derniers = useMemo(() => {
    const byType = {};
    for (const c of constantes) {
      const t = c.type_constante || c.type;
      if (!t) continue;
      if (!byType[t]) byType[t] = c;
    }
    return byType;
  }, [constantes]);

  const tensionLabel = useMemo(() => {
    const sys = derniers.TENSION_SYSTOLIQUE?.valeur;
    const dia = derniers.TENSION_DIASTOLIQUE?.valeur;
    if (sys == null || dia == null) return '—';
    return `${sys}/${dia} mmHg`;
  }, [derniers]);

  const prescriptionsFiltrees = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const withStatus = prescriptions.map((p) => {
      const fin = p.date_fin_traitement || '';
      const active = fin ? fin >= today : true;
      return { ...p, active };
    });
    if (filtrePresc === 'ACTIVES') return withStatus.filter((p) => p.active);
    if (filtrePresc === 'EXPIREES') return withStatus.filter((p) => !p.active);
    return withStatus;
  }, [prescriptions, filtrePresc]);

  const patientPdfInfo = useMemo(
    () => ({
      prenom: user?.prenom || profil?.prenom,
      nom: user?.nom || profil?.nom,
      date_naissance: profil?.date_naissance,
      telephone: profil?.telephone || user?.telephone
    }),
    [user, profil]
  );

  const prescriptionsActives = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return prescriptions
      .map((p) => {
        const fin = p.date_fin_traitement || '';
        const active = fin ? fin >= today : true;
        return { ...p, active };
      })
      .filter((p) => p.active);
  }, [prescriptions]);

  const handleDownloadPrescription = (p) => {
    downloadPrescriptionPdf(p, patientPdfInfo);
  };

  const handleDownloadActives = () => {
    if (!prescriptionsActives.length) return;
    downloadPrescriptionsPdf(prescriptionsActives, patientPdfInfo, {
      title: 'ORDONNANCE — TRAITEMENTS EN COURS',
      suffix: 'actives'
    });
  };

  const etatsGroupes = useMemo(
    () => groupEtatsParPrescription(etatsSante),
    [etatsSante]
  );

  const nomPatient = [user?.prenom || profil?.prenom, user?.nom || profil?.nom].filter(Boolean).join(' ') || 'Mon dossier';

  return (
    <Box sx={{ pb: 4 }}>
      {/* ── HERO BANNER ─────────────────────────────────────────── */}
      <Box
        sx={{
          background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
          borderRadius: 3,
          p: { xs: 2.5, md: 3.5 },
          mb: 3,
          color: '#fff',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: `0 8px 32px ${alpha(theme.palette.primary.main, 0.28)}`,
          '&::before': {
            content: '""',
            position: 'absolute',
            top: -40,
            right: -40,
            width: 200,
            height: 200,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.06)'
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            bottom: -60,
            right: 80,
            width: 150,
            height: 150,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.04)'
          }
        }}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
          <Stack direction="row" spacing={2.5} alignItems="center">
            <Box
              sx={{
                width: 60, height: 60, borderRadius: '50%',
                bgcolor: 'rgba(255,255,255,0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '2px solid rgba(255,255,255,0.3)',
                flexShrink: 0
              }}
            >
              <IconLock size={28} color="#fff" />
            </Box>
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 900, color: '#fff', lineHeight: 1.2 }}>
                {nomPatient}
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', mt: 0.25 }}>
                Dossier médical personnel et confidentiel
              </Typography>
              <Stack direction="row" spacing={1} mt={1} flexWrap="wrap" useFlexGap>
                {dossier.groupe_sanguin && (
                  <Chip label={`🩸 ${dossier.groupe_sanguin}`} size="small"
                    sx={{ bgcolor: theme.palette.error.main, color: '#fff', fontWeight: 900, fontSize: 12 }} />
                )}
                <Chip label={`${allergiesList.length} allergie${allergiesList.length !== 1 ? 's' : ''}`} size="small"
                  sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: '#fff', fontWeight: 700, fontSize: 11 }} />
                <Chip label={`${prescriptionsActives.length} traitement${prescriptionsActives.length !== 1 ? 's' : ''} actif${prescriptionsActives.length !== 1 ? 's' : ''}`} size="small"
                  sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: '#fff', fontWeight: 700, fontSize: 11 }} />
              </Stack>
            </Box>
          </Stack>
          <Box sx={{ textAlign: { xs: 'left', sm: 'right' }, zIndex: 1 }}>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', display: 'block' }}>Constantes enregistrées</Typography>
            <Typography variant="h3" sx={{ fontWeight: 900, color: '#fff' }}>{constantes.length}</Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)' }}>mesures au total</Typography>
          </Box>
        </Stack>
      </Box>

      {success && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}
      {error && (
        <Alert severity="warning" sx={{ mb: 3 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          {/* Tabs */}
          <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, boxShadow: theme.shadows[1], mb: 2.5 }}>
            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              variant="scrollable"
              scrollButtons="auto"
              sx={{
                px: 1,
                '& .MuiTab-root': { fontWeight: 700, minHeight: 52, fontSize: 13, textTransform: 'none' },
                '& .Mui-selected': { color: theme.palette.primary.main },
                '& .MuiTabs-indicator': { bgcolor: theme.palette.primary.main, height: 3, borderRadius: '3px 3px 0 0' },
              }}
            >
              <Tab label="Informations" icon={<IconClipboardList size={17} />} iconPosition="start" />
              <Tab label="Constantes" icon={<IconHeartRateMonitor size={17} />} iconPosition="start" />
              <Tab label="Prescriptions" icon={<IconPill size={17} />} iconPosition="start" />
              <Tab label="État de santé" icon={<IconMessageCircle size={17} />} iconPosition="start" />
              <Tab label="Diagnostics" icon={<IconMicroscope size={17} />} iconPosition="start" />
            </Tabs>
          </Box>

          {/* ── TAB 0 — INFORMATIONS ───────────────────────────── */}
          {tab === 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '7fr 5fr' }, gap: 2.5, alignItems: 'start' }}>
              {/* Colonne gauche */}
              <Box>
                {/* Carte Allergies */}
                <Box
                  sx={{
                    borderRadius: 2.5,
                    overflow: 'hidden',
                    boxShadow: theme.shadows[2],
                    bgcolor: 'background.paper',
                    borderLeft: `4px solid ${theme.palette.warning.main}`
                  }}
                >
                  <Stack direction="row" alignItems="center" justifyContent="space-between"
                    sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.warning.main, 0.06), borderBottom: `1px solid ${alpha(theme.palette.warning.main, 0.15)}` }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <IconAlertTriangle size={18} color={theme.palette.warning.dark} />
                      <Typography variant="subtitle1" fontWeight={800} color="warning.dark">Allergies</Typography>
                      {allergiesList.length > 0 && (
                        <Chip label={allergiesList.length} size="small" color="warning" sx={{ fontWeight: 900, height: 20, fontSize: 11 }} />
                      )}
                    </Stack>
                    <Button size="small" variant="contained" color="warning" startIcon={<IconPlus size={13} />}
                      onClick={() => setOpenAllergie(true)} sx={{ fontWeight: 700, fontSize: 12, py: 0.4 }}>
                      Ajouter
                    </Button>
                  </Stack>
                  <Box sx={{ p: 2.5 }}>
                    {allergiesList.length === 0 ? (
                      <Stack alignItems="center" spacing={1.5} py={2}>
                        <Box sx={{ width: 48, height: 48, borderRadius: '50%', bgcolor: alpha(theme.palette.warning.main, 0.1),
                          display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <IconAlertTriangle size={24} color={theme.palette.warning.main} />
                        </Box>
                        <Typography variant="body2" color="text.secondary">Aucune allergie connue</Typography>
                        <Button size="small" variant="outlined" color="warning" startIcon={<IconPlus size={13} />}
                          onClick={() => setOpenAllergie(true)} sx={{ fontWeight: 700 }}>
                          Déclarer une allergie
                        </Button>
                      </Stack>
                    ) : (
                      <Stack direction="row" flexWrap="wrap" gap={1}>
                        {allergiesList.map((a) => (
                          <Chip
                            key={a.id}
                            icon={<IconAlertTriangle size={13} />}
                            label={a.nom}
                            color="warning"
                            sx={{ fontWeight: 700 }}
                            onDelete={() => handleSupprimerAllergie(a.id)}
                            deleteIcon={<IconTrash size={13} />}
                          />
                        ))}
                      </Stack>
                    )}
                  </Box>
                </Box>

                {/* Carte Antécédents */}
                <Box
                  sx={{
                    mt: 2.5,
                    borderRadius: 2.5,
                    overflow: 'hidden',
                    boxShadow: theme.shadows[2],
                    bgcolor: 'background.paper',
                    borderLeft: `4px solid ${theme.palette.primary.main}`
                  }}
                >
                  <Stack direction="row" alignItems="center"
                    sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.primary.main, 0.05), borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.12)}` }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <IconClipboardList size={18} color={theme.palette.primary.main} />
                      <Typography variant="subtitle1" fontWeight={800} color="primary.dark">Antécédents médicaux</Typography>
                      {antecedentsList.length > 0 && (
                        <Chip label={antecedentsList.length} size="small" color="primary" sx={{ fontWeight: 900, height: 20, fontSize: 11 }} />
                      )}
                    </Stack>
                  </Stack>
                  <Box sx={{ p: 2.5 }}>
                    {antecedentsList.length === 0 ? (
                      <Typography variant="body2" color="text.secondary" textAlign="center" py={2}>
                        Aucun antécédent enregistré — votre médecin les renseignera après consultation.
                      </Typography>
                    ) : (
                      <Stack spacing={1}>
                        {antecedentsList.map((ant) => (
                          <Stack key={ant.id} direction="row" alignItems="flex-start"
                            sx={{ p: 1.25, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.04), border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}` }}>
                            <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'primary.main', mt: '6px', mr: 1.25, flexShrink: 0 }} />
                            <Typography variant="body2" fontWeight={500}>{ant.description}</Typography>
                          </Stack>
                        ))}
                      </Stack>
                    )}
                  </Box>
                </Box>
              </Box>

              {/* Colonne droite */}
              <Box>
                {!isEditing ? (
                  <Box sx={{ borderRadius: 2.5, overflow: 'hidden', boxShadow: theme.shadows[2], bgcolor: 'background.paper' }}>
                    <Box sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.secondary.main, 0.07), borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="subtitle1" fontWeight={800}>Informations médicales</Typography>
                    </Box>
                    <Stack spacing={0} divider={<Divider />}>
                      {/* Groupe sanguin */}
                      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.5, py: 2 }}>
                        <Typography variant="body2" color="text.secondary" fontWeight={600}>Groupe sanguin</Typography>
                        {dossier.groupe_sanguin
                          ? <Chip label={dossier.groupe_sanguin} color="error" sx={{ fontWeight: 900, fontSize: 14 }} />
                          : <Typography variant="body2" color="text.disabled">Non renseigné</Typography>}
                      </Stack>
                      {/* Maladies chroniques */}
                      <Box sx={{ px: 2.5, py: 2 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>
                          Maladies chroniques
                        </Typography>
                        <Typography variant="body2" fontWeight={600} mt={0.5}>
                          {dossier.maladies_chroniques || <Typography component="span" variant="body2" color="text.disabled">Aucune</Typography>}
                        </Typography>
                      </Box>
                      {/* Traitements en cours */}
                      <Box sx={{ px: 2.5, py: 2 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>
                          Traitements en cours
                        </Typography>
                        <Typography variant="body2" fontWeight={600} mt={0.5}>
                          {dossier.traitements_en_cours || <Typography component="span" variant="body2" color="text.disabled">Aucun</Typography>}
                        </Typography>
                      </Box>
                    </Stack>
                    <Box sx={{ px: 2.5, py: 2, borderTop: `1px solid ${theme.palette.divider}` }}>
                      <Button variant="contained" fullWidth onClick={handleStartEdit} sx={{ borderRadius: 2, fontWeight: 800 }}>
                        ✏️ Modifier mes informations
                      </Button>
                    </Box>
                  </Box>
                ) : (
                  <Box sx={{ borderRadius: 2.5, overflow: 'hidden', boxShadow: theme.shadows[2], bgcolor: 'background.paper' }}>
                    <Box sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.info.main, 0.07), borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="subtitle1" fontWeight={800}>Modifier les informations</Typography>
                    </Box>
                    <Stack spacing={2} sx={{ p: 2.5 }}>
                      <TextField
                        select label="Groupe sanguin"
                        value={editForm.groupe_sanguin}
                        onChange={(e) => setEditForm((p) => ({ ...p, groupe_sanguin: e.target.value }))}
                        fullWidth size="small"
                      >
                        {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((grp) => (
                          <MenuItem key={grp} value={grp}>{grp}</MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        multiline minRows={2} size="small"
                        label="Maladies chroniques"
                        placeholder="Ex: Hypertension, Diabète..."
                        value={editForm.maladies_chroniques}
                        onChange={(e) => setEditForm((p) => ({ ...p, maladies_chroniques: e.target.value }))}
                        fullWidth
                      />
                      <TextField
                        multiline minRows={2} size="small"
                        label="Traitements en cours"
                        placeholder="Ex: Amlodipine 5mg/jour..."
                        value={editForm.traitements_en_cours}
                        onChange={(e) => setEditForm((p) => ({ ...p, traitements_en_cours: e.target.value }))}
                        fullWidth
                      />
                      <Stack direction="row" spacing={1.5}>
                        <Button fullWidth variant="outlined" onClick={() => setIsEditing(false)} disabled={saving}>Annuler</Button>
                        <Button fullWidth variant="contained" onClick={handleSaveEdit} disabled={saving} sx={{ fontWeight: 800 }}>Enregistrer</Button>
                      </Stack>
                    </Stack>
                  </Box>
                )}
              </Box>
            </Box>
          )}

          {/* ── TAB 1 — CONSTANTES ────────────────────────────── */}
          {tab === 1 && (
            <Box>
              {/* Stat cards */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2, mb: 2.5 }}>
                {[
                  {
                    key: 'TEMPERATURE', label: 'Température', icon: '🌡️',
                    accent: theme.palette.error.main,
                    getValue: () => { const c = derniers.TEMPERATURE; return c ? `${c.valeur}°C` : '—'; },
                    getDate: () => { const c = derniers.TEMPERATURE; return c ? formatDateMedical(c.date_mesure) : null; },
                    getStatus: () => { const c = derniers.TEMPERATURE; return c ? getConstanteStatus('TEMPERATURE', c.valeur) : null; }
                  },
                  {
                    key: 'TENSION', label: 'Tension artérielle', icon: '❤️',
                    accent: theme.palette.error.light,
                    getValue: () => tensionLabel,
                    getDate: () => { const c = derniers.TENSION_SYSTOLIQUE || derniers.TENSION_DIASTOLIQUE; return c ? formatDateMedical(c.date_mesure) : null; },
                    getStatus: () => null
                  },
                  {
                    key: 'POIDS', label: 'Poids', icon: '⚖️',
                    accent: theme.palette.info.main,
                    getValue: () => { const c = derniers.POIDS; return c ? `${c.valeur} kg` : '—'; },
                    getDate: () => { const c = derniers.POIDS; return c ? formatDateMedical(c.date_mesure) : null; },
                    getStatus: () => null
                  },
                  {
                    key: 'SATURATION_O2', label: 'SpO2', icon: '🫁',
                    accent: theme.palette.success.main,
                    getValue: () => { const c = derniers.SATURATION_O2; return c ? `${c.valeur}%` : '—'; },
                    getDate: () => { const c = derniers.SATURATION_O2; return c ? formatDateMedical(c.date_mesure) : null; },
                    getStatus: () => { const c = derniers.SATURATION_O2; return c ? getConstanteStatus('SATURATION_O2', c.valeur) : null; }
                  }
                ].map((card) => {
                  const val = card.getValue();
                  const date = card.getDate();
                  const status = card.getStatus();
                  const statusColor = status ? theme.palette[status.color]?.main : null;
                  return (
                    <Box key={card.key} sx={{
                        borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2],
                        borderTop: `3px solid ${card.accent}`, p: 2.5, height: '100%'
                      }}>
                        <Typography variant="subtitle2" color="text.secondary" fontWeight={700} mb={1}>{card.icon} {card.label}</Typography>
                        <Typography variant="h3" fontWeight={900} sx={{ color: statusColor || 'text.primary', lineHeight: 1 }}>{val}</Typography>
                        {status && (
                          <Chip label={status.label} size="small" color={status.color} sx={{ mt: 1, fontWeight: 700, fontSize: 11 }} />
                        )}
                        {date && <Typography variant="caption" color="text.disabled" display="block" mt={0.75}>{date}</Typography>}
                    </Box>
                  );
                })}
              </Box>

              {/* Table + bouton */}
              <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between"
                  sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}` }}>
                  <Typography variant="subtitle1" fontWeight={800}>Historique des mesures</Typography>
                  <Button variant="contained" startIcon={<IconPlus size={16} />} onClick={() => setOpenConstante(true)} sx={{ fontWeight: 800 }}>
                    Ajouter une mesure
                  </Button>
                </Stack>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                        <TableCell sx={{ fontWeight: 800, py: 1.5 }}>Type</TableCell>
                        <TableCell sx={{ fontWeight: 800 }}>Valeur</TableCell>
                        <TableCell sx={{ fontWeight: 800 }}>Unité</TableCell>
                        <TableCell sx={{ fontWeight: 800 }}>Statut</TableCell>
                        <TableCell sx={{ fontWeight: 800 }}>Date</TableCell>
                        <TableCell sx={{ fontWeight: 800 }}>Saisi par</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {constantes.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                            <Typography color="text.secondary">Aucune mesure enregistrée.</Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        constantes.map((c) => {
                          const info = getConstanteDisplay(c.type_constante);
                          const st = getConstanteStatus(c.type_constante, c.valeur);
                          return (
                            <TableRow key={c.id} hover>
                              <TableCell sx={{ fontWeight: 700 }}>{info.icon} {info.label}</TableCell>
                              <TableCell sx={{ fontWeight: 900, fontSize: 15 }}>{c.valeur}</TableCell>
                              <TableCell sx={{ color: 'text.secondary' }}>{c.unite}</TableCell>
                              <TableCell>
                                <Chip label={st.label} size="small" color={st.color} sx={{ fontWeight: 700, fontSize: 11 }} />
                              </TableCell>
                              <TableCell sx={{ color: 'text.secondary', fontSize: 12 }}>{formatDateMedical(c.date_mesure)}</TableCell>
                              <TableCell sx={{ color: 'text.secondary', fontSize: 12 }}>{c.saisi_par || 'Moi-même'}</TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            </Box>
          )}

          {/* ── TAB 2 — PRESCRIPTIONS ─────────────────────────── */}
          {tab === 2 && (
            <Box>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: 'center' }} mb={2.5}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {[
                    { v: 'TOUTES', label: 'Toutes', count: prescriptions.length },
                    { v: 'ACTIVES', label: 'Actives', count: prescriptionsActives.length },
                    { v: 'EXPIREES', label: 'Expirées', count: prescriptions.length - prescriptionsActives.length }
                  ].map(({ v, label, count }) => (
                    <Button key={v} variant={filtrePresc === v ? 'contained' : 'outlined'}
                      onClick={() => setFiltrePresc(v)} sx={{ borderRadius: 2, fontWeight: 800 }}>
                      {label}
                      <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1,
                        bgcolor: filtrePresc === v ? 'rgba(255,255,255,0.25)' : alpha(theme.palette.primary.main, 0.1),
                        fontSize: 11, fontWeight: 900 }}>{count}</Box>
                    </Button>
                  ))}
                </Stack>
                <Button variant="contained" color="secondary" startIcon={<IconDownload size={16} />}
                  onClick={handleDownloadActives} disabled={prescriptionsActives.length === 0}
                  sx={{ borderRadius: 2, fontWeight: 800, whiteSpace: 'nowrap' }}>
                  Ordonnance PDF
                </Button>
              </Stack>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2.5 }}>
                {prescriptionsFiltrees.length === 0 ? (
                  <Box sx={{ gridColumn: '1 / -1', textAlign: 'center', py: 6, bgcolor: 'background.paper', borderRadius: 2.5, boxShadow: theme.shadows[1] }}>
                    <Typography variant="h4" mb={1}>💊</Typography>
                    <Typography color="text.secondary">Aucune prescription dans ce filtre.</Typography>
                  </Box>
                ) : (
                  prescriptionsFiltrees.map((p) => (
                    <Box key={p.id}>
                      <Box sx={{
                        borderRadius: 2.5, overflow: 'hidden', boxShadow: theme.shadows[2], bgcolor: 'background.paper',
                        borderLeft: `4px solid ${p.active ? theme.palette.success.main : theme.palette.grey[400]}`
                      }}>
                        {/* Header carte */}
                        <Stack direction="row" alignItems="center" justifyContent="space-between"
                          sx={{ px: 2.5, py: 1.75, bgcolor: p.active ? alpha(theme.palette.success.main, 0.07) : alpha(theme.palette.grey[500], 0.07), borderBottom: `1px solid ${theme.palette.divider}` }}>
                          <Box>
                            <Typography variant="h5" fontWeight={900}>{p.medicament}</Typography>
                            <Typography variant="caption" color="text.secondary">{p.dosage} · {p.frequence}</Typography>
                          </Box>
                          <Chip
                            label={p.active ? 'Active' : 'Expirée'}
                            size="small"
                            color={p.active ? 'success' : 'default'}
                            sx={{ fontWeight: 800 }}
                          />
                        </Stack>
                        {/* Body carte */}
                        <Box sx={{ px: 2.5, py: 2 }}>
                          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                            <Box>
                              <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase">Instructions</Typography>
                              <Typography variant="body2" mt={0.25}>{p.instructions || '—'}</Typography>
                            </Box>
                            <Box>
                              <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase">Prescrit par</Typography>
                              <Typography variant="body2" fontWeight={700} mt={0.25}>{p.medecin}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                {formatDateMedical(p.date_prescription)}{p.date_fin_traitement ? ` → ${formatDateMedical(p.date_fin_traitement)}` : ''}
                              </Typography>
                            </Box>
                          </Box>
                          {p.renouvellement && (
                            <Chip label="🔄 Renouvellement autorisé" color="success" size="small" sx={{ fontWeight: 700, mt: 1.5 }} />
                          )}
                          <Button fullWidth variant="outlined" startIcon={<IconDownload size={15} />}
                            onClick={() => handleDownloadPrescription(p)}
                            sx={{ mt: 2, borderRadius: 2, fontWeight: 700, fontSize: 12 }}>
                            Télécharger l&apos;ordonnance PDF
                          </Button>
                        </Box>
                      </Box>
                    </Box>
                  ))
                )}
              </Box>
            </Box>
          )}

          {/* ── TAB 4 — DIAGNOSTICS (lecture seule) ───────────── */}
          {tab === 4 && (
            <Box>
              <Box sx={{ mb: 2.5, p: 2, borderRadius: 2, bgcolor: alpha(theme.palette.info.main, 0.07), border: `1px solid ${alpha(theme.palette.info.main, 0.2)}` }}>
                <Typography variant="body2" color="info.dark" fontWeight={600}>
                  🔬 Les diagnostics sont posés par votre médecin à l'issue de vos consultations. Ils sont en lecture seule.
                </Typography>
              </Box>

              {loadingDiags ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                  <CircularProgress />
                </Box>
              ) : diagnostics.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 8, bgcolor: 'background.paper', borderRadius: 2.5, boxShadow: theme.shadows[1] }}>
                  <Typography variant="h3" mb={1}>🔬</Typography>
                  <Typography variant="subtitle1" fontWeight={700} mb={0.5}>Aucun diagnostic enregistré</Typography>
                  <Typography color="text.secondary" variant="body2">
                    Vos diagnostics apparaîtront ici après une consultation terminée.
                  </Typography>
                </Box>
              ) : (
                <Stack spacing={2}>
                  {diagnostics.map((d) => {
                    const color = MALADIE_COLORS[d.maladie] || '#546e7a';
                    const label = d.maladie_label || MALADIES_LABELS[d.maladie] || d.maladie;
                    return (
                      <Box
                        key={d.id}
                        sx={{
                          borderRadius: 2.5,
                          overflow: 'hidden',
                          boxShadow: theme.shadows[2],
                          bgcolor: 'background.paper',
                          borderLeft: `5px solid ${color}`
                        }}
                      >
                        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between"
                          sx={{ px: 2.5, py: 1.75, bgcolor: alpha(color, 0.06), borderBottom: `1px solid ${alpha(color, 0.15)}` }}>
                          <Stack direction="row" spacing={1.5} alignItems="center">
                            <Chip
                              label={label}
                              size="small"
                              sx={{ bgcolor: color, color: '#fff', fontWeight: 800, fontSize: 12 }}
                            />
                            {d.professionnel_nom && (
                              <Typography variant="body2" color="text.secondary" fontWeight={600}>
                                Dr. {d.professionnel_nom}
                              </Typography>
                            )}
                          </Stack>
                          <Typography variant="caption" color="text.disabled" sx={{ mt: { xs: 0.5, sm: 0 } }}>
                            {d.date_diagnostic ? new Date(d.date_diagnostic).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }) : ''}
                          </Typography>
                        </Stack>
                        {d.note ? (
                          <Box sx={{ px: 2.5, py: 2 }}>
                            <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>
                              Note du médecin
                            </Typography>
                            <Typography variant="body2" mt={0.5} sx={{ whiteSpace: 'pre-wrap' }}>{d.note}</Typography>
                          </Box>
                        ) : (
                          <Box sx={{ px: 2.5, py: 1.5 }}>
                            <Typography variant="body2" color="text.disabled" fontStyle="italic">Aucune note.</Typography>
                          </Box>
                        )}
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </Box>
          )}

          {/* ── TAB 3 — ÉTAT DE SANTÉ ─────────────────────────── */}
          {tab === 3 && (
            <Box>
              <Stack direction="row" justifyContent="flex-end" mb={2.5}>
                <Button variant="contained" onClick={handleOpenEtatDialog}
                  disabled={prescriptionsActives.length === 0} sx={{ borderRadius: 2, fontWeight: 900 }}>
                  ➕ Déclarer mon état de santé
                </Button>
              </Stack>

              {prescriptionsActives.length === 0 && (
                <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }}>
                  Aucune prescription active — déclarez votre état uniquement pour un traitement en cours.
                </Alert>
              )}

              {etatsGroupes.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 8, bgcolor: 'background.paper', borderRadius: 2.5, boxShadow: theme.shadows[1] }}>
                  <Typography variant="h3" mb={1}>💬</Typography>
                  <Typography variant="subtitle1" fontWeight={700} mb={0.5}>Aucune déclaration</Typography>
                  <Typography color="text.secondary" variant="body2">Sélectionnez un traitement actif pour déclarer comment vous vous sentez.</Typography>
                </Box>
              ) : (
                <Stack spacing={2.5}>
                  {etatsGroupes.map((g) => (
                    <Box key={g.prescriptionId} sx={{ borderRadius: 2.5, overflow: 'hidden', boxShadow: theme.shadows[2], bgcolor: 'background.paper', borderLeft: `4px solid ${theme.palette.primary.main}` }}>
                      <Box sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.primary.main, 0.06), borderBottom: `1px solid ${theme.palette.divider}` }}>
                        <Typography variant="subtitle1" fontWeight={900}>
                          💊 {g.medicament}{g.dosage ? ` — ${g.dosage}` : ''}
                        </Typography>
                        {g.medecin && <Typography variant="caption" color="text.secondary">Dr. {g.medecin}</Typography>}
                      </Box>
                      <Stack spacing={0} divider={<Divider />}>
                        {g.declarations.map((e) => (
                          <Stack key={e.id} direction="row" alignItems="flex-start" spacing={2} sx={{ px: 2.5, py: 1.75 }}>
                            <Typography variant="h4" sx={{ lineHeight: 1.2, mt: 0.25 }}>{e.emoji}</Typography>
                            <Box sx={{ flex: 1 }}>
                              <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
                                <Typography variant="body2" fontWeight={900}>{labelEtatSante(e.etat)}</Typography>
                                <Typography variant="caption" color="text.disabled">{formatDateMedical(e.date_declaration)}</Typography>
                              </Stack>
                              {e.commentaire && (
                                <Typography variant="body2" color="text.secondary" fontStyle="italic" mt={0.5}>{e.commentaire}</Typography>
                              )}
                            </Box>
                          </Stack>
                        ))}
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              )}
            </Box>
          )}
        </>
      )}

      {/* DIALOG AJOUT CONSTANTE */}
      <Dialog open={openConstante} onClose={() => !saving && setOpenConstante(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 900 }}>Ajouter une mesure</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              select
              label="Type de mesure *"
              value={formConstante.type_constante}
              onChange={(e) => setFormConstante((p) => ({ ...p, type_constante: e.target.value }))}
              fullWidth
            >
              {TYPES_CONSTANTES.map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {CONSTANTE_DISPLAY[t.id]?.icon || ''} {t.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Valeur *"
              type="number"
              value={formConstante.valeur}
              onChange={(e) => setFormConstante((p) => ({ ...p, valeur: e.target.value }))}
              fullWidth
            />
            <TextField
              label="Unité"
              value={getUniteConstante(formConstante.type_constante)}
              fullWidth
              disabled
            />
            <TextField
              label="Note / Contexte"
              placeholder="Ex: Mesuré après effort, à jeun..."
              value={formConstante.note}
              onChange={(e) => setFormConstante((p) => ({ ...p, note: e.target.value }))}
              fullWidth
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenConstante(false)} disabled={saving}>
            Annuler
          </Button>
          <Button variant="contained" onClick={handleAddConstante} disabled={saving} sx={{ fontWeight: 900 }}>
            Enregistrer la mesure
          </Button>
        </DialogActions>
      </Dialog>

      {/* DIALOG ÉTAT DE SANTÉ — 2 étapes */}
      <Dialog open={openEtat} onClose={() => !saving && resetEtatDialog()} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 900 }}>
          {etatStep === 0 ? 'Étape 1 — Choisir le traitement' : 'Étape 2 — Déclarer votre état'}
        </DialogTitle>
        <DialogContent dividers>
          {etatStep === 0 ? (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Sélectionnez la prescription active pour laquelle vous souhaitez déclarer votre ressenti.
              </Typography>
              <Stack spacing={1.5}>
                {prescriptionsActives.map((p) => {
                  const selected = selectedPrescEtat?.id === p.id;
                  return (
                    <Paper
                      key={p.id}
                      elevation={0}
                      onClick={() => {
                        setSelectedPrescEtat(p);
                        setEtatStep(1);
                      }}
                      sx={{
                        p: 2,
                        borderRadius: 2,
                        cursor: 'pointer',
                        border: '2px solid',
                        borderColor: selected ? theme.palette.primary.main : theme.palette.divider,
                        bgcolor: selected ? alpha(theme.palette.primary.main, 0.06) : 'transparent',
                        '&:hover': { borderColor: theme.palette.primary.main }
                      }}
                    >
                      <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>
                        {p.medicament} — {p.dosage}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Dr. {p.medecin}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        Début : <strong>{formatDateMedical(p.date_prescription)}</strong>
                      </Typography>
                    </Paper>
                  );
                })}
              </Stack>
            </>
          ) : (
            <>
              <Typography variant="h6" sx={{ fontWeight: 900, mb: 2 }}>
                Comment vous sentez-vous avec {selectedPrescEtat?.medicament} ?
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                {[
                  { id: 'tres_bien', label: 'Très bien', emoji: '😊', color: theme.palette.success.main },
                  { id: 'bien', label: 'Bien', emoji: '🙂', color: alpha(theme.palette.success.main, 0.85) },
                  { id: 'moyen', label: 'Moyen', emoji: '😐', color: theme.palette.warning.main },
                  { id: 'pas_bien', label: 'Pas bien', emoji: '😔', color: theme.palette.warning.dark },
                  { id: 'tres_mal', label: 'Très mal', emoji: '😰', color: theme.palette.error.main }
                ].map((o) => {
                  const selected = etatForm.etat === o.id;
                  return (
                    <Paper key={o.id} elevation={0}
                      onClick={() => setEtatForm((prev) => ({ ...prev, etat: o.id }))}
                      sx={{
                        p: 2, borderRadius: 2, cursor: 'pointer', textAlign: 'center', border: '2px solid',
                        borderColor: selected ? o.color : theme.palette.divider,
                        bgcolor: selected ? alpha(o.color, 0.1) : 'transparent'
                      }}
                    >
                      <Typography variant="h4">{o.emoji}</Typography>
                      <Typography sx={{ fontWeight: 900, mt: 0.5 }}>{o.label}</Typography>
                    </Paper>
                  );
                })}
              </Box>
              <TextField
                sx={{ mt: 2 }}
                fullWidth
                multiline
                minRows={3}
                label="Décrivez vos symptômes"
                placeholder="Fièvre, maux de tête, fatigue, effets secondaires..."
                value={etatForm.commentaire}
                onChange={(e) => setEtatForm((prev) => ({ ...prev, commentaire: e.target.value }))}
              />
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          {etatStep === 1 ? (
            <Button onClick={() => setEtatStep(0)} disabled={saving}>
              Retour
            </Button>
          ) : (
            <Button onClick={resetEtatDialog} disabled={saving}>
              Annuler
            </Button>
          )}
          {etatStep === 1 && (
            <Button variant="contained" onClick={handleAddEtat} disabled={saving} sx={{ fontWeight: 900 }}>
              Enregistrer
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Dialog allergie */}
      <Dialog open={openAllergie} onClose={() => !saving && setOpenAllergie(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 900 }}>Ajouter une allergie</DialogTitle>
        <DialogContent dividers>
          <TextField
            autoFocus
            label="Nom de l'allergie *"
            placeholder="Ex: Pénicilline, Arachides, Latex..."
            value={newAllergie}
            onChange={(e) => setNewAllergie(e.target.value)}
            fullWidth
            onKeyDown={(e) => e.key === 'Enter' && handleAjouterAllergie()}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => { setOpenAllergie(false); setNewAllergie(''); }} disabled={saving}>Annuler</Button>
          <Button variant="contained" color="warning" onClick={handleAjouterAllergie} disabled={saving || !newAllergie.trim()} sx={{ fontWeight: 900 }}>
            Ajouter
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
