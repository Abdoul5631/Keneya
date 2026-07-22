import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Radio,
  RadioGroup,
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
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconPlus,
  IconTrash
} from '@tabler/icons-react';
import {
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
  ReferenceLine,
  Legend
} from 'recharts';

import MainCard from 'components/cards/MainCard';
import {
  dossierPatient,
  historiqueConstantes,
  ajouterConstante,
  ajouterPrescription,
  etatsSantePatient,
  ajouterAllergie,
  supprimerAllergie,
  ajouterAntecedent,
  supprimerAntecedent
} from 'api/medical';
import { getDiagnosticsRdv, ajouterDiagnostic, supprimerDiagnostic } from 'api/statistiques';
import { normalizeList } from 'utils/authRoutes';
import { mapRdvForDisplay } from 'utils/rdvDisplay';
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

const MALADIES_OPTIONS = [
  { value: 'PALUDISME',    label: 'Paludisme' },
  { value: 'IRA',          label: 'Infections Respiratoires Aiguës' },
  { value: 'DIARRHEE',     label: 'Diarrhées' },
  { value: 'HYPERTENSION', label: 'Hypertension artérielle' },
  { value: 'DIABETE',      label: 'Diabète' },
  { value: 'ANEMIE',       label: 'Anémie' },
  { value: 'MALNUTRITION', label: 'Malnutrition' },
  { value: 'TUBERCULOSE',  label: 'Tuberculose' },
  { value: 'CHOLERA',      label: 'Choléra' },
  { value: 'MENINGITE',    label: 'Méningite' },
  { value: 'IST',          label: 'IST' },
  { value: 'AUTRES',       label: 'Autres' },
];

const MALADIE_COLORS = {
  PALUDISME: '#e53935', IRA: '#fb8c00', DIARRHEE: '#43a047',
  HYPERTENSION: '#1976d2', DIABETE: '#8e24aa', ANEMIE: '#f4511e',
  MALNUTRITION: '#6d4c41', TUBERCULOSE: '#3949ab', CHOLERA: '#00897b',
  MENINGITE: '#00acc1', IST: '#7cb342', AUTRES: '#546e7a',
};

function buildChartData(constantes, type) {
  return constantes
    .filter((c) => c.type_constante === type)
    .slice()
    .reverse()
    .map((c) => ({
      date: new Date(c.date_mesure).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
      valeur: parseFloat(c.valeur)
    }));
}

function buildTensionData(constantes) {
  const sys = {};
  const dia = {};
  constantes.filter((c) => c.type_constante === 'TENSION_SYSTOLIQUE').forEach((c) => {
    const d = new Date(c.date_mesure).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
    sys[d] = parseFloat(c.valeur);
  });
  constantes.filter((c) => c.type_constante === 'TENSION_DIASTOLIQUE').forEach((c) => {
    const d = new Date(c.date_mesure).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
    dia[d] = parseFloat(c.valeur);
  });
  const dates = Array.from(new Set([...Object.keys(sys), ...Object.keys(dia)])).sort();
  return dates.map((d) => ({ date: d, sys: sys[d], dia: dia[d] }));
}

function ageFromDate(dateStr) {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
    return age;
  } catch {
    return null;
  }
}

