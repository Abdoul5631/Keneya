import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend
} from 'recharts';

import {
  IconAlertTriangle,
  IconArrowRight,
  IconBuildingHospital,
  IconCalendarMonth,
  IconCash,
  IconRefresh,
  IconShield,
  IconStethoscope,
  IconUserCheck,
  IconUsers,
  IconVideo
} from '@tabler/icons-react';

import { listeUtilisateurs } from 'api/auth';
import { listeCentres } from 'api/centres';
import { listeProfessionnels } from 'api/professionnels';
import { tousLesPaiements } from 'api/paiements';
import { mesRendezVous } from 'api/rendezvous';
import { normalizeList } from 'utils/authRoutes';

// ── helpers ───────────────────────────────────────────────────────────────────

function fmt(v) { return new Intl.NumberFormat('fr-FR').format(v); }

function formatDate(dateStr) {
  try { return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(dateStr)); }
  catch { return dateStr; }
}

function formatDateTime(dateStr) {
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(dateStr));
  } catch { return dateStr; }
}

function tempsRelatif(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const min  = Math.floor(diff / 60000);
  const h    = Math.floor(diff / 3600000);
  if (min < 1)  return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  return `il y a ${h}h`;
}

function initiales(p, n) { return `${p?.[0] || ''}${n?.[0] || ''}`.toUpperCase(); }

const ROLE_CFG = {
  PATIENT:       { label: 'Patient',        color: 'primary'   },
  PROFESSIONNEL: { label: 'Professionnel',  color: 'success'   },
  RESPONSABLE:   { label: 'Responsable',    color: 'warning'   },
  ADMIN:         { label: 'Admin',          color: 'secondary' },
};
const STATUT_COLOR = { ACTIF: 'success', SUSPENDU: 'error', INACTIF: 'default' };

function BarTip({ active, payload, label }) {
  const theme = useTheme();
  if (!active || !payload?.length) return null;
  return (
    <Box sx={{ bgcolor: 'background.paper', border: `1px solid ${theme.palette.divider}`, borderRadius: 2, px: 1.5, py: 1, boxShadow: 4 }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="subtitle2" fontWeight={700}>{payload[0].value} RDV</Typography>
    </Box>
  );
}

// ── stat card ─────────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, sub, color, pct }) {
  const theme = useTheme();
  const c = theme.palette[color]?.main || theme.palette.primary.main;
  const cd = theme.palette[color]?.dark || c;
  return (
    <Box sx={{
      borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2],
      borderTop: `3px solid ${c}`, p: 2.5, position: 'relative', overflow: 'hidden',
      '&::after': { content: '""', position: 'absolute', bottom: -20, right: -20, width: 80, height: 80, borderRadius: '50%', bgcolor: alpha(c, 0.07) }
    }}>
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" mb={1.5}>
        <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(c, 0.12), zIndex: 1 }}>
          <Icon size={20} color={cd} />
        </Box>
        {pct !== undefined && (
          <Typography variant="caption" fontWeight={700} sx={{ color: c }}>{pct}%</Typography>
        )}
      </Stack>
      <Typography variant="h3" fontWeight={900} sx={{ color: c, lineHeight: 1 }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary" fontWeight={600} display="block" mt={0.5}>{label}</Typography>
      {sub && <Typography variant="caption" color="text.disabled" display="block">{sub}</Typography>}
    </Box>
  );
}

// ==============================|| ADMIN DASHBOARD ||============================== //

