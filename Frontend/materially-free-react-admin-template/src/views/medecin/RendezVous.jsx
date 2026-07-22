import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControl, Grid, IconButton, InputLabel,
  MenuItem, Select, Stack, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow,
  Tabs, TextField, Tooltip, Typography
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import {
  IconCalendarEvent, IconCheck, IconEye, IconMedicalCross,
  IconRefresh, IconVideo, IconX, IconClock, IconUser
} from '@tabler/icons-react';

import { changerStatutRdv, mesRendezVous } from 'api/rendezvous';
import { ajouterDiagnostic, getDiagnosticsRdv } from 'api/statistiques';
import { normalizeList } from 'utils/authRoutes';
import { mapRdvForMedecin } from 'utils/rdvDisplay';
import { ouvrirSessionTeleconsult } from 'utils/teleconsultJoin';

const MALADIES = [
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
  { value: 'IST',          label: 'Infections sexuellement transmissibles' },
  { value: 'AUTRES',       label: 'Autres' },
];

const STATUTS = {
  EN_ATTENTE: { label: 'En attente', color: '#D97706', bg: '#FEF3C7', dot: '#F59E0B' },
  CONFIRME:   { label: 'Confirmé',   color: '#1D4ED8', bg: '#DBEAFE', dot: '#3B82F6' },
  TERMINE:    { label: 'Terminé',    color: '#065F46', bg: '#D1FAE5', dot: '#10B981' },
  ANNULE:     { label: 'Annulé',     color: '#991B1B', bg: '#FEE2E2', dot: '#EF4444' },
};

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(value));
  } catch { return value; }
}

function formatHeure(value) {
  if (!value) return '—';
  const s = String(value);
  return s.length >= 5 ? s.slice(0, 5) : s;
}

function StatutBadge({ statut }) {
  const cfg = STATUTS[statut] || { label: statut, color: '#555', bg: '#eee', dot: '#999' };
  return (
    <Box sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.6,
      px: 1.4, py: 0.45, borderRadius: 10,
      bgcolor: cfg.bg, border: `1px solid ${alpha(cfg.dot, 0.3)}`
    }}>
      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: cfg.dot }} />
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: cfg.color }}>{cfg.label}</Typography>
    </Box>
  );
}

function TypeBadge({ type }) {
  if (type === 'TELECONSULTATION')
    return (
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1.2, py: 0.4, borderRadius: 10, bgcolor: '#F0FDF4', border: '1px solid #BBF7D0' }}>
        <IconVideo size={12} color="#16A34A" />
        <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#16A34A' }}>Téléconsultation</Typography>
      </Box>
    );
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1.2, py: 0.4, borderRadius: 10, bgcolor: '#EFF6FF', border: '1px solid #BFDBFE' }}>
      <IconUser size={12} color="#2563EB" />
      <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#2563EB' }}>Présentiel</Typography>
    </Box>
  );
}

