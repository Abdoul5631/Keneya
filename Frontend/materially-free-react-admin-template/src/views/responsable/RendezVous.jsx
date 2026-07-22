import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, IconButton, MenuItem, Select, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow,
  Tooltip, Typography
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import {
  IconCalendarEvent, IconEye, IconRefresh,
  IconVideo, IconBuildingHospital, IconClock,
  IconStethoscope, IconCalendar, IconX
} from '@tabler/icons-react';

import { mesRendezVous } from 'api/rendezvous';
import { normalizeList } from 'utils/authRoutes';
import { mapRdvForDisplay } from 'utils/rdvDisplay';

// ── helpers ────────────────────────────────────────────────────────────────────

function formatDate(v) {
  if (!v) return '—';
  try { return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(v)); }
  catch { return v; }
}

function formatDateLong(v) {
  if (!v) return '—';
  try { return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(v + 'T00:00:00')); }
  catch { return v; }
}

const STATUT_CFG = {
  EN_ATTENTE: { label: 'En attente', color: '#e65100', bg: '#fff3e0' },
  CONFIRME:   { label: 'Confirmé',   color: '#1565c0', bg: '#e3f2fd' },
  TERMINE:    { label: 'Terminé',    color: '#2e7d32', bg: '#e8f5e9' },
  ANNULE:     { label: 'Annulé',     color: '#c62828', bg: '#ffebee' },
};

const TYPE_CFG = {
  PRESENTIEL:       { label: 'Présentiel',       color: 'primary', icon: IconBuildingHospital },
  TELECONSULTATION: { label: 'Téléconsultation', color: 'success', icon: IconVideo            },
};

const TABS = [
  { value: 'TOUS',       label: 'Tous',       activeColor: '#17A077' },
  { value: 'EN_ATTENTE', label: 'En attente', activeColor: '#e65100' },
  { value: 'CONFIRME',   label: 'Confirmés',  activeColor: '#17A077' },
  { value: 'TERMINE',    label: 'Terminés',   activeColor: '#2e7d32' },
  { value: 'ANNULE',     label: 'Annulés',    activeColor: '#c62828' },
];

function StatutBadge({ statut }) {
  const cfg = STATUT_CFG[statut] || { label: statut, color: '#555', bg: '#eee' };
  return (
    <Box sx={{ px: 1.25, py: 0.35, borderRadius: 1.5, display: 'inline-block', bgcolor: cfg.bg }}>
      <Typography variant="caption" fontWeight={700} sx={{ color: cfg.color }}>{cfg.label}</Typography>
    </Box>
  );
}

function TypeBadge({ type }) {
  const cfg = TYPE_CFG[type];
  if (!cfg) return <Chip label={type || '—'} size="small" />;
  return <Chip label={cfg.label} size="small" color={cfg.color} variant="outlined" sx={{ fontWeight: 700, fontSize: 11 }} />;
}

function DetailRow({ label, children }) {
  return (
    <Box sx={{ py: 1.25, display: 'flex', gap: 2, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ minWidth: 110, mt: 0.25 }}>{label}</Typography>
      <Box>{children}</Box>
    </Box>
  );
}

// ==============================|| RDV RESPONSABLE ||============================== //

