import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Typography, Box, Button, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Avatar,
  Stack, CircularProgress, Alert, Chip, LinearProgress
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import {
  IconCalendarEvent, IconClockHour4, IconStethoscope,
  IconUsers, IconCalendarTime, IconBuildingHospital,
  IconArrowRight, IconActivity, IconChartBar
} from '@tabler/icons-react';
import { useAuth } from 'context/AuthContext';
import { mesRendezVous } from 'api/rendezvous';
import { listeProfessionnels } from 'api/professionnels';
import { detailCentre } from 'api/centres';
import { normalizeList } from 'utils/authRoutes';
import { TypeChip, StatutChip } from 'components/rdv/RdvChips';

// ── helpers ───────────────────────────────────────────────────────────────────

function fmtDate(d) {
  try { return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' }).format(new Date(d + 'T00:00:00')); }
  catch { return d; }
}

// ── stat card ─────────────────────────────────────────────────────────────────

const CARD_GRADIENTS = {
  primary: 'linear-gradient(135deg, #1a237e 0%, #1976d2 100%)',
  warning: 'linear-gradient(135deg, #e65100 0%, #fb8c00 100%)',
  success: 'linear-gradient(135deg, #1b5e20 0%, #43a047 100%)',
  info:    'linear-gradient(135deg, #006064 0%, #00acc1 100%)',
};

function StatCard({ icon: Icon, label, value, sub, color }) {
  const bg = CARD_GRADIENTS[color] || CARD_GRADIENTS.primary;
  return (
    <Box sx={{
      borderRadius: 3, overflow: 'hidden', position: 'relative',
      background: bg,
      p: 3, color: '#fff',
      boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
      transition: 'transform 0.2s, box-shadow 0.2s',
      '&:hover': { transform: 'translateY(-3px)', boxShadow: '0 14px 32px rgba(0,0,0,0.22)' },
      '&::before': { content: '""', position: 'absolute', top: -28, right: -28, width: 120, height: 120, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.08)', pointerEvents: 'none' },
      '&::after':  { content: '""', position: 'absolute', bottom: -20, left: -20, width: 80, height: 80, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.05)', pointerEvents: 'none' },
    }}>
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" mb={2}>
        <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(4px)', display: 'inline-flex' }}>
          <Icon size={26} color="#fff" />
        </Box>
      </Stack>
      <Typography variant="h2" fontWeight={900} sx={{ color: '#fff', lineHeight: 1, mb: 0.5 }}>
        {value}
      </Typography>
      <Typography variant="body2" fontWeight={700} sx={{ color: 'rgba(255,255,255,0.9)' }}>
        {label}
      </Typography>
      {sub && (
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.65)', display: 'block', mt: 0.25 }}>
          {sub}
        </Typography>
      )}
    </Box>
  );
}

// ==============================|| DASHBOARD RESPONSABLE ||============================== //

