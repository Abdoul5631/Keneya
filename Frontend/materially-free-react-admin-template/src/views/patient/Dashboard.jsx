import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar, Box, Button, Chip, CircularProgress, Collapse, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Typography, Alert, Tooltip, IconButton
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import {
  IconCalendarEvent, IconClock, IconStethoscope, IconPill,
  IconVideo, IconCalendarPlus, IconNotes, IconChevronRight,
  IconEye, IconRefresh, IconHeartRateMonitor, IconCreditCard,
  IconStar, IconStarFilled, IconX, IconCalendarTime
} from '@tabler/icons-react';
import { TypeChip, StatutChip } from 'components/rdv/RdvChips';
import { useAuth } from 'context/AuthContext';
import { mesRendezVous } from 'api/rendezvous';
import { mesPrescriptions } from 'api/medical';
import { mesEvaluations } from 'api/evaluations';
import { ouvrirSessionTeleconsult } from 'utils/teleconsultJoin';

// ── helpers ───────────────────────────────────────────────────────────────────

function fmtLong(d) {
  try { return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d); }
  catch { return ''; }
}

function fmtMedium(v) {
  if (!v) return '';
  try { return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(v)); }
  catch { return v; }
}

function fmtShort(v) {
  if (!v) return '';
  try { return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(v)); }
  catch { return v; }
}

// ── stat card ─────────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, color }) {
  const theme = useTheme();
  const c  = theme.palette[color]?.main || theme.palette.primary.main;
  const cd = theme.palette[color]?.dark || c;
  return (
    <Box sx={{
      borderRadius: 3, overflow: 'hidden', position: 'relative',
      bgcolor: 'background.paper',
      boxShadow: `0 2px 12px ${alpha(c, 0.12)}`,
      border: `1px solid ${alpha(c, 0.12)}`,
      transition: 'all 0.2s',
      '&:hover': { boxShadow: `0 6px 20px ${alpha(c, 0.22)}`, transform: 'translateY(-2px)' }
    }}>
      {/* bande colorée en haut */}
      <Box sx={{ height: 4, bgcolor: c, background: `linear-gradient(90deg, ${cd}, ${c})` }} />
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{
          p: 1.25, borderRadius: 2,
          background: `linear-gradient(135deg, ${alpha(c, 0.18)}, ${alpha(c, 0.08)})`,
          flexShrink: 0, display: 'flex'
        }}>
          <Icon size={22} color={c} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 28, fontWeight: 900, color: cd, lineHeight: 1 }}>{value}</Typography>
          <Typography variant="caption" color="text.secondary" fontWeight={600} display="block" mt={0.25} noWrap>{label}</Typography>
        </Box>
      </Box>
    </Box>
  );
}

// ── action rapide card ────────────────────────────────────────────────────────

function ActionCard({ icon: Icon, label, sub, color, onClick }) {
  const theme = useTheme();
  const c  = theme.palette[color]?.main || theme.palette.primary.main;
  const cd = theme.palette[color]?.dark || c;
  return (
    <Box onClick={onClick} sx={{
      borderRadius: 2.5, bgcolor: 'background.paper',
      border: `1px solid ${alpha(c, 0.15)}`,
      p: 2, cursor: 'pointer',
      display: 'flex', alignItems: 'center', gap: 1.75,
      transition: 'all 0.18s ease',
      '&:hover': {
        boxShadow: `0 6px 20px ${alpha(c, 0.18)}`,
        borderColor: alpha(c, 0.4),
        transform: 'translateY(-2px)',
        bgcolor: alpha(c, 0.02)
      }
    }}>
      <Box sx={{
        p: 1.25, borderRadius: 2,
        background: `linear-gradient(135deg, ${alpha(c, 0.18)}, ${alpha(c, 0.08)})`,
        flexShrink: 0, display: 'flex'
      }}>
        <Icon size={20} color={cd} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={800} color="text.primary" noWrap>{label}</Typography>
        <Typography variant="caption" sx={{ color: alpha(c, 0.8) }} fontWeight={600} noWrap display="block">{sub}</Typography>
      </Box>
      <Box sx={{ ml: 'auto', flexShrink: 0 }}>
        <IconChevronRight size={15} color={alpha(c, 0.4)} />
      </Box>
    </Box>
  );
}

