import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControl, Grid, IconButton, InputLabel,
  MenuItem, Paper, Select, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow,
  TextField, Tooltip, Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconBan, IconCalendarEvent, IconCalendarPlus,
  IconChevronLeft, IconChevronRight, IconCircleCheck,
  IconCircleX, IconClock, IconEye, IconLock, IconLockOpen,
  IconPlus, IconTrash, IconUser
} from '@tabler/icons-react';

import MainCard from 'components/cards/MainCard';
import {
  bloquerCreneau, creerPlageCreneaux, debloquerCreneau,
  detailCreneau, mesCreneaux, supprimerCreneau
} from 'api/rendezvous';
import { normalizeList } from 'utils/authRoutes';
import {
  dureeMinutes, formatHeure, formatWeekLabel,
  genererApercuPlage, getMondayOfWeek, getWeekDays, toDateInput
} from 'utils/creneauSlots';

const DUREES = [15, 20, 30, 45, 60];
const PAUSES = [0, 5, 10, 15, 20, 30];
const MSG_RESERVE = 'Ce créneau est réservé par un patient. Vous ne pouvez pas le modifier.';

function extractError(err) {
  const d = err.response?.data;
  if (d?.erreur) return d.erreur;
  if (typeof d === 'string') return d;
  if (d && typeof d === 'object') {
    const first = Object.values(d)[0];
    if (Array.isArray(first)) return first[0];
    if (typeof first === 'string') return first;
  }
  return err.message || 'Une erreur est survenue.';
}

function estCreneauModifiable(c) {
  return c?.statut === 'DISPONIBLE' || c?.statut === 'BLOQUE';
}

function StatutBadge({ statut }) {
  const theme = useTheme();
  const map = {
    DISPONIBLE: { label: 'Disponible', bg: theme.palette.success.main, icon: <IconCircleCheck size={13} /> },
    RESERVE:    { label: 'Réservé',    bg: theme.palette.warning.main, icon: <IconLock size={13} /> },
    BLOQUE:     { label: 'Bloqué',     bg: theme.palette.error.main,   icon: <IconCircleX size={13} /> },
  };
  const cfg = map[statut] || { label: statut, bg: theme.palette.grey[500], icon: null };
  const chip = (
    <Box sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.5,
      px: 1.2, py: 0.4, borderRadius: 2,
      bgcolor: alpha(cfg.bg, 0.12), color: cfg.bg,
      fontWeight: 700, fontSize: '0.72rem', whiteSpace: 'nowrap'
    }}>
      {cfg.icon}{cfg.label}
    </Box>
  );
  return statut === 'RESERVE'
    ? <Tooltip title={MSG_RESERVE}><span>{chip}</span></Tooltip>
    : chip;
}

function StatutDot({ statut }) {
  const theme = useTheme();
  const color = statut === 'DISPONIBLE' ? theme.palette.success.main
    : statut === 'RESERVE' ? theme.palette.warning.main
    : theme.palette.error.main;
  return <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />;
}