export default function DashboardResponsable() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [rdvs, setRdvs]       = useState([]);
  const [pros, setPros]       = useState([]);
  const [centre, setCentre]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  const prenom    = user?.prenom || user?.profil?.prenom || 'Responsable';
  const nom       = user?.nom    || user?.profil?.nom    || '';
  const nomCentre = user?.profil?.nom_centre || user?.profil?.centre_nom || 'Centre de Santé';
  const dateStr   = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const todayKey  = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const charger = async () => {
      setLoading(true);
      setError('');
      try {
        const centreId = user?.profil?.centre_sante_id || user?.profil?.centre_sante;
        const [rdvRes, prosRes, centreRes] = await Promise.all([
          mesRendezVous(),
          listeProfessionnels().catch(() => ({ data: [] })),
          centreId ? detailCentre(centreId).catch(() => ({ data: null })) : Promise.resolve({ data: null }),
        ]);
        setRdvs(normalizeList(rdvRes.data));
        // Exclure les responsables — ils ne consultent pas
        setPros(normalizeList(prosRes.data).filter(p => p.role !== 'RESPONSABLE' && p.type_professionnel !== 'RESPONSABLE'));
        setCentre(centreRes.data);
      } catch {
        setError('Impossible de charger les données.');
      } finally {
        setLoading(false);
      }
    };
    charger();
  }, []);

  const stats = useMemo(() => {
    const aujourd = rdvs.filter(r => (r.date_rdv || r.date) === todayKey && r.statut !== 'ANNULE');
    const enAttente = rdvs.filter(r => r.statut === 'EN_ATTENTE');
    const confirmes = rdvs.filter(r => r.statut === 'CONFIRME');
    const termines  = rdvs.filter(r => r.statut === 'TERMINE');
    const prosActifs = pros.filter(p => p.statut === 'ACTIF');
    return { aujourd, enAttente, confirmes, termines, prosActifs };
  }, [rdvs, pros, todayKey]);

  // RDV du jour triés par heure
  const agendaAujourdhui = useMemo(() =>
    rdvs
      .filter(r => (r.date_rdv || r.date) === todayKey && r.statut !== 'ANNULE')
      .sort((a, b) => (a.heure_rdv || '').localeCompare(b.heure_rdv || '')),
    [rdvs, todayKey]
  );

  // RDV à venir (hors aujourd'hui)
  const rdvsAVenir = useMemo(() =>
    rdvs
      .filter(r => (r.date_rdv || r.date) > todayKey && r.statut !== 'ANNULE')
      .sort((a, b) => (a.date_rdv || a.date || '').localeCompare(b.date_rdv || b.date || ''))
      .slice(0, 10),
    [rdvs, todayKey]
  );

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
        background: 'linear-gradient(135deg, #0B3D30 0%, #17A077 100%)',
        borderRadius: 3, p: { xs: 2.5, sm: 3.5 }, mb: 3, color: '#fff',
        position: 'relative', overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2,
        '&::before': { content: '""', position: 'absolute', top: -50, right: -30, width: 220, height: 220, borderRadius: '50%', background: 'rgba(255,255,255,0.07)', pointerEvents: 'none' },
        '&::after':  { content: '""', position: 'absolute', bottom: -60, right: 140, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' },
      }}>
        <Stack direction="row" spacing={2.5} alignItems="center" sx={{ zIndex: 1 }}>
          <Avatar sx={{ width: 64, height: 64, bgcolor: 'rgba(255,255,255,0.15)', border: '2px solid rgba(255,255,255,0.3)', fontSize: 26 }}>
            <IconBuildingHospital size={30} color="#fff" />
          </Avatar>
          <Box>
            <Typography variant="overline" sx={{ color: 'rgba(255,255,255,0.7)', letterSpacing: 2, fontSize: 11 }}>Responsable de centre</Typography>
            <Typography variant="h4" fontWeight={900} sx={{ color: '#fff', lineHeight: 1.2 }}>
              {prenom} {nom}
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)', mt: 0.25 }}>{nomCentre}</Typography>
            {centre?.date_demande && (
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.65)', display: 'block', mt: 0.25 }}>
                {'Créé le '}{new Date(centre.date_demande).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
              </Typography>
            )}
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', textTransform: 'capitalize', display: 'block', mt: 0.25 }}>{dateStr}</Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1.25} flexWrap="wrap" sx={{ zIndex: 1 }}>
          <Button variant="contained" startIcon={<IconUsers size={15} />} onClick={() => navigate('/responsable/professionnels')}
            sx={{ bgcolor: 'rgba(255,255,255,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' }, fontWeight: 700, borderRadius: 2 }}>
            Professionnels
          </Button>
          <Button variant="contained" startIcon={<IconCalendarEvent size={15} />} onClick={() => navigate('/responsable/rendezvous')}
            sx={{ bgcolor: 'rgba(255,255,255,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' }, fontWeight: 700, borderRadius: 2 }}>
            Rendez-vous
          </Button>
        </Stack>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── 4 STAT CARDS ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2.5, mb: 3 }}>
        <StatCard icon={IconCalendarEvent}  label="Aujourd'hui"          value={stats.aujourd.length}     sub="rdv prévus"           color="primary" />
        <StatCard icon={IconClockHour4}     label="En attente"            value={stats.enAttente.length}   sub="à confirmer"          color="warning" />
        <StatCard icon={IconStethoscope}    label="Professionnels actifs" value={stats.prosActifs.length}  sub="dans votre centre"    color="success" />
        <StatCard icon={IconCalendarTime}   label="Total RDV"             value={rdvs.length}              sub="toutes périodes"      color="info"    />
      </Box>

      {/* ── AGENDA DU JOUR ────────────────────────────────────────────────── */}
      <Box sx={{ mb: 2.5 }}>

        {/* Agenda du jour */}
        <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between"
            sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha('#17A077', 0.04) }}>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha('#17A077', 0.1) }}>
                <IconCalendarEvent size={17} color="#17A077" />
              </Box>
              <Box>
                <Typography variant="subtitle1" fontWeight={800}>Agenda du jour</Typography>
                <Typography variant="caption" color="text.secondary">
                  {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </Typography>
              </Box>
            </Stack>
            <Chip label={`${agendaAujourdhui.length} RDV`} size="small" color="primary" sx={{ fontWeight: 800 }} />
          </Stack>

          {agendaAujourdhui.length === 0 ? (
            <Box sx={{ py: 7, textAlign: 'center' }}>
              <Typography variant="h3" mb={1}>📅</Typography>
              <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun rendez-vous aujourd'hui</Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: alpha('#17A077', 0.04) }}>
                    {['Heure', 'Patient', 'Médecin', 'Type', 'Statut'].map(h => (
                      <TableCell key={h} sx={{ fontWeight: 800, fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.5 }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {agendaAujourdhui.map(r => (
                    <TableRow key={r.id} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                      <TableCell>
                        <Typography variant="body2" fontWeight={800} sx={{ color: '#17A077' }}>
                          {(r.heure_rdv || r.heure || '').slice(0, 5) || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1.25} alignItems="center">
                          <Avatar sx={{ width: 30, height: 30, bgcolor: alpha('#17A077', 0.1), color: '#0B3D30', fontSize: 11, fontWeight: 900 }}>
                            {(r.patient_nom || r.patient || '?')[0]?.toUpperCase()}
                          </Avatar>
                          <Typography variant="body2" fontWeight={600}>{r.patient_nom || r.patient || '—'}</Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">{r.professionnel_nom || r.professionnel || '—'}</Typography>
                      </TableCell>
                      <TableCell><TypeChip type={r.type_rdv || r.type} /></TableCell>
                      <TableCell><StatutChip statut={r.statut} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>

      </Box>

      {/* ── RDV À VENIR ───────────────────────────────────────────────────── */}
      <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between"
          sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}` }}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha('#17A077', 0.1) }}>
              <IconActivity size={17} color="#17A077" />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={800}>Prochains rendez-vous</Typography>
              <Typography variant="caption" color="text.secondary">À partir de demain</Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            {stats.enAttente.length > 0 && (
              <Chip label={`${stats.enAttente.length} en attente`} size="small" color="warning" sx={{ fontWeight: 800 }} />
            )}
            <Button size="small" endIcon={<IconArrowRight size={13} />} onClick={() => navigate('/responsable/rendezvous')} sx={{ fontWeight: 700, fontSize: 12 }}>
              Tout voir
            </Button>
          </Stack>
        </Stack>

        {rdvsAVenir.length === 0 ? (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <Typography variant="h3" mb={1}>🗓️</Typography>
            <Typography color="text.secondary" variant="body2">Aucun rendez-vous à venir.</Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: alpha('#17A077', 0.04) }}>
                  {['Date', 'Heure', 'Patient', 'Médecin', 'Type', 'Statut'].map(h => (
                    <TableCell key={h} sx={{ fontWeight: 800, fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rdvsAVenir.map(r => (
                  <TableRow key={r.id} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>{fmtDate(r.date_rdv || r.date)}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: '#17A077', fontWeight: 700 }}>
                        {(r.heure_rdv || r.heure || '').slice(0, 5) || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1.25} alignItems="center">
                        <Avatar sx={{ width: 28, height: 28, bgcolor: alpha('#17A077', 0.1), color: '#0B3D30', fontSize: 10, fontWeight: 900 }}>
                          {(r.patient_nom || r.patient || '?')[0]?.toUpperCase()}
                        </Avatar>
                        <Typography variant="body2" fontWeight={600}>{r.patient_nom || r.patient || '—'}</Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{r.professionnel_nom || r.professionnel || '—'}</Typography>
                    </TableCell>
                    <TableCell><TypeChip type={r.type_rdv || r.type} /></TableCell>
                    <TableCell><StatutChip statut={r.statut} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Box>
    </Box>
  );
}