// ==============================|| PATIENT DASHBOARD ||============================== //

export default function PatientDashboard() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [rdvs, setRdvs]             = useState([]);
  const [prescriptions, setPres]    = useState([]);
  const [rdvsANoter, setRdvsANoter] = useState([]);
  const [bannerVisible, setBanner]  = useState(true);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');

  const prenom   = user?.prenom   || user?.profil?.prenom   || 'Patient';
  const nom      = user?.nom      || user?.profil?.nom      || '';
  const initials = `${prenom[0] || ''}${nom[0] || ''}`.toUpperCase() || 'P';
  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const dateStr  = useMemo(() => fmtLong(new Date()), []);

  const charger = async () => {
    setLoading(true);
    setError('');
    try {
      const [rdvRes, presRes, evalRes] = await Promise.all([
        mesRendezVous(),
        mesPrescriptions().catch(() => ({ data: [] })),
        mesEvaluations().catch(() => ({ data: [] })),
      ]);
      const rdvData  = Array.isArray(rdvRes.data)  ? rdvRes.data  : (rdvRes.data?.results  ?? []);
      const presData = Array.isArray(presRes.data) ? presRes.data : (presRes.data?.results ?? []);
      const evalData = Array.isArray(evalRes.data) ? evalRes.data : (evalRes.data?.results ?? []);

      setRdvs(rdvData);
      setPres(presData);

      // RDVs terminés pas encore notés
      const dejaNotes = new Set(evalData.map(e => e.rendez_vous));
      const aNoter = rdvData.filter(r => r.statut === 'TERMINE' && !dejaNotes.has(r.id));
      setRdvsANoter(aNoter);
      setBanner(aNoter.length > 0);
    } catch {
      setError('Impossible de charger les données.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { charger(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── stats ──────────────────────────────────────────────────────────────────
  const mapped = useMemo(() => rdvs.map(r => ({
    id:        r.id,
    date:      r.date_rdv || r.date || '',
    heure:     r.heure_rdv ? r.heure_rdv.substring(0, 5) : '',
    medecin:   r.professionnel_nom || r.medecin || 'Médecin',
    specialite:r.specialite || '',
    type:      r.type_rdv || r.type || '',
    statut:    r.statut || '',
  })), [rdvs]);

  const enAttente   = useMemo(() => mapped.filter(r => r.statut === 'EN_ATTENTE').length, [mapped]);
  const termines    = useMemo(() => mapped.filter(r => r.statut === 'TERMINE').length, [mapped]);
  const teleconsult = useMemo(() => mapped.filter(r => r.type === 'TELECONSULTATION' && r.statut === 'TERMINE').length, [mapped]);

  const prochainRdv = useMemo(() => {
    const upcoming = mapped
      .filter(r => ['EN_ATTENTE', 'CONFIRME'].includes(r.statut) && r.date >= todayKey)
      .sort((a, b) => `${a.date}${a.heure}`.localeCompare(`${b.date}${b.heure}`));
    return upcoming[0] || null;
  }, [mapped, todayKey]);

  // 5 prochains RDV à venir
  const rdvsAVenir = useMemo(() =>
    mapped
      .filter(r => ['EN_ATTENTE', 'CONFIRME'].includes(r.statut) && r.date >= todayKey)
      .sort((a, b) => `${a.date}${a.heure}`.localeCompare(`${b.date}${b.heure}`))
      .slice(0, 8),
    [mapped, todayKey]
  );

  // 5 derniers RDV terminés
  const rdvsRecents = useMemo(() =>
    mapped
      .filter(r => r.statut === 'TERMINE')
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5),
    [mapped]
  );

  // ── loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 2 }}>
        <CircularProgress size={36} />
        <Typography color="text.secondary" variant="body2">Chargement…</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3, color: '#fff',
        position: 'relative', overflow: 'hidden',
        boxShadow: `0 8px 32px ${alpha(theme.palette.primary.main, 0.28)}`,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2,
        '&::before': { content: '""', position: 'absolute', top: -50, right: -30, width: 220, height: 220, borderRadius: '50%', background: 'rgba(255,255,255,0.07)', pointerEvents: 'none' },
        '&::after':  { content: '""', position: 'absolute', bottom: -60, right: 140, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' },
      }}>
        <Stack direction="row" spacing={2.5} alignItems="center" sx={{ zIndex: 1 }}>
          <Avatar sx={{
            width: 64, height: 64, bgcolor: 'rgba(255,255,255,0.18)',
            border: '2px solid rgba(255,255,255,0.35)', fontSize: 22, fontWeight: 900, color: '#fff'
          }}>
            {initials}
          </Avatar>
          <Box>
            <Typography variant="overline" sx={{ color: 'rgba(255,255,255,0.7)', letterSpacing: 2, fontSize: 11 }}>
              Espace patient
            </Typography>
            <Typography variant="h4" fontWeight={900} sx={{ color: '#fff', lineHeight: 1.2 }}>
              Bonjour, {prenom}
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', mt: 0.25, textTransform: 'capitalize' }}>
              {dateStr}
            </Typography>
            {prochainRdv && (
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', display: 'block', mt: 0.5 }}>
                Prochain RDV : {fmtMedium(prochainRdv.date)}{prochainRdv.heure ? ` à ${prochainRdv.heure}` : ''} — {prochainRdv.medecin}
              </Typography>
            )}
          </Box>
        </Stack>
        <Stack direction="row" spacing={1.25} flexWrap="wrap" sx={{ zIndex: 1 }}>
          <Button variant="contained"
            startIcon={<IconCalendarPlus size={15} />}
            onClick={() => navigate('/patient/rendezvous', { state: { openModal: true } })}
            sx={{ bgcolor: 'rgba(255,255,255,0.2)', '&:hover': { bgcolor: 'rgba(255,255,255,0.3)' }, fontWeight: 700, borderRadius: 2 }}>
            Prendre un RDV
          </Button>
          <Button variant="contained"
            startIcon={<IconNotes size={15} />}
            onClick={() => navigate('/patient/dossier')}
            sx={{ bgcolor: 'rgba(255,255,255,0.12)', '&:hover': { bgcolor: 'rgba(255,255,255,0.22)' }, fontWeight: 700, borderRadius: 2 }}>
            Mon dossier
          </Button>
          <Tooltip title="Actualiser">
            <IconButton onClick={charger} size="small"
              sx={{ bgcolor: 'rgba(255,255,255,0.1)', color: '#fff', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' } }}>
              <IconRefresh size={18} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── BANNIÈRE ÉVALUATION ───────────────────────────────────────────── */}
      <Collapse in={bannerVisible && rdvsANoter.length > 0}>
        <Box sx={{
          mb: 3, borderRadius: 2.5, overflow: 'hidden',
          border: `1.5px solid ${alpha(theme.palette.warning.main, 0.4)}`,
          bgcolor: alpha(theme.palette.warning.main, 0.04),
        }}>
          {/* En-tête bannière */}
          <Stack direction="row" alignItems="center" justifyContent="space-between"
            sx={{ px: 2.5, py: 1.5, bgcolor: alpha(theme.palette.warning.main, 0.1), borderBottom: `1px solid ${alpha(theme.palette.warning.main, 0.2)}` }}>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.warning.main, 0.15) }}>
                <IconStarFilled size={17} color={theme.palette.warning.dark} />
              </Box>
              <Typography variant="subtitle2" fontWeight={800} color="warning.dark">
                {rdvsANoter.length} consultation{rdvsANoter.length > 1 ? 's' : ''} terminée{rdvsANoter.length > 1 ? 's' : ''} — donnez votre avis !
              </Typography>
              <Chip label="Nouveau" size="small"
                sx={{ bgcolor: theme.palette.warning.main, color: '#fff', fontWeight: 800, fontSize: 10, height: 20 }} />
            </Stack>
            <IconButton size="small" onClick={() => setBanner(false)}
              sx={{ color: 'text.disabled', '&:hover': { color: 'text.secondary' } }}>
              <IconX size={16} />
            </IconButton>
          </Stack>

          {/* Liste des RDVs à noter */}
          <Stack spacing={0} divider={<Box sx={{ borderBottom: `1px solid ${alpha(theme.palette.warning.main, 0.12)}` }} />}>
            {rdvsANoter.slice(0, 3).map(rdv => (
              <Stack key={rdv.id} direction="row" alignItems="center" justifyContent="space-between"
                sx={{ px: 2.5, py: 1.5 }}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Avatar sx={{ width: 36, height: 36, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', fontSize: 13, fontWeight: 800 }}>
                    {(rdv.professionnel_nom || rdv.medecin || 'M')[0].toUpperCase()}
                  </Avatar>
                  <Box>
                    <Typography variant="body2" fontWeight={700}>
                      {rdv.professionnel_nom || rdv.medecin || 'Médecin'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Consultation du {fmtMedium(rdv.date_rdv || rdv.date)}
                      {rdv.type_rdv ? ` · ${rdv.type_rdv === 'TELECONSULTATION' ? 'Téléconsultation' : 'Présentiel'}` : ''}
                    </Typography>
                  </Box>
                </Stack>
                <Button size="small" variant="contained" color="warning"
                  startIcon={<IconStar size={13} />}
                  onClick={() => navigate('/patient/evaluations')}
                  sx={{ fontWeight: 700, borderRadius: 2, color: '#fff', fontSize: 12, whiteSpace: 'nowrap' }}>
                  Noter
                </Button>
              </Stack>
            ))}
          </Stack>

          {/* Voir tout si plus de 3 */}
          {rdvsANoter.length > 3 && (
            <Box sx={{ px: 2.5, py: 1.25, borderTop: `1px solid ${alpha(theme.palette.warning.main, 0.15)}`, textAlign: 'center' }}>
              <Button size="small" color="warning" endIcon={<IconChevronRight size={14} />}
                onClick={() => navigate('/patient/evaluations')}
                sx={{ fontWeight: 700 }}>
                Voir les {rdvsANoter.length - 3} autres consultations à noter
              </Button>
            </Box>
          )}
        </Box>
      </Collapse>

      {/* ── 4 STAT CARDS ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1.5, mb: 2 }}>
        <StatCard icon={IconCalendarEvent} label="RDV à venir"    value={rdvsAVenir.length}     color="primary" />
        <StatCard icon={IconClock}         label="En attente"      value={enAttente}              color="warning" />
        <StatCard icon={IconStethoscope}   label="Consultations"   value={termines}               color="success" />
        <StatCard icon={IconPill}          label="Prescriptions"   value={prescriptions.length}   color="secondary" />
      </Box>

      {/* ── ACTIONS RAPIDES ───────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1.5, mb: 2.5 }}>
        <ActionCard icon={IconCalendarTime}     label="Mes rendez-vous"  sub="Gérer vos RDV"          color="primary"   onClick={() => navigate('/patient/rendezvous')} />
        <ActionCard icon={IconHeartRateMonitor} label="Dossier médical"  sub="Antécédents, docs"      color="error"     onClick={() => navigate('/patient/dossier')} />
        <ActionCard icon={IconVideo}            label="Téléconsultations" sub="Sessions vidéo"         color="success"   onClick={() => navigate('/patient/teleconsultations')} />
        <ActionCard icon={IconCreditCard}       label="Paiements"        sub="Historique & factures"  color="warning"   onClick={() => navigate('/patient/paiements')} />
      </Box>

      {/* ── PROCHAINS RENDEZ-VOUS ─────────────────────────────────────────── */}
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: rdvsRecents.length > 0 ? '3fr 2fr' : '1fr' },
        gap: 2.5
      }}>

        {/* Prochains RDV */}
        <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between"
            sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
                <IconCalendarEvent size={17} color={theme.palette.primary.main} />
              </Box>
              <Typography variant="subtitle1" fontWeight={800}>Prochains rendez-vous</Typography>
            </Stack>
            <Button size="small" endIcon={<IconChevronRight size={14} />} onClick={() => navigate('/patient/rendezvous')}
              sx={{ fontWeight: 700, fontSize: 12 }}>
              Tout voir
            </Button>
          </Stack>

          {rdvsAVenir.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 10 }}>
              <Typography variant="h2" mb={1}>📅</Typography>
              <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun rendez-vous à venir</Typography>
              <Typography variant="body2" color="text.disabled" mt={0.5} mb={2.5}>
                Prenez votre premier rendez-vous en quelques clics.
              </Typography>
              <Button variant="contained" size="small" sx={{ borderRadius: 2, fontWeight: 700 }}
                startIcon={<IconCalendarPlus size={16} />}
                onClick={() => navigate('/patient/rendezvous', { state: { openModal: true } })}>
                Prendre un rendez-vous
              </Button>
            </Box>
          ) : (
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                    <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: { xs: 'none', sm: 'table-cell' } }}>Heure</TableCell>
                    <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Médecin</TableCell>
                    <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: { xs: 'none', sm: 'table-cell' } }}>Type</TableCell>
                    <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Statut</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rdvsAVenir.map(rdv => (
                    <TableRow key={rdv.id} hover>
                      <TableCell sx={{ fontWeight: 600, py: 1.25 }}>{fmtShort(rdv.date)}</TableCell>
                      <TableCell sx={{ color: 'text.secondary', display: { xs: 'none', sm: 'table-cell' } }}>{rdv.heure || '—'}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700}>{rdv.medecin}</Typography>
                        {rdv.specialite && <Typography variant="caption" color="text.secondary">{rdv.specialite}</Typography>}
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}><TypeChip type={rdv.type} /></TableCell>
                      <TableCell><StatutChip statut={rdv.statut} /></TableCell>
                      <TableCell align="center">
                        {rdv.statut === 'CONFIRME' && rdv.type === 'TELECONSULTATION' ? (
                          <Button size="small" variant="contained" color="success"
                            startIcon={<IconVideo size={14} />}
                            onClick={() => ouvrirSessionTeleconsult(navigate, rdv.id)}
                            sx={{ fontWeight: 700, borderRadius: 1.5 }}>
                            Rejoindre
                          </Button>
                        ) : (
                          <Tooltip title="Voir détails">
                            <IconButton size="small" onClick={() => navigate('/patient/rendezvous')}
                              sx={{ color: theme.palette.primary.main }}>
                              <IconEye size={17} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>

        {/* Dernières consultations (si existantes) */}
        {rdvsRecents.length > 0 && (
          <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between"
              sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.success.main, 0.03) }}>
              <Stack direction="row" spacing={1.25} alignItems="center">
                <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.success.main, 0.1) }}>
                  <IconStethoscope size={17} color={theme.palette.success.main} />
                </Box>
                <Typography variant="subtitle1" fontWeight={800}>Dernières consultations</Typography>
              </Stack>
            </Stack>
            <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {rdvsRecents.map(rdv => (
                <Box key={rdv.id} sx={{
                  p: 1.75, borderRadius: 2, border: `1px solid ${theme.palette.divider}`,
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  '&:hover': { bgcolor: alpha(theme.palette.success.main, 0.03) }
                }}>
                  <Box>
                    <Typography variant="body2" fontWeight={700}>{rdv.medecin}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {fmtMedium(rdv.date)}{rdv.specialite ? ` · ${rdv.specialite}` : ''}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <TypeChip type={rdv.type} />
                    <Tooltip title="Voir">
                      <IconButton size="small" onClick={() => navigate('/patient/rendezvous')}
                        sx={{ color: theme.palette.success.main }}>
                        <IconEye size={16} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Box>
              ))}
            </Box>
          </Box>
        )}

      </Box>
    </Box>
  );
}