export default function CreneauxMedecin() {
  const theme = useTheme();

  const [weekStart, setWeekStart]         = useState(() => getMondayOfWeek());
  const [creneaux, setCreneaux]           = useState([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [error, setError]                 = useState('');
  const [success, setSuccess]             = useState('');
  const [selectedDayKey, setSelectedDayKey] = useState(() => toDateInput(new Date()));
  const [openForm, setOpenForm]           = useState(false);
  const [openPatient, setOpenPatient]     = useState(false);
  const [creneauDetail, setCreneauDetail] = useState(null);

  const [formPlage, setFormPlage] = useState({
    date: toDateInput(new Date()),
    heure_debut: '08:00',
    heure_fin: '12:00',
    duree: 30,
    pause: 0,
    recurrence: 'AUCUNE'
  });

  const weekDays     = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const weekLabel    = useMemo(() => formatWeekLabel(weekStart), [weekStart]);
  const semaineParam = toDateInput(weekStart);

  const apercu = useMemo(
    () => genererApercuPlage(formPlage.heure_debut, formPlage.heure_fin, formPlage.duree, formPlage.pause),
    [formPlage.heure_debut, formPlage.heure_fin, formPlage.duree, formPlage.pause]
  );

  const charger = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await mesCreneaux({ semaine: semaineParam });
      setCreneaux(normalizeList(res.data));
    } catch (err) { setError(extractError(err)); }
    finally { setLoading(false); }
  }, [semaineParam]);

  useEffect(() => { charger(); }, [charger]);

  useEffect(() => {
    const keys = weekDays.map(d => d.key);
    if (!keys.includes(selectedDayKey)) {
      const today = toDateInput(new Date());
      setSelectedDayKey(keys.includes(today) ? today : keys[0]);
    }
  }, [weekDays, selectedDayKey]);

  const selectedDayMeta = weekDays.find(d => d.key === selectedDayKey);

  const creneauxJourSelectionne = useMemo(() =>
    creneaux.filter(c => c.date_creneau === selectedDayKey)
      .sort((a, b) => String(a.heure_debut).localeCompare(String(b.heure_debut))),
    [creneaux, selectedDayKey]
  );

  const creneauxParJour = useMemo(() => {
    const map = {};
    weekDays.forEach(d => {
      map[d.key] = creneaux.filter(c => c.date_creneau === d.key)
        .sort((a, b) => String(a.heure_debut).localeCompare(String(b.heure_debut)));
    });
    return map;
  }, [creneaux, weekDays]);

  const statsWeek = useMemo(() => ({
    total:       creneaux.length,
    disponibles: creneaux.filter(c => c.statut === 'DISPONIBLE').length,
    reserves:    creneaux.filter(c => c.statut === 'RESERVE').length,
    bloques:     creneaux.filter(c => c.statut === 'BLOQUE').length,
  }), [creneaux]);

  const changerSemaine = (delta) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + delta * 7);
    setWeekStart(d);
  };

  const selectionnerJour = (jour) => {
    setSelectedDayKey(jour.key);
    setFormPlage(f => ({ ...f, date: jour.key }));
  };

  const ouvrirFormPourJour = (jour) => {
    setFormPlage(f => ({ ...f, date: jour.key }));
    setOpenForm(true);
  };

  const assertModifiable = (c) => {
    if (!estCreneauModifiable(c)) { setError(MSG_RESERVE); return false; }
    return true;
  };

  const handleCreerPlage = async () => {
    if (!formPlage.date || !formPlage.heure_debut || !formPlage.heure_fin || apercu.length === 0) {
      setError("Complétez la plage horaire et vérifiez l'aperçu.");
      return;
    }
    setSaving(true); setError(''); setSuccess('');
    try {
      const res = await creerPlageCreneaux({
        date_creneau: formPlage.date,
        heure_debut: formPlage.heure_debut,
        heure_fin: formPlage.heure_fin,
        duree_minutes: Number(formPlage.duree),
        pause_minutes: Number(formPlage.pause),
        recurrence: formPlage.recurrence
      });
      const nb = res.data?.creneaux?.length ?? apercu.length;
      const conflits = res.data?.conflits_ignores?.length;
      setSuccess(conflits
        ? `${nb} créneau(x) créé(s). ${conflits} ignoré(s) (déjà existants).`
        : `${nb} créneau(x) créé(s) avec succès.`
      );
      setOpenForm(false);
      await charger();
    } catch (err) { setError(extractError(err)); }
    finally { setSaving(false); }
  };

  const handleBloquer = async (id) => {
    const c = creneaux.find(x => x.id === id);
    if (!assertModifiable(c)) return;
    setError('');
    try { await bloquerCreneau(id); await charger(); }
    catch (err) { setError(extractError(err)); }
  };

  const handleDebloquer = async (id) => {
    const c = creneaux.find(x => x.id === id);
    if (!assertModifiable(c)) return;
    setError('');
    try { await debloquerCreneau(id); await charger(); }
    catch (err) { setError(extractError(err)); }
  };

  const handleSupprimer = async (c) => {
    if (c.statut === 'RESERVE') { setError(MSG_RESERVE); return; }
    if (!window.confirm('Supprimer ce créneau ?')) return;
    setError('');
    try { await supprimerCreneau(c.id); setSuccess('Créneau supprimé.'); await charger(); }
    catch (err) { setError(extractError(err)); }
  };

  const handleVoirPatient = async (c) => {
    setError('');
    try { const res = await detailCreneau(c.id); setCreneauDetail(res.data); setOpenPatient(true); }
    catch (err) { setError(extractError(err)); }
  };

  const renderActions = (c) => (
    <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
      {c.statut === 'DISPONIBLE' && (<>
        <Tooltip title="Bloquer ce créneau">
          <IconButton size="small" onClick={() => handleBloquer(c.id)}
            sx={{ color: 'warning.main', '&:hover': { bgcolor: alpha(theme.palette.warning.main, 0.1) } }}>
            <IconBan size={17} />
          </IconButton>
        </Tooltip>
        <Tooltip title="Supprimer">
          <IconButton size="small" onClick={() => handleSupprimer(c)}
            sx={{ color: 'error.main', '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.1) } }}>
            <IconTrash size={17} />
          </IconButton>
        </Tooltip>
      </>)}
      {c.statut === 'RESERVE' && (
        <Button size="small" variant="outlined" startIcon={<IconEye size={15} />}
          onClick={() => handleVoirPatient(c)}
          sx={{ borderRadius: 2, fontSize: '0.75rem', px: 1.5 }}>
          Voir patient
        </Button>
      )}
      {c.statut === 'BLOQUE' && (<>
        <Tooltip title="Débloquer">
          <IconButton size="small" onClick={() => handleDebloquer(c.id)}
            sx={{ color: 'success.main', '&:hover': { bgcolor: alpha(theme.palette.success.main, 0.1) } }}>
            <IconLockOpen size={17} />
          </IconButton>
        </Tooltip>
        <Tooltip title="Supprimer">
          <IconButton size="small" onClick={() => handleSupprimer(c)}
            sx={{ color: 'error.main', '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.1) } }}>
            <IconTrash size={17} />
          </IconButton>
        </Tooltip>
      </>)}
    </Stack>
  );

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── BANDEAU HERO ── */}
      <Box sx={{
        background: `linear-gradient(135deg, #0B3D30 0%, #17A077 100%)`,
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3, color: '#fff',
        boxShadow: '0 8px 32px rgba(11,61,48,0.28)',
        position: 'relative', overflow: 'hidden'
      }}>
        <Box sx={{ position: 'absolute', top: -50, right: -30, width: 200, height: 200, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        <Box sx={{ position: 'absolute', bottom: -60, right: 110, width: 150, height: 150, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />

        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={3}>
          {/* Titre + sous-titre */}
          <Box sx={{ zIndex: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" mb={0.5}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)' }}>
                <IconCalendarPlus size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>
                Mes disponibilités
              </Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Gérez vos créneaux — seuls les disponibles sont visibles aux patients
            </Typography>
          </Box>

          {/* Stats + bouton */}
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            {[
              { label: 'Total',       value: statsWeek.total,       dot: 'rgba(255,255,255,0.5)' },
              { label: 'Disponibles', value: statsWeek.disponibles, dot: '#6EDFC0' },
              { label: 'Réservés',    value: statsWeek.reserves,    dot: '#F59E0B' },
              { label: 'Bloqués',     value: statsWeek.bloques,     dot: '#F87171' },
            ].map(s => (
              <Box key={s.label} sx={{
                px: 2, py: 1.25, borderRadius: 2,
                bgcolor: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.18)',
                textAlign: 'center', minWidth: 72,
                backdropFilter: 'blur(8px)'
              }}>
                <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{s.value}</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: s.dot }} />
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>{s.label}</Typography>
                </Stack>
              </Box>
            ))}

            <Button
              variant="contained"
              startIcon={<IconCalendarPlus size={17} />}
              onClick={() => setOpenForm(true)}
              sx={{
                bgcolor: '#fff', color: '#0B3D30',
                fontWeight: 800, borderRadius: 2.5, px: 2.5, py: 1.3,
                fontSize: 13,
                '&:hover': { bgcolor: 'rgba(255,255,255,0.92)', transform: 'translateY(-1px)' },
                boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
                transition: 'all 0.2s'
              }}
            >
              Nouvelle plage
            </Button>
          </Stack>
        </Stack>
      </Box>

      {/* ── ALERTES ── */}
      {success && <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {error   && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── CALENDRIER SEMAINE (pleine largeur) ── */}
      <MainCard sx={{ borderRadius: 3, boxShadow: `0 2px 16px ${alpha(theme.palette.primary.main, 0.08)}` }} contentSX={{ p: 3 }}>

        {/* Navigation semaine */}
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} mb={3} spacing={2}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.12), color: 'primary.main', width: 40, height: 40 }}>
              <IconCalendarEvent size={20} />
            </Avatar>
            <Box>
              <Typography variant="h5" fontWeight={700}>Agenda de la semaine</Typography>
              <Typography variant="caption" color="text.secondary">{weekLabel}</Typography>
            </Box>
          </Stack>

          <Stack direction="row" alignItems="center" spacing={1}>
            <IconButton onClick={() => changerSemaine(-1)} size="small"
              sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 1.5 }}>
              <IconChevronLeft size={18} />
            </IconButton>
            <Button variant="outlined" size="small" onClick={() => setWeekStart(getMondayOfWeek())}
              sx={{ fontSize: '0.78rem', fontWeight: 600, px: 2, borderRadius: 2 }}>
              Aujourd'hui
            </Button>
            <IconButton onClick={() => changerSemaine(1)} size="small"
              sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 1.5 }}>
              <IconChevronRight size={18} />
            </IconButton>
          </Stack>
        </Stack>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {/* Grille 7 jours */}
            <Box sx={{ overflowX: 'auto', pb: 1 }}>
              <Box sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: 1.5,
                minWidth: 560
              }}>
                {weekDays.map((jour) => {
                  const isSelected = selectedDayKey === jour.key;
                  const slots = creneauxParJour[jour.key] || [];
                  const nbDispo   = slots.filter(c => c.statut === 'DISPONIBLE').length;
                  const nbReserve = slots.filter(c => c.statut === 'RESERVE').length;
                  const nbBloque  = slots.filter(c => c.statut === 'BLOQUE').length;

                  return (
                    <Paper
                      key={jour.key}
                      component="button"
                      type="button"
                      onClick={() => selectionnerJour(jour)}
                      elevation={0}
                      sx={{
                        width: '100%', p: 1.75, textAlign: 'center',
                        borderRadius: 2.5, cursor: 'pointer',
                        border: '2px solid',
                        bgcolor: isSelected ? '#0B3D30'
                          : jour.isToday ? alpha('#17A077', 0.06)
                          : 'background.paper',
                        borderColor: isSelected ? '#0B3D30'
                          : jour.isToday ? '#17A077'
                          : theme.palette.divider,
                        transition: 'all 0.18s ease',
                        boxShadow: isSelected ? '0 6px 20px rgba(11,61,48,0.25)' : 'none',
                        '&:hover': {
                          borderColor: '#17A077',
                          bgcolor: isSelected ? '#0B3D30' : alpha('#17A077', 0.07),
                          transform: 'translateY(-2px)',
                          boxShadow: '0 6px 18px rgba(23,160,119,0.2)'
                        }
                      }}
                    >
                      <Typography variant="caption" sx={{
                        fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1,
                        color: isSelected ? 'rgba(255,255,255,0.65)' : jour.isToday ? '#17A077' : 'text.disabled',
                        display: 'block', mb: 0.5, fontSize: 10
                      }}>
                        {jour.nom}
                      </Typography>

                      <Box sx={{
                        width: 36, height: 36, borderRadius: '50%', mx: 'auto', mb: 1,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        bgcolor: isSelected ? 'rgba(255,255,255,0.15)'
                          : jour.isToday ? '#17A077'
                          : 'transparent',
                      }}>
                        <Typography sx={{
                          fontWeight: 900, fontSize: 16,
                          color: isSelected ? '#fff' : jour.isToday ? '#fff' : 'text.primary'
                        }}>
                          {jour.jour}
                        </Typography>
                      </Box>

                      {/* Dots indicateurs */}
                      <Stack direction="row" justifyContent="center" spacing={0.5} mb={0.75} sx={{ minHeight: 8 }}>
                        {nbDispo   > 0 && <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: isSelected ? '#6EDFC0' : '#22c55e' }} />}
                        {nbReserve > 0 && <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: isSelected ? '#FCD34D' : '#F59E0B' }} />}
                        {nbBloque  > 0 && <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: isSelected ? '#FCA5A5' : '#EF4444' }} />}
                      </Stack>

                      {slots.length > 0 ? (
                        <Box sx={{
                          px: 1, py: 0.25, borderRadius: 10, display: 'inline-block',
                          bgcolor: isSelected ? 'rgba(255,255,255,0.18)' : alpha('#17A077', 0.1),
                        }}>
                          <Typography sx={{
                            fontWeight: 700, fontSize: 10,
                            color: isSelected ? 'rgba(255,255,255,0.9)' : '#17A077'
                          }}>
                            {slots.length} créneaux
                          </Typography>
                        </Box>
                      ) : (
                        <Typography sx={{
                          color: isSelected ? 'rgba(255,255,255,0.4)' : 'text.disabled',
                          fontSize: 10
                        }}>
                          —
                        </Typography>
                      )}
                    </Paper>
                  );
                })}
              </Box>
            </Box>

            {/* Légende */}
            <Stack direction="row" spacing={2.5} flexWrap="wrap" sx={{ mt: 2, mb: 3 }}>
              {[
                { color: theme.palette.success.main, label: 'Disponible' },
                { color: theme.palette.warning.main, label: 'Réservé' },
                { color: theme.palette.error.main,   label: 'Bloqué' },
              ].map(l => (
                <Stack key={l.label} direction="row" spacing={0.8} alignItems="center">
                  <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: l.color }} />
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>{l.label}</Typography>
                </Stack>
              ))}
            </Stack>

            <Divider />

            {/* Panneau détail du jour sélectionné */}
            <Box sx={{ mt: 3 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} mb={2} spacing={1}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <IconClock size={18} color={theme.palette.primary.main} />
                  <Typography variant="h6" fontWeight={700} color="primary.main">
                    {selectedDayMeta
                      ? `${selectedDayMeta.nom} ${selectedDayMeta.jour}`
                      : 'Jour sélectionné'}
                  </Typography>
                  {creneauxJourSelectionne.length > 0 && (
                    <Chip
                      label={`${creneauxJourSelectionne.length} créneau${creneauxJourSelectionne.length > 1 ? 'x' : ''}`}
                      size="small" color="primary"
                      sx={{ fontWeight: 700, height: 22, fontSize: '0.7rem' }}
                    />
                  )}
                </Stack>
                <Button
                  size="small" variant="outlined"
                  startIcon={<IconPlus size={14} />}
                  onClick={() => ouvrirFormPourJour(selectedDayMeta || weekDays[0])}
                  sx={{ borderRadius: 2, fontWeight: 600 }}
                >
                  Ajouter ce jour
                </Button>
              </Stack>

              {creneauxJourSelectionne.length === 0 ? (
                <Box sx={{
                  textAlign: 'center', py: 5,
                  border: `1.5px dashed ${theme.palette.divider}`,
                  borderRadius: 2.5
                }}>
                  <IconCalendarEvent size={40} color={theme.palette.grey[300]} />
                  <Typography variant="body2" color="text.secondary" mt={1.5} fontWeight={600}>
                    Aucun créneau pour ce jour
                  </Typography>
                  <Typography variant="caption" color="text.disabled">
                    Cliquez sur "Nouvelle plage" pour en ajouter
                  </Typography>
                  <Box mt={2}>
                    <Button size="small" variant="contained"
                      startIcon={<IconPlus size={14} />}
                      onClick={() => ouvrirFormPourJour(selectedDayMeta || weekDays[0])}
                      sx={{ borderRadius: 2 }}>
                      Ajouter une plage
                    </Button>
                  </Box>
                </Box>
              ) : (
                <Box sx={{ border: `1.5px solid ${alpha(theme.palette.primary.main, 0.15)}`, borderRadius: 2.5, overflow: 'hidden' }}>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                          <TableCell sx={{ fontWeight: 700, py: 1.5 }}>Horaire</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Durée</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Statut</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {creneauxJourSelectionne.map((c) => (
                          <TableRow key={c.id} hover={estCreneauModifiable(c)}
                            sx={{
                              bgcolor: c.statut === 'RESERVE' ? alpha(theme.palette.warning.main, 0.03) : undefined,
                              '&:last-child td': { border: 0 }
                            }}>
                            <TableCell>
                              <Stack direction="row" spacing={1} alignItems="center">
                                <StatutDot statut={c.statut} />
                                <Typography variant="body2" fontWeight={700}>
                                  {formatHeure(c.heure_debut)} – {formatHeure(c.heure_fin)}
                                </Typography>
                              </Stack>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" color="text.secondary">
                                {c.duree_minutes ?? dureeMinutes(c.heure_debut, c.heure_fin)} min
                              </Typography>
                            </TableCell>
                            <TableCell><StatutBadge statut={c.statut} /></TableCell>
                            <TableCell align="right">{renderActions(c)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              )}
            </Box>
          </>
        )}
      </MainCard>

      {/* ── DIALOG NOUVELLE PLAGE ── */}
      <Dialog open={openForm} onClose={() => !saving && setOpenForm(false)}
        maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ pb: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.12), color: 'primary.main', width: 40, height: 40 }}>
              <IconCalendarPlus size={20} />
            </Avatar>
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>Nouvelle plage horaire</Typography>
              <Typography variant="caption" color="text.secondary">Ajoutez des créneaux à votre agenda</Typography>
            </Box>
          </Stack>
        </DialogTitle>

        <DialogContent dividers>
          {error && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            <TextField
              label="Date"
              type="date"
              fullWidth
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: new Date().toISOString().slice(0, 10) }}
              value={formPlage.date}
              onChange={e => setFormPlage(f => ({ ...f, date: e.target.value }))}
            />

            <Stack direction="row" spacing={2}>
              <TextField
                label="Heure de début"
                type="time"
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={formPlage.heure_debut}
                onChange={e => setFormPlage(f => ({ ...f, heure_debut: e.target.value }))}
              />
              <TextField
                label="Heure de fin"
                type="time"
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={formPlage.heure_fin}
                onChange={e => setFormPlage(f => ({ ...f, heure_fin: e.target.value }))}
              />
            </Stack>

            <Stack direction="row" spacing={2}>
              <FormControl fullWidth>
                <InputLabel>Durée par créneau</InputLabel>
                <Select value={formPlage.duree} label="Durée par créneau"
                  onChange={e => setFormPlage(f => ({ ...f, duree: e.target.value }))}>
                  {DUREES.map(d => <MenuItem key={d} value={d}>{d} min</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl fullWidth>
                <InputLabel>Pause entre consultations</InputLabel>
                <Select value={formPlage.pause} label="Pause entre consultations"
                  onChange={e => setFormPlage(f => ({ ...f, pause: e.target.value }))}>
                  {PAUSES.map(p => (
                    <MenuItem key={p} value={p}>
                      {p === 0 ? 'Aucune pause' : `${p} min`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            <FormControl fullWidth>
              <InputLabel>Récurrence</InputLabel>
              <Select value={formPlage.recurrence} label="Récurrence"
                onChange={e => setFormPlage(f => ({ ...f, recurrence: e.target.value }))}>
                <MenuItem value="AUCUNE">Aucune</MenuItem>
                <MenuItem value="QUOTIDIEN">Quotidien</MenuItem>
                <MenuItem value="HEBDOMADAIRE">Hebdomadaire</MenuItem>
                <MenuItem value="MENSUEL">Mensuel</MenuItem>
              </Select>
            </FormControl>

            {/* Aperçu */}
            <Box sx={{
              p: 2, borderRadius: 2,
              bgcolor: apercu.length > 0 ? alpha(theme.palette.success.main, 0.05) : alpha(theme.palette.grey[500], 0.05),
              border: `1px dashed ${apercu.length > 0 ? alpha(theme.palette.success.main, 0.35) : theme.palette.divider}`
            }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
                <Typography variant="caption" fontWeight={700}
                  color={apercu.length > 0 ? 'success.dark' : 'text.secondary'}>
                  Aperçu des créneaux générés
                </Typography>
                <Chip
                  label={`${apercu.length} créneau${apercu.length > 1 ? 'x' : ''}`}
                  size="small"
                  color={apercu.length > 0 ? 'success' : 'default'}
                  sx={{ fontWeight: 700, height: 22, fontSize: '0.7rem' }}
                />
              </Stack>

              {apercu.length === 0 ? (
                <Typography variant="caption" color="text.secondary">
                  Ajustez les horaires pour voir l'aperçu des créneaux.
                </Typography>
              ) : (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, maxHeight: 120, overflowY: 'auto' }}>
                  {apercu.map(slot => (
                    <Box key={slot.label} sx={{
                      px: 1.2, py: 0.4, borderRadius: 1.5,
                      bgcolor: alpha(theme.palette.success.main, 0.12),
                      color: 'success.dark', fontSize: '0.72rem', fontWeight: 700
                    }}>
                      {slot.label}
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions sx={{ p: 2.5, gap: 1 }}>
          <Button onClick={() => setOpenForm(false)} disabled={saving} color="inherit"
            sx={{ borderRadius: 2, fontWeight: 600 }}>
            Annuler
          </Button>
          <Button
            variant="contained"
            onClick={handleCreerPlage}
            disabled={saving || apercu.length === 0}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <IconPlus size={16} />}
            sx={{ borderRadius: 2, fontWeight: 700, px: 3 }}
          >
            {saving ? 'Création en cours…' : `Créer ${apercu.length > 0 ? apercu.length + ' créneau' + (apercu.length > 1 ? 'x' : '') : 'les créneaux'}`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── DIALOG PATIENT ── */}
      <Dialog open={openPatient} onClose={() => setOpenPatient(false)}
        maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar sx={{ bgcolor: alpha(theme.palette.warning.main, 0.15), color: 'warning.main', width: 36, height: 36 }}>
              <IconUser size={18} />
            </Avatar>
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>Créneau réservé</Typography>
              <Typography variant="caption" color="text.secondary">Informations du patient</Typography>
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          {creneauDetail ? (
            <Stack spacing={2}>
              <Alert severity="warning" icon={<IconLock size={18} />}>{MSG_RESERVE}</Alert>
              {[
                { label: 'Patient',   value: creneauDetail.patient_nom || '—' },
                { label: 'Téléphone', value: creneauDetail.patient_telephone || '—' },
                { label: 'RDV',       value: `#${creneauDetail.rdv_id || '—'} — ${creneauDetail.rdv_statut || ''} (${creneauDetail.rdv_type || ''})` },
              ].map(row => (
                <Stack key={row.label} direction="row" spacing={1.5} alignItems="flex-start">
                  <Typography variant="caption" color="text.secondary"
                    sx={{ minWidth: 72, fontWeight: 700, pt: 0.2 }}>{row.label}</Typography>
                  <Typography variant="body2" fontWeight={600}>{row.value}</Typography>
                </Stack>
              ))}
              <Divider />
              <Stack direction="row" spacing={1} alignItems="center">
                <IconClock size={15} color={theme.palette.text.secondary} />
                <Typography variant="body2" color="text.secondary">
                  {formatHeure(creneauDetail.heure_debut)} – {formatHeure(creneauDetail.heure_fin)}, le{' '}
                  {new Date(creneauDetail.date_creneau).toLocaleDateString('fr-FR', {
                    weekday: 'long', day: 'numeric', month: 'long'
                  })}
                </Typography>
              </Stack>
            </Stack>
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress /></Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenPatient(false)} variant="contained" sx={{ borderRadius: 2 }}>Fermer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