export default function DossierPatient() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { id } = useParams();
  const patientId = Number(id);

  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [contexte, setContexte] = useState(null);
  const [dossier, setDossier] = useState(null);
  const [constantes, setConstantes] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [etatsSante, setEtatsSante] = useState([]);

  const [openConstante, setOpenConstante] = useState(false);
  const [formConstante, setFormConstante] = useState({ type_constante: 'TEMPERATURE', valeur: '', note: '' });
  const [saving, setSaving] = useState(false);

  const [openPrescription, setOpenPrescription] = useState(false);
  const [formPrescription, setFormPrescription] = useState({
    medicament: '',
    dosage: '',
    frequence: '',
    instructions_prise: '',
    date_prescription: new Date().toISOString().slice(0, 10),
    date_fin_traitement: '',
    renouvellement: false
  });

  const [openAllergie, setOpenAllergie] = useState(false);
  const [newAllergie, setNewAllergie] = useState('');
  const [openAntecedent, setOpenAntecedent] = useState(false);
  const [newAntecedent, setNewAntecedent] = useState('');

  const [allPatientRdvs, setAllPatientRdvs] = useState([]);
  const [diagnostics, setDiagnostics] = useState([]);
  const [loadingDiags, setLoadingDiags] = useState(false);
  const [openDiagnostic, setOpenDiagnostic] = useState(false);
  const [formDiagnostic, setFormDiagnostic] = useState({ rdv_id: '', maladie: '', note: '' });

  const charger = async () => {
    setLoading(true);
    setError('');
    try {
      const [dossierRes, constRes, rdvRes, etatsRes] = await Promise.all([
        dossierPatient(patientId),
        historiqueConstantes(patientId),
        mesRendezVous(),
        etatsSantePatient(patientId).catch(() => ({ data: [] }))
      ]);
      setDossier(dossierRes.data);
      setConstantes(constRes.data || []);
      setPrescriptions(dossierRes.data?.prescriptions || []);
      setEtatsSante(etatsRes.data || []);
      const rdvs = normalizeList(rdvRes.data).map(mapRdvForDisplay);
      const byPatient = rdvs.filter((r) => r.patient === patientId || r.patient_id === patientId);
      const sorted = [...byPatient].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      setAllPatientRdvs(sorted);
      setContexte({
        dernier_rdv: sorted[0] || null,
        historique_rdvs: sorted.slice(0, 5),
        dernier_rdv_id: sorted[0]?.id || null
      });
    } catch (err) {
      setError(extractMedicalError(err));
      setContexte(null);
      setDossier(null);
      setConstantes([]);
      setPrescriptions([]);
      setEtatsSante([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!Number.isFinite(patientId)) {
      setError('Patient invalide.');
      return;
    }
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  const patient = useMemo(() => {
    if (!dossier) return null;
    return {
      id: dossier.patient,
      nom_complet: dossier.patient_nom,
      date_naissance: dossier.patient_date_naissance,
      sexe: dossier.patient_sexe,
      ville: dossier.patient_ville,
      secteur: dossier.patient_secteur,
      telephone: dossier.patient_telephone,
      contact_urgence: dossier.patient_contact_urgence,
      tel_urgence: dossier.patient_tel_urgence
    };
  }, [dossier]);
  const initials = useMemo(() => {
    const name = patient?.nom_complet || '';
    const letters = (name.match(/\b\w/g) || []).slice(0, 2).join('').toUpperCase();
    return letters || 'P';
  }, [patient?.nom_complet]);

  const age = useMemo(() => ageFromDate(patient?.date_naissance), [patient?.date_naissance]);

  const etatsGroupes = useMemo(
    () => groupEtatsParPrescription(etatsSante),
    [etatsSante]
  );

  const tensionData = useMemo(() => buildTensionData(constantes), [constantes]);
  const poidsData = useMemo(() => buildChartData(constantes, 'POIDS'), [constantes]);
  const glycemieData = useMemo(() => buildChartData(constantes, 'GLYCEMIE'), [constantes]);
  const temperatureData = useMemo(() => buildChartData(constantes, 'TEMPERATURE'), [constantes]);

  const allergiesList = dossier?.allergies_list || [];
  const antecedentsList = dossier?.antecedents_list || [];

  const handleAjouterAllergie = async () => {
    if (!newAllergie.trim()) return;
    setSaving(true);
    try {
      const res = await ajouterAllergie(patientId, { nom: newAllergie.trim() });
      setDossier((d) => ({ ...d, allergies_list: res.data }));
      setNewAllergie('');
      setOpenAllergie(false);
    } catch (err) {
      setError('Erreur lors de l\'ajout de l\'allergie.');
    } finally {
      setSaving(false);
    }
  };

  const handleSupprimerAllergie = async (id) => {
    try {
      const res = await supprimerAllergie(patientId, id);
      setDossier((d) => ({ ...d, allergies_list: res.data }));
    } catch {
      setError('Erreur lors de la suppression.');
    }
  };

  const handleAjouterAntecedent = async () => {
    if (!newAntecedent.trim()) return;
    setSaving(true);
    try {
      const res = await ajouterAntecedent(patientId, { description: newAntecedent.trim() });
      setDossier((d) => ({ ...d, antecedents_list: res.data }));
      setNewAntecedent('');
      setOpenAntecedent(false);
    } catch {
      setError('Erreur lors de l\'ajout de l\'antécédent.');
    } finally {
      setSaving(false);
    }
  };

  const handleSupprimerAntecedent = async (id) => {
    try {
      const res = await supprimerAntecedent(patientId, id);
      setDossier((d) => ({ ...d, antecedents_list: res.data }));
    } catch {
      setError('Erreur lors de la suppression.');
    }
  };

  const chargerDiagnostics = useCallback(async (rdvsList) => {
    const termines = (rdvsList || []).filter(r => r.statut === 'TERMINE');
    if (!termines.length) { setDiagnostics([]); return; }
    setLoadingDiags(true);
    try {
      const results = await Promise.all(
        termines.map(r => getDiagnosticsRdv(r.id).catch(() => ({ data: [] })))
      );
      const all = results.flatMap((res, i) =>
        normalizeList(res.data).map(d => ({ ...d, rdv_date: termines[i].date }))
      );
      setDiagnostics(all.sort((a, b) => new Date(b.date_diagnostic) - new Date(a.date_diagnostic)));
    } finally {
      setLoadingDiags(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 4 && allPatientRdvs.length > 0) chargerDiagnostics(allPatientRdvs);
  }, [tab, allPatientRdvs, chargerDiagnostics]);

  const handleSubmitDiagnostic = async () => {
    if (!formDiagnostic.rdv_id || !formDiagnostic.maladie) return;
    setSaving(true);
    setError('');
    try {
      await ajouterDiagnostic(formDiagnostic.rdv_id, { maladie: formDiagnostic.maladie, note: formDiagnostic.note || '' });
      setOpenDiagnostic(false);
      setFormDiagnostic({ rdv_id: '', maladie: '', note: '' });
      await chargerDiagnostics(allPatientRdvs);
    } catch (err) {
      setError(err.response?.data?.erreur || "Impossible d'enregistrer le diagnostic.");
    } finally {
      setSaving(false);
    }
  };

  const handleSupprimerDiagnostic = async (diagId) => {
    try {
      await supprimerDiagnostic(diagId);
      setDiagnostics(prev => prev.filter(d => d.id !== diagId));
    } catch {
      setError('Erreur lors de la suppression du diagnostic.');
    }
  };

  const dernierRdv = contexte?.dernier_rdv ? mapRdvForDisplay(contexte.dernier_rdv) : null;
  const histRdvs = normalizeList(contexte?.historique_rdvs).map(mapRdvForDisplay);

  const handleSubmitConstante = async () => {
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
      await charger();
    } catch (err) {
      setError(extractMedicalError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitPrescription = async () => {
    setSaving(true);
    setError('');
    try {
      await ajouterPrescription(patientId, {
        medicament: formPrescription.medicament,
        dosage: formPrescription.dosage,
        frequence: formPrescription.frequence,
        instructions_prise: formPrescription.instructions_prise,
        date_prescription: formPrescription.date_prescription,
        date_fin_traitement: formPrescription.date_fin_traitement || null,
        renouvellement: formPrescription.renouvellement,
        rendez_vous: contexte?.dernier_rdv_id || undefined
      });
      setOpenPrescription(false);
      setFormPrescription({
        medicament: '',
        dosage: '',
        frequence: '',
        instructions_prise: '',
        date_prescription: new Date().toISOString().slice(0, 10),
        date_fin_traitement: '',
        renouvellement: false
      });
      await charger();
    } catch (err) {
      setError(extractMedicalError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ pb: 4 }}>
      {/* ── Bannière patient ── */}
      <Box sx={{
        borderRadius: 3,
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        p: { xs: 2, sm: 3 },
        mb: 2.5,
        display: 'flex',
        alignItems: 'center',
        gap: { xs: 2, sm: 3 },
        flexWrap: 'wrap',
        boxShadow: `0 4px 24px ${alpha(theme.palette.primary.main, 0.35)}`
      }}>
        <Avatar sx={{ width: 72, height: 72, bgcolor: 'rgba(255,255,255,0.18)', color: 'white', fontWeight: 900, fontSize: 26, flexShrink: 0 }}>
          {initials}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h4" sx={{ color: 'white', fontWeight: 900, mb: 0.5 }}>
            {patient?.nom_complet || 'Dossier patient'}
          </Typography>
          <Stack direction="row" spacing={2} flexWrap="wrap" rowGap={0.5}>
            {patient?.date_naissance && (
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)' }}>
                🎂 {formatDateMedical(patient.date_naissance)}{age != null ? ` · ${age} ans` : ''}
              </Typography>
            )}
            {patient?.sexe && (
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)' }}>👤 {patient.sexe}</Typography>
            )}
            {patient?.telephone && (
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)' }}>📞 {patient.telephone}</Typography>
            )}
            {(patient?.ville || patient?.secteur) && (
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)' }}>
                📍 {[patient.secteur, patient.ville].filter(Boolean).join(', ')}
              </Typography>
            )}
          </Stack>
        </Box>
        <Stack direction="row" spacing={1.5} alignItems="center" flexShrink={0}>
          {dossier?.groupe_sanguin && (
            <Box sx={{ textAlign: 'center', bgcolor: 'rgba(255,255,255,0.15)', borderRadius: 2, px: 2, py: 1.25, border: '1px solid rgba(255,255,255,0.25)' }}>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', display: 'block', fontSize: 10, letterSpacing: 1 }}>GROUPE</Typography>
              <Typography variant="h4" sx={{ color: 'white', fontWeight: 900, lineHeight: 1.2 }}>{dossier.groupe_sanguin}</Typography>
            </Box>
          )}
          <Button startIcon={<IconArrowLeft size={16} />} onClick={() => navigate('/medecin/patients')}
            sx={{ bgcolor: 'rgba(255,255,255,0.15)', color: 'white', fontWeight: 700, borderRadius: 2, border: '1px solid rgba(255,255,255,0.25)', '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' } }}>
            Mes patients
          </Button>
        </Stack>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <MainCard contentSX={{ p: 0 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.5, pt: 1.5, pb: 0 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Avatar sx={{ width: 28, height: 28, bgcolor: alpha(theme.palette.primary.main, 0.12), color: 'primary.main', fontWeight: 900, fontSize: 12 }}>
                  {initials}
                </Avatar>
                <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
                  {patient?.nom_complet || 'Dossier patient'}
                </Typography>
              </Stack>
            </Stack>
            <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
              <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
                <Tab label="📋 Dossier" />
                <Tab label="📊 Constantes" />
                <Tab label="💊 Prescriptions" />
                <Tab label="📈 Suivi" />
                <Tab label="🔬 Diagnostics" />
              </Tabs>
            </Box>
          </MainCard>

          {/* TAB 0 — DOSSIER */}
          {tab === 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5, mt: 0.5 }}>

              {/* ── Colonne gauche ── */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>

                {/* Allergies */}
                <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden', borderLeft: `4px solid ${theme.palette.warning.main}` }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center"
                    sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.warning.main, 0.07), borderBottom: `1px solid ${alpha(theme.palette.warning.main, 0.12)}` }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography sx={{ fontSize: 16 }}>⚠️</Typography>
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
                      <Stack alignItems="center" spacing={1} py={1}>
                        <IconAlertTriangle size={26} color={theme.palette.warning.main} />
                        <Typography variant="body2" color="text.secondary">Aucune allergie connue</Typography>
                      </Stack>
                    ) : (
                      <Stack direction="row" flexWrap="wrap" gap={1}>
                        {allergiesList.map((a) => (
                          <Chip key={a.id} label={a.nom} color="warning" size="small"
                            icon={<IconAlertTriangle size={13} />} sx={{ fontWeight: 700 }}
                            onDelete={() => handleSupprimerAllergie(a.id)} deleteIcon={<IconTrash size={13} />} />
                        ))}
                      </Stack>
                    )}
                  </Box>
                </Box>

                {/* Infos médicales */}
                <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden', borderLeft: `4px solid ${theme.palette.info.main}` }}>
                  <Box sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.info.main, 0.06), borderBottom: `1px solid ${alpha(theme.palette.info.main, 0.12)}` }}>
                    <Typography variant="subtitle1" fontWeight={800} color="info.dark">🏥 Infos médicales</Typography>
                  </Box>
                  <Stack divider={<Divider />} sx={{ px: 2.5 }}>
                    <Box sx={{ py: 1.5 }}>
                      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Maladies chroniques</Typography>
                      <Typography variant="body2" mt={0.5}>{dossier?.maladies_chroniques || <em style={{ color: '#aaa' }}>Non renseigné</em>}</Typography>
                    </Box>
                    <Box sx={{ py: 1.5 }}>
                      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Traitements en cours</Typography>
                      <Typography variant="body2" mt={0.5}>{dossier?.traitements_en_cours || <em style={{ color: '#aaa' }}>Non renseigné</em>}</Typography>
                    </Box>
                  </Stack>
                </Box>

                {/* Contact urgence */}
                <Box sx={{ borderRadius: 2.5, bgcolor: alpha(theme.palette.error.main, 0.04), boxShadow: theme.shadows[1], border: `1px solid ${alpha(theme.palette.error.main, 0.2)}`, p: 2 }}>
                  <Typography variant="caption" color="error.main" fontWeight={900} sx={{ letterSpacing: 1 }}>🆘 CONTACT D'URGENCE</Typography>
                  <Typography variant="body2" mt={0.75} fontWeight={700}>{patient?.contact_urgence || <em style={{ color: '#aaa' }}>Non renseigné</em>}</Typography>
                  {patient?.tel_urgence && <Typography variant="body2" color="text.secondary">{patient.tel_urgence}</Typography>}
                </Box>

                {/* Antécédents — flex:1 pour remplir l'espace restant */}
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden', borderLeft: `4px solid ${theme.palette.primary.main}` }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center"
                    sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.primary.main, 0.06), borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.12)}` }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography sx={{ fontSize: 16 }}>📋</Typography>
                      <Typography variant="subtitle1" fontWeight={800} color="primary.dark">Antécédents médicaux</Typography>
                      {antecedentsList.length > 0 && (
                        <Chip label={antecedentsList.length} size="small" color="primary" sx={{ fontWeight: 900, height: 20, fontSize: 11 }} />
                      )}
                    </Stack>
                    <Button size="small" variant="contained" startIcon={<IconPlus size={13} />}
                      onClick={() => setOpenAntecedent(true)} sx={{ fontWeight: 700, fontSize: 12, py: 0.4 }}>
                      Ajouter
                    </Button>
                  </Stack>
                  <Box sx={{ p: 2.5, flex: 1 }}>
                    {antecedentsList.length === 0 ? (
                      <Typography variant="body2" color="text.secondary" textAlign="center" py={2}>
                        Aucun antécédent enregistré
                      </Typography>
                    ) : (
                      <Stack spacing={0.75}>
                        {antecedentsList.map((ant) => (
                          <Stack key={ant.id} direction="row" alignItems="flex-start" justifyContent="space-between"
                            sx={{ p: 1.25, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.04), border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}` }}>
                            <Stack direction="row" spacing={1.25} alignItems="flex-start">
                              <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'primary.main', mt: '6px', flexShrink: 0 }} />
                              <Typography variant="body2" fontWeight={500}>{ant.description}</Typography>
                            </Stack>
                            <Tooltip title="Supprimer">
                              <IconButton size="small" color="error" onClick={() => handleSupprimerAntecedent(ant.id)} sx={{ ml: 1 }}>
                                <IconTrash size={14} />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        ))}
                      </Stack>
                    )}
                  </Box>
                </Box>
              </Box>

              {/* ── Colonne droite ── */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>

                {/* Dernière consultation */}
                <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden', borderLeft: `4px solid ${theme.palette.success.main}` }}>
                  <Box sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.success.main, 0.07), borderBottom: `1px solid ${alpha(theme.palette.success.main, 0.12)}` }}>
                    <Typography variant="subtitle1" fontWeight={800} color="success.dark">🩺 Dernière consultation</Typography>
                  </Box>
                  <Box sx={{ p: 2.5 }}>
                    {dernierRdv ? (
                      <Stack spacing={0} divider={<Divider />}>
                        {[
                          { label: 'Date', value: formatDateMedical(dernierRdv.date) },
                          { label: 'Motif', value: dernierRdv.motif || '—' },
                        ].map(({ label, value }) => (
                          <Stack key={label} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1.25 }}>
                            <Typography variant="body2" color="text.secondary" fontWeight={600}>{label}</Typography>
                            <Typography variant="body2" fontWeight={800} sx={{ textAlign: 'right', maxWidth: '60%' }}>{value}</Typography>
                          </Stack>
                        ))}
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1.25 }}>
                          <Typography variant="body2" color="text.secondary" fontWeight={600}>Type</Typography>
                          <Chip label={dernierRdv.type} size="small" color="info" sx={{ fontWeight: 700, fontSize: 11 }} />
                        </Stack>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1.25 }}>
                          <Typography variant="body2" color="text.secondary" fontWeight={600}>Statut</Typography>
                          <Chip label={dernierRdv.statut} size="small"
                            color={dernierRdv.statut === 'TERMINE' ? 'success' : dernierRdv.statut === 'CONFIRME' ? 'primary' : 'default'}
                            sx={{ fontWeight: 700, fontSize: 11 }} />
                        </Stack>
                      </Stack>
                    ) : (
                      <Typography color="text.secondary" textAlign="center" py={2}>Aucune consultation enregistrée</Typography>
                    )}
                  </Box>
                </Box>

                {/* Infos personnelles */}
                <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
                  <Box sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.secondary.main, 0.05), borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="subtitle1" fontWeight={800}>👤 Informations personnelles</Typography>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, px: 2.5, py: 2 }}>
                    {[
                      { label: 'Date naissance', value: patient?.date_naissance ? formatDateMedical(patient.date_naissance) : '—' },
                      { label: 'Âge', value: age != null ? `${age} ans` : '—' },
                      { label: 'Sexe', value: patient?.sexe || '—' },
                      { label: 'Téléphone', value: patient?.telephone || '—' },
                      { label: 'Ville', value: patient?.ville || '—' },
                      { label: 'Secteur', value: patient?.secteur || '—' },
                    ].map(({ label, value }) => (
                      <Box key={label}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 10, display: 'block' }}>{label}</Typography>
                        <Typography variant="body2" fontWeight={700} mt={0.25}>{value}</Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>

                {/* Historique consultations — flex:1 pour remplir */}
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
                  <Box sx={{ px: 2.5, py: 1.75, bgcolor: alpha(theme.palette.primary.main, 0.04), borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="subtitle1" fontWeight={800}>📅 Historique des consultations</Typography>
                  </Box>
                  {histRdvs.length === 0 ? (
                    <Typography color="text.secondary" textAlign="center" py={3} variant="body2">Aucun historique</Typography>
                  ) : (
                    <Stack divider={<Divider />} sx={{ flex: 1 }}>
                      {histRdvs.slice(0, 5).map((r, i) => (
                        <Stack key={r.id || i} direction="row" justifyContent="space-between" alignItems="center"
                          sx={{ px: 2.5, py: 1.5, transition: 'background 0.15s', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.03) } }}>
                          <Box>
                            <Typography variant="body2" fontWeight={800}>{formatDateMedical(r.date)}</Typography>
                            <Typography variant="caption" color="text.secondary">{r.motif || '—'}</Typography>
                          </Box>
                          <Chip label={r.statut} size="small" variant="outlined"
                            color={r.statut === 'TERMINE' ? 'success' : r.statut === 'CONFIRME' ? 'primary' : 'default'}
                            sx={{ fontWeight: 700, fontSize: 10 }} />
                        </Stack>
                      ))}
                    </Stack>
                  )}
                </Box>
              </Box>
            </Box>
          )}

          {/* TAB 2 */}
          {tab === 1 && (
            <Box sx={{ mt: 2 }}>
              <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}>
                <Button variant="contained" color="success" startIcon={<IconPlus size={18} />} onClick={() => setOpenConstante(true)} sx={{ borderRadius: 2, fontWeight: 900 }}>
                  ➕ Ajouter une mesure
                </Button>
              </Stack>
              <MainCard contentSX={{ p: 0 }}>
                <TableContainer>
                  <Table>
                    <TableHead sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 900 }}>Type</TableCell>
                        <TableCell sx={{ fontWeight: 900 }}>Valeur</TableCell>
                        <TableCell sx={{ fontWeight: 900 }}>Unité</TableCell>
                        <TableCell sx={{ fontWeight: 900 }}>Date</TableCell>
                        <TableCell sx={{ fontWeight: 900 }}>Note</TableCell>
                        <TableCell sx={{ fontWeight: 900 }}>Saisi par</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {constantes.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                            Aucune constante.
                          </TableCell>
                        </TableRow>
                      ) : (
                        constantes.map((c) => (
                          <TableRow key={c.id} hover>
                            <TableCell sx={{ fontWeight: 800 }}>
                              {CONSTANTE_DISPLAY[c.type_constante]?.icon || ''} {TYPES_CONSTANTES.find((t) => t.id === c.type_constante)?.label || c.type_constante}
                            </TableCell>
                            <TableCell sx={{ fontWeight: 900 }}>{c.valeur}</TableCell>
                            <TableCell>{c.unite}</TableCell>
                            <TableCell>{formatDateMedical(c.date_mesure)}</TableCell>
                            <TableCell>{c.note || '—'}</TableCell>
                            <TableCell>{c.saisi_par || 'Dr.'}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </MainCard>
            </Box>
          )}

          {/* TAB 3 — PRESCRIPTIONS */}
          {tab === 2 && (
            <Box sx={{ mt: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
                <Box>
                  <Typography variant="h5" fontWeight={900}>Prescriptions médicales</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {prescriptions.length} prescription{prescriptions.length !== 1 ? 's' : ''} enregistrée{prescriptions.length !== 1 ? 's' : ''}
                  </Typography>
                </Box>
                <Button variant="contained" color="success" startIcon={<IconPlus size={16} />}
                  onClick={() => setOpenPrescription(true)}
                  sx={{ borderRadius: 2.5, fontWeight: 800, px: 2.5, boxShadow: `0 4px 14px ${alpha(theme.palette.success.main, 0.35)}` }}>
                  Nouvelle prescription
                </Button>
              </Stack>

              {prescriptions.length === 0 ? (
                <Box sx={{ borderRadius: 3, border: `2px dashed ${theme.palette.divider}`, py: 8, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: 48, mb: 1 }}>💊</Typography>
                  <Typography variant="h6" color="text.secondary" fontWeight={600} mb={1}>Aucune prescription</Typography>
                  <Button variant="contained" startIcon={<IconPlus size={15} />} onClick={() => setOpenPrescription(true)} sx={{ borderRadius: 2, fontWeight: 800 }}>
                    Ajouter une prescription
                  </Button>
                </Box>
              ) : (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
                  {prescriptions.map((p) => {
                    const today    = new Date();
                    const dateFin  = p.date_fin_traitement ? new Date(p.date_fin_traitement) : null;
                    const isActive = !dateFin || dateFin >= today;
                    const joursRestants = dateFin ? Math.ceil((dateFin - today) / 86400000) : null;
                    const dateDebut = p.date_prescription ? new Date(p.date_prescription) : null;
                    const duree    = dateDebut && dateFin ? dateFin - dateDebut : 0;
                    const ecoule   = dateDebut ? Math.min(Math.max(today - dateDebut, 0), duree) : 0;
                    const progress = duree > 0 ? Math.round((ecoule / duree) * 100) : 0;

                    return (
                      <Box key={p.id} sx={{
                        borderRadius: 3, overflow: 'hidden', bgcolor: 'background.paper',
                        boxShadow: isActive ? `0 4px 20px ${alpha(theme.palette.primary.main, 0.13)}` : theme.shadows[1],
                        border: `1px solid ${isActive ? alpha(theme.palette.primary.main, 0.18) : theme.palette.divider}`,
                        display: 'flex', flexDirection: 'column'
                      }}>

                        {/* Header */}
                        <Box sx={{
                          px: 2.5, py: 2, position: 'relative', overflow: 'hidden',
                          background: isActive
                            ? `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`
                            : 'linear-gradient(135deg, #78909c 0%, #90a4ae 100%)'
                        }}>
                          <Box sx={{ position: 'absolute', top: -18, right: -18, width: 72, height: 72, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.07)' }} />
                          <Box sx={{ position: 'absolute', bottom: -24, right: 24, width: 48, height: 48, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.05)' }} />
                          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                            <Box>
                              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' }}>Médicament</Typography>
                              <Typography variant="h4" fontWeight={900} sx={{ color: '#fff', lineHeight: 1.2, mt: 0.25 }}>{p.medicament}</Typography>
                              {p.dosage && (
                                <Box sx={{ display: 'inline-flex', mt: 1, px: 1.5, py: 0.35, borderRadius: 5, bgcolor: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.28)' }}>
                                  <Typography sx={{ color: '#fff', fontWeight: 900, fontSize: 12 }}>{p.dosage}</Typography>
                                </Box>
                              )}
                            </Box>
                            <Chip label={isActive ? '● Active' : '✕ Expirée'} size="small" sx={{
                              fontWeight: 800, fontSize: 11, flexShrink: 0,
                              bgcolor: 'rgba(255,255,255,0.2)', color: '#fff',
                              border: '1px solid rgba(255,255,255,0.3)'
                            }} />
                          </Stack>
                        </Box>

                        {/* Barre de progression */}
                        {dateDebut && dateFin && (
                          <Box>
                            <Box sx={{ height: 4, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
                              <Box sx={{ height: '100%', width: `${progress}%`, bgcolor: isActive ? theme.palette.primary.main : theme.palette.text.disabled, transition: 'width 0.5s' }} />
                            </Box>
                            <Stack direction="row" justifyContent="space-between" px={2.5} py={0.6}>
                              <Typography variant="caption" color="text.disabled">{formatDateMedical(p.date_prescription)}</Typography>
                              {isActive && joursRestants !== null && (
                                <Typography variant="caption" fontWeight={800} color={joursRestants <= 3 ? 'error.main' : 'primary.main'}>
                                  {joursRestants > 0 ? `${joursRestants}j restants` : "Expire aujourd'hui"}
                                </Typography>
                              )}
                              <Typography variant="caption" color="text.disabled">{formatDateMedical(p.date_fin_traitement)}</Typography>
                            </Stack>
                          </Box>
                        )}

                        {/* Corps */}
                        <Box sx={{ px: 2.5, pt: 1.5, pb: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: 1.25 }}>

                          {/* Fréquence */}
                          <Stack direction="row" alignItems="center" spacing={1.25}
                            sx={{ px: 1.5, py: 1, borderRadius: 2, bgcolor: alpha(theme.palette.info.main, 0.06), border: `1px solid ${alpha(theme.palette.info.main, 0.12)}` }}>
                            <Typography sx={{ fontSize: 15, lineHeight: 1 }}>🕐</Typography>
                            <Box>
                              <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 }}>Fréquence</Typography>
                              <Typography variant="body2" fontWeight={700} color="info.dark">{p.frequence || '—'}</Typography>
                            </Box>
                          </Stack>

                          {/* Instructions */}
                          {p.instructions_prise && (
                            <Stack direction="row" alignItems="flex-start" spacing={1.25}
                              sx={{ px: 1.5, py: 1, borderRadius: 2, bgcolor: alpha(theme.palette.warning.main, 0.05), border: `1px solid ${alpha(theme.palette.warning.main, 0.14)}` }}>
                              <Typography sx={{ fontSize: 15, lineHeight: 1, mt: 0.25 }}>📋</Typography>
                              <Box>
                                <Typography variant="caption" color="warning.dark" fontWeight={700} sx={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 }}>Instructions</Typography>
                                <Typography variant="body2" sx={{ fontStyle: 'italic' }}>{p.instructions_prise}</Typography>
                              </Box>
                            </Stack>
                          )}

                          <Box sx={{ flex: 1 }} />
                          <Divider />

                          {/* Footer */}
                          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Avatar sx={{ width: 26, height: 26, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', fontSize: 11, fontWeight: 900 }}>
                                {(p.medecin || p.professionnel_nom || 'D').charAt(0).toUpperCase()}
                              </Avatar>
                              <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10, display: 'block', lineHeight: 1 }}>Prescrit par</Typography>
                                <Typography variant="body2" fontWeight={700}>Dr. {p.medecin || p.professionnel_nom || '—'}</Typography>
                              </Box>
                            </Stack>
                            {p.renouvellement && (
                              <Chip label="🔄 Renouvellement" color="success" size="small" sx={{ fontWeight: 800 }} />
                            )}
                          </Stack>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </Box>
          )}

          {/* TAB 4 — Suivi */}
          {tab === 3 && (
            <Box sx={{ mt: 2 }}>
              <MainCard
                title="Déclarations d'état de santé"
                subheader="Ressenti du patient par traitement (prescription active au moment de la déclaration)"
                sx={{ mb: 2.5 }}
              >
                {etatsGroupes.length === 0 ? (
                  <Alert severity="info">Aucune déclaration enregistrée par le patient.</Alert>
                ) : (
                  <Stack spacing={3}>
                    {etatsGroupes.map((g) => (
                      <Box key={g.prescriptionId}>
                        <Stack direction="row" alignItems="baseline" spacing={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
                          <Typography variant="h5" sx={{ fontWeight: 900 }}>
                            💊 {g.medicament}
                            {g.dosage ? ` — ${g.dosage}` : ''}
                          </Typography>
                          {g.medecin ? (
                            <Typography variant="body2" color="text.secondary">
                              Dr. {g.medecin}
                            </Typography>
                          ) : null}
                        </Stack>
                        <Box
                          sx={{
                            pl: 2.5,
                            ml: 1,
                            borderLeft: '3px solid',
                            borderColor: 'primary.main'
                          }}
                        >
                          {g.declarations.map((e, idx) => (
                            <Box
                              key={e.id}
                              sx={{
                                position: 'relative',
                                pb: idx < g.declarations.length - 1 ? 2.5 : 0,
                                mb: idx < g.declarations.length - 1 ? 0 : 0
                              }}
                            >
                              <Box
                                sx={{
                                  position: 'absolute',
                                  left: -23,
                                  top: 4,
                                  width: 12,
                                  height: 12,
                                  borderRadius: '50%',
                                  bgcolor: 'primary.main',
                                  border: '2px solid',
                                  borderColor: 'background.paper'
                                }}
                              />
                              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 800 }}>
                                {formatDateMedical(e.date_declaration)}
                              </Typography>
                              <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>
                                {e.emoji} {labelEtatSante(e.etat)}
                              </Typography>
                              {e.commentaire ? (
                                <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
                                  {e.commentaire}
                                </Typography>
                              ) : null}
                            </Box>
                          ))}
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                )}
              </MainCard>

              <MainCard title="Suivi de l'évolution du patient" subheader="Graphiques d'évolution des constantes vitales">
                <Stack spacing={2.5}>
                  <Box>
                    <Typography sx={{ fontWeight: 900, mb: 1 }}>Tension artérielle</Typography>
                    {tensionData.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">Aucune mesure de tension enregistrée.</Typography>
                    ) : (
                      <Box sx={{ height: 260 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={tensionData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis />
                            <ChartTooltip />
                            <Legend />
                            <ReferenceLine y={120} stroke={theme.palette.success.main} strokeDasharray="5 5" />
                            <ReferenceLine y={80} stroke={theme.palette.success.main} strokeDasharray="5 5" />
                            <Line type="monotone" dataKey="sys" name="Systolique" stroke={theme.palette.primary.main} strokeWidth={2} dot={{ r: 4 }} />
                            <Line type="monotone" dataKey="dia" name="Diastolique" stroke={theme.palette.error.main} strokeWidth={2} dot={{ r: 4 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </Box>
                    )}
                  </Box>
                  <Box>
                    <Typography sx={{ fontWeight: 900, mb: 1 }}>Poids (kg)</Typography>
                    {poidsData.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">Aucune mesure de poids enregistrée.</Typography>
                    ) : (
                      <Box sx={{ height: 240 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={poidsData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis />
                            <ChartTooltip />
                            <Line type="monotone" dataKey="valeur" name="Poids (kg)" stroke={theme.palette.success.main} strokeWidth={2} dot={{ r: 4 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </Box>
                    )}
                  </Box>
                  <Box>
                    <Typography sx={{ fontWeight: 900, mb: 1 }}>Glycémie (g/L)</Typography>
                    {glycemieData.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">Aucune mesure de glycémie enregistrée.</Typography>
                    ) : (
                      <Box sx={{ height: 240 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={glycemieData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis />
                            <ChartTooltip />
                            <ReferenceLine y={1.1} stroke={theme.palette.success.main} strokeDasharray="5 5" />
                            <Line type="monotone" dataKey="valeur" name="Glycémie (g/L)" stroke={theme.palette.warning.main} strokeWidth={2} dot={{ r: 4 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </Box>
                    )}
                  </Box>
                  <Box>
                    <Typography sx={{ fontWeight: 900, mb: 1 }}>Température (°C)</Typography>
                    {temperatureData.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">Aucune mesure de température enregistrée.</Typography>
                    ) : (
                      <Box sx={{ height: 240 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={temperatureData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis domain={[35, 42]} />
                            <ChartTooltip />
                            <ReferenceLine y={37.5} stroke={theme.palette.success.main} strokeDasharray="5 5" />
                            <Line type="monotone" dataKey="valeur" name="Temp. (°C)" stroke={theme.palette.error.main} strokeWidth={2} dot={{ r: 4 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </Box>
                    )}
                  </Box>
                </Stack>
              </MainCard>
            </Box>
          )}
          {/* TAB 4 — Diagnostics */}
          {tab === 4 && (
            <Box sx={{ mt: 2 }}>
              <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}>
                <Button variant="contained" startIcon={<IconPlus size={18} />}
                  onClick={() => setOpenDiagnostic(true)} sx={{ borderRadius: 2, fontWeight: 900 }}>
                  Nouveau diagnostic
                </Button>
              </Stack>

              {loadingDiags ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
              ) : diagnostics.length === 0 ? (
                <Alert severity="info">Aucun diagnostic enregistré pour ce patient.</Alert>
              ) : (
                <Stack spacing={1.5}>
                  {diagnostics.map(d => {
                    const color = MALADIE_COLORS[d.maladie] || '#546e7a';
                    return (
                      <Box key={d.id} sx={{
                        borderRadius: 2, bgcolor: 'background.paper', overflow: 'hidden',
                        boxShadow: theme.shadows[1], borderLeft: `5px solid ${color}`
                      }}>
                        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ px: 2.5, py: 2 }}>
                          <Box>
                            <Chip label={d.maladie_label || d.maladie} size="small"
                              sx={{ bgcolor: alpha(color, 0.12), color, fontWeight: 800, mb: 0.75, border: 'none' }} />
                            <Typography variant="body2" color="text.secondary">
                              RDV du {formatDateMedical(d.rdv_date || d.date_diagnostic)}
                              {d.professionnel_nom ? ` · Dr. ${d.professionnel_nom}` : ''}
                            </Typography>
                            <Typography variant="caption" color="text.disabled">
                              Posé le {formatDateMedical(d.date_diagnostic)}
                            </Typography>
                            {d.note && (
                              <Typography variant="body2" sx={{ mt: 0.75, fontStyle: 'italic', color: 'text.secondary' }}>
                                {d.note}
                              </Typography>
                            )}
                          </Box>
                          <Tooltip title="Supprimer ce diagnostic">
                            <IconButton size="small" color="error" onClick={() => handleSupprimerDiagnostic(d.id)}>
                              <IconTrash size={16} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </Box>
          )}
        </>
      )}

      {/* Dialog diagnostic */}
      <Dialog open={openDiagnostic} onClose={() => !saving && setOpenDiagnostic(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 900 }}>Nouveau diagnostic</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              select label="Consultation concernée *"
              value={formDiagnostic.rdv_id}
              onChange={e => setFormDiagnostic(p => ({ ...p, rdv_id: e.target.value }))}
              fullWidth
            >
              {allPatientRdvs.filter(r => r.statut === 'TERMINE').length === 0 ? (
                <MenuItem disabled>Aucune consultation terminée</MenuItem>
              ) : allPatientRdvs.filter(r => r.statut === 'TERMINE').map(r => (
                <MenuItem key={r.id} value={r.id}>
                  {formatDateMedical(r.date)} — {r.motif || 'Sans motif'}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select label="Maladie diagnostiquée *"
              value={formDiagnostic.maladie}
              onChange={e => setFormDiagnostic(p => ({ ...p, maladie: e.target.value }))}
              fullWidth
            >
              {MALADIES_OPTIONS.map(m => (
                <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Note / Observations"
              placeholder="Ex : Traitement initié, état stable, suivi requis..."
              value={formDiagnostic.note}
              onChange={e => setFormDiagnostic(p => ({ ...p, note: e.target.value }))}
              fullWidth multiline minRows={3}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => { setOpenDiagnostic(false); setFormDiagnostic({ rdv_id: '', maladie: '', note: '' }); }} disabled={saving}>
            Annuler
          </Button>
          <Button variant="contained" onClick={handleSubmitDiagnostic}
            disabled={saving || !formDiagnostic.rdv_id || !formDiagnostic.maladie} sx={{ fontWeight: 900 }}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog constante */}
      <Dialog open={openConstante} onClose={() => !saving && setOpenConstante(false)} maxWidth="xs" fullWidth>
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
            <TextField label="Unité" value={getUniteConstante(formConstante.type_constante)} fullWidth disabled />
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
          <Button onClick={() => setOpenConstante(false)} disabled={saving}>Annuler</Button>
          <Button variant="contained" onClick={handleSubmitConstante} disabled={saving} sx={{ fontWeight: 900 }}>
            Enregistrer la mesure
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog prescription */}
      <Dialog open={openPrescription} onClose={() => !saving && setOpenPrescription(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 900 }}>Nouvelle prescription</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Médicament *"
              placeholder="Ex: Paracétamol, Amoxicilline..."
              fullWidth
              value={formPrescription.medicament}
              onChange={(e) => setFormPrescription((p) => ({ ...p, medicament: e.target.value }))}
            />
            <TextField
              label="Dosage *"
              placeholder="Ex: 500mg, 1g..."
              fullWidth
              value={formPrescription.dosage}
              onChange={(e) => setFormPrescription((p) => ({ ...p, dosage: e.target.value }))}
            />
            <TextField
              label="Fréquence *"
              placeholder="Ex: 3 fois par jour, 1 fois le matin..."
              fullWidth
              value={formPrescription.frequence}
              onChange={(e) => setFormPrescription((p) => ({ ...p, frequence: e.target.value }))}
            />
            <TextField
              label="Instructions de prise"
              placeholder={"Ex: Prendre avec les repas,\néviter l'alcool..."}
              fullWidth
              multiline
              minRows={3}
              value={formPrescription.instructions_prise}
              onChange={(e) => setFormPrescription((p) => ({ ...p, instructions_prise: e.target.value }))}
            />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Date début *"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  value={formPrescription.date_prescription}
                  onChange={(e) => setFormPrescription((p) => ({ ...p, date_prescription: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Date fin *"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  value={formPrescription.date_fin_traitement}
                  onChange={(e) => setFormPrescription((p) => ({ ...p, date_fin_traitement: e.target.value }))}
                />
              </Grid>
            </Grid>
            <RadioGroup
              value={formPrescription.renouvellement ? 'oui' : 'non'}
              onChange={(e) => setFormPrescription((p) => ({ ...p, renouvellement: e.target.value === 'oui' }))}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Typography variant="subtitle2" color="text.secondary">Renouvellement autorisé</Typography>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Radio value="non" /> <Typography>Non</Typography>
                  <Radio value="oui" /> <Typography>Oui</Typography>
                </Stack>
              </Stack>
            </RadioGroup>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenPrescription(false)} disabled={saving}>Annuler</Button>
          <Button variant="contained" onClick={handleSubmitPrescription} disabled={saving} sx={{ fontWeight: 900 }}>
            Enregistrer la prescription
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog allergie */}
      <Dialog open={openAllergie} onClose={() => !saving && setOpenAllergie(false)} maxWidth="xs" fullWidth>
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

      {/* Dialog antécédent */}
      <Dialog open={openAntecedent} onClose={() => !saving && setOpenAntecedent(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 900 }}>Ajouter un antécédent médical</DialogTitle>
        <DialogContent dividers>
          <TextField
            autoFocus
            label="Description *"
            placeholder="Ex: Diabète type 2, Hypertension, Opération appendicite 2018..."
            value={newAntecedent}
            onChange={(e) => setNewAntecedent(e.target.value)}
            fullWidth
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => { setOpenAntecedent(false); setNewAntecedent(''); }} disabled={saving}>Annuler</Button>
          <Button variant="contained" onClick={handleAjouterAntecedent} disabled={saving || !newAntecedent.trim()} sx={{ fontWeight: 900 }}>
            Ajouter
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

