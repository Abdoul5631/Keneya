import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress,
  FormControl, InputLabel, MenuItem,
  Select, Stack, TextField, Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconActivity, IconBuildingHospital, IconChartBar,
  IconGlobe, IconRefresh, IconStethoscope, IconVirus
} from '@tabler/icons-react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell
} from 'recharts';

import { useAuth } from 'context/AuthContext';
import {
  getStatsFiltres, getStatsResume, getStatsTopMaladies,
  getStatsEvolution, getStatsParSecteur, getStatsConsultationsParCentre
} from 'api/statistiques';

// ── COULEURS ───────────────────────────────────────────────────────────────────
const MALADIE_COLORS = {
  PALUDISME: '#e53935', IRA: '#fb8c00', DIARRHEE: '#43a047',
  HYPERTENSION: '#1976d2', DIABETE: '#8e24aa', ANEMIE: '#f4511e',
  MALNUTRITION: '#6d4c41', TUBERCULOSE: '#3949ab', CHOLERA: '#00897b',
  MENINGITE: '#00acc1', IST: '#7cb342', AUTRES: '#546e7a',
};

const VUES = [
  { key: 'maladies',  label: 'Top maladies'  },
  { key: 'evolution', label: 'Évolution'      },
  { key: 'centres',   label: 'Par centre'     },
  { key: 'zones',     label: 'Par zone'       },
];

// ── SOUS-COMPOSANTS ────────────────────────────────────────────────────────────

function KpiCard({ icon, title, value, color, sub }) {
  const isNumber = typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value));
  return (
    <Box sx={{
      borderRadius: 2.5, bgcolor: 'background.paper', p: 2.5,
      boxShadow: 2, borderTop: `4px solid ${color}`,
      display: 'flex', flexDirection: 'column', gap: 1.5,
      transition: 'box-shadow 0.2s',
      '&:hover': { boxShadow: 4 },
    }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography variant="caption" color="text.secondary" fontWeight={700}
          textTransform="uppercase" letterSpacing={0.6} sx={{ lineHeight: 1.3 }}>
          {title}
        </Typography>
        <Box sx={{ bgcolor: alpha(color, 0.12), borderRadius: 1.5, p: 0.75, color, flexShrink: 0 }}>
          {icon}
        </Box>
      </Stack>
      <Box>
        <Typography fontWeight={900} sx={{
          color,
          fontSize: isNumber ? '2rem' : (String(value ?? '').length > 8 ? '1.1rem' : '1.5rem'),
          lineHeight: 1.15,
          wordBreak: 'break-word',
        }}>
          {value ?? '—'}
        </Typography>
        {sub && <Typography variant="caption" color="text.disabled" mt={0.25} display="block">{sub}</Typography>}
      </Box>
    </Box>
  );
}