export default function AdminDashboard() {
  const theme = useTheme();
  const navigate = useNavigate();

  const [stats, setStats]     = useState({ patients: 0, professionnels: 0, centres: 0, rdvMois: 0, teleconsultations: 0, revenus: 0, prosEnAttente: 0 });
  const [derniers, setDerniers] = useState([]);
  const [barData, setBarData]   = useState([]);
  const [pieData, setPieData]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [refresh, setRefresh]   = useState(0);

  const thisMonth = new Date().toISOString().slice(0, 7);
  const dateStr = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const [usersRes, centresRes, prosRes, rdvRes, paiRes] = await Promise.all([
          listeUtilisateurs().catch(() => ({ data: [] })),
          listeCentres().catch(() => ({ data: [] })),
          listeProfessionnels().catch(() => ({ data: [] })),
          mesRendezVous().catch(() => ({ data: [] })),
          tousLesPaiements().catch(() => ({ data: [] })),
        ]);
        if (!mounted) return;

        const users   = normalizeList(usersRes.data);
        const centres = normalizeList(centresRes.data);
        const pros    = normalizeList(prosRes.data);
        const rdvs    = normalizeList(rdvRes.data);
        const pais    = normalizeList(paiRes.data);

        const rdvMois           = rdvs.filter(r => (r.date_rdv || r.date || '').startsWith(thisMonth)).length;
        const teleconsultations = rdvs.filter(r => (r.type_rdv || r.type) === 'TELECONSULTATION' && r.statut === 'TERMINE').length;
        const revenus           = pais.filter(p => p.statut === 'EFFECTUE').reduce((s, p) => s + Number(p.montant || 0), 0);
        const prosEnAttente     = pros.filter(p => p.statut === 'EN_ATTENTE' || p.statut === 'INACTIF').length;

        setStats({ patients: users.filter(u => u.role === 'PATIENT').length, professionnels: pros.length, centres: centres.length, rdvMois, teleconsultations, revenus, prosEnAttente });

        const il_y_a_24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
        setDerniers(
          [...users]
            .filter(u => u.date_creation && new Date(u.date_creation) >= il_y_a_24h)
            .sort((a, b) => new Date(b.date_creation || 0) - new Date(a.date_creation || 0))
            .map(u => ({ id: u.id, prenom: u.prenom || '', nom: u.nom || '', email: u.email || '', role: u.role || 'PATIENT', date: u.date_creation || '', statut: u.statut || 'ACTIF' }))
        );

        // bar chart — 5 derniers mois
        const months = [];
        for (let i = 4; i >= 0; i--) {
          const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
          const key = d.toISOString().slice(0, 7);
          months.push({ key, mois: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }), rdv: rdvs.filter(r => (r.date_rdv || r.date || '').startsWith(key)).length });
        }
        setBarData(months);

        // pie chart
        const counts = {};
        rdvs.forEach(r => { const t = r.type_rdv || r.type || 'AUTRE'; counts[t] = (counts[t] || 0) + 1; });
        const LABELS  = { PRESENTIEL: 'Présentiel', TELECONSULTATION: 'Téléconsultation', AUTRE: 'Autre' };
        const COLORS  = [theme.palette.primary.main, theme.palette.success.main, theme.palette.error.main, theme.palette.grey[500]];
        setPieData(Object.entries(counts).map(([k, v], i) => ({ name: LABELS[k] || k, value: v, fill: COLORS[i % COLORS.length] })));

      } catch {
        if (mounted) setError('Impossible de charger les statistiques.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh]);

  // Auto-refresh toutes les 2 minutes pour mettre à jour les inscrits du jour
  useEffect(() => {
    const timer = setInterval(() => setRefresh(r => r + 1), 2 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 2 }}>
        <CircularProgress size={40} />
        <Typography color="text.secondary" variant="body2">Chargement du tableau de bord…</Typography>
      </Box>
    );
  }

  const totalUsers = stats.patients + stats.professionnels;
  const pctPatients = totalUsers > 0 ? Math.round((stats.patients / totalUsers) * 100) : 0;

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        borderRadius: 3, p: { xs: 2.5, sm: 3.5 }, mb: 3, color: '#fff',
        position: 'relative', overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2,
        '&::before': { content: '""', position: 'absolute', top: -60, right: -40, width: 260, height: 260, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', pointerEvents: 'none' },
        '&::after':  { content: '""', position: 'absolute', bottom: -80, right: 160, width: 200, height: 200, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' },
      }}>
        <Stack direction="row" spacing={2.5} alignItems="center" sx={{ zIndex: 1 }}>
          <Avatar sx={{ width: 64, height: 64, bgcolor: 'rgba(255,255,255,0.15)', border: '2px solid rgba(255,255,255,0.3)', fontSize: 26 }}>
            <IconShield size={30} color="#fff" />
          </Avatar>
          <Box>
            <Typography variant="overline" sx={{ color: 'rgba(255,255,255,0.7)', letterSpacing: 2, fontSize: 11 }}>Administration Keneya</Typography>
            <Typography variant="h4" fontWeight={900} sx={{ color: '#fff', lineHeight: 1.2 }}>Tableau de bord</Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', mt: 0.25, textTransform: 'capitalize' }}>{dateStr}</Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" sx={{ zIndex: 1 }}>
          {[
            { label: 'Utilisateurs', path: '/admin/utilisateurs', icon: IconUsers },
            { label: 'Centres',      path: '/admin/centres',      icon: IconBuildingHospital },
            { label: 'Professionnels', path: '/admin/professionnels', icon: IconStethoscope },
          ].map(({ label, path, icon: Icon }) => (
            <Button key={label} variant="contained" startIcon={<Icon size={15} />} onClick={() => navigate(path)}
              sx={{ bgcolor: 'rgba(255,255,255,0.15)', '&:hover': { bgcolor: 'rgba(255,255,255,0.26)' }, fontWeight: 700, borderRadius: 2, fontSize: 13 }}>
              {label}
            </Button>
          ))}
          <Tooltip title="Actualiser">
            <IconButton onClick={() => setRefresh(r => r + 1)} sx={{ color: 'rgba(255,255,255,0.8)', bgcolor: 'rgba(255,255,255,0.1)', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' } }}>
              <IconRefresh size={18} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}

      {/* alerte pros en attente */}
      {stats.prosEnAttente > 0 && (
        <Alert severity="warning" icon={<IconAlertTriangle size={18} />} sx={{ mb: 3, borderRadius: 2 }}
          action={<Button size="small" color="inherit" fontWeight={700} endIcon={<IconArrowRight size={14} />} onClick={() => navigate('/admin/professionnels')}>Voir</Button>}>
          <strong>{stats.prosEnAttente} professionnel(s)</strong> en attente de validation.
        </Alert>
      )}

      {/* ── 6 STAT CARDS ─────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', lg: 'repeat(6, 1fr)' }, gap: 2, mb: 3 }}>
        <StatCard icon={IconUsers}            label="Patients"          value={fmt(stats.patients)}          sub="inscrits"                  color="primary"  pct={pctPatients} />
        <StatCard icon={IconStethoscope}      label="Professionnels"    value={fmt(stats.professionnels)}    sub="médecins & soignants"      color="success"  />
        <StatCard icon={IconBuildingHospital} label="Centres"           value={fmt(stats.centres)}           sub="structures partenaires"    color="info"     />
        <StatCard icon={IconCalendarMonth}    label="RDV ce mois"       value={fmt(stats.rdvMois)}           sub="tous types confondus"      color="warning"  />
        <StatCard icon={IconVideo}            label="Téléconsultations"  value={fmt(stats.teleconsultations)} sub="sessions terminées"        color="primary"  />
        <StatCard icon={IconCash}             label="Revenus validés"    value={`${fmt(stats.revenus)} F`}   sub="paiements validés"         color="success"  />
      </Box>

      {/* ── GRAPHIQUES ───────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' }, gap: 2.5, mb: 2.5 }}>

        {/* Bar chart */}
        <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
          <Stack direction="row" alignItems="center" spacing={1.25}
            sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
            <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
              <IconCalendarMonth size={17} color={theme.palette.primary.main} />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={800}>Évolution des rendez-vous</Typography>
              <Typography variant="caption" color="text.secondary">5 derniers mois</Typography>
            </Box>
          </Stack>
          <Box sx={{ p: 2.5 }}>
            {barData.every(d => d.rdv === 0) ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 220 }}>
                <Typography variant="body2" color="text.secondary">Aucune donnée disponible.</Typography>
              </Box>
            ) : (
              <Box sx={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }} barCategoryGap="38%">
                    <CartesianGrid strokeDasharray="3 3" stroke={alpha(theme.palette.divider, 0.6)} vertical={false} />
                    <XAxis dataKey="mois" tick={{ fontSize: 12, fontWeight: 700, fill: theme.palette.text.secondary }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: theme.palette.text.disabled }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <RechartsTooltip content={<BarTip />} cursor={{ fill: alpha(theme.palette.primary.main, 0.06) }} />
                    <Bar dataKey="rdv" radius={[6, 6, 0, 0]}>
                      {barData.map((entry, i) => (
                        <Cell key={i} fill={entry.key === thisMonth ? theme.palette.primary.main : alpha(theme.palette.primary.main, 0.4)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            )}
            <Stack direction="row" spacing={2} justifyContent="center" mt={0.5}>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Box sx={{ width: 10, height: 10, borderRadius: 1, bgcolor: theme.palette.primary.main }} />
                <Typography variant="caption" color="text.secondary">Mois en cours</Typography>
              </Stack>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Box sx={{ width: 10, height: 10, borderRadius: 1, bgcolor: alpha(theme.palette.primary.main, 0.4) }} />
                <Typography variant="caption" color="text.secondary">Autres mois</Typography>
              </Stack>
            </Stack>
          </Box>
        </Box>

        {/* Pie chart */}
        <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
          <Stack direction="row" alignItems="center" spacing={1.25}
            sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.success.main, 0.03) }}>
            <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.success.main, 0.1) }}>
              <IconVideo size={17} color={theme.palette.success.main} />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={800}>Répartition par type</Typography>
              <Typography variant="caption" color="text.secondary">Présentiel vs Téléconsultation</Typography>
            </Box>
          </Stack>
          <Box sx={{ p: 2, height: 280 }}>
            {pieData.length === 0 ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                <Typography variant="body2" color="text.secondary">Aucune donnée disponible.</Typography>
              </Box>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={4}>
                    {pieData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Pie>
                  <RechartsTooltip formatter={(v) => [`${v} RDV`, '']} contentStyle={{ borderRadius: 8, border: 'none', boxShadow: theme.shadows[3], fontSize: 13 }} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" iconSize={9} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </Box>
        </Box>
      </Box>

      {/* ── DERNIERS INSCRITS ────────────────────────────────────────────── */}
      <Box>

        {/* Table derniers inscrits */}
        <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between"
            sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
                <IconUsers size={17} color={theme.palette.primary.main} />
              </Box>
              <Box>
                <Typography variant="subtitle1" fontWeight={800}>Nouveaux inscrits — dernières 24h</Typography>
                <Typography variant="caption" color="text.secondary">
                  {derniers.length === 0 ? 'Aucun inscrit aujourd\'hui' : `${derniers.length} compte${derniers.length > 1 ? 's' : ''} créé${derniers.length > 1 ? 's' : ''} aujourd'hui`}
                </Typography>
              </Box>
            </Stack>
            <Button size="small" endIcon={<IconArrowRight size={14} />} onClick={() => navigate('/admin/utilisateurs')} sx={{ fontWeight: 700, fontSize: 12 }}>
              Tous les utilisateurs
            </Button>
          </Stack>
          <TableContainer>
            <Table sx={{ minWidth: 600 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
                  {['Utilisateur', 'Email', 'Rôle', 'Statut', 'Inscription', 'Action'].map((h, i) => (
                    <TableCell key={h} align={i === 5 ? 'right' : 'left'} sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {derniers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                      <Typography color="text.secondary" variant="body2" fontWeight={600}>Aucune inscription dans les dernières 24h</Typography>
                      <Typography color="text.disabled" variant="caption">Les nouveaux comptes apparaîtront ici automatiquement</Typography>
                    </TableCell>
                  </TableRow>
                ) : derniers.map(u => {
                  const rc = ROLE_CFG[u.role] || { label: u.role, color: 'default' };
                  return (
                    <TableRow key={u.id} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                      <TableCell>
                        <Stack direction="row" spacing={1.25} alignItems="center">
                          <Avatar sx={{ width: 34, height: 34, bgcolor: alpha(theme.palette.primary.main, 0.12), color: 'primary.dark', fontSize: 12, fontWeight: 900 }}>
                            {initiales(u.prenom, u.nom)}
                          </Avatar>
                          <Typography variant="body2" fontWeight={600}>{u.prenom} {u.nom}</Typography>
                        </Stack>
                      </TableCell>
                      <TableCell><Typography variant="body2" color="text.secondary">{u.email}</Typography></TableCell>
                      <TableCell><Chip label={rc.label} color={rc.color} size="small" sx={{ fontWeight: 700, borderRadius: '6px', fontSize: 11 }} /></TableCell>
                      <TableCell>
                        {(() => {
                          const dotColors = { ACTIF: theme.palette.success.main, SUSPENDU: theme.palette.error.main, INACTIF: theme.palette.grey[500] };
                          const dotColor = dotColors[u.statut] || theme.palette.grey[500];
                          const dotLabels = { ACTIF: 'Actif', SUSPENDU: 'Suspendu', INACTIF: 'Inactif' };
                          return (
                            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1.4, py: 0.45, borderRadius: 10, bgcolor: alpha(dotColor, 0.1), border: `1px solid ${alpha(dotColor, 0.3)}` }}>
                              <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: dotColor }} />
                              <Typography sx={{ fontSize: 12, fontWeight: 700, color: dotColor }}>{dotLabels[u.statut] || u.statut}</Typography>
                            </Box>
                          );
                        })()}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600} color="primary">{tempsRelatif(u.date)}</Typography>
                        <Typography variant="caption" color="text.secondary">{formatDateTime(u.date)}</Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" startIcon={<IconUserCheck size={13} />}
                          onClick={() => navigate('/admin/utilisateurs')} sx={{ fontWeight: 600, borderRadius: '8px', fontSize: 11 }}>
                          Gérer
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>

      </Box>
    </Box>
  );
}
