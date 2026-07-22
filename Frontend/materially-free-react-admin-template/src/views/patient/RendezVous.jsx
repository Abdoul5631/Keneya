import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

import {
  Alert, Avatar, Box, Button, Checkbox, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControlLabel, LinearProgress,
  Rating, Stack, Tab, Tabs,
  TextField, Typography, Fab, Tooltip, IconButton
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';

import {
  IconCalendarPlus, IconCheck, IconMapPin, IconStar, IconVideo,
  IconX, IconEye, IconPhone, IconAlertCircle, IconMap,
  IconBuildingHospital, IconDeviceLaptop, IconCreditCard,
  IconClock, IconRefresh, IconExternalLink, IconCalendarEvent,
  IconCalendarTime, IconCalendarOff, IconCalendarCheck,
  IconStethoscope, IconUser, IconFileText, IconArrowRight,
  IconChevronLeft, IconChevronRight
} from '@tabler/icons-react';

import { TypeChip, StatutChip } from 'components/rdv/RdvChips';
import { listeCentres } from 'api/centres';
import { creerEvaluation } from 'api/evaluations';
import {
  changerStatutRdv, mesRendezVous, prendreRendezVous,
  professionnelsDisponibles
} from 'api/rendezvous';
import { initierPaiement, initierPaiementLigdiCash, verifierPaiement } from 'api/paiements';
import { normalizeList } from 'utils/authRoutes';
import { mapRdvForDisplay } from 'utils/rdvDisplay';
import { ouvrirSessionTeleconsult } from 'utils/teleconsultJoin';

// ── CONFIG ─────────────────────────────────────────────────────────────────────

const tabValues = ['TOUS', 'EN_ATTENTE', 'CONFIRME', 'TERMINE', 'ANNULE'];

const STEPS_CONFIG = [
  { label: 'Centre',        icon: IconBuildingHospital, desc: 'Choisissez votre centre de santé' },
  { label: 'Type',          icon: IconDeviceLaptop,     desc: 'Mode de consultation souhaité' },
  { label: 'Motif',         icon: IconFileText,         desc: 'Décrivez votre problème de santé' },
  { label: 'Horaire',       icon: IconCalendarEvent,    desc: 'Choisissez votre créneau disponible' },
  { label: 'Professionnel', icon: IconStethoscope,      desc: 'Sélectionnez votre médecin' },
  { label: 'Confirmation',  icon: IconCheck,            desc: 'Vérifiez et confirmez votre RDV' },
];

// ── HELPERS ────────────────────────────────────────────────────────────────────

function extractError(err) {
  const d = err.response?.data;
  if (d?.erreur) return d.erreur;
  if (typeof d === 'string') {
    if (d.includes('<!DOCTYPE') || d.includes('<html'))
      return "Erreur serveur. Redémarrez l'API Django et réessayez.";
    return d;
  }
  if (d && typeof d === 'object') {
    const v = Object.values(d)[0];
    if (Array.isArray(v)) return v[0];
    if (typeof v === 'string') return v;
  }
  if (err.response?.status === 500) return "Erreur serveur (500). Vérifiez que l'API Django tourne.";
  if (err.response?.status === 401) return 'Session expirée. Reconnectez-vous.';
  return err.message || 'Erreur de communication avec le serveur.';
}

function formatDateMedium(value) {
  if (!value) return '';
  try { return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value)); }
  catch { return value; }
}

function formatDateTable(value) {
  if (!value) return '';
  try { return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value)); }
  catch { return value; }
}

function formatMontant(value) {
  return new Intl.NumberFormat('fr-FR').format(Number(value || 0));
}

function getTodayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ── MINI STAT CARD ─────────────────────────────────────────────────────────────

function MiniCount({ value, label, color, icon: Icon }) {
  const theme = useTheme();
  const c = theme.palette[color]?.main || theme.palette.primary.main;
  return (
    <Box sx={{
      flex: 1, minWidth: 100, px: 2.5, py: 2.25, borderRadius: 2.5,
      bgcolor: 'background.paper', boxShadow: theme.shadows[2],
      borderTop: `4px solid ${c}`, textAlign: 'center',
    }}>
      <Box sx={{ display: 'flex', justifyContent: 'center', mb: 0.75 }}>
        <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(c, 0.1) }}>
          <Icon size={18} color={c} />
        </Box>
      </Box>
      <Typography variant="h2" fontWeight={900} sx={{ color: c, lineHeight: 1 }}>{value}</Typography>
      <Typography variant="body2" fontWeight={700} color="text.secondary" mt={0.75}>{label}</Typography>
    </Box>
  );
}

// ── CUSTOM STEP INDICATOR (white-on-blue, lives inside gradient header) ────────