function SectionCard({ title, loading, action, children }) {
  return (
    <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: 2, overflow: 'hidden' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between"
        sx={{ px: 2.5, py: 1.75, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Typography variant="subtitle1" fontWeight={800}>{title}</Typography>
        {action}
      </Stack>
      <Box sx={{ p: 2.5 }}>
        {loading
          ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
          : children}
      </Box>
    </Box>
  );
}

function EmptyState({ message }) {
  return (
    <Box sx={{ textAlign: 'center', py: 5 }}>
      <Typography variant="h3" mb={1}>📊</Typography>
      <Typography color="text.secondary" variant="body2">{message}</Typography>
    </Box>
  );
}

// ── COMPOSANT PRINCIPAL ────────────────────────────────────────────────────────

export default function Statistiques() {
  const theme = useTheme();
  const { estResponsable } = useAuth();
  const isResponsable = estResponsable;

  const today   = new Date().toISOString().slice(0, 10);
  const debutAn = new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10);

  const [filters, setFilters]         = useState({ date_debut: debutAn, date_fin: today, secteur: '', ville: '', maladie: '' });
  const [grouper, setGrouper]         = useState('secteur');
  const [vueGlobale, setVueGlobale]   = useState(false);
  const [filtresOpts, setFiltresOpts] = useState({ secteurs: [], villes: [], maladies: [] });
  const [vue, setVue]                 = useState('maladies');

  const [resume, setResume]         = useState(null);
  const [topMaladies, setTopMaladies] = useState([]);
  const [evolution, setEvolution]   = useState([]);
  const [parSecteur, setParSecteur] = useState([]);
  const [parCentre, setParCentre]   = useState([]);

  const [loading, setLoading]           = useState(true);
  const [loadingCharts, setLoadingCharts] = useState(false);
  const [error, setError]               = useState('');

  useEffect(() => {
    getStatsFiltres().then(r => setFiltresOpts(r.data)).catch(() => {});
  }, []);

  const charger = useCallback(async (params, grp, vg) => {
    setLoadingCharts(true);
    setError('');
    try {
      const curGrouper = grp ?? 'secteur';
      const p = vg ? { ...params, vue_globale: '1' } : params;
      const [r1, r2, r3, r4, r5] = await Promise.all([
        getStatsResume(p),
        getStatsTopMaladies(p),
        getStatsEvolution({ ...p }),
        getStatsParSecteur({ ...p, grouper: curGrouper }),
        getStatsConsultationsParCentre(p),
      ]);
      setResume(r1.data);
      setTopMaladies(r2.data || []);
      setEvolution((r3.data || []).map(d => ({ ...d, mois: d.periode })));
      setParSecteur(r4.data || []);
      setParCentre(r5.data || []);
    } catch {
      setError('Impossible de charger les statistiques. Vérifiez que le serveur Django est démarré.');
    } finally {
      setLoading(false);
      setLoadingCharts(false);
    }
  }, []);

  useEffect(() => { charger(filters, 'secteur', false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const appliquerFiltres = () => charger(filters, grouper, vueGlobale);

  const handleToggleVue = (globale) => {
    setVueGlobale(globale);
    charger(filters, grouper, globale);
  };

  const handleGrouper = (key) => {
    setGrouper(key);
    charger(filters, key, vueGlobale);
  };

  const set = (k) => (e) => setFilters(f => ({ ...f, [k]: e.target.value }));

  // Agrégation par zone pour la vue "Par zone"
  const parZoneData = useMemo(() => {
    const map = {};
    parSecteur.forEach(d => { map[d.secteur] = (map[d.secteur] || 0) + d.count; });
    return Object.entries(map)
      .map(([zone, count]) => ({ zone, count }))
      .sort((a, b) => b.count - a.count);
  }, [parSecteur]);

  // ── RENDER ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 60%, ${alpha(theme.palette.primary.light, 0.8)} 100%)`,
        borderRadius: 3, p: { xs: 2.5, sm: 3.5 }, mb: 3, color: '#fff',
        position: 'relative', overflow: 'hidden',
        '&::before': { content: '""', position: 'absolute', top: -40, right: -40, width: 200, height: 200, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }
      }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
          <Stack direction="row" spacing={2} alignItems="center">
            <Box sx={{ width: 52, height: 52, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid rgba(255,255,255,0.3)', flexShrink: 0 }}>
              <IconChartBar size={26} color="#fff" />
            </Box>
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 900, color: '#fff', lineHeight: 1.2 }}>
                Statistiques épidémiologiques
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', mt: 0.25 }}>
                Concentration des maladies par secteur et période — Burkina Faso
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5} alignItems="center" flexShrink={0}>
            <Button variant="outlined" startIcon={<IconRefresh size={16} />}
              onClick={appliquerFiltres} disabled={loadingCharts}
              sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.5)', fontWeight: 700,
                '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.1)' } }}>
              Actualiser
            </Button>
          </Stack>
        </Stack>
      </Box>

      {/* ── TOGGLE VUE — RESPONSABLE UNIQUEMENT ─────────────────────────── */}
      {isResponsable && (
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', mb: 2.5, borderRadius: 2.5, overflow: 'hidden', boxShadow: 3 }}>
          {/* Bouton Mon centre */}
          <Box
            onClick={() => handleToggleVue(false)}
            sx={{
              cursor: 'pointer',
              bgcolor: !vueGlobale ? theme.palette.success.main : alpha(theme.palette.success.main, 0.07),
              borderRight: `3px solid ${!vueGlobale ? theme.palette.success.dark : theme.palette.divider}`,
              px: 3, py: 2.5,
              display: 'flex', alignItems: 'center', gap: 2,
              transition: 'all 0.2s',
              '&:hover': { bgcolor: !vueGlobale ? theme.palette.success.dark : alpha(theme.palette.success.main, 0.14) }
            }}
          >
            <Box sx={{
              width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
              bgcolor: !vueGlobale ? 'rgba(255,255,255,0.25)' : alpha(theme.palette.success.main, 0.15),
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <IconBuildingHospital size={22} color={!vueGlobale ? '#fff' : theme.palette.success.main} />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={900} color={!vueGlobale ? '#fff' : 'success.dark'}>
                Mon centre
              </Typography>
              <Typography variant="caption" sx={{ color: !vueGlobale ? 'rgba(255,255,255,0.8)' : 'text.secondary' }}>
                Données de votre centre uniquement
              </Typography>
            </Box>
            {!vueGlobale && (
              <Box sx={{ ml: 'auto', bgcolor: 'rgba(255,255,255,0.25)', borderRadius: 2, px: 1.5, py: 0.5 }}>
                <Typography variant="caption" fontWeight={900} color="#fff">Actif</Typography>
              </Box>
            )}
          </Box>

          {/* Bouton Toute la plateforme */}
          <Box
            onClick={() => handleToggleVue(true)}
            sx={{
              cursor: 'pointer',
              bgcolor: vueGlobale ? theme.palette.primary.main : alpha(theme.palette.primary.main, 0.07),
              px: 3, py: 2.5,
              display: 'flex', alignItems: 'center', gap: 2,
              transition: 'all 0.2s',
              '&:hover': { bgcolor: vueGlobale ? theme.palette.primary.dark : alpha(theme.palette.primary.main, 0.14) }
            }}
          >
            <Box sx={{
              width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
              bgcolor: vueGlobale ? 'rgba(255,255,255,0.25)' : alpha(theme.palette.primary.main, 0.15),
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <IconGlobe size={22} color={vueGlobale ? '#fff' : theme.palette.primary.main} />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={900} color={vueGlobale ? '#fff' : 'primary.dark'}>
                Toute la plateforme
              </Typography>
              <Typography variant="caption" sx={{ color: vueGlobale ? 'rgba(255,255,255,0.8)' : 'text.secondary' }}>
                Données de tous les centres
              </Typography>
            </Box>
            {vueGlobale && (
              <Box sx={{ ml: 'auto', bgcolor: 'rgba(255,255,255,0.25)', borderRadius: 2, px: 1.5, py: 0.5 }}>
                <Typography variant="caption" fontWeight={900} color="#fff">Actif</Typography>
              </Box>
            )}
          </Box>
        </Box>
      )}

      {error && <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── FILTRES ───────────────────────────────────────────────────────── */}
      <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: 2, p: 2.5, mb: 3 }}>
        <Typography variant="subtitle2" fontWeight={800} color="text.secondary" textTransform="uppercase" letterSpacing={0.5} mb={2}>
          Filtres
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(5, 1fr) auto' }, gap: 2, alignItems: 'flex-end' }}>
          <TextField fullWidth size="small" type="date" label="Date début"
            value={filters.date_debut} onChange={set('date_debut')} InputLabelProps={{ shrink: true }} />
          <TextField fullWidth size="small" type="date" label="Date fin"
            value={filters.date_fin} onChange={set('date_fin')} InputLabelProps={{ shrink: true }} />
          <FormControl fullWidth size="small">
            <InputLabel>Ville</InputLabel>
            <Select value={filters.ville} onChange={set('ville')} label="Ville">
              <MenuItem value="">Toutes les villes</MenuItem>
              {filtresOpts.villes.map(v => <MenuItem key={v} value={v}>{v}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small">
            <InputLabel>Secteur</InputLabel>
            <Select value={filters.secteur} onChange={set('secteur')} label="Secteur">
              <MenuItem value="">Tous les secteurs</MenuItem>
              {filtresOpts.secteurs.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small">
            <InputLabel>Maladie</InputLabel>
            <Select value={filters.maladie} onChange={set('maladie')} label="Maladie">
              <MenuItem value="">Toutes</MenuItem>
              {filtresOpts.maladies.map(m => <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>)}
            </Select>
          </FormControl>
          <Button variant="contained" onClick={appliquerFiltres} disabled={loadingCharts}
            sx={{ fontWeight: 800, height: 40, minWidth: 120, whiteSpace: 'nowrap' }}>
            {loadingCharts ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : 'Appliquer'}
          </Button>
        </Box>
      </Box>

      {/* ── KPI CARDS ─────────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 2, mb: 3 }}>
        <KpiCard icon={<IconVirus size={26} />} title="Total diagnostics"
          value={resume?.total_diagnostics ?? '—'} color="#e53935"
          sub="diagnostics posés" />
        <KpiCard icon={<IconStethoscope size={26} />} title="Consultations terminées"
          value={resume?.total_consultations ?? '—'} color="#1976d2"
          sub="sur la période" />
        <KpiCard icon={<IconActivity size={26} />} title="Maladie dominante"
          value={resume?.maladie_dominante ?? '—'} color="#fb8c00"
          sub="la plus diagnostiquée" />
        <KpiCard icon={<IconBuildingHospital size={26} />} title="Zone la plus touchée"
          value={resume?.secteur_top ?? '—'} color="#43a047"
          sub="secteur / ville" />
      </Box>

      {/* ── GRAPHIQUE UNIQUE FILTRABLE ─────────────────────────────────── */}
      <SectionCard
        title="Analyse des données"
        loading={loadingCharts}
        action={
          <Stack direction="row" spacing={0.75} flexWrap="wrap">
            {VUES.map(v => (
              <Box key={v.key} onClick={() => setVue(v.key)}
                sx={{
                  px: 1.8, py: 0.5, borderRadius: 2, cursor: 'pointer',
                  fontSize: 12, fontWeight: 700, transition: 'all 0.15s',
                  bgcolor: vue === v.key ? 'primary.main' : alpha(theme.palette.primary.main, 0.08),
                  color: vue === v.key ? '#fff' : 'primary.main',
                  '&:hover': { bgcolor: vue === v.key ? 'primary.dark' : alpha(theme.palette.primary.main, 0.16) }
                }}>
                {v.label}
              </Box>
            ))}
          </Stack>
        }
      >
        {/* Sous-filtre grouper — visible uniquement sur "Par zone" */}
        {vue === 'zones' && (
          <Stack direction="row" spacing={0.75} mb={2}>
            <Typography variant="caption" fontWeight={700} color="text.secondary" alignSelf="center">
              Grouper par :
            </Typography>
            {[{ key: 'secteur', label: 'Secteur' }, { key: 'ville', label: 'Ville' }, { key: 'pays', label: 'Pays' }].map(opt => (
              <Box key={opt.key} onClick={() => handleGrouper(opt.key)}
                sx={{
                  px: 1.4, py: 0.35, borderRadius: 1.5, cursor: 'pointer',
                  fontSize: 11, fontWeight: 700, transition: 'all 0.15s',
                  bgcolor: grouper === opt.key ? theme.palette.secondary.main : alpha(theme.palette.secondary.main, 0.09),
                  color: grouper === opt.key ? '#fff' : 'secondary.dark',
                  '&:hover': { bgcolor: grouper === opt.key ? 'secondary.dark' : alpha(theme.palette.secondary.main, 0.18) }
                }}>
                {opt.label}
              </Box>
            ))}
          </Stack>
        )}

        {/* ── Vue : Top maladies ── */}
        {vue === 'maladies' && (
          topMaladies.length === 0
            ? <EmptyState message="Aucun diagnostic enregistré sur cette période." />
            : (
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={topMaladies} layout="vertical" margin={{ left: 10, right: 40, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} label={{ value: 'Nombre de cas', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                  <YAxis type="category" dataKey="label" width={180} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => [v, 'Cas']} />
                  <Bar dataKey="count" radius={[0, 5, 5, 0]} name="Cas">
                    {topMaladies.map((entry) => (
                      <Cell key={entry.maladie} fill={MALADIE_COLORS[entry.maladie] || '#546e7a'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )
        )}

        {/* ── Vue : Évolution mensuelle ── */}
        {vue === 'evolution' && (
          evolution.length === 0
            ? <EmptyState message="Aucune donnée d'évolution sur cette période." />
            : (
              <ResponsiveContainer width="100%" height={360}>
                <LineChart data={evolution} margin={{ left: 0, right: 30, top: 10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mois" tick={{ fontSize: 12 }} label={{ value: 'Mois', position: 'insideBottom', offset: -12, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => [v, 'Diagnostics']} />
                  <Legend verticalAlign="top" />
                  <Line type="monotone" dataKey="count" stroke="#1976d2" strokeWidth={3}
                    dot={{ r: 5, fill: '#1976d2', strokeWidth: 2, stroke: '#fff' }}
                    activeDot={{ r: 7 }} name="Diagnostics" />
                </LineChart>
              </ResponsiveContainer>
            )
        )}

        {/* ── Vue : Par centre ── */}
        {vue === 'centres' && (
          parCentre.length === 0
            ? <EmptyState message="Aucune consultation terminée sur cette période." />
            : (
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={parCentre} layout="vertical" margin={{ left: 10, right: 30, top: 4, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} label={{ value: 'Consultations', position: 'insideBottom', offset: -12, fontSize: 11 }} />
                  <YAxis type="category" dataKey="centre" width={140} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend verticalAlign="top" />
                  <Bar dataKey="PRESENTIEL"       name="Présentiel"       fill="#1976d2" stackId="a" radius={0} />
                  <Bar dataKey="TELECONSULTATION" name="Téléconsultation"  fill="#43a047" stackId="a" radius={[0, 5, 5, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )
        )}

        {/* ── Vue : Par zone ── */}
        {vue === 'zones' && (
          parZoneData.length === 0
            ? <EmptyState message="Aucune donnée pour cette zone sur cette période." />
            : (
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={parZoneData} layout="vertical" margin={{ left: 10, right: 40, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="zone" width={160} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => [v, 'Cas diagnostiqués']} />
                  <Bar dataKey="count" name="Cas" radius={[0, 5, 5, 0]}>
                    {parZoneData.map((_, i) => (
                      <Cell key={i} fill={`hsl(${200 + i * 22}, 65%, ${48 + i * 3}%)`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )
        )}
      </SectionCard>
    </Box>
  );
}
