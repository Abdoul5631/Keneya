import { useState, useEffect, useCallback } from 'react';
import {
  Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle,
  Stack, TextField, Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconStar, IconStarFilled, IconStethoscope,
  IconCalendarEvent, IconCheck, IconMessageCircle
} from '@tabler/icons-react';

import {
  mesEvaluations, creerEvaluation,
  prescriptionsAEvaluer, evaluerPrescription, mesEvaluationsPrescriptions,
} from 'api/evaluations';
import { mesRendezVous } from 'api/rendezvous';
import { normalizeList } from 'utils/authRoutes';

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatDate(d) {
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d));
  } catch { return d; }
}

function noteLabel(n) {
  return ['', '😞 Très insatisfait', '😐 Insatisfait', '🙂 Correct', '😊 Satisfait', '🤩 Excellent !'][n] || '';
}

const EFFICACITES = [
  { value: 'TRES_BIEN',          label: 'Guérison complète',     color: '#2e7d32' },
  { value: 'BIEN',               label: 'Amélioration notable',   color: '#1976d2' },
  { value: 'MOYEN',              label: 'Amélioration partielle', color: '#f57c00' },
  { value: 'PAS_BIEN',           label: "Peu d'effet",            color: '#c62828' },
  { value: 'EFFETS_SECONDAIRES', label: 'Effets secondaires',     color: '#6a1b9a' },
];

// ── Étoiles ────────────────────────────────────────────────────────────────────

function StarPicker({ value, hover, onChange, onHover }) {
  return (
    <Stack direction="row" spacing={0.75} justifyContent="center">
      {[1, 2, 3, 4, 5].map((s) => (
        <Box key={s}
          onClick={() => onChange(s)}
          onMouseEnter={() => onHover(s)}
          onMouseLeave={() => onHover(0)}
          sx={{ cursor: 'pointer', transition: 'transform 0.12s', '&:hover': { transform: 'scale(1.3)' } }}
        >
          {s <= (hover || value)
            ? <IconStarFilled size={40} color="#FFB81C" />
            : <IconStar       size={40} color="#d0d0d0" />}
        </Box>
      ))}
    </Stack>
  );
}

function StarDisplay({ value, size = 15 }) {
  return (
    <Stack direction="row" spacing={0.25}>
      {[1, 2, 3, 4, 5].map((s) => (
        <IconStarFilled key={s} size={size} color={s <= value ? '#FFB81C' : '#e0e0e0'} />
      ))}
    </Stack>
  );
}

// ── Carte "À évaluer" ─────────────────────────────────────────────────────────

