import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Typography, Box, Chip, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Avatar, Stack, CircularProgress
} from '@mui/material';
// Note: Grid supprimé — layout via CSS grid natif (display: 'grid') pour éviter les marges négatives MUI
import { useTheme, alpha } from '@mui/material/styles';
import {
  IconCheck, IconCalendarEvent, IconUsers, IconVideo,
  IconFileDescription, IconChartBar,
  IconArrowRight, IconClock, IconUserCheck
} from '@tabler/icons-react';
import { useAuth } from 'context/AuthContext';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell
} from 'recharts';
import { detailCentre } from 'api/centres';
import { mesRendezVous, changerStatutRdv } from 'api/rendezvous';
import { normalizeList } from 'utils/authRoutes';
import { mapRdvForMedecin } from 'utils/rdvDisplay';
import { ouvrirSessionTeleconsult } from 'utils/teleconsultJoin';


// ==============================|| DASHBOARD MEDECIN ||============================== //

export default function DashboardMedecin() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [rdvs, setRdvs] = useState([]);
  const [dataChart, setDataChart] = useState([]);
  const [centreInfo, setCentreInfo] = useState(null);
  const [loadingRdvs, setLoadingRdvs] = useState(true);

  const isInfirmier = user?.profil?.type_professionnel === 'INFIRMIER';
  const prenom = user?.prenom || 'Professionnel';
  const nom = user?.nom || '';
  const nomComplet = isInfirmier ? `${prenom} ${nom}` : `Dr. ${prenom} ${nom}`;
  const specialite = user?.profil?.specialite || 'Médecine générale';
  const nomCentre = centreInfo?.nom || 'Centre de Santé';
  const dateStr = new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const todayKey = new Date().toISOString().slice(0, 10);

  React.useEffect(() => {
    const centreId = user?.profil?.centre_sante_id || user?.profil?.centre_sante;
    if (centreId) detailCentre(centreId).then(res => setCentreInfo(res.data)).catch(() => {});
  }, [user]);

  React.useEffect(() => {
    setLoadingRdvs(true);
    mesRendezVous()
      .then((res) => {
        const list = normalizeList(res.data).map(mapRdvForMedecin);
        setRdvs(list);
        const jours = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
        const todayIdx = new Date().getDay();
        const counts = jours.map((jour, i) => {
          const d = new Date();
          const diff = i + 1 - (todayIdx === 0 ? 7 : todayIdx);
          const date = new Date(d);
          date.setDate(d.getDate() + diff);
          const key = date.toISOString().slice(0, 10);
          const isToday = key === todayKey;
          return { jour, rdv: list.filter((r) => r.date === key && r.statut !== 'ANNULE').length, isToday };
        });
        setDataChart(counts);
      })
      .catch(() => setRdvs([]))
      .finally(() => setLoadingRdvs(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rdvsAujourdhui = rdvs.filter(r => r.date === todayKey && r.statut !== 'ANNULE');
  const rdvsConfirmes = rdvs.filter(r => r.statut === 'CONFIRME');
  const rdvsEnAttente = rdvs.filter(r => r.statut === 'EN_ATTENTE');
  const rdvsTeleconsult = rdvs.filter(r => r.type === 'TELECONSULTATION' && r.statut !== 'ANNULE');

  const handleChangerStatut = async (id, nouveauStatut) => {
    setRdvs((prev) => prev.map((r) => (r.id === id ? { ...r, statut: nouveauStatut } : r)));
    try { await changerStatutRdv(id, nouveauStatut); } catch { /* optimistic update */ }
  };

  const getStatutConfig = (statut) => {
    switch (statut) {
      case 'EN_ATTENTE': return { label: 'En attente', color: theme.palette.warning.main, bg: alpha(theme.palette.warning.main, 0.1) };
      case 'CONFIRME':   return { label: 'Confirmé',   color: theme.palette.primary.main, bg: alpha(theme.palette.primary.main, 0.1) };
      case 'TERMINE':    return { label: 'Terminé',    color: theme.palette.success.main, bg: alpha(theme.palette.success.main, 0.1) };
      default:           return { label: statut, color: theme.palette.text.secondary, bg: theme.palette.action.hover };
    }
  };

  const stats = [
    {
      label: "Aujourd'hui", value: rdvsAujourdhui.length, icon: IconCalendarEvent,
      color: theme.palette.primary.main, sub: `${rdvsConfirmes.filter(r => r.date === todayKey).length} confirmés`
    },
    {
      label: 'En attente', value: rdvsEnAttente.length, icon: IconClock,
      color: theme.palette.warning.main, sub: 'à confirmer'
    },
    {
      label: 'Téléconsultations', value: rdvsTeleconsult.length, icon: IconVideo,
      color: theme.palette.success.main, sub: 'cette semaine'
    },
  ];

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ─────────────────────────────────────────────────── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 55%, ${alpha(theme.palette.primary.light, 0.9)} 100%)`,
        borderRadius: 3, p: { xs: 2.5, sm: 3.5 }, mb: 3, color: '#fff', position: 'relative', overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2,
        '&::before': { content: '""', position: 'absolute', top: -50, right: -30, width: 220, height: 220, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', pointerEvents: 'none' },
        '&::after':  { content: '""', position: 'absolute', bottom: -70, right: 120, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' },
      }}>
        <Stack direction="row" spacing={2.5} alignItems="center" sx={{ zIndex: 1 }}>
          <Avatar sx={{ width: 64, height: 64, bgcolor: 'rgba(255,255,255,0.15)', border: '2px solid rgba(255,255,255,0.3)', fontSize: 22, fontWeight: 900 }}>
            {isInfirmier ? '💉' : '👨‍⚕️'}
          </Avatar>
          <Box>
            <Typography variant="h4" fontWeight={900} sx={{ color: '#fff', lineHeight: 1.2 }}>Bonjour, {nomComplet}</Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)', mt: 0.25 }}>{specialite} · {nomCentre}</Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', textTransform: 'capitalize', mt: 0.5, display: 'block' }}>{dateStr}</Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1.25} flexWrap="wrap" sx={{ zIndex: 1 }}>
          <Button variant="contained" startIcon={<IconCalendarEvent size={16} />}
            onClick={() => navigate('/medecin/creneaux')}
            sx={{ bgcolor: 'rgba(255,255,255,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' }, fontWeight: 700, borderRadius: 2 }}>
            Mes créneaux
          </Button>
          <Button variant="contained" startIcon={<IconUsers size={16} />}
            onClick={() => navigate('/medecin/patients')}
            sx={{ bgcolor: 'rgba(255,255,255,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' }, fontWeight: 700, borderRadius: 2 }}>
            Mes patients
          </Button>
        </Stack>
      </Box>

      {/* ── STAT CARDS ───────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 2.5, mb: 3 }}>
        {stats.map((stat, i) => (
          loadingRdvs && i < 3 ? (
            <Box key={i} sx={{ borderRadius: 2.5, p: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], height: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CircularProgress size={24} />
            </Box>
          ) : (
            <Box key={i} sx={{
              borderRadius: 2.5, p: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2],
              borderLeft: `4px solid ${stat.color}`, position: 'relative', overflow: 'hidden',
              '&::after': { content: '""', position: 'absolute', top: -16, right: -16, width: 80, height: 80, borderRadius: '50%', bgcolor: alpha(stat.color, 0.07) }
            }}>
              <Stack direction="row" alignItems="flex-start" justifyContent="space-between">
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>{stat.label}</Typography>
                  <Typography variant="h3" fontWeight={900} sx={{ color: stat.color, lineHeight: 1.1, mt: 0.5 }}>{stat.value}</Typography>
                  <Typography variant="caption" color="text.disabled" mt={0.25} display="block">{stat.sub}</Typography>
                </Box>
                <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(stat.color, 0.1), zIndex: 1 }}>
                  <stat.icon size={22} color={stat.color} />
                </Box>
              </Stack>
            </Box>
          )
        ))}
      </Box>

      {/* ── AGENDA + GRAPHIQUE ───────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' }, gap: 2.5, mb: 2.5 }}>

        {/* Agenda du jour */}
        <Box>
          <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden', height: '100%' }}>
            {/* Header */}
            <Stack direction="row" alignItems="center" justifyContent="space-between"
              sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
              <Stack direction="row" spacing={1.25} alignItems="center">
                <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
                  <IconCalendarEvent size={18} color={theme.palette.primary.main} />
                </Box>
                <Box>
                  <Typography variant="subtitle1" fontWeight={800}>Agenda du jour</Typography>
                  <Typography variant="caption" color="text.secondary">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip label={`${rdvsAujourdhui.length} RDV`} size="small" color="primary" sx={{ fontWeight: 800 }} />
                <Button size="small" endIcon={<IconArrowRight size={14} />}
                  onClick={() => navigate('/medecin/rendezvous')} sx={{ fontWeight: 700, fontSize: 12 }}>
                  Tous les RDV
                </Button>
              </Stack>
            </Stack>

            {/* Table */}
            {loadingRdvs ? (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <CircularProgress size={32} />
                <Typography color="text.secondary" mt={1.5} variant="body2">Chargement de l&apos;agenda…</Typography>
              </Box>
            ) : rdvsAujourdhui.length === 0 ? (
              <Box sx={{ py: 8, textAlign: 'center' }}>
                <Typography variant="h3" mb={1}>📅</Typography>
                <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun rendez-vous aujourd&apos;hui</Typography>
                <Button variant="outlined" size="small" sx={{ mt: 2, borderRadius: 2, fontWeight: 700 }}
                  onClick={() => navigate('/medecin/creneaux')}>Gérer mes créneaux</Button>
              </Box>
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
                      {[
                        { label: 'Heure', hide: false },
                        { label: 'Patient', hide: false },
                        { label: 'Type', hide: true },
                        { label: 'Statut', hide: false },
                        { label: 'Action', hide: false },
                      ].map(({ label, hide }, i) => (
                        <TableCell key={label} align={i === 4 ? 'right' : 'left'}
                          sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.5, display: hide ? { xs: 'none', md: 'table-cell' } : 'table-cell' }}>
                          {label}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rdvsAujourdhui.map((r) => {
                      const st = getStatutConfig(r.statut);
                      return (
                        <TableRow key={r.id} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                          <TableCell sx={{ fontWeight: 800, color: theme.palette.primary.main, fontSize: 14, whiteSpace: 'nowrap' }}>
                            {r.heure || '—'}
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1.25} alignItems="center">
                              <Avatar sx={{ width: 32, height: 32, bgcolor: alpha(theme.palette.primary.main, 0.12), color: 'primary.main', fontSize: 12, fontWeight: 900 }}>
                                {(r.patient || '?')[0]?.toUpperCase()}
                              </Avatar>
                              <Typography variant="body2" fontWeight={600}>{r.patient || '—'}</Typography>
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                            {r.type === 'TELECONSULTATION'
                              ? <Chip label="Téléconsultation" size="small" icon={<IconVideo size={12} />}
                                  sx={{ bgcolor: alpha(theme.palette.success.main, 0.1), color: 'success.dark', fontWeight: 700, fontSize: 11 }} />
                              : <Chip label="Présentiel" size="small" icon={<IconUserCheck size={12} />}
                                  sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.dark', fontWeight: 700, fontSize: 11 }} />
                            }
                          </TableCell>
                          <TableCell>
                            <Box sx={{ px: 1.25, py: 0.4, borderRadius: 1.5, display: 'inline-block', bgcolor: st.bg }}>
                              <Typography variant="caption" fontWeight={700} sx={{ color: st.color }}>{st.label}</Typography>
                            </Box>
                          </TableCell>
                          <TableCell align="right">
                            {r.statut === 'EN_ATTENTE' && (
                              <Button size="small" variant="contained" color="primary" startIcon={<IconCheck size={14} />}
                                onClick={() => handleChangerStatut(r.id, 'CONFIRME')} sx={{ borderRadius: 2, fontWeight: 700, fontSize: 12 }}>
                                Confirmer
                              </Button>
                            )}
                            {r.statut === 'CONFIRME' && r.type === 'TELECONSULTATION' && (
                              <Button size="small" variant="contained" color="success" startIcon={<IconVideo size={14} />}
                                onClick={() => ouvrirSessionTeleconsult(navigate, r.id)} sx={{ borderRadius: 2, fontWeight: 700, fontSize: 12 }}>
                                Démarrer
                              </Button>
                            )}
                            {r.statut === 'CONFIRME' && r.type === 'PRESENTIEL' && (
                              <Button size="small" variant="outlined" sx={{ borderRadius: 2, fontWeight: 700, fontSize: 12 }}>
                                Détails
                              </Button>
                            )}
                            {r.statut === 'TERMINE' && (
                              <Button size="small" variant="outlined" color="inherit" startIcon={<IconFileDescription size={14} />}
                                sx={{ borderRadius: 2, fontWeight: 700, fontSize: 12 }}>
                                Compte-rendu
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        </Box>

        {/* Graphique semaine */}
        <Box>
          <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden', height: '100%' }}>
            <Stack direction="row" alignItems="center" spacing={1.25}
              sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.success.main, 0.04) }}>
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.success.main, 0.12) }}>
                <IconChartBar size={18} color={theme.palette.success.main} />
              </Box>
              <Box>
                <Typography variant="subtitle1" fontWeight={800}>RDV cette semaine</Typography>
                <Typography variant="caption" color="text.secondary">Par jour</Typography>
              </Box>
            </Stack>
            <Box sx={{ p: 2, pt: 2.5 }}>
              {loadingRdvs ? (
                <Box sx={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CircularProgress size={28} />
                </Box>
              ) : (
                <Box sx={{ height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dataChart} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={alpha(theme.palette.divider, 0.8)} />
                      <XAxis dataKey="jour" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 700, fill: theme.palette.text.secondary }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: theme.palette.text.disabled }} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ borderRadius: 10, border: 'none', boxShadow: theme.shadows[4], fontSize: 13 }}
                        formatter={(v) => [`${v} RDV`, '']}
                        cursor={{ fill: alpha(theme.palette.primary.main, 0.06) }}
                      />
                      <Bar dataKey="rdv" radius={[5, 5, 0, 0]} barSize={28}>
                        {dataChart.map((entry, index) => (
                          <Cell key={index} fill={entry.isToday ? theme.palette.primary.main : alpha(theme.palette.primary.main, 0.35)} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              )}
              <Stack direction="row" spacing={2} justifyContent="center" mt={1}>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Box sx={{ width: 10, height: 10, borderRadius: 1, bgcolor: theme.palette.primary.main }} />
                  <Typography variant="caption" color="text.secondary">Aujourd&apos;hui</Typography>
                </Stack>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Box sx={{ width: 10, height: 10, borderRadius: 1, bgcolor: alpha(theme.palette.primary.main, 0.35) }} />
                  <Typography variant="caption" color="text.secondary">Autres jours</Typography>
                </Stack>
              </Stack>
            </Box>
          </Box>
        </Box>
      </Box>

    </Box>
  );
}