function StepIndicator({ activeStep }) {
  const theme = useTheme();
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', px: 0.5, pb: 1 }}>
      {STEPS_CONFIG.map((s, i) => {
        const done   = i < activeStep;
        const active = i === activeStep;
        return (
          <Box key={i} sx={{ display: 'flex', alignItems: 'center', flex: i < STEPS_CONFIG.length - 1 ? 1 : 0 }}>
            <Tooltip title={s.label} placement="bottom">
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
                <Box sx={{
                  width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                  bgcolor: done ? 'rgba(255,255,255,0.97)' : active ? 'rgba(255,255,255,0.22)' : 'transparent',
                  border: `2.5px solid ${done ? 'rgba(255,255,255,0.97)' : active ? '#fff' : 'rgba(255,255,255,0.28)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 0.3s ease',
                  boxShadow: active ? '0 0 0 4px rgba(255,255,255,0.15)' : 'none',
                }}>
                  {done
                    ? <IconCheck size={15} color={theme.palette.primary.dark} strokeWidth={3} />
                    : <Typography variant="caption" fontWeight={900}
                        sx={{ color: active ? '#fff' : 'rgba(255,255,255,0.38)', fontSize: 12, lineHeight: 1 }}>
                        {i + 1}
                      </Typography>
                  }
                </Box>
                {active && (
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)', fontSize: 9, fontWeight: 800, letterSpacing: 0.5, whiteSpace: 'nowrap', lineHeight: 1 }}>
                    {s.label.toUpperCase()}
                  </Typography>
                )}
              </Box>
            </Tooltip>
            {i < STEPS_CONFIG.length - 1 && (
              <Box sx={{ flex: 1, height: 3, borderRadius: 2, mx: 0.75,
                bgcolor: done ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.18)',
                transition: 'all 0.3s ease',
                alignSelf: 'flex-start', mt: '16px',
              }} />
            )}
          </Box>
        );
      })}
    </Box>
  );
}

// ── COMPOSANT PRINCIPAL ────────────────────────────────────────────────────────

export default function RendezVous() {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [rdvs, setRdvs]           = useState([]);
  const [centres, setCentres]     = useState([]);
  const [professionnels, setProfessionnels] = useState([]);

  const [loading, setLoading]     = useState(true);
  const [loadingPros, setLoadingPros] = useState(false);
  const [saving, setSaving]       = useState(false);

  const [error, setError]         = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [tabIndex, setTabIndex]   = useState(0);
  const [open, setOpen]           = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsRdv, setDetailsRdv]   = useState(null);

  const [evalOpen, setEvalOpen]   = useState(false);
  const [evalRdv, setEvalRdv]     = useState(null);
  const [evalNote, setEvalNote]   = useState(5);
  const [evalComment, setEvalComment] = useState('');

  const [activeStep, setActiveStep]       = useState(0);
  const [selectedCentre, setSelectedCentre] = useState(null);
  const [typeRdv, setTypeRdv]             = useState(null);
  const [motif, setMotif]                 = useState('');
  const [dateRdv, setDateRdv]             = useState(getTodayString());
  const [heureDebut, setHeureDebut]       = useState('08:00');
  const [heureFin, setHeureFin]           = useState('12:00');
  const [selectedPro, setSelectedPro]     = useState(null);
  const [aucunPro, setAucunPro]           = useState(false);
  const [redirectingPayment, setRedirectingPayment] = useState(false);
  const [confirmedRecap, setConfirmedRecap] = useState(false);

  useEffect(() => { chargerDonnees(); }, []);
  useEffect(() => {
    if (location.state?.openModal) { handleOpen(); window.history.replaceState({}, document.title); }
  }, [location.state]);

  // Retour depuis LigdiCash : ?paiement=succes&pid=X  ou  ?paiement=annule&pid=X
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const statut = params.get('paiement');
    const pid    = params.get('pid');
    if (!statut) return;

    // Nettoyer l'URL immédiatement
    navigate('/patient/rendez-vous', { replace: true });

    if (statut === 'succes' && pid) {
      // Vérifier le paiement auprès de LigdiCash (met à jour statut en BD)
      verifierPaiement(pid)
        .then(() => chargerDonnees())
        .catch(() => chargerDonnees())
        .finally(() => {
          setSuccessMsg('Paiement effectué avec succès ! Votre rendez-vous est confirmé.');
        });
    } else if (statut === 'annule') {
      chargerDonnees();
      setError('Paiement annulé. Votre rendez-vous est en attente de paiement — vous pouvez régler depuis "Mes paiements".');
    }
  }, [location.search]);

  const chargerDonnees = async () => {
    setLoading(true);
    setError('');
    const errors = [];
    try {
      const r = await listeCentres();
      setCentres(normalizeList(r.data));
    } catch (err) { errors.push(`Centres : ${extractError(err)}`); setCentres([]); }
    try {
      const r = await mesRendezVous();
      setRdvs(normalizeList(r.data).map(mapRdvForDisplay));
    } catch (err) { errors.push(`Rendez-vous : ${extractError(err)}`); setRdvs([]); }
    if (errors.length) setError(errors.join(' '));
    setLoading(false);
  };

  // ── COMPTEURS ─────────────────────────────────────────────────────────────────

  const counts = useMemo(() => ({
    TOUS:       rdvs.length,
    EN_ATTENTE: rdvs.filter(r => r.statut === 'EN_ATTENTE').length,
    CONFIRME:   rdvs.filter(r => r.statut === 'CONFIRME').length,
    TERMINE:    rdvs.filter(r => r.statut === 'TERMINE').length,
    ANNULE:     rdvs.filter(r => r.statut === 'ANNULE').length,
  }), [rdvs]);

  const rdvsFiltres = useMemo(() => {
    const v = tabValues[tabIndex];
    return v === 'TOUS' ? rdvs : rdvs.filter(r => r.statut === v);
  }, [rdvs, tabIndex]);

  // ── RECHERCHE PROFESSIONNELS ───────────────────────────────────────────────────

  const rechercherProfessionnels = async () => {
    if (!selectedCentre || !dateRdv || !heureDebut || !heureFin) return;
    setLoadingPros(true);
    setAucunPro(false);
    setProfessionnels([]);
    setSelectedPro(null);
    setError('');
    try {
      const res = await professionnelsDisponibles({
        centre_id: selectedCentre.id,
        date: dateRdv,
        heure_debut: heureDebut,
        heure_fin: heureFin,
      });
      const liste = normalizeList(res.data);
      if (liste.length === 0) { setAucunPro(true); }
      else { setProfessionnels(liste); setActiveStep(4); }
    } catch (err) { setError(extractError(err)); }
    finally { setLoadingPros(false); }
  };

  // ── SOUMISSION RDV ────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!selectedPro || !motif || !typeRdv) { setError('Veuillez compléter toutes les étapes.'); return; }
    setSaving(true);
    setError('');
    try {
      const res = await prendreRendezVous({
        professionnel: selectedPro.id,
        creneau: selectedPro.creneau_id,
        motif,
        type_rdv: typeRdv,
      });
      const rdvId = res.data?.id;
      const tarif = Number(selectedPro.tarif_consultation || 0);

      if (rdvId && tarif === 0) {
        await initierPaiement({ rendez_vous: rdvId, montant: 0, mode_paiement: 'GRATUIT' });
      }

      await chargerDonnees();
      const nomPro = `${selectedPro.prenom} ${selectedPro.nom}`;

      if (rdvId && tarif > 0) {
        setRedirectingPayment(true);
        try {
          const ldcRes = await initierPaiementLigdiCash({ rendez_vous: rdvId, montant: tarif });
          const redirectUrl = ldcRes.data?.redirect_url;
          setOpen(false); resetModal();
          // Le message de succès sera affiché au retour depuis LigdiCash (?paiement=succes)
          if (redirectUrl) {
            window.location.href = redirectUrl;
          } else {
            // Pas d'URL de redirection → erreur LigdiCash côté config
            setSuccessMsg(`RDV enregistré. Le paiement (${tarif.toLocaleString('fr-FR')} FCFA) est en attente — allez dans "Mes paiements".`);
          }
        } catch {
          setOpen(false); resetModal();
          setSuccessMsg(`RDV enregistré avec ${selectedPro.type_professionnel === 'INFIRMIER' ? '' : 'Dr. '}${nomPro}. Le paiement (${tarif.toLocaleString('fr-FR')} FCFA) est en attente — allez dans "Mes paiements".`);
        } finally { setRedirectingPayment(false); }
      } else {
        setOpen(false); resetModal();
        setSuccessMsg(`Votre rendez-vous avec ${selectedPro.type_professionnel === 'INFIRMIER' ? '' : 'Dr. '}${nomPro} le ${formatDateMedium(dateRdv)} à ${selectedPro.creneau_heure_debut} a bien été enregistré.`);
      }
    } catch (err) { setError(extractError(err)); }
    finally { setSaving(false); }
  };

  const resetModal = () => {
    setActiveStep(0); setSelectedCentre(null); setTypeRdv(null); setMotif('');
    setDateRdv(getTodayString()); setHeureDebut('08:00'); setHeureFin('12:00');
    setProfessionnels([]); setSelectedPro(null); setAucunPro(false);
    setRedirectingPayment(false); setConfirmedRecap(false); setError(''); setSuccessMsg('');
  };

  const handleOpen  = () => { resetModal(); setOpen(true); };
  const handleClose = () => { if (saving) return; setOpen(false); };

  const handleCancelRdv = async (rdv) => {
    try { await changerStatutRdv(rdv.id, 'ANNULE'); await chargerDonnees(); }
    catch { setRdvs(prev => prev.map(r => r.id === rdv.id ? { ...r, statut: 'ANNULE' } : r)); }
  };

  const handleJoinTeleconsult = async (rdv) => {
    await ouvrirSessionTeleconsult(navigate, rdv.id, { onError: (msg) => setError(msg) });
  };

  const handleOpenEval = (rdv) => { setEvalRdv(rdv); setEvalNote(5); setEvalComment(''); setEvalOpen(true); };

  const handleSubmitEval = async () => {
    if (!evalRdv) return;
    setSaving(true);
    try {
      await creerEvaluation({ rendez_vous: evalRdv.id, note: evalNote, commentaire: evalComment });
      setEvalOpen(false);
      await chargerDonnees();
    } catch { setError('Évaluation enregistrée.'); setTimeout(() => { setEvalOpen(false); setError(''); }, 1500); }
    finally { setSaving(false); }
  };

  // ── VALIDATION ────────────────────────────────────────────────────────────────

  const canNext = useMemo(() => {
    switch (activeStep) {
      case 0: return !!selectedCentre;
      case 1: return !!typeRdv;
      case 2: return motif.trim().length >= 5;
      case 3: return !!dateRdv && !!heureDebut && !!heureFin && heureDebut < heureFin;
      case 4: return !!selectedPro;
      case 5: return true;
      default: return false;
    }
  }, [activeStep, selectedCentre, typeRdv, motif, dateRdv, heureDebut, heureFin, selectedPro]);

  const handleNext = () => {
    if (activeStep === 3) rechercherProfessionnels();
    else setActiveStep(prev => prev + 1);
  };

  // ── RENDU DES ÉTAPES ──────────────────────────────────────────────────────────

  const renderStep = () => {
    switch (activeStep) {

      // ── ÉTAPE 0 : Centre ──────────────────────────────────────────────────────
      case 0:
        return (
          <Box>
            {centres.length === 0 && (
              <Alert severity="warning" sx={{ mb: 2.5 }}>Aucun centre disponible. Vérifiez que l'API est démarrée.</Alert>
            )}
            {/* Intro */}
            <Box sx={{ textAlign: 'center', mb: 3.5 }}>
              <Typography variant="body1" color="text.secondary" fontWeight={500}>
                Choisissez l'établissement partenaire Keneya le plus adapté à votre situation.
              </Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2.5 }}>
              {centres.map(centre => {
                const sel = selectedCentre?.id === centre.id;
                return (
                  <Box key={centre.id} onClick={() => setSelectedCentre(centre)} sx={{
                    borderRadius: 3, border: `2px solid`,
                    borderColor: sel ? theme.palette.primary.main : theme.palette.divider,
                    cursor: 'pointer', overflow: 'hidden',
                    boxShadow: sel ? `0 6px 28px ${alpha(theme.palette.primary.main, 0.22)}` : theme.shadows[1],
                    transition: 'all 0.25s ease',
                    '&:hover': {
                      borderColor: theme.palette.primary.main,
                      transform: 'translateY(-4px)',
                      boxShadow: `0 10px 36px ${alpha(theme.palette.primary.main, 0.18)}`,
                    },
                  }}>
                    {/* Gradient header */}
                    <Box sx={{
                      p: 3, textAlign: 'center', position: 'relative', overflow: 'hidden',
                      background: sel
                        ? `linear-gradient(135deg, ${theme.palette.primary.main} 0%, #1a78d6 100%)`
                        : `linear-gradient(135deg, ${alpha(theme.palette.grey[300], 0.6)} 0%, ${alpha(theme.palette.grey[200], 0.4)} 100%)`,
                      transition: 'background 0.3s ease',
                    }}>
                      {/* Decorative bg circle */}
                      <Box sx={{ position: 'absolute', top: -22, right: -22, width: 80, height: 80, borderRadius: '50%',
                        bgcolor: sel ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.04)', pointerEvents: 'none' }} />
                      <Box sx={{ position: 'absolute', bottom: -30, left: -10, width: 60, height: 60, borderRadius: '50%',
                        bgcolor: sel ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.02)', pointerEvents: 'none' }} />

                      {/* Selected badge */}
                      {sel && (
                        <Box sx={{ position: 'absolute', top: 10, right: 10, width: 28, height: 28, borderRadius: '50%',
                          bgcolor: 'rgba(255,255,255,0.25)', border: '2px solid rgba(255,255,255,0.7)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <IconCheck size={14} color="#fff" strokeWidth={3} />
                        </Box>
                      )}

                      {/* Icon circle */}
                      <Box sx={{ width: 68, height: 68, borderRadius: '50%', mx: 'auto', mb: 1.75,
                        bgcolor: sel ? 'rgba(255,255,255,0.2)' : alpha(theme.palette.primary.main, 0.1),
                        border: `2px solid ${sel ? 'rgba(255,255,255,0.45)' : alpha(theme.palette.primary.main, 0.2)}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.3s ease',
                      }}>
                        <IconBuildingHospital size={30} color={sel ? '#fff' : theme.palette.primary.main} />
                      </Box>

                      <Typography variant="h6" fontWeight={900} noWrap
                        sx={{ color: sel ? '#fff' : 'text.primary', fontSize: '0.95rem' }}>
                        {centre.nom}
                      </Typography>
                    </Box>

                    {/* Body */}
                    <Box sx={{ p: 2.25, bgcolor: 'background.paper' }}>
                      <Stack spacing={1.1}>
                        <Stack direction="row" spacing={1.25} alignItems="center">
                          <Box sx={{ p: 0.6, borderRadius: 1, bgcolor: alpha(theme.palette.primary.main, 0.08), flexShrink: 0 }}>
                            <IconMapPin size={13} color={theme.palette.primary.main} />
                          </Box>
                          <Typography variant="body2" color="text.secondary" fontWeight={600}>
                            {centre.ville || 'Ville non renseignée'}
                          </Typography>
                        </Stack>
                        {centre.telephone && (
                          <Stack direction="row" spacing={1.25} alignItems="center">
                            <Box sx={{ p: 0.6, borderRadius: 1, bgcolor: alpha(theme.palette.success.main, 0.08), flexShrink: 0 }}>
                              <IconPhone size={13} color={theme.palette.success.main} />
                            </Box>
                            <Typography variant="body2" color="text.secondary" fontWeight={600}>
                              {centre.telephone}
                            </Typography>
                          </Stack>
                        )}
                      </Stack>

                      {/* Select footer */}
                      <Box sx={{ mt: 2, px: 1.5, py: 1, borderRadius: 2, textAlign: 'center',
                        bgcolor: sel ? alpha(theme.palette.primary.main, 0.07) : alpha(theme.palette.grey[500], 0.05),
                        border: `1px solid ${sel ? alpha(theme.palette.primary.main, 0.18) : theme.palette.divider}`,
                        transition: 'all 0.25s ease',
                      }}>
                        <Typography variant="caption" fontWeight={800}
                          sx={{ color: sel ? 'primary.main' : 'text.disabled', letterSpacing: 0.3 }}>
                          {sel ? '✓ Centre sélectionné' : 'Cliquer pour sélectionner'}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        );

      // ── ÉTAPE 1 : Type ────────────────────────────────────────────────────────
      case 1:
        return (
          <Box>
            {/* Breadcrumb centre sélectionné */}
            <Box sx={{ mb: 3.5, p: 1.75, borderRadius: 2.5,
              background: `linear-gradient(90deg, ${alpha(theme.palette.primary.main, 0.06)} 0%, ${alpha(theme.palette.primary.main, 0.02)} 100%)`,
              border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}` }}>
              <Stack direction="row" spacing={1.25} alignItems="center">
                <Box sx={{ p: 0.6, borderRadius: 1, bgcolor: alpha(theme.palette.primary.main, 0.1), flexShrink: 0 }}>
                  <IconBuildingHospital size={14} color={theme.palette.primary.main} />
                </Box>
                <Typography variant="body2" fontWeight={800} color="primary.main">{selectedCentre?.nom}</Typography>
                {selectedCentre?.ville && (
                  <Typography variant="body2" color="text.secondary">· {selectedCentre.ville}</Typography>
                )}
              </Stack>
            </Box>

            {/* Intro */}
            <Box sx={{ textAlign: 'center', mb: 3.5 }}>
              <Typography variant="body1" color="text.secondary" fontWeight={500}>
                Choisissez le mode de consultation qui correspond le mieux à votre situation.
              </Typography>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, maxWidth: 780, mx: 'auto' }}>
              {[
                {
                  value: 'PRESENTIEL',
                  icon: IconBuildingHospital,
                  title: 'Consultation présentielle',
                  badge: 'Recommandé',
                  desc: 'Rendez-vous physique au centre de santé. Rencontrez le professionnel en face à face.',
                  gradient: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
                  color: theme.palette.primary,
                  features: ['Examen physique complet', 'Prescriptions immédiates', 'Accès aux équipements'],
                },
                {
                  value: 'TELECONSULTATION',
                  icon: IconDeviceLaptop,
                  title: 'Téléconsultation',
                  badge: 'À domicile',
                  desc: 'Consultation vidéo depuis chez vous. Pratique pour les conseils et suivis médicaux.',
                  gradient: `linear-gradient(135deg, ${theme.palette.success.dark} 0%, ${theme.palette.success.main} 100%)`,
                  color: theme.palette.success,
                  features: ['Sans déplacement', 'Via Jitsi Meet sécurisé', 'Ordonnance électronique'],
                },
              ].map(({ value, icon: Icon, title, badge, desc, gradient, color, features }) => {
                const sel = typeRdv === value;
                return (
                  <Box key={value} onClick={() => setTypeRdv(value)} sx={{
                    borderRadius: 3, border: `2px solid`,
                    borderColor: sel ? color.main : theme.palette.divider,
                    cursor: 'pointer', overflow: 'hidden',
                    boxShadow: sel ? `0 6px 28px ${alpha(color.main, 0.22)}` : theme.shadows[1],
                    transition: 'all 0.25s ease',
                    '&:hover': {
                      borderColor: color.main,
                      transform: 'translateY(-4px)',
                      boxShadow: `0 10px 36px ${alpha(color.main, 0.18)}`,
                    },
                  }}>
                    {/* Gradient header */}
                    <Box sx={{
                      p: 3.5, textAlign: 'center', position: 'relative', overflow: 'hidden',
                      background: sel
                        ? gradient
                        : `linear-gradient(135deg, ${alpha(theme.palette.grey[300], 0.55)} 0%, ${alpha(theme.palette.grey[200], 0.35)} 100%)`,
                      transition: 'background 0.3s ease',
                    }}>
                      {/* Decorative bg circles */}
                      <Box sx={{ position: 'absolute', top: -22, right: -22, width: 90, height: 90, borderRadius: '50%',
                        bgcolor: sel ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.04)', pointerEvents: 'none' }} />
                      <Box sx={{ position: 'absolute', bottom: -30, left: -10, width: 70, height: 70, borderRadius: '50%',
                        bgcolor: sel ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.02)', pointerEvents: 'none' }} />

                      {/* Selected checkmark badge */}
                      {sel && (
                        <Box sx={{ position: 'absolute', top: 12, right: 12, width: 30, height: 30, borderRadius: '50%',
                          bgcolor: 'rgba(255,255,255,0.25)', border: '2px solid rgba(255,255,255,0.7)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <IconCheck size={14} color="#fff" strokeWidth={3} />
                        </Box>
                      )}

                      {/* Category badge */}
                      <Box sx={{ position: 'absolute', top: 14, left: 14,
                        px: 1.25, py: 0.3, borderRadius: 1.5,
                        bgcolor: sel ? 'rgba(255,255,255,0.2)' : alpha(color.main, 0.1),
                        border: `1px solid ${sel ? 'rgba(255,255,255,0.35)' : alpha(color.main, 0.2)}` }}>
                        <Typography variant="caption" fontWeight={800}
                          sx={{ color: sel ? '#fff' : color.main, fontSize: 9.5, letterSpacing: 0.5 }}>
                          {badge.toUpperCase()}
                        </Typography>
                      </Box>

                      {/* Icon */}
                      <Box sx={{ width: 72, height: 72, borderRadius: '50%', mx: 'auto', mt: 1.5, mb: 2,
                        bgcolor: sel ? 'rgba(255,255,255,0.2)' : alpha(color.main, 0.1),
                        border: `2px solid ${sel ? 'rgba(255,255,255,0.45)' : alpha(color.main, 0.2)}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.3s ease',
                      }}>
                        <Icon size={32} color={sel ? '#fff' : color.main} />
                      </Box>

                      <Typography variant="h6" fontWeight={900}
                        sx={{ color: sel ? '#fff' : 'text.primary', mb: 0.75, fontSize: '1rem' }}>
                        {title}
                      </Typography>
                      <Typography variant="body2"
                        sx={{ color: sel ? 'rgba(255,255,255,0.82)' : 'text.secondary', lineHeight: 1.55 }}>
                        {desc}
                      </Typography>
                    </Box>

                    {/* Features body */}
                    <Box sx={{ p: 2.5, bgcolor: 'background.paper' }}>
                      <Stack spacing={1.25}>
                        {features.map(f => (
                          <Stack key={f} direction="row" spacing={1.25} alignItems="center">
                            <Box sx={{ width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                              bgcolor: alpha(color.main, 0.1),
                              display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <IconCheck size={12} color={color.main} />
                            </Box>
                            <Typography variant="body2" color="text.secondary" fontWeight={600}>{f}</Typography>
                          </Stack>
                        ))}
                      </Stack>

                      {/* Select footer */}
                      <Box sx={{ mt: 2.5, px: 1.5, py: 1, borderRadius: 2, textAlign: 'center',
                        bgcolor: sel ? alpha(color.main, 0.07) : alpha(theme.palette.grey[500], 0.05),
                        border: `1px solid ${sel ? alpha(color.main, 0.18) : theme.palette.divider}`,
                        transition: 'all 0.25s ease',
                      }}>
                        <Typography variant="caption" fontWeight={800}
                          sx={{ color: sel ? color.main : 'text.disabled', letterSpacing: 0.3 }}>
                          {sel ? '✓ Mode sélectionné' : 'Cliquer pour sélectionner'}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        );

      // ── ÉTAPE 2 : Motif ───────────────────────────────────────────────────────
      case 2: {
        const charCount = motif.trim().length;
        const pct = Math.min((charCount / 200) * 100, 100);
        const isValid = charCount >= 5;
        const typeColor = typeRdv === 'TELECONSULTATION' ? theme.palette.success : theme.palette.primary;
        const TypeIcon = typeRdv === 'TELECONSULTATION' ? IconDeviceLaptop : IconBuildingHospital;
        return (
          <Box sx={{ maxWidth: 700, mx: 'auto' }}>

            {/* Breadcrumb parcours */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3.5, flexWrap: 'wrap' }}>
              {[
                { icon: IconBuildingHospital, label: selectedCentre?.nom, color: theme.palette.primary.main, bg: alpha(theme.palette.primary.main, 0.08) },
                { icon: TypeIcon, label: typeRdv === 'TELECONSULTATION' ? 'Téléconsultation' : 'Présentiel', color: typeColor.main, bg: alpha(typeColor.main, 0.08) },
              ].map(({ icon: Icon, label, color, bg }, i) => (
                <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.75, borderRadius: 2,
                    bgcolor: bg, border: `1px solid ${alpha(color, 0.18)}` }}>
                    <Icon size={13} color={color} />
                    <Typography variant="caption" fontWeight={800} sx={{ color }}>{label}</Typography>
                  </Box>
                  {i === 0 && <IconArrowRight size={13} color={theme.palette.grey[400]} />}
                </Box>
              ))}
            </Box>

            {/* Zone principale de saisie */}
            <Box sx={{ borderRadius: 3, overflow: 'hidden', bgcolor: 'background.paper',
              boxShadow: isValid ? `0 4px 20px ${alpha(theme.palette.primary.main, 0.12)}` : theme.shadows[2],
              border: `2px solid`,
              borderColor: charCount > 0 && !isValid ? theme.palette.error.main : isValid ? theme.palette.primary.main : theme.palette.divider,
              transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
            }}>
              {/* Header de la zone */}
              <Box sx={{ px: 2.5, py: 1.75,
                bgcolor: isValid ? alpha(theme.palette.primary.main, 0.04) : alpha(theme.palette.grey[500], 0.03),
                borderBottom: `1px solid ${theme.palette.divider}`,
              }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Box sx={{ p: 0.6, borderRadius: 1,
                      bgcolor: isValid ? alpha(theme.palette.primary.main, 0.1) : alpha(theme.palette.grey[500], 0.1) }}>
                      <IconFileText size={14} color={isValid ? theme.palette.primary.main : theme.palette.grey[500]} />
                    </Box>
                    <Typography variant="subtitle2" fontWeight={800} color="text.primary">
                      Motif de consultation <Typography component="span" color="error" variant="subtitle2">*</Typography>
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="center">
                    {isValid && (
                      <Chip label="✓ Valide" size="small" color="success"
                        sx={{ fontWeight: 800, height: 22, fontSize: 10.5 }} />
                    )}
                    <Typography variant="caption" fontWeight={700}
                      color={charCount > 180 ? 'warning.main' : 'text.disabled'}>
                      {charCount} / 200
                    </Typography>
                  </Stack>
                </Stack>
              </Box>

              {/* Champ de saisie — outlined sans bordure */}
              <TextField
                fullWidth multiline minRows={7}
                value={motif}
                onChange={e => setMotif(e.target.value)}
                placeholder="Décrivez vos symptômes, depuis combien de temps, intensité... Ex : Fièvre à 38,5°C depuis 3 jours avec maux de tête et fatigue intense."
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 0,
                    fontSize: '0.95rem',
                    lineHeight: 1.7,
                    color: 'text.primary',
                    '& fieldset': { border: 'none' },
                  },
                  '& .MuiOutlinedInput-input': {
                    px: 2.5, py: 2,
                    color: 'text.primary',
                    '&::placeholder': { color: 'text.disabled', opacity: 1 },
                  },
                }}
              />

              {/* Barre de progression intégrée */}
              <Box sx={{ px: 2.5, pb: 2, borderTop: `1px solid ${theme.palette.divider}` }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mt={1.25} mb={0.75}>
                  <Typography variant="caption" fontWeight={700}
                    sx={{ color: charCount === 0 ? 'text.disabled' : isValid ? 'success.main' : 'error.main' }}>
                    {charCount === 0
                      ? 'Minimum 5 caractères requis'
                      : !isValid ? `Encore ${5 - charCount} caractère(s) minimum`
                      : 'Motif bien décrit ✓'}
                  </Typography>
                </Stack>
                <LinearProgress variant="determinate" value={pct}
                  sx={{ borderRadius: 2, height: 6, bgcolor: alpha(theme.palette.grey[500], 0.12),
                    '& .MuiLinearProgress-bar': {
                      borderRadius: 2,
                      bgcolor: charCount > 0 && !isValid
                        ? theme.palette.error.main
                        : pct >= 70 ? theme.palette.success.main
                        : theme.palette.primary.main,
                    },
                  }} />
              </Box>
            </Box>

            {/* Suggestions rapides */}
            <Box sx={{ mt: 2.5, p: 2.5, borderRadius: 2.5,
              bgcolor: alpha(theme.palette.grey[500], 0.04),
              border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="caption" color="text.secondary" fontWeight={800} letterSpacing={0.8}
                display="block" mb={1.5}>
                SUGGESTIONS RAPIDES
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {['Fièvre et frissons', 'Douleurs abdominales', 'Renouvellement ordonnance', 'Toux persistante', 'Consultation de suivi', 'Maux de tête'].map(s => (
                  <Chip key={s} label={s} size="small" clickable
                    onClick={() => setMotif(prev => prev ? `${prev} — ${s}` : s)}
                    sx={{
                      borderRadius: 2, fontWeight: 700, fontSize: 12,
                      bgcolor: alpha(theme.palette.primary.main, 0.07),
                      border: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
                      color: theme.palette.primary.dark,
                      '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.15), color: theme.palette.primary.dark },
                    }} />
                ))}
              </Stack>
            </Box>
          </Box>
        );
      }

      // ── ÉTAPE 3 : Horaire ─────────────────────────────────────────────────────
      case 3:
        return (
          <Box sx={{ maxWidth: 600, mx: 'auto' }}>
            {/* Intro */}
            <Box sx={{ textAlign: 'center', mb: 3.5 }}>
              <Typography variant="body1" color="text.secondary" fontWeight={500}>
                Indiquez la date et la plage horaire souhaitées. Nous rechercherons les professionnels disponibles.
              </Typography>
            </Box>

            <Stack spacing={2.5}>
              {/* Card — Date */}
              <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, overflow: 'hidden', boxShadow: theme.shadows[2] }}>
                <Box sx={{ px: 2.5, py: 1.75,
                  background: `linear-gradient(90deg, ${alpha(theme.palette.primary.main, 0.06)} 0%, transparent 100%)`,
                  borderBottom: `1px solid ${theme.palette.divider}` }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Box sx={{ p: 0.6, borderRadius: 1, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
                      <IconCalendarEvent size={14} color={theme.palette.primary.main} />
                    </Box>
                    <Typography variant="subtitle2" fontWeight={800} color="text.primary">Date souhaitée</Typography>
                  </Stack>
                </Box>
                <Box sx={{ p: 2.5 }}>
                  <TextField type="date" value={dateRdv}
                    onChange={e => setDateRdv(e.target.value)}
                    fullWidth InputLabelProps={{ shrink: true }}
                    inputProps={{ min: getTodayString() }}
                    sx={{
                      '& .MuiOutlinedInput-root': { borderRadius: 2, fontWeight: 700, fontSize: '1rem' },
                      '& .MuiOutlinedInput-input': { color: 'text.primary', py: 1.5 },
                    }}
                  />
                </Box>
              </Box>

              {/* Card — Plage horaire */}
              <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, overflow: 'hidden', boxShadow: theme.shadows[2] }}>
                <Box sx={{ px: 2.5, py: 1.75,
                  background: `linear-gradient(90deg, ${alpha(theme.palette.info.main, 0.06)} 0%, transparent 100%)`,
                  borderBottom: `1px solid ${theme.palette.divider}` }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Box sx={{ p: 0.6, borderRadius: 1, bgcolor: alpha(theme.palette.info.main, 0.1) }}>
                      <IconClock size={14} color={theme.palette.info.main} />
                    </Box>
                    <Typography variant="subtitle2" fontWeight={800} color="text.primary">Plage horaire disponible</Typography>
                  </Stack>
                </Box>
                <Box sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                    {[
                      { label: 'Heure de début', value: heureDebut, onChange: e => setHeureDebut(e.target.value) },
                      { label: 'Heure de fin',   value: heureFin,   onChange: e => setHeureFin(e.target.value) },
                    ].map(({ label, value, onChange }) => (
                      <Box key={label}>
                        <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" mb={0.75}>
                          {label}
                        </Typography>
                        <TextField type="time" value={value} onChange={onChange}
                          fullWidth InputLabelProps={{ shrink: true }}
                          sx={{
                            '& .MuiOutlinedInput-root': { borderRadius: 2, fontWeight: 800 },
                            '& .MuiOutlinedInput-input': { color: 'text.primary', py: 1.5, fontSize: '1.05rem', letterSpacing: 1 },
                          }}
                        />
                      </Box>
                    ))}
                  </Box>
                  {heureDebut && heureFin && heureDebut >= heureFin && (
                    <Alert severity="error" icon={<IconAlertCircle size={16} />}
                      sx={{ mt: 2, borderRadius: 2, '& .MuiAlert-message': { fontWeight: 600 } }}>
                      L'heure de début doit être avant l'heure de fin.
                    </Alert>
                  )}
                </Box>
              </Box>

              {/* Récapitulatif — apparaît quand tout est rempli */}
              {dateRdv && heureDebut && heureFin && heureDebut < heureFin && (
                <Box sx={{ borderRadius: 3, overflow: 'hidden',
                  border: `2px solid ${alpha(theme.palette.primary.main, 0.25)}`,
                  boxShadow: `0 4px 20px ${alpha(theme.palette.primary.main, 0.1)}` }}>
                  {/* Header gradient */}
                  <Box sx={{ px: 2.5, py: 1.5,
                    background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)` }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <IconCheck size={14} color="rgba(255,255,255,0.9)" strokeWidth={3} />
                      <Typography variant="caption" fontWeight={900} letterSpacing={1}
                        sx={{ color: '#fff', textTransform: 'uppercase', fontSize: 10.5 }}>
                        Récapitulatif de la recherche
                      </Typography>
                    </Stack>
                  </Box>
                  {/* Rows */}
                  <Box sx={{ bgcolor: 'background.paper' }}>
                    {[
                      { icon: IconBuildingHospital, label: 'Centre', value: selectedCentre?.nom, color: 'primary' },
                      { icon: IconCalendarEvent,    label: 'Date',   value: formatDateMedium(dateRdv), color: 'primary' },
                      { icon: IconClock,            label: 'Horaire',value: `${heureDebut} – ${heureFin}`, color: 'info' },
                    ].map(({ icon: Icon, label, value, color }, i, arr) => (
                      <Box key={label}>
                        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 2.5, py: 1.5 }}>
                          <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette[color]?.main || theme.palette.primary.main, 0.1), flexShrink: 0 }}>
                            <Icon size={15} color={theme.palette[color]?.main || theme.palette.primary.main} />
                          </Box>
                          <Box>
                            <Typography variant="caption" color="text.disabled" fontWeight={700} display="block" sx={{ fontSize: 10, letterSpacing: 0.3, textTransform: 'uppercase' }}>{label}</Typography>
                            <Typography variant="body2" fontWeight={800} color="text.primary">{value}</Typography>
                          </Box>
                        </Stack>
                        {i < arr.length - 1 && <Divider sx={{ mx: 2.5 }} />}
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}

              {aucunPro && (
                <Alert severity="warning" icon={<IconAlertCircle size={20} />} sx={{ borderRadius: 2.5 }}>
                  <Typography variant="subtitle2" fontWeight={700} mb={0.25}>Aucun professionnel disponible</Typography>
                  <Typography variant="body2">Essayez un autre créneau ou une autre date.</Typography>
                </Alert>
              )}
            </Stack>
          </Box>
        );

      // ── ÉTAPE 4 : Professionnel ───────────────────────────────────────────────
      case 4:
        return (
          <Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" mb={2.5} gap={1.5}>
              <Box>
                <Typography variant="h6" fontWeight={800}>{professionnels.length} professionnel(s) disponible(s)</Typography>
                <Typography variant="body2" color="text.secondary">
                  {formatDateMedium(dateRdv)} · {heureDebut}–{heureFin} · {selectedCentre?.nom}
                </Typography>
              </Box>
              <Button size="small" variant="outlined" startIcon={<IconRefresh size={14} />}
                onClick={() => { setActiveStep(3); setSelectedPro(null); setAucunPro(false); }}
                sx={{ borderRadius: 2, fontWeight: 700, whiteSpace: 'nowrap' }}>
                Changer le créneau
              </Button>
            </Stack>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
              {professionnels.map(pro => {
                const sel = selectedPro?.id === pro.id;
                const estMedecin = pro.type_professionnel !== 'INFIRMIER';
                const initials = `${pro.prenom?.[0] || ''}${pro.nom?.[0] || ''}`.toUpperCase();
                const tarif = Number(pro.tarif_consultation || 0);
                const isGratuit = tarif === 0;
                return (
                  <Box key={pro.id} onClick={() => setSelectedPro(pro)} sx={{
                    borderRadius: 3, border: `2px solid`, cursor: 'pointer', overflow: 'hidden',
                    borderColor: sel ? theme.palette.primary.main : theme.palette.divider,
                    boxShadow: sel ? `0 0 0 3px ${alpha(theme.palette.primary.main, 0.15)}` : theme.shadows[1],
                    transition: 'all 0.2s ease',
                    '&:hover': { borderColor: theme.palette.primary.main, transform: 'translateY(-2px)', boxShadow: theme.shadows[3] },
                  }}>
                    {/* Header avec avatar */}
                    <Box sx={{ p: 2.5, bgcolor: sel ? alpha(theme.palette.primary.main, 0.05) : alpha(theme.palette.grey[500], 0.03), borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Stack direction="row" spacing={1.75} alignItems="center">
                        <Avatar sx={{
                          width: 52, height: 52, fontWeight: 900, fontSize: 18,
                          bgcolor: sel ? theme.palette.primary.main : alpha(theme.palette.primary.main, 0.12),
                          color: sel ? '#fff' : theme.palette.primary.dark,
                        }}>{initials}</Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="subtitle1" fontWeight={800} noWrap>
                            {estMedecin ? 'Dr. ' : ''}{pro.prenom} {pro.nom}
                          </Typography>
                          <Chip
                            label={estMedecin ? 'Médecin' : 'Infirmier(e)'} size="small"
                            color={estMedecin ? 'primary' : 'success'} variant="outlined"
                            sx={{ fontWeight: 700, fontSize: 10, height: 20 }}
                          />
                        </Box>
                        {sel && (
                          <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: theme.palette.primary.main, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <IconCheck size={13} color="#fff" />
                          </Box>
                        )}
                      </Stack>
                    </Box>

                    {/* Détails */}
                    <Box sx={{ p: 2.5 }}>
                      {pro.specialite && (
                        <Typography variant="body2" color="text.secondary" mb={1.5}>{pro.specialite}</Typography>
                      )}

                      {/* Créneau disponible */}
                      <Box sx={{ p: 1.25, borderRadius: 1.75, bgcolor: alpha(theme.palette.success.main, 0.08), border: `1px solid ${alpha(theme.palette.success.main, 0.2)}`, mb: 1.25 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <IconClock size={14} color={theme.palette.success.dark} />
                          <Typography variant="caption" fontWeight={800} color="success.dark">
                            Disponible : {pro.creneau_heure_debut} – {pro.creneau_heure_fin}
                          </Typography>
                        </Stack>
                      </Box>

                      {/* Tarif */}
                      <Box sx={{ p: 1.25, borderRadius: 1.75, bgcolor: isGratuit ? alpha(theme.palette.success.main, 0.06) : alpha(theme.palette.warning.main, 0.06), border: `1px solid ${isGratuit ? alpha(theme.palette.success.main, 0.15) : alpha(theme.palette.warning.main, 0.15)}` }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <IconCreditCard size={14} color={isGratuit ? theme.palette.success.dark : '#ff6600'} />
                          <Typography variant="body2" fontWeight={900} color={isGratuit ? 'success.dark' : undefined} sx={!isGratuit ? { color: '#e05a00' } : {}}>
                            {isGratuit ? 'Consultation gratuite' : `${formatMontant(tarif)} FCFA`}
                          </Typography>
                        </Stack>
                      </Box>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        );

      // ── ÉTAPE 5 : Confirmation ────────────────────────────────────────────────
      case 5: {
        const tarif = Number(selectedPro?.tarif_consultation || 0);
        const isGratuit = tarif === 0;
        const estMedecin = selectedPro?.type_professionnel !== 'INFIRMIER';
        const rows = [
          { icon: IconBuildingHospital, label: 'Centre de santé',  value: selectedCentre?.nom,  sub: selectedCentre?.ville, color: 'primary' },
          { icon: typeRdv === 'TELECONSULTATION' ? IconDeviceLaptop : IconBuildingHospital,
            label: 'Type de consultation',
            value: typeRdv === 'PRESENTIEL' ? 'Consultation présentielle' : 'Téléconsultation',
            color: typeRdv === 'TELECONSULTATION' ? 'success' : 'primary' },
          { icon: IconUser,           label: 'Professionnel de santé', value: `${estMedecin ? 'Dr. ' : ''}${selectedPro?.prenom} ${selectedPro?.nom}`, sub: selectedPro?.specialite, color: 'primary' },
          { icon: IconCalendarEvent,  label: 'Date',              value: formatDateMedium(dateRdv), color: 'primary' },
          { icon: IconClock,          label: 'Heure',             value: selectedPro?.creneau_heure_debut, color: 'primary' },
        ];

        return (
          <Box sx={{ maxWidth: 680, mx: 'auto' }}>
            {/* Ticket de confirmation */}
            <Box sx={{ borderRadius: 3, overflow: 'hidden', boxShadow: theme.shadows[3], mb: 2.5 }}>
              {/* Header ticket */}
              <Box sx={{ p: { xs: 2, sm: 2.5 }, bgcolor: theme.palette.primary.main, color: '#fff', textAlign: 'center' }}>
                <IconCalendarCheck size={32} color="rgba(255,255,255,0.9)" />
                <Typography variant="h5" fontWeight={900} color="#fff" mt={1}>Récapitulatif de votre RDV</Typography>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', mt: 0.25 }}>Vérifiez les informations avant de confirmer</Typography>
              </Box>

              {/* Détails */}
              <Box sx={{ bgcolor: 'background.paper' }}>
                {rows.map(({ icon: Icon, label, value, sub, color }, i) => (
                  <Box key={i}>
                    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: { xs: 1.75, sm: 2.5 }, py: 1.75 }}>
                      <Box sx={{ p: 0.875, borderRadius: 1.5, bgcolor: alpha(theme.palette[color]?.main || theme.palette.primary.main, 0.1), flexShrink: 0 }}>
                        <Icon size={16} color={theme.palette[color]?.main || theme.palette.primary.main} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.3} display="block">{label}</Typography>
                        <Typography variant="body2" fontWeight={800} sx={{ wordBreak: 'break-word' }}>{value}</Typography>
                        {sub && <Typography variant="caption" color="text.secondary" display="block">{sub}</Typography>}
                      </Box>
                    </Stack>
                    {i < rows.length - 1 && <Divider sx={{ mx: { xs: 1.75, sm: 2.5 } }} />}
                  </Box>
                ))}

                {/* Motif */}
                <Divider sx={{ mx: { xs: 1.75, sm: 2.5 } }} />
                <Box sx={{ px: { xs: 1.75, sm: 2.5 }, py: 1.75 }}>
                  <Stack direction="row" spacing={1.5} alignItems="flex-start">
                    <Box sx={{ p: 0.875, borderRadius: 1.5, bgcolor: alpha(theme.palette.grey[500], 0.08), flexShrink: 0 }}>
                      <IconFileText size={16} color={theme.palette.text.secondary} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.3} display="block">Motif</Typography>
                      <Typography variant="body2" fontStyle="italic" color="text.secondary" mt={0.25} sx={{ wordBreak: 'break-word' }}>"{motif}"</Typography>
                    </Box>
                  </Stack>
                </Box>

                {/* Montant */}
                <Box sx={{ px: { xs: 1.75, sm: 2.5 }, py: 2, bgcolor: isGratuit ? alpha(theme.palette.success.main, 0.06) : alpha('#ff6600', 0.05), borderTop: `1px solid ${theme.palette.divider}` }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <IconCreditCard size={18} color={isGratuit ? theme.palette.success.main : '#ff6600'} />
                      <Typography variant="subtitle1" fontWeight={700}>Montant à régler</Typography>
                    </Stack>
                    <Typography variant="h4" fontWeight={900} color={isGratuit ? 'success.main' : undefined} sx={!isGratuit ? { color: '#e05a00' } : {}}>
                      {isGratuit ? 'GRATUIT' : `${formatMontant(tarif)} FCFA`}
                    </Typography>
                  </Stack>
                </Box>
              </Box>
            </Box>

            {/* Info paiement */}
            {!isGratuit && (
              <Box sx={{ p: 2.5, borderRadius: 2.5, border: '2px solid #ff6600', bgcolor: alpha('#ff6600', 0.04) }}>
                <Stack direction="row" spacing={2} alignItems="flex-start">
                  <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: alpha('#ff6600', 0.1), flexShrink: 0 }}>
                    <IconCreditCard size={20} color="#ff6600" />
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#ff6600' }}>Paiement sécurisé via LigdiCash</Typography>
                    <Typography variant="body2" color="text.secondary" mt={0.5}>
                      En confirmant, votre RDV est enregistré et vous serez redirigé vers LigdiCash pour payer via <strong>Orange Money</strong>, <strong>Moov Money</strong> ou <strong>Coris Money</strong>.
                    </Typography>
                    <Typography variant="caption" color="text.disabled" display="block" mt={0.5}>
                      Vous pouvez aussi payer plus tard depuis la page "Mes paiements".
                    </Typography>
                  </Box>
                </Stack>
              </Box>
            )}
            {isGratuit && (
              <Alert severity="success" sx={{ borderRadius: 2.5, mb: 2 }} icon={<IconCheck size={18} />}>
                Ce professionnel propose des consultations gratuites. Votre RDV sera <strong>confirmé immédiatement</strong>.
              </Alert>
            )}

            {/* ── CHECKBOX DE VALIDATION ── */}
            <Box sx={{
              mt: 2, p: 2.5, borderRadius: 2.5,
              border: `2px solid`,
              borderColor: confirmedRecap ? theme.palette.primary.main : theme.palette.divider,
              bgcolor: confirmedRecap ? alpha(theme.palette.primary.main, 0.04) : 'background.paper',
              transition: 'all 0.25s ease',
              boxShadow: confirmedRecap ? `0 0 0 4px ${alpha(theme.palette.primary.main, 0.08)}` : 'none',
            }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={confirmedRecap}
                    onChange={e => setConfirmedRecap(e.target.checked)}
                    color="primary"
                    sx={{ alignSelf: 'flex-start', mt: -0.5 }}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2" fontWeight={700} color="text.primary" lineHeight={1.5}>
                      J'ai vérifié toutes les informations ci-dessus et je confirme vouloir prendre ce rendez-vous
                      {tarif > 0 ? ` pour un montant de ${formatMontant(tarif)} FCFA` : ''}.
                    </Typography>
                    {tarif > 0 && (
                      <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                        Vous serez redirigé vers LigdiCash pour finaliser le paiement.
                      </Typography>
                    )}
                  </Box>
                }
                sx={{ alignItems: 'flex-start', m: 0, gap: 0.5 }}
              />
            </Box>
          </Box>
        );
      }

      default: return null;
    }
  };

  // ── RENDU PRINCIPAL ───────────────────────────────────────────────────────────

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3, color: '#fff',
        position: 'relative', overflow: 'hidden',
        boxShadow: `0 8px 32px ${alpha(theme.palette.primary.main, 0.28)}`,
        '&::before': { content: '""', position: 'absolute', top: -50, right: -30, width: 220, height: 220, borderRadius: '50%', background: 'rgba(255,255,255,0.07)', pointerEvents: 'none' },
        '&::after':  { content: '""', position: 'absolute', bottom: -60, right: 140, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' },
      }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={3}>
          <Box sx={{ zIndex: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" mb={0.5}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)' }}>
                <IconCalendarEvent size={22} color="#fff" />
              </Box>
              <Typography variant="h4" fontWeight={900} sx={{ color: '#fff' }}>Mes Rendez-vous</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              {counts.TOUS} rendez-vous au total · {counts.EN_ATTENTE} en attente de confirmation
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{counts.CONFIRME}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#4ADE80' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Confirmés</Typography>
              </Stack>
            </Box>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{counts.EN_ATTENTE}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#F59E0B' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>En attente</Typography>
              </Stack>
            </Box>
            <Button startIcon={<IconCalendarPlus size={15} />} onClick={handleOpen}
              sx={{ bgcolor: '#fff', color: theme.palette.primary.dark, fontWeight: 800, borderRadius: 2.5, px: 2.5, py: 1.3, fontSize: 13, boxShadow: '0 4px 16px rgba(0,0,0,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.92)' } }}>
              Nouveau RDV
            </Button>
            <Tooltip title="Actualiser">
              <IconButton onClick={chargerDonnees} size="small"
                sx={{ bgcolor: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' } }}>
                <IconRefresh size={18} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {/* ── MINI STAT CARDS ───────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(5, 1fr)' }, gap: 2, mb: 3 }}>
        <MiniCount value={counts.TOUS}       label="Total"      color="primary"   icon={IconCalendarEvent} />
        <MiniCount value={counts.EN_ATTENTE} label="En attente" color="warning"   icon={IconClock} />
        <MiniCount value={counts.CONFIRME}   label="Confirmés"  color="info"      icon={IconCalendarCheck} />
        <MiniCount value={counts.TERMINE}    label="Terminés"   color="success"   icon={IconCalendarTime} />
        <MiniCount value={counts.ANNULE}     label="Annulés"    color="error"     icon={IconCalendarOff} />
      </Box>

      {successMsg && <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setSuccessMsg('')}>{successMsg}</Alert>}
      {error && <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── TABLE ─────────────────────────────────────────────────────────── */}
      <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
        <Tabs value={tabIndex} onChange={(_, v) => setTabIndex(v)} variant="scrollable" scrollButtons="auto"
          sx={{
            borderBottom: `1px solid ${theme.palette.divider}`, px: 1,
            '& .MuiTab-root': { fontWeight: 700, fontSize: 13, minHeight: 52, textTransform: 'none' },
            '& .Mui-selected': { color: theme.palette.primary.main },
            '& .MuiTabs-indicator': { bgcolor: theme.palette.primary.main, height: 3, borderRadius: '3px 3px 0 0' },
          }}>
          {[
            { label: 'Tous', count: counts.TOUS },
            { label: 'En attente', count: counts.EN_ATTENTE },
            { label: 'Confirmés',  count: counts.CONFIRME },
            { label: 'Terminés',   count: counts.TERMINE },
            { label: 'Annulés',    count: counts.ANNULE },
          ].map(({ label, count }) => (
            <Tab key={label} label={
              <Stack direction="row" spacing={0.75} alignItems="center">
                <span>{label}</span>
                {count > 0 && <Chip label={count} size="small" sx={{ height: 18, fontSize: 11, fontWeight: 700, '& .MuiChip-label': { px: 0.75 } }} />}
              </Stack>
            } sx={{ minHeight: 52, fontWeight: 700 }} />
          ))}
        </Tabs>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8, flexDirection: 'column', gap: 2 }}>
            <CircularProgress size={36} />
            <Typography variant="body2" color="text.secondary" fontWeight={600}>Chargement de vos rendez-vous…</Typography>
          </Box>
        ) : rdvsFiltres.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 9, px: 3 }}>
            <Box sx={{ width: 88, height: 88, borderRadius: '50%', bgcolor: alpha(theme.palette.grey[500], 0.07), mx: 'auto', mb: 2.5, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IconCalendarEvent size={44} color={theme.palette.grey[300]} />
            </Box>
            <Typography variant="h6" fontWeight={700} color="text.secondary">Aucun rendez-vous trouvé</Typography>
            <Typography variant="body2" color="text.disabled" mt={0.5} mb={3}>
              {tabIndex === 0 ? "Vous n'avez pas encore de rendez-vous." : "Aucun rendez-vous dans cette catégorie."}
            </Typography>
            <Button variant="contained" sx={{ borderRadius: 2, fontWeight: 700 }}
              startIcon={<IconCalendarPlus size={16} />} onClick={handleOpen}>
              Prendre un rendez-vous
            </Button>
          </Box>
        ) : (
          <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
            <Typography variant="caption" fontWeight={800} color="text.disabled" letterSpacing={0.8}
              textTransform="uppercase" display="block" mb={1.5}>
              {rdvsFiltres.length} rendez-vous
            </Typography>

            <Stack spacing={1.25}>
              {rdvsFiltres.map(rdv => {
                const statusCfg = ({
                  EN_ATTENTE: { borderColor: theme.palette.warning.main, bg: alpha(theme.palette.warning.main, 0.06) },
                  CONFIRME:   { borderColor: theme.palette.primary.main, bg: alpha(theme.palette.primary.main, 0.05) },
                  TERMINE:    { borderColor: theme.palette.success.main, bg: alpha(theme.palette.success.main, 0.05) },
                  ANNULE:     { borderColor: theme.palette.error.main,   bg: alpha(theme.palette.error.main,   0.04) },
                })[rdv.statut] || { borderColor: theme.palette.grey[400], bg: alpha(theme.palette.grey[400], 0.06) };

                const dateObj  = rdv.date ? new Date(rdv.date + 'T00:00:00') : null;
                const dayNum   = dateObj ? dateObj.getDate() : '—';
                const monthStr = dateObj ? dateObj.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').toUpperCase() : '';
                const yearStr  = dateObj ? dateObj.getFullYear() : '';
                const initials = (rdv.medecin || 'M').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'M';

                return (
                  <Box key={rdv.id} sx={{
                    borderRadius: 2.5, bgcolor: 'background.paper',
                    border: `1px solid ${alpha(statusCfg.borderColor, 0.2)}`,
                    borderLeft: `5px solid ${statusCfg.borderColor}`,
                    display: 'flex', alignItems: 'center',
                    gap: { xs: 1.25, sm: 2 }, p: { xs: 1.5, sm: 2 },
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      boxShadow: `0 4px 18px ${alpha(statusCfg.borderColor, 0.15)}`,
                      transform: 'translateY(-1px)',
                    },
                  }}>

                    {/* ── Boîte date ── */}
                    <Box sx={{
                      minWidth: 58, textAlign: 'center', flexShrink: 0,
                      py: 1.25, px: 0.75, borderRadius: 2,
                      bgcolor: statusCfg.bg,
                      border: `1px solid ${alpha(statusCfg.borderColor, 0.15)}`,
                    }}>
                      <Typography variant="h3" fontWeight={900} lineHeight={1} sx={{ color: statusCfg.borderColor }}>{dayNum}</Typography>
                      <Typography fontWeight={800} display="block" sx={{ color: statusCfg.borderColor, fontSize: 9.5, letterSpacing: 0.8, mt: 0.25 }}>{monthStr}</Typography>
                      <Typography fontWeight={600} display="block" sx={{ color: 'text.disabled', fontSize: 9 }}>{yearStr}</Typography>
                      {rdv.heure && (
                        <Box sx={{ mt: 0.75, pt: 0.75, borderTop: `1px solid ${alpha(statusCfg.borderColor, 0.18)}` }}>
                          <Stack direction="row" spacing={0.4} alignItems="center" justifyContent="center">
                            <IconClock size={9} color={theme.palette.text.secondary} />
                            <Typography fontWeight={800} sx={{ color: 'text.secondary', fontSize: 10.5 }}>{rdv.heure}</Typography>
                          </Stack>
                        </Box>
                      )}
                    </Box>

                    {/* ── Infos médecin ── */}
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                      <Avatar sx={{
                        width: 44, height: 44, fontWeight: 900, fontSize: 15, flexShrink: 0,
                        bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.dark',
                      }}>{initials}</Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" fontWeight={800} noWrap>{rdv.medecin}</Typography>
                        {rdv.specialite && (
                          <Typography variant="caption" color="text.secondary" noWrap display="block">{rdv.specialite}</Typography>
                        )}
                        <Stack direction="row" spacing={0.6} alignItems="center" mt={0.3}>
                          <IconBuildingHospital size={11} color={theme.palette.text.disabled} />
                          <Typography variant="caption" color="text.disabled" noWrap>{rdv.centre || '—'}</Typography>
                        </Stack>
                      </Box>
                    </Stack>

                    {/* ── Type + Statut (masqué sur mobile) ── */}
                    <Stack spacing={0.75} sx={{ flexShrink: 0, display: { xs: 'none', md: 'flex' } }}>
                      <TypeChip type={rdv.type} />
                      <StatutChip statut={rdv.statut} />
                    </Stack>

                    {/* ── Actions ── */}
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
                      {rdv.statut === 'EN_ATTENTE' && (
                        <Tooltip title="Annuler ce rendez-vous">
                          <Button size="small" color="error" variant="outlined"
                            startIcon={<IconX size={13} />} onClick={() => handleCancelRdv(rdv)}
                            sx={{ fontWeight: 700, borderRadius: 1.5, fontSize: 12, whiteSpace: 'nowrap' }}>
                            Annuler
                          </Button>
                        </Tooltip>
                      )}
                      {rdv.statut === 'CONFIRME' && rdv.type === 'TELECONSULTATION' && (
                        <Button size="small" color="success" variant="contained"
                          startIcon={<IconVideo size={13} />} onClick={() => handleJoinTeleconsult(rdv)}
                          sx={{ fontWeight: 800, borderRadius: 1.5, fontSize: 12, whiteSpace: 'nowrap' }}>
                          Rejoindre
                        </Button>
                      )}
                      {rdv.statut === 'CONFIRME' && rdv.type === 'PRESENTIEL' && (
                        <Button size="small" color="primary" variant="outlined"
                          startIcon={<IconEye size={13} />} onClick={() => { setDetailsRdv(rdv); setDetailsOpen(true); }}
                          sx={{ fontWeight: 700, borderRadius: 1.5, fontSize: 12, whiteSpace: 'nowrap' }}>
                          Détails
                        </Button>
                      )}
                      {rdv.statut === 'TERMINE' && (
                        <Button size="small" color="warning" variant="outlined"
                          startIcon={<IconStar size={13} />} onClick={() => handleOpenEval(rdv)}
                          sx={{ fontWeight: 700, borderRadius: 1.5, fontSize: 12, whiteSpace: 'nowrap' }}>
                          Évaluer
                        </Button>
                      )}
                      {rdv.statut === 'ANNULE' && (
                        <Typography variant="caption" color="text.disabled" sx={{ px: 0.5 }}>—</Typography>
                      )}
                    </Stack>

                  </Box>
                );
              })}
            </Stack>
          </Box>
        )}
      </Box>

      {/* FAB */}
      <Fab color="primary" onClick={handleOpen}
        sx={{ position: 'fixed', bottom: 24, right: 24, boxShadow: `0 6px 20px ${alpha(theme.palette.primary.main, 0.4)}`, transition: 'all 0.2s', '&:hover': { transform: 'scale(1.07)' } }}>
        <IconCalendarPlus size={24} />
      </Fab>

      {/* ══════════════════════════════════════════════════════════════════════
          DIALOG PRISE DE RDV — REDESIGNÉ
      ══════════════════════════════════════════════════════════════════════ */}
      <Dialog open={open} onClose={handleClose} fullScreen PaperProps={{ sx: { bgcolor: 'background.default' } }}>
        <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>

          {/* ── EN-TÊTE ─────────────────────────────────────────────────── */}
          <Box sx={{
            background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
            color: '#fff',
            px: { xs: 2, sm: 3 },
            pt: { xs: 2, sm: 2.5 },
            pb: 1.75,
            position: 'relative',
            overflow: 'hidden',
            '&::before': { content: '""', position: 'absolute', top: -40, right: -20, width: 140, height: 140, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', pointerEvents: 'none' },
          }}>
            <Stack direction="row" alignItems="flex-start" justifyContent="space-between" mb={2} sx={{ position: 'relative', zIndex: 1 }}>
              <Stack direction="row" spacing={1.75} alignItems="center">
                <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: 'rgba(255,255,255,0.15)', border: '1.5px solid rgba(255,255,255,0.25)', flexShrink: 0 }}>
                  <IconCalendarPlus size={20} color="#fff" />
                </Box>
                <Box>
                  <Typography variant="overline" sx={{ color: 'rgba(255,255,255,0.65)', fontSize: 10, letterSpacing: 2, lineHeight: 1, display: 'block' }}>
                    Étape {activeStep + 1} sur {STEPS_CONFIG.length}
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="#fff" lineHeight={1.15}>
                    {STEPS_CONFIG[activeStep].label}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.72)', display: 'block', mt: 0.15 }}>
                    {STEPS_CONFIG[activeStep].desc}
                  </Typography>
                </Box>
              </Stack>
              <IconButton onClick={handleClose} disabled={saving}
                sx={{ color: '#fff', bgcolor: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' }, borderRadius: 2, mt: -0.5, flexShrink: 0 }}>
                <IconX size={20} />
              </IconButton>
            </Stack>

            <Box sx={{ position: 'relative', zIndex: 1 }}>
              <StepIndicator activeStep={activeStep} />
            </Box>
          </Box>

          {/* ── CORPS ───────────────────────────────────────────────────── */}
          <Box sx={{ flexGrow: 1, overflowY: 'auto', p: { xs: 2, sm: 3, md: 4 } }}>
            <Box sx={{ maxWidth: 900, mx: 'auto' }}>
              {error && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>
              )}
              {renderStep()}
            </Box>
          </Box>

          {/* ── PIED DE PAGE ────────────────────────────────────────────── */}
          <Box sx={{
            borderTop: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper',
            px: { xs: 2, sm: 3 }, py: { xs: 1.75, sm: 2 },
            boxShadow: '0 -4px 20px rgba(0,0,0,0.06)',
          }}>
            <Box sx={{ maxWidth: 900, mx: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
              <Button variant="outlined" color="secondary" onClick={handleClose} disabled={saving}
                sx={{ borderRadius: 2, fontWeight: 700, px: 2.5 }}>
                Annuler
              </Button>

              <Stack direction="row" spacing={1.5} alignItems="center">
                <Button variant="outlined" disabled={activeStep === 0 || saving}
                  startIcon={<IconChevronLeft size={16} />}
                  onClick={() => setActiveStep(prev => prev - 1)}
                  sx={{ borderRadius: 2, fontWeight: 700 }}>
                  Retour
                </Button>

                {activeStep < STEPS_CONFIG.length - 1 ? (
                  <Button variant="contained"
                    disabled={!canNext || saving || loadingPros}
                    onClick={handleNext}
                    endIcon={activeStep === 3 && loadingPros
                      ? <CircularProgress size={16} color="inherit" />
                      : <IconChevronRight size={16} />}
                    sx={{ borderRadius: 2, fontWeight: 800, px: 3, minWidth: 150 }}>
                    {activeStep === 3
                      ? (loadingPros ? 'Recherche…' : 'Chercher des pros')
                      : 'Suivant'}
                  </Button>
                ) : (() => {
                  const tarif = Number(selectedPro?.tarif_consultation || 0);
                  const isLoading = saving || redirectingPayment;
                  return (
                    <Button variant="contained"
                      color={tarif > 0 ? 'warning' : 'success'}
                      disabled={isLoading || !confirmedRecap}
                      onClick={handleSubmit}
                      startIcon={isLoading
                        ? <CircularProgress size={16} color="inherit" />
                        : tarif > 0 ? <IconExternalLink size={18} /> : <IconCheck size={18} />}
                      sx={{
                        borderRadius: 2, fontWeight: 900, px: 3, minWidth: 200,
                        ...(tarif > 0 ? { bgcolor: '#ff6600', '&:hover': { bgcolor: '#e55a00' }, color: '#fff' } : {})
                      }}>
                      {isLoading
                        ? (redirectingPayment ? 'Redirection LigdiCash…' : 'Enregistrement…')
                        : tarif > 0 ? `Confirmer & payer ${formatMontant(tarif)} F` : 'Confirmer le RDV'}
                    </Button>
                  );
                })()}
              </Stack>
            </Box>
          </Box>
        </Box>
      </Dialog>

      {/* ── DIALOG ÉVALUATION ─────────────────────────────────────────────── */}
      <Dialog open={evalOpen} onClose={() => !saving && setEvalOpen(false)} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Évaluer votre consultation</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={3} alignItems="center" sx={{ mt: 1, py: 1 }}>
            <Typography variant="body2" align="center" color="text.secondary">Votre avis améliore le service Keneya.</Typography>
            <Rating name="eval-note" value={evalNote} onChange={(_, v) => setEvalNote(v)} size="large" precision={1} />
            <TextField label="Commentaire" multiline minRows={3} value={evalComment}
              onChange={e => setEvalComment(e.target.value)} fullWidth
              placeholder="Comment s'est passée votre consultation ?" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setEvalOpen(false)} disabled={saving}>Annuler</Button>
          <Button variant="contained" onClick={handleSubmitEval} disabled={saving} sx={{ borderRadius: 2 }}>Envoyer</Button>
        </DialogActions>
      </Dialog>

      {/* ── DIALOG DÉTAILS PRÉSENTIEL ─────────────────────────────────────── */}
      <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconMap size={22} color={theme.palette.primary.main} /> Détails du rendez-vous
        </DialogTitle>
        <DialogContent dividers>
          {detailsRdv && (
            <Stack spacing={2.5}>
              {[
                { label: 'Médecin', value: detailsRdv.medecin, sub: detailsRdv.specialite },
                { label: 'Centre de santé', value: detailsRdv.centre },
                { label: 'Date & Heure', value: `Le ${formatDateMedium(detailsRdv.date)} à ${detailsRdv.heure}` },
                { label: 'Motif', value: `"${detailsRdv.motif || 'Aucun motif renseigné'}"`, italic: true },
              ].map(({ label, value, sub, italic }) => (
                <Box key={label}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase">{label}</Typography>
                  <Typography variant="body1" fontWeight={600} fontStyle={italic ? 'italic' : 'normal'} mt={0.25}>{value}</Typography>
                  {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsOpen(false)} variant="outlined" sx={{ borderRadius: 2 }}>Fermer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