export default function RendezVousMedecin() {
  const theme = useTheme();
  const navigate = useNavigate();

  const [rdvs, setRdvs]           = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [tabValue, setTabValue]   = useState('TOUS');
  const [openDetails, setOpenDetails] = useState(false);
  const [selectedRdv, setSelectedRdv] = useState(null);

  const [openDiag, setOpenDiag]           = useState(false);
  const [diagRdv, setDiagRdv]             = useState(null);
  const [diagMaladie, setDiagMaladie]     = useState('');
  const [diagNote, setDiagNote]           = useState('');
  const [diagExistants, setDiagExistants] = useState([]);
  const [diagSaving, setDiagSaving]       = useState(false);
  const [diagError, setDiagError]         = useState('');

  const charger = async () => {
    setLoading(true); setError('');
    try {
      const res = await mesRendezVous();
      setRdvs(normalizeList(res.data).map(mapRdvForMedecin));
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de charger vos rendez-vous.');
    } finally { setLoading(false); }
  };

  useEffect(() => { charger(); }, []);

  const counts = {
    TOUS:       rdvs.length,
    EN_ATTENTE: rdvs.filter(r => r.statut === 'EN_ATTENTE').length,
    CONFIRME:   rdvs.filter(r => r.statut === 'CONFIRME').length,
    TERMINE:    rdvs.filter(r => r.statut === 'TERMINE').length,
    ANNULE:     rdvs.filter(r => r.statut === 'ANNULE').length,
  };

  const filteredRdvs = tabValue === 'TOUS' ? rdvs : rdvs.filter(r => r.statut === tabValue);

  const changerStatut = async (id, nouveauStatut) => {
    setError('');
    try { await changerStatutRdv(id, nouveauStatut); await charger(); }
    catch (err) { setError(err.response?.data?.erreur || 'Modification impossible.'); }
  };

  const ouvrirDiagnostic = async (rdv) => {
    setDiagRdv(rdv); setDiagMaladie(''); setDiagNote(''); setDiagError(''); setDiagExistants([]);
    setOpenDiag(true);
    try { const res = await getDiagnosticsRdv(rdv.id); setDiagExistants(Array.isArray(res.data) ? res.data : []); }
    catch { /* silencieux */ }
  };

  const sauvegarderDiagnostic = async () => {
    if (!diagMaladie) { setDiagError('Veuillez sélectionner une maladie.'); return; }
    setDiagSaving(true); setDiagError('');
    try {
      await ajouterDiagnostic(diagRdv.id, { maladie: diagMaladie, note: diagNote });
      const res = await getDiagnosticsRdv(diagRdv.id);
      setDiagExistants(Array.isArray(res.data) ? res.data : []);
      setDiagMaladie(''); setDiagNote('');
    } catch (err) {
      setDiagError(err.response?.data?.maladie?.[0] || err.response?.data?.erreur || 'Erreur lors de la sauvegarde.');
    } finally { setDiagSaving(false); }
  };

  const rejoindreTeleconsult = async (rdv) => {
    await ouvrirSessionTeleconsult(navigate, rdv.id, { onError: (msg) => setError(msg) });
  };

  const TABS = [
    { value: 'TOUS',       label: 'Tous' },
    { value: 'EN_ATTENTE', label: 'En attente' },
    { value: 'CONFIRME',   label: 'Confirmés' },
    { value: 'TERMINE',    label: 'Terminés' },
    { value: 'ANNULE',     label: 'Annulés' },
  ];

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ── */}
      <Box sx={{
        background: 'linear-gradient(135deg, #0B3D30 0%, #17A077 100%)',
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3,
        boxShadow: '0 8px 32px rgba(11,61,48,0.28)',
        position: 'relative', overflow: 'hidden'
      }}>
        <Box sx={{ position: 'absolute', top: -50, right: -30, width: 200, height: 200, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        <Box sx={{ position: 'absolute', bottom: -60, right: 120, width: 150, height: 150, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />

        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={3}>
          <Box sx={{ zIndex: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" mb={0.5}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)' }}>
                <IconCalendarEvent size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Mes rendez-vous</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Consultations planifiées par vos patients — présentiel et téléconsultation
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            {[
              { label: 'Total',      value: counts.TOUS,       dot: 'rgba(255,255,255,0.5)' },
              { label: 'En attente', value: counts.EN_ATTENTE, dot: '#F59E0B' },
              { label: 'Confirmés',  value: counts.CONFIRME,   dot: '#6EDFC0' },
              { label: 'Terminés',   value: counts.TERMINE,    dot: '#A3E635' },
            ].map(s => (
              <Box key={s.label} sx={{
                px: 2, py: 1.25, borderRadius: 2,
                bgcolor: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.18)',
                textAlign: 'center', minWidth: 72
              }}>
                <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{s.value}</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: s.dot }} />
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>{s.label}</Typography>
                </Stack>
              </Box>
            ))}

            <Button
              startIcon={<IconRefresh size={16} />}
              onClick={charger}
              disabled={loading}
              sx={{
                bgcolor: '#fff', color: '#0B3D30', fontWeight: 800,
                borderRadius: 2.5, px: 2.5, py: 1.3, fontSize: 13,
                '&:hover': { bgcolor: 'rgba(255,255,255,0.92)', transform: 'translateY(-1px)' },
                boxShadow: '0 4px 16px rgba(0,0,0,0.18)', transition: 'all 0.2s'
              }}
            >
              Actualiser
            </Button>
          </Stack>
        </Stack>
      </Box>

      {error && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── TABLEAU ── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden' }}>

        {/* Onglets */}
        <Box sx={{ borderBottom: `1px solid ${theme.palette.divider}`, px: 2 }}>
          <Tabs
            value={tabValue}
            onChange={(_, v) => setTabValue(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              '& .MuiTab-root': { fontWeight: 700, fontSize: 13, minHeight: 52, textTransform: 'none' },
              '& .Mui-selected': { color: '#17A077' },
              '& .MuiTabs-indicator': { bgcolor: '#17A077', height: 3, borderRadius: '3px 3px 0 0' },
            }}
          >
            {TABS.map(({ value, label }) => (
              <Tab
                key={value}
                label={
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <span>{label}</span>
                    {counts[value] > 0 && (
                      <Box sx={{
                        px: 0.9, py: 0.1, borderRadius: 10, fontSize: 11, fontWeight: 800,
                        bgcolor: tabValue === value ? alpha('#17A077', 0.15) : alpha(theme.palette.text.secondary, 0.1),
                        color: tabValue === value ? '#17A077' : 'text.secondary',
                        minWidth: 20, textAlign: 'center'
                      }}>
                        {counts[value]}
                      </Box>
                    )}
                  </Stack>
                }
                value={value}
              />
            ))}
          </Tabs>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 10 }}>
            <CircularProgress sx={{ color: '#17A077' }} />
          </Box>
        ) : filteredRdvs.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h2" mb={1}>📅</Typography>
            <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun rendez-vous</Typography>
            <Typography variant="body2" color="text.disabled">
              {tabValue === 'TOUS' ? 'Vos prochains rendez-vous apparaîtront ici.' : `Aucun rendez-vous avec le statut « ${STATUTS[tabValue]?.label || tabValue} ».`}
            </Typography>
          </Box>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table sx={{ minWidth: 640 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: alpha('#17A077', 0.04) }}>
                  {['Date & Heure', 'Patient', 'Type', 'Motif', 'Statut', 'Actions'].map((h, i) => (
                    <TableCell key={h} align={i === 5 ? 'right' : 'left'} sx={{
                      fontWeight: 800, fontSize: 12, color: 'text.secondary',
                      textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75,
                      display: i === 2 ? { xs: 'none', sm: 'table-cell' }
                             : i === 3 ? { xs: 'none', md: 'table-cell' }
                             : 'table-cell'
                    }}>
                      {h}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredRdvs.map((rdv) => (
                  <TableRow key={rdv.id} hover sx={{
                    '&:last-child td': { border: 0 },
                    '&:hover': { bgcolor: alpha('#17A077', 0.025) },
                    cursor: 'default'
                  }}>

                    {/* Date & Heure */}
                    <TableCell sx={{ py: 2 }}>
                      <Typography fontWeight={700} fontSize={14}>{formatDate(rdv.date)}</Typography>
                      <Stack direction="row" spacing={0.5} alignItems="center" mt={0.3}>
                        <IconClock size={12} color={theme.palette.text.disabled} />
                        <Typography variant="caption" color="text.disabled" fontWeight={600}>{formatHeure(rdv.heure)}</Typography>
                      </Stack>
                    </TableCell>

                    {/* Patient */}
                    <TableCell>
                      <Stack direction="row" spacing={1.25} alignItems="center">
                        <Avatar sx={{ width: 34, height: 34, bgcolor: alpha('#17A077', 0.12), color: '#0B3D30', fontSize: 13, fontWeight: 800 }}>
                          {(rdv.patient_nom || rdv.patient || '?')[0]?.toUpperCase()}
                        </Avatar>
                        <Typography fontWeight={700} fontSize={14}>
                          {rdv.patient_nom || rdv.patient || '—'}
                        </Typography>
                      </Stack>
                    </TableCell>

                    {/* Type */}
                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                      <TypeBadge type={rdv.type} />
                    </TableCell>

                    {/* Motif */}
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      <Typography variant="body2" color="text.secondary"
                        sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {rdv.motif || <span style={{ color: '#ccc' }}>—</span>}
                      </Typography>
                    </TableCell>

                    {/* Statut */}
                    <TableCell><StatutBadge statut={rdv.statut} /></TableCell>

                    {/* Actions */}
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Voir les détails">
                          <IconButton size="small" onClick={() => { setSelectedRdv(rdv); setOpenDetails(true); }}
                            sx={{ color: 'text.secondary', '&:hover': { bgcolor: alpha('#17A077', 0.1), color: '#17A077' } }}>
                            <IconEye size={17} />
                          </IconButton>
                        </Tooltip>

                        {rdv.statut === 'EN_ATTENTE' && (<>
                          <Tooltip title="Confirmer">
                            <IconButton size="small" onClick={() => changerStatut(rdv.id, 'CONFIRME')}
                              sx={{ color: '#16A34A', '&:hover': { bgcolor: '#F0FDF4' } }}>
                              <IconCheck size={17} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Annuler">
                            <IconButton size="small" onClick={() => changerStatut(rdv.id, 'ANNULE')}
                              sx={{ color: '#DC2626', '&:hover': { bgcolor: '#FEF2F2' } }}>
                              <IconX size={17} />
                            </IconButton>
                          </Tooltip>
                        </>)}

                        {rdv.statut === 'CONFIRME' && rdv.type === 'TELECONSULTATION' && (
                          <Tooltip title="Démarrer la téléconsultation">
                            <IconButton size="small" onClick={() => rejoindreTeleconsult(rdv)}
                              sx={{ color: '#16A34A', bgcolor: '#F0FDF4', '&:hover': { bgcolor: '#DCFCE7' } }}>
                              <IconVideo size={17} />
                            </IconButton>
                          </Tooltip>
                        )}

                        {rdv.statut === 'TERMINE' && (
                          <Tooltip title="Saisir un diagnostic">
                            <IconButton size="small" onClick={() => ouvrirDiagnostic(rdv)}
                              sx={{ color: '#7C3AED', '&:hover': { bgcolor: '#F5F3FF' } }}>
                              <IconMedicalCross size={17} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Box>

      {/* ── Dialog détails ── */}
      <Dialog open={openDetails} onClose={() => setOpenDetails(false)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ pb: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar sx={{ bgcolor: alpha('#17A077', 0.12), color: '#0B3D30', width: 40, height: 40 }}>
              <IconCalendarEvent size={20} />
            </Avatar>
            <Box>
              <Typography variant="subtitle1" fontWeight={800}>Détail du rendez-vous</Typography>
              <Typography variant="caption" color="text.secondary">
                {selectedRdv && formatDate(selectedRdv.date)}
              </Typography>
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          {selectedRdv && (
            <Stack spacing={2.5}>
              <Box sx={{ p: 2, bgcolor: alpha('#17A077', 0.05), borderRadius: 2, border: `1px solid ${alpha('#17A077', 0.15)}` }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>Patient</Typography>
                <Typography variant="h6" fontWeight={800} mt={0.25}>
                  {selectedRdv.patient_nom || selectedRdv.patient || '—'}
                </Typography>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                {[
                  { label: 'Date', value: formatDate(selectedRdv.date) },
                  { label: 'Heure', value: formatHeure(selectedRdv.heure) },
                ].map(row => (
                  <Box key={row.label}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>{row.label}</Typography>
                    <Typography fontWeight={600} mt={0.25}>{row.value}</Typography>
                  </Box>
                ))}
              </Box>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <TypeBadge type={selectedRdv.type} />
                <StatutBadge statut={selectedRdv.statut} />
              </Stack>
              {selectedRdv.centre && (
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>Centre</Typography>
                  <Typography fontWeight={600} mt={0.25}>{selectedRdv.centre}</Typography>
                </Box>
              )}
              {selectedRdv.motif && (
                <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block" mb={0.5}>Motif</Typography>
                  <Typography variant="body2" sx={{ fontStyle: 'italic' }}>{selectedRdv.motif}</Typography>
                </Box>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenDetails(false)} variant="contained"
            sx={{ borderRadius: 2, bgcolor: '#0B3D30', '&:hover': { bgcolor: '#17A077' } }}>
            Fermer
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Dialog diagnostic ── */}
      <Dialog open={openDiag} onClose={() => setOpenDiag(false)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ pb: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar sx={{ bgcolor: '#F5F3FF', color: '#7C3AED', width: 40, height: 40 }}>
              <IconMedicalCross size={20} />
            </Avatar>
            <Box>
              <Typography variant="subtitle1" fontWeight={800}>Saisir un diagnostic</Typography>
              <Typography variant="caption" color="text.secondary">{diagRdv?.patient_nom || diagRdv?.patient}</Typography>
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          {diagExistants.length > 0 && (
            <Box sx={{ mb: 2.5, p: 2, bgcolor: '#FAF5FF', borderRadius: 2, border: '1px solid #E9D5FF' }}>
              <Typography variant="caption" color="#7C3AED" fontWeight={700} display="block" mb={1}>
                Diagnostics déjà saisis
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                {diagExistants.map(d => (
                  <Chip key={d.id} label={d.maladie_label} size="small"
                    sx={{ bgcolor: '#EDE9FE', color: '#7C3AED', fontWeight: 700, fontSize: 12 }} />
                ))}
              </Stack>
              <Divider sx={{ mt: 1.5 }} />
            </Box>
          )}

          {diagError && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{diagError}</Alert>}

          <Stack spacing={2.5}>
            <FormControl fullWidth required>
              <InputLabel>Maladie diagnostiquée</InputLabel>
              <Select value={diagMaladie} onChange={e => setDiagMaladie(e.target.value)} label="Maladie diagnostiquée">
                {MALADIES.map(m => <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField fullWidth multiline minRows={2} label="Note / observation (optionnel)"
              value={diagNote} onChange={e => setDiagNote(e.target.value)} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button onClick={() => setOpenDiag(false)} color="inherit" sx={{ borderRadius: 2 }}>Fermer</Button>
          <Button variant="contained" disabled={diagSaving || !diagMaladie}
            onClick={sauvegarderDiagnostic}
            startIcon={diagSaving ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ borderRadius: 2, bgcolor: '#7C3AED', '&:hover': { bgcolor: '#6D28D9' } }}>
            {diagSaving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