export default function RendezVousResponsable() {
  const theme = useTheme();

  const [rdvs, setRdvs]               = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [tabValue, setTabValue]       = useState('TOUS');
  const [selectedRdv, setSelectedRdv] = useState(null);
  const [anneeFiltre, setAnneeFiltre] = useState('TOUS');
  const [moisFiltre, setMoisFiltre]   = useState('TOUS');

  const charger = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await mesRendezVous();
      setRdvs(normalizeList(res.data).map(mapRdvForDisplay));
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de charger les rendez-vous du centre.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { charger(); }, []);

  // années disponibles (ex: ["2026", "2025"])
  const anneesDisponibles = useMemo(() => {
    const set = new Set();
    rdvs.forEach(r => {
      const d = r.date || r.date_rdv || '';
      if (d.length >= 4) set.add(d.slice(0, 4));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [rdvs]);

  // RDVs filtrés par année
  const rdvsFiltresAnnee = useMemo(() =>
    anneeFiltre === 'TOUS' ? rdvs : rdvs.filter(r => (r.date || r.date_rdv || '').startsWith(anneeFiltre)),
    [rdvs, anneeFiltre]
  );

  // mois disponibles dans l'année sélectionnée (format "YYYY-MM")
  const moisDisponibles = useMemo(() => {
    const set = new Set();
    rdvsFiltresAnnee.forEach(r => {
      const d = r.date || r.date_rdv || '';
      if (d.length >= 7) set.add(d.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [rdvsFiltresAnnee]);

  // RDVs filtrés par année + mois
  const rdvsFiltresMois = useMemo(() =>
    moisFiltre === 'TOUS' ? rdvsFiltresAnnee : rdvsFiltresAnnee.filter(r => (r.date || r.date_rdv || '').startsWith(moisFiltre)),
    [rdvsFiltresAnnee, moisFiltre]
  );

  const counts = useMemo(() => ({
    TOUS:       rdvsFiltresMois.length,
    EN_ATTENTE: rdvsFiltresMois.filter(r => r.statut === 'EN_ATTENTE').length,
    CONFIRME:   rdvsFiltresMois.filter(r => r.statut === 'CONFIRME').length,
    TERMINE:    rdvsFiltresMois.filter(r => r.statut === 'TERMINE').length,
    ANNULE:     rdvsFiltresMois.filter(r => r.statut === 'ANNULE').length,
  }), [rdvsFiltresMois]);

  const filteredRdvs = useMemo(() =>
    tabValue === 'TOUS' ? rdvsFiltresMois : rdvsFiltresMois.filter(r => r.statut === tabValue),
    [rdvsFiltresMois, tabValue]
  );

  const activeTab = TABS.find(t => t.value === tabValue);

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HEADER ───────────────────────────────────────────────────────── */}
      <Box sx={{
        background: 'linear-gradient(135deg, #0B3D30 0%, #17A077 100%)',
        borderRadius: 3.5, p: { xs: 2.5, sm: 3.5 }, mb: 3, color: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2,
        position: 'relative', overflow: 'hidden',
        '&::before': { content: '""', position: 'absolute', top: -50, right: -30, width: 220, height: 220, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', pointerEvents: 'none' },
        '&::after':  { content: '""', position: 'absolute', bottom: -60, right: 140, width: 150, height: 150, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' },
      }}>
        <Stack direction="row" spacing={2.5} alignItems="center" sx={{ zIndex: 1 }}>
          <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: 'rgba(255,255,255,0.15)', border: '1.5px solid rgba(255,255,255,0.25)' }}>
            <IconCalendarEvent size={28} color="#fff" />
          </Box>
          <Box>
            <Typography variant="overline" sx={{ color: 'rgba(255,255,255,0.65)', letterSpacing: 3, fontSize: 10, display: 'block' }}>
              Supervision des consultations
            </Typography>
            <Typography variant="h5" fontWeight={900} sx={{ color: '#fff', lineHeight: 1.2 }}>
              Rendez-vous du centre
            </Typography>
            {!loading && (
              <Stack direction="row" spacing={1.5} mt={0.75} flexWrap="wrap">
                {[
                  { label: `${rdvs.length} au total`,              color: 'rgba(255,255,255,0.9)' },
                  { label: `${counts.EN_ATTENTE} en attente`,      color: '#ffcc80' },
                  { label: `${counts.CONFIRME} confirmés`,         color: '#80cbc4' },
                ].map(({ label, color }) => (
                  <Typography key={label} variant="caption" sx={{ color, fontWeight: 600 }}>{label}</Typography>
                ))}
              </Stack>
            )}
          </Box>
        </Stack>
        <Button variant="contained" startIcon={<IconRefresh size={15} />} onClick={charger} disabled={loading}
          sx={{ zIndex: 1, bgcolor: 'rgba(255,255,255,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' },
            fontWeight: 700, borderRadius: 2.5, border: '1px solid rgba(255,255,255,0.25)' }}>
          Actualiser
        </Button>
      </Box>

      {error && <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── TABLEAU ──────────────────────────────────────────────────────── */}
      <Box sx={{ borderRadius: 3, bgcolor: 'background.paper', boxShadow: theme.shadows[3], overflow: 'hidden' }}>

        {/* ── filtres année + mois ── */}
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.5}
          sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha('#17A077', 0.02) }}>

          <Box sx={{ p: 0.65, borderRadius: 1.5, bgcolor: alpha('#17A077', 0.1), flexShrink: 0 }}>
            <IconCalendar size={15} color="#17A077" />
          </Box>

          {/* Année */}
          <Select
            value={anneeFiltre}
            onChange={e => { setAnneeFiltre(e.target.value); setMoisFiltre('TOUS'); setTabValue('TOUS'); }}
            size="small"
            displayEmpty
            sx={{ minWidth: 130, height: 34, fontSize: 13, fontWeight: 700, borderRadius: 2 }}>
            <MenuItem value="TOUS" sx={{ fontWeight: 700 }}>Toutes les années</MenuItem>
            {anneesDisponibles.map(a => (
              <MenuItem key={a} value={a} sx={{ fontWeight: 700 }}>{a}</MenuItem>
            ))}
          </Select>

          {/* Mois */}
          <Select
            value={moisFiltre}
            onChange={e => { setMoisFiltre(e.target.value); setTabValue('TOUS'); }}
            size="small"
            displayEmpty
            disabled={moisDisponibles.length === 0}
            sx={{ minWidth: 160, height: 34, fontSize: 13, fontWeight: 700, borderRadius: 2 }}>
            <MenuItem value="TOUS" sx={{ fontWeight: 700 }}>Tous les mois</MenuItem>
            {moisDisponibles.map(m => {
              const [y, mo] = m.split('-');
              const label = new Intl.DateTimeFormat('fr-FR', { month: 'long' })
                .format(new Date(Number(y), Number(mo) - 1, 1));
              return (
                <MenuItem key={m} value={m} sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
                  {label}
                </MenuItem>
              );
            })}
          </Select>

          {/* reset si filtre actif */}
          {(anneeFiltre !== 'TOUS' || moisFiltre !== 'TOUS') && (
            <Stack direction="row" alignItems="center" spacing={1}>
              <IconButton size="small"
                onClick={() => { setAnneeFiltre('TOUS'); setMoisFiltre('TOUS'); setTabValue('TOUS'); }}
                sx={{ bgcolor: alpha(theme.palette.error.main, 0.08), '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.16) } }}>
                <IconX size={13} color={theme.palette.error.main} />
              </IconButton>
              <Typography variant="caption" color="text.disabled" fontWeight={600}>
                {rdvsFiltresMois.length} RDV
              </Typography>
            </Stack>
          )}
        </Stack>

        {/* ── filtres pills statut ── */}
        <Box sx={{ px: 2.5, pt: 1.5, pb: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
          <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
            {TABS.map(tab => {
              const isActive = tabValue === tab.value;
              const count = counts[tab.value];
              return (
                <Box key={tab.value} onClick={() => setTabValue(tab.value)} sx={{
                  px: 1.75, py: 0.6, borderRadius: 5, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 0.75,
                  fontWeight: 700, fontSize: 13, userSelect: 'none',
                  transition: 'all 0.18s',
                  bgcolor: isActive ? tab.activeColor : alpha(theme.palette.text.primary, 0.05),
                  color: isActive ? '#fff' : theme.palette.text.secondary,
                  '&:hover': {
                    bgcolor: isActive ? tab.activeColor : alpha(theme.palette.text.primary, 0.1),
                  },
                }}>
                  <span>{tab.label}</span>
                  {count > 0 && (
                    <Box sx={{
                      px: 0.8, borderRadius: 10, fontSize: 11, fontWeight: 900, lineHeight: '18px',
                      minWidth: 18, textAlign: 'center',
                      bgcolor: isActive ? 'rgba(255,255,255,0.25)' : alpha('#17A077', 0.12),
                      color: isActive ? '#fff' : '#17A077',
                    }}>
                      {count}
                    </Box>
                  )}
                </Box>
              );
            })}
          </Stack>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 10, gap: 2 }}>
            <CircularProgress size={32} />
            <Typography color="text.secondary" variant="body2">Chargement des rendez-vous…</Typography>
          </Box>
        ) : filteredRdvs.length === 0 ? (
          <Box sx={{ py: 10, textAlign: 'center' }}>
            <Typography sx={{ fontSize: 40, mb: 1.5 }}>📅</Typography>
            <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun rendez-vous</Typography>
            <Typography variant="body2" color="text.disabled" mt={0.5}>
              {tabValue === 'TOUS'
                ? 'Aucun rendez-vous enregistré pour ce centre.'
                : `Aucun RDV avec le statut "${activeTab?.label}".`}
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: alpha('#17A077', 0.04) }}>
                  {['Date', 'Heure', 'Patient', 'Professionnel', 'Type', 'Statut', ''].map((h, i) => (
                    <TableCell key={i} align={i === 6 ? 'center' : 'left'}
                      sx={{ fontWeight: 800, fontSize: 11, color: 'text.secondary', textTransform: 'uppercase',
                        letterSpacing: 0.6, py: 1.5, whiteSpace: 'nowrap' }}>
                      {h}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredRdvs.map((rdv, idx) => (
                  <TableRow key={rdv.id} hover
                    sx={{
                      '&:last-child td': { borderBottom: 0 },
                      bgcolor: idx % 2 === 0 ? 'transparent' : alpha('#17A077', 0.015),
                      transition: 'background 0.15s',
                      '&:hover': { bgcolor: `${alpha('#17A077', 0.05)} !important` },
                    }}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>{formatDate(rdv.date)}</Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" alignItems="center" spacing={0.5}>
                        <IconClock size={13} color="#17A077" />
                        <Typography variant="body2" fontWeight={800} sx={{ color: '#17A077' }}>
                          {(rdv.heure || '').slice(0, 5) || '—'}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1.25} alignItems="center">
                        <Avatar sx={{ width: 32, height: 32, bgcolor: alpha('#17A077', 0.12), color: '#0B3D30', fontSize: 12, fontWeight: 900 }}>
                          {(rdv.patient_nom || '?')[0]?.toUpperCase()}
                        </Avatar>
                        <Typography variant="body2" fontWeight={700}>{rdv.patient_nom || '—'}</Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" alignItems="center" spacing={0.75}>
                        <IconStethoscope size={13} color={theme.palette.text.disabled} />
                        <Typography variant="body2" color="text.secondary" fontWeight={600}>
                          {rdv.medecin || rdv.professionnel_nom || '—'}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell><TypeBadge type={rdv.type} /></TableCell>
                    <TableCell><StatutBadge statut={rdv.statut} /></TableCell>
                    <TableCell align="center">
                      <Tooltip title="Voir les détails">
                        <IconButton size="small" onClick={() => setSelectedRdv(rdv)}
                          sx={{ bgcolor: alpha('#17A077', 0.08), '&:hover': { bgcolor: alpha('#17A077', 0.18) } }}>
                          <IconEye size={16} color="#17A077" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {filteredRdvs.length > 0 && (
          <Box sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${theme.palette.divider}`, bgcolor: alpha('#17A077', 0.02) }}>
            <Typography variant="caption" color="text.secondary">
              {filteredRdvs.length} rendez-vous affiché{filteredRdvs.length > 1 ? 's' : ''} sur {rdvs.length} au total
            </Typography>
          </Box>
        )}
      </Box>

      {/* ── DIALOG DÉTAIL ────────────────────────────────────────────────── */}
      <Dialog open={!!selectedRdv} onClose={() => setSelectedRdv(null)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1.5, pb: 1.5 }}>
          <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha('#17A077', 0.1) }}>
            <IconCalendarEvent size={18} color="#17A077" />
          </Box>
          Détail du rendez-vous
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2 }}>
          {selectedRdv && (
            <Box>
              <DetailRow label="Patient">
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <Avatar sx={{ width: 28, height: 28, bgcolor: alpha('#17A077', 0.1), color: '#0B3D30', fontSize: 11, fontWeight: 900 }}>
                    {(selectedRdv.patient_nom || '?')[0]?.toUpperCase()}
                  </Avatar>
                  <Typography variant="body2" fontWeight={700}>{selectedRdv.patient_nom || '—'}</Typography>
                </Stack>
              </DetailRow>
              <DetailRow label="Professionnel">
                <Typography variant="body2" fontWeight={700}>{selectedRdv.professionnel_nom || selectedRdv.medecin || '—'}</Typography>
              </DetailRow>
              <DetailRow label="Date">
                <Typography variant="body2" fontWeight={700} sx={{ textTransform: 'capitalize' }}>{formatDateLong(selectedRdv.date)}</Typography>
              </DetailRow>
              <DetailRow label="Heure">
                <Typography variant="body2" fontWeight={700} sx={{ color: '#17A077' }}>{(selectedRdv.heure || '').slice(0, 5) || '—'}</Typography>
              </DetailRow>
              <DetailRow label="Type"><TypeBadge type={selectedRdv.type} /></DetailRow>
              <DetailRow label="Statut"><StatutBadge statut={selectedRdv.statut} /></DetailRow>
              {(selectedRdv.centre || selectedRdv.centre_nom) && (
                <DetailRow label="Centre">
                  <Typography variant="body2">{selectedRdv.centre || selectedRdv.centre_nom}</Typography>
                </DetailRow>
              )}
              {selectedRdv.motif && (
                <DetailRow label="Motif">
                  <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>{selectedRdv.motif}</Typography>
                </DetailRow>
              )}
            </Box>
          )}
        </DialogContent>
        <Divider />
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setSelectedRdv(null)} variant="contained"
            sx={{ fontWeight: 700, borderRadius: 2, bgcolor: '#17A077', '&:hover': { bgcolor: '#0B3D30' } }}>
            Fermer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