function CardAEvaluer({ icon: Icon, iconColor, titre, sous_titre, detail, badge, onEvaluer }) {
  const theme = useTheme();
  return (
    <Card elevation={0} sx={{
      border: `2px solid ${alpha(theme.palette.warning.main, 0.3)}`,
      borderRadius: 3,
      bgcolor: alpha(theme.palette.warning.main, 0.03),
      display: 'flex', flexDirection: 'column',
    }}>
      <CardContent sx={{ flex: 1, pb: 1 }}>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1.5} alignItems="flex-start">
            <Avatar sx={{ bgcolor: alpha(iconColor, 0.12), color: iconColor, width: 42, height: 42, flexShrink: 0 }}>
              <Icon size={20} />
            </Avatar>
            <Box flex={1} minWidth={0}>
              <Typography variant="subtitle2" fontWeight={700} noWrap>{titre}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap>{sous_titre}</Typography>
            </Box>
          </Stack>
          {detail && (
            <Box sx={{ bgcolor: 'background.paper', borderRadius: 1.5, p: 1.25, border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="caption" color="text.secondary" display="block">{detail.label}</Typography>
              <Typography variant="body2" fontWeight={600} color="warning.dark">{detail.value}</Typography>
            </Box>
          )}
          {badge && (
            <Chip label={badge} size="small"
              sx={{ alignSelf: 'flex-start', bgcolor: alpha(theme.palette.warning.main, 0.1), color: 'warning.dark', fontWeight: 700, fontSize: 11 }} />
          )}
        </Stack>
      </CardContent>
      <Box sx={{ p: 2, pt: 0.5 }}>
        <Button fullWidth variant="contained" color="warning"
          startIcon={<IconStar size={15} />}
          onClick={onEvaluer}
          sx={{ borderRadius: 2, fontWeight: 700, color: '#fff' }}>
          Donner mon avis
        </Button>
      </Box>
    </Card>
  );
}

// ==============================|| ÉVALUATIONS PATIENT ||============================== //

export default function Evaluations() {
  const theme = useTheme();

  const [rdvsAEvaluer,   setRdvsAEvaluer]   = useState([]);
  const [prescAEvaluer,  setPrescAEvaluer]  = useState([]);
  const [evalRdvs,       setEvalRdvs]       = useState([]);
  const [evalPrescs,     setEvalPrescs]     = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [success,        setSuccess]        = useState('');

  // Dialog
  const [open,         setOpen]         = useState(false);
  const [mode,         setMode]         = useState('rdv'); // 'rdv' | 'presc'
  const [selected,     setSelected]     = useState(null);
  const [note,         setNote]         = useState(5);
  const [hover,        setHover]        = useState(0);
  const [efficacite,   setEfficacite]   = useState('');
  const [commentaire,  setCommentaire]  = useState('');
  const [saving,       setSaving]       = useState(false);
  const [dialogError,  setDialogError]  = useState('');

  const charger = useCallback(async () => {
    setLoading(true);
    try {
      const [rdvRes, evalRdvRes, prescRes, evalPrescRes] = await Promise.all([
        mesRendezVous().catch(() => ({ data: [] })),
        mesEvaluations().catch(() => ({ data: [] })),
        prescriptionsAEvaluer().catch(() => ({ data: [] })),
        mesEvaluationsPrescriptions().catch(() => ({ data: [] })),
      ]);

      const tousRdvs  = normalizeList(rdvRes.data);
      const dejaEvalu = normalizeList(evalRdvRes.data).map(e => e.rendez_vous);

      // RDVs terminés pas encore évalués
      const rdvsDone = tousRdvs.filter(r =>
        r.statut === 'TERMINE' && !dejaEvalu.includes(r.id)
      );

      setRdvsAEvaluer(rdvsDone);
      setEvalRdvs(normalizeList(evalRdvRes.data));
      setPrescAEvaluer(normalizeList(prescRes.data));
      setEvalPrescs(normalizeList(evalPrescRes.data));
    } catch {
      // silencieux
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const openRdvDialog = (rdv) => {
    setMode('rdv');
    setSelected(rdv);
    setNote(5); setHover(0); setCommentaire(''); setDialogError('');
    setOpen(true);
  };

  const openPrescDialog = (presc) => {
    setMode('presc');
    setSelected(presc);
    setNote(5); setHover(0); setEfficacite(''); setCommentaire(''); setDialogError('');
    setOpen(true);
  };

  const soumettre = async () => {
    if (mode === 'presc' && !efficacite) {
      setDialogError("Veuillez sélectionner l'efficacité du traitement."); return;
    }
    setSaving(true);
    setDialogError('');
    try {
      if (mode === 'rdv') {
        await creerEvaluation({ rendez_vous: selected.id, note, commentaire });
        setRdvsAEvaluer(prev => prev.filter(r => r.id !== selected.id));
      } else {
        await evaluerPrescription({ prescription: selected.id, note_medecin: note, efficacite_traitement: efficacite, commentaire });
        setPrescAEvaluer(prev => prev.filter(p => p.id !== selected.id));
      }
      setOpen(false);
      setSuccess('Merci pour votre évaluation !');
      setTimeout(() => setSuccess(''), 5000);
      charger();
    } catch (err) {
      const d = err.response?.data;
      setDialogError(typeof d === 'object' ? (d.erreur || d.non_field_errors?.[0] || 'Erreur.') : 'Erreur lors de l\'envoi.');
    } finally {
      setSaving(false);
    }
  };

  const totalAEvaluer = rdvsAEvaluer.length + prescAEvaluer.length;
  const totalHistorique = evalRdvs.length + evalPrescs.length;

  if (loading) return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
      <CircularProgress />
    </Box>
  );

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3,
        boxShadow: `0 8px 32px ${alpha(theme.palette.primary.main, 0.28)}`,
        position: 'relative', overflow: 'hidden'
      }}>
        <Box sx={{ position: 'absolute', top: -50, right: -30, width: 200, height: 200, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        <Box sx={{ position: 'absolute', bottom: -60, right: 130, width: 150, height: 150, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={3}>
          <Box sx={{ zIndex: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" mb={0.5}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)' }}>
                <IconStarFilled size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Mes Évaluations</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Notez vos médecins et traitements pour aider la communauté Keneya
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            {totalAEvaluer > 0 && (
              <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
                <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{totalAEvaluer}</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#F59E0B' }} />
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>À évaluer</Typography>
                </Stack>
              </Box>
            )}
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{totalHistorique}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#4ADE80' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Envoyées</Typography>
              </Stack>
            </Box>
          </Stack>
        </Stack>
      </Box>

      {success && <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {/* ── À ÉVALUER ─────────────────────────────────────────────────────── */}
      {totalAEvaluer > 0 && (
        <Box mb={4}>
          <Stack direction="row" spacing={1} alignItems="center" mb={2}>
            <IconStar size={18} color={theme.palette.warning.main} />
            <Typography variant="h6" fontWeight={800}>En attente de votre avis</Typography>
            <Chip label={totalAEvaluer} size="small" color="warning" sx={{ fontWeight: 800, height: 22 }} />
          </Stack>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 2 }}>
            {/* RDVs terminés */}
            {rdvsAEvaluer.map(rdv => (
              <CardAEvaluer key={`rdv-${rdv.id}`}
                icon={IconCalendarEvent}
                iconColor={theme.palette.primary.main}
                titre={rdv.professionnel_nom || rdv.medecin || 'Médecin'}
                sous_titre={rdv.specialite || rdv.type_rdv || 'Consultation'}
                detail={{ label: 'Consultation du', value: formatDate(rdv.date_rdv || rdv.date) }}
                badge="Consultation terminée"
                onEvaluer={() => openRdvDialog(rdv)}
              />
            ))}

            {/* Prescriptions terminées */}
            {prescAEvaluer.map(presc => (
              <CardAEvaluer key={`presc-${presc.id}`}
                icon={IconStethoscope}
                iconColor={theme.palette.success.main}
                titre={presc.medicament || 'Médicament'}
                sous_titre={`${presc.dosage || ''} — ${presc.frequence || ''}`}
                detail={{ label: 'Traitement terminé le', value: formatDate(presc.date_fin_traitement) }}
                badge={`Prescrit par ${presc.professionnel_nom || presc.medecin || '—'}`}
                onEvaluer={() => openPrescDialog(presc)}
              />
            ))}
          </Box>
        </Box>
      )}

      {totalAEvaluer === 0 && totalHistorique === 0 && (
        <Box sx={{ textAlign: 'center', py: 8, borderRadius: 3, border: `2px dashed ${theme.palette.divider}`, bgcolor: 'background.paper' }}>
          <IconStarFilled size={48} color="#e0e0e0" />
          <Typography variant="h6" fontWeight={700} mt={2} mb={0.5}>Aucune évaluation pour l'instant</Typography>
          <Typography color="text.secondary" variant="body2">
            Après une consultation terminée, vous pourrez noter votre médecin ici.
          </Typography>
        </Box>
      )}

      {/* ── HISTORIQUE ────────────────────────────────────────────────────── */}
      {totalHistorique > 0 && (
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" mb={2} mt={totalAEvaluer > 0 ? 1 : 0}>
            <IconCheck size={18} color={theme.palette.success.main} />
            <Typography variant="h6" fontWeight={800}>Historique de mes évaluations</Typography>
            <Chip label={totalHistorique} size="small" color="success" sx={{ fontWeight: 800, height: 22 }} />
          </Stack>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>

            {/* Évaluations RDV */}
            {evalRdvs.map(ev => (
              <Card key={`ev-rdv-${ev.id}`} elevation={0} sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 3 }}>
                <CardContent>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', width: 40, height: 40 }}>
                        <IconCalendarEvent size={18} />
                      </Avatar>
                      <Box flex={1}>
                        <Typography variant="subtitle2" fontWeight={700}>
                          {ev.professionnel_nom || ev.medecin || 'Médecin'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">{formatDate(ev.date_evaluation)}</Typography>
                      </Box>
                      <Chip label="Consultation" size="small" color="primary" variant="outlined" sx={{ fontWeight: 700, fontSize: 10 }} />
                    </Stack>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <StarDisplay value={ev.note} />
                      <Typography variant="body2" fontWeight={700}>{ev.note}/5</Typography>
                      <Typography variant="caption" color="text.secondary">{noteLabel(ev.note)}</Typography>
                    </Stack>
                    {ev.commentaire && (
                      <Box sx={{ bgcolor: 'action.hover', borderRadius: 1.5, p: 1.25 }}>
                        <Stack direction="row" spacing={0.75} alignItems="flex-start">
                          <IconMessageCircle size={13} color={theme.palette.text.disabled} style={{ marginTop: 2, flexShrink: 0 }} />
                          <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
                            "{ev.commentaire}"
                          </Typography>
                        </Stack>
                      </Box>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            ))}

            {/* Évaluations prescriptions */}
            {evalPrescs.map(ev => {
              const eff = EFFICACITES.find(e => e.value === ev.efficacite_traitement);
              return (
                <Card key={`ev-presc-${ev.id}`} elevation={0} sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 3 }}>
                  <CardContent>
                    <Stack spacing={1.5}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar sx={{ bgcolor: alpha(theme.palette.success.main, 0.1), color: 'success.main', width: 40, height: 40 }}>
                          <IconStethoscope size={18} />
                        </Avatar>
                        <Box flex={1}>
                          <Typography variant="subtitle2" fontWeight={700}>{ev.medicament || ev.prescription_nom}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {ev.professionnel_nom || ev.medecin} · {formatDate(ev.date_evaluation)}
                          </Typography>
                        </Box>
                        <Chip label="Traitement" size="small" color="success" variant="outlined" sx={{ fontWeight: 700, fontSize: 10 }} />
                      </Stack>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <StarDisplay value={ev.note_medecin} />
                        <Typography variant="body2" fontWeight={700}>{ev.note_medecin}/5</Typography>
                      </Stack>
                      {eff && (
                        <Chip label={eff.label} size="small"
                          sx={{ alignSelf: 'flex-start', bgcolor: alpha(eff.color, 0.1), color: eff.color, fontWeight: 700, fontSize: 11 }} />
                      )}
                      {ev.commentaire && (
                        <Box sx={{ bgcolor: 'action.hover', borderRadius: 1.5, p: 1.25 }}>
                          <Stack direction="row" spacing={0.75} alignItems="flex-start">
                            <IconMessageCircle size={13} color={theme.palette.text.disabled} style={{ marginTop: 2, flexShrink: 0 }} />
                            <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>"{ev.commentaire}"</Typography>
                          </Stack>
                        </Box>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              );
            })}
          </Box>
        </Box>
      )}

      {/* ── DIALOG ────────────────────────────────────────────────────────── */}
      <Dialog open={open} onClose={() => !saving && setOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800, pb: 0.5 }}>
          {mode === 'rdv' ? 'Évaluer votre consultation' : 'Évaluer votre traitement'}
        </DialogTitle>

        <DialogContent dividers>
          {selected && (
            <Stack spacing={3} pt={1}>

              {/* Récapitulatif */}
              <Box sx={{ bgcolor: alpha(theme.palette.warning.main, 0.06), border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`, borderRadius: 2, p: 2 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  {mode === 'rdv'
                    ? (selected.professionnel_nom || selected.medecin || 'Médecin')
                    : (selected.medicament || 'Médicament')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {mode === 'rdv'
                    ? `Consultation du ${formatDate(selected.date_rdv || selected.date)}`
                    : `Prescrit par ${selected.professionnel_nom || selected.medecin} · fin le ${formatDate(selected.date_fin_traitement)}`}
                </Typography>
              </Box>

              {/* Étoiles */}
              <Box textAlign="center">
                <Typography variant="body2" color="text.secondary" fontWeight={700} mb={1.5}>
                  {mode === 'rdv' ? 'Note pour le médecin' : 'Note globale pour le médecin'}
                </Typography>
                <StarPicker value={note} hover={hover} onChange={setNote} onHover={setHover} />
                <Typography variant="h6" color="warning.dark" fontWeight={800} mt={1}>
                  {noteLabel(hover || note)}
                </Typography>
              </Box>

              {/* Efficacité (prescriptions seulement) */}
              {mode === 'presc' && (
                <Box>
                  <Typography variant="body2" fontWeight={700} color="text.secondary" mb={1}>
                    Efficacité du traitement *
                  </Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                    {EFFICACITES.map(e => (
                      <Box key={e.value}
                        onClick={() => setEfficacite(e.value)}
                        sx={{
                          p: 1.25, borderRadius: 2, cursor: 'pointer', textAlign: 'center',
                          border: `2px solid`,
                          borderColor: efficacite === e.value ? e.color : 'divider',
                          bgcolor: efficacite === e.value ? alpha(e.color, 0.08) : 'background.paper',
                          transition: 'all 0.15s ease',
                        }}>
                        <Typography variant="caption" fontWeight={efficacite === e.value ? 800 : 500}
                          sx={{ color: efficacite === e.value ? e.color : 'text.secondary' }}>
                          {e.label}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}

              {/* Commentaire */}
              <TextField fullWidth multiline rows={3}
                label="Commentaire (optionnel)"
                placeholder="Partagez votre expérience..."
                value={commentaire}
                onChange={e => setCommentaire(e.target.value)}
              />

              {dialogError && <Alert severity="error" sx={{ borderRadius: 2 }}>{dialogError}</Alert>}
            </Stack>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2.5, gap: 1 }}>
          <Button color="inherit" onClick={() => setOpen(false)} disabled={saving}>Annuler</Button>
          <Button variant="contained" color="warning"
            onClick={soumettre}
            disabled={saving || (mode === 'presc' && !efficacite)}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <IconStarFilled size={16} />}
            sx={{ fontWeight: 700, color: '#fff' }}>
            {saving ? 'Envoi...' : 'Envoyer mon évaluation'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
