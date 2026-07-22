import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, CircularProgress,
  Stack, Tab, Tabs, Typography
} from '@mui/material';
import { useTheme, alpha, keyframes } from '@mui/material/styles';
import {
  IconCalendarEvent, IconFileDescription, IconVideo, IconClockHour4
} from '@tabler/icons-react';

import { mesTeleconsultations } from 'api/teleconsultation';
import { normalizeList } from 'utils/authRoutes';

// ── Animation ─────────────────────────────────────────────────────────────────

const pulse = keyframes`
  0%   { box-shadow: 0 0 0 0 rgba(46, 125, 50, 0.7); }
  70%  { box-shadow: 0 0 0 8px rgba(46, 125, 50, 0); }
  100% { box-shadow: 0 0 0 0 rgba(46, 125, 50, 0); }
`;

// ── Helpers ───────────────────────────────────────────────────────────────────

function mapConsultation(tc) {
  return {
    id:           tc.id,
    professionnel: tc.professionnel_nom || 'Professionnel',
    date:         tc.date_rdv,
    heure:        tc.heure_rdv,
    statut:       tc.statut,
    duree:        tc.duree_minutes,
    compte_rendu: tc.compte_rendu,
  };
}

function formatDateHeure(date, heure) {
  if (!date) return '—';
  try {
    const dateStr = new Date(date).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric'
    });
    return heure ? `${dateStr} à ${String(heure).slice(0, 5)}` : dateStr;
  } catch {
    return `${date} ${heure || ''}`;
  }
}

// ── Badge statut ──────────────────────────────────────────────────────────────

function StatutBadge({ statut }) {
  const STATUTS = {
    EN_COURS:   { dot: '#22C55E', bg: 'rgba(34,197,94,0.12)',   color: '#15803D', label: 'En cours',  doPulse: true  },
    PLANIFIEE:  { dot: '#3B82F6', bg: 'rgba(59,130,246,0.12)',  color: '#1D4ED8', label: 'Planifiée', doPulse: false },
    EN_ATTENTE: { dot: '#3B82F6', bg: 'rgba(59,130,246,0.12)',  color: '#1D4ED8', label: 'Planifiée', doPulse: false },
    TERMINEE:   { dot: '#6B7280', bg: 'rgba(107,114,128,0.12)', color: '#374151', label: 'Terminée',  doPulse: false },
    ANNULEE:    { dot: '#EF4444', bg: 'rgba(239,68,68,0.12)',   color: '#DC2626', label: 'Annulée',   doPulse: false },
  };
  const cfg = STATUTS[statut] || { dot: '#6B7280', bg: 'rgba(107,114,128,0.12)', color: '#374151', label: statut, doPulse: false };

  return (
    <Box sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.6,
      px: 1.4, py: 0.5, borderRadius: 10,
      bgcolor: cfg.bg, border: `1px solid ${cfg.dot}44`,
      flexShrink: 0
    }}>
      <Box sx={{
        width: 6, height: 6, borderRadius: '50%', bgcolor: cfg.dot,
        ...(cfg.doPulse ? { animation: `${pulse} 2s infinite` } : {})
      }} />
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: cfg.color, lineHeight: 1 }}>{cfg.label}</Typography>
    </Box>
  );
}

// ==============================|| TÉLÉCONSULTATIONS PATIENT ||============================== //

export default function TeleconsultationsPatient() {
  const theme = useTheme();
  const navigate = useNavigate();

  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState('');
  const [tabValue, setTabValue]           = useState('TOUTES');

  const charger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await mesTeleconsultations();
      setConsultations(normalizeList(res.data).map(mapConsultation));
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de charger vos téléconsultations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const filtered = useMemo(() => {
    if (tabValue === 'TOUTES')  return consultations;
    if (tabValue === 'ACTIVES') return consultations.filter(c => ['PLANIFIEE', 'EN_ATTENTE', 'EN_COURS'].includes(c.statut));
    if (tabValue === 'EN_COURS') return consultations.filter(c => c.statut === 'EN_COURS');
    if (tabValue === 'TERMINEE') return consultations.filter(c => c.statut === 'TERMINEE');
    return consultations;
  }, [consultations, tabValue]);

  const enCours = useMemo(() => consultations.filter(c => c.statut === 'EN_COURS').length, [consultations]);
  const terminees = useMemo(() => consultations.filter(c => c.statut === 'TERMINEE').length, [consultations]);

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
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
                <IconVideo size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Mes Téléconsultations</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Consultations vidéo avec vos médecins — rejoignez ou consultez vos séances
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{consultations.length}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#60A5FA' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Total</Typography>
              </Stack>
            </Box>
            {enCours > 0 && (
              <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
                <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{enCours}</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#4ADE80' }} />
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>En cours</Typography>
                </Stack>
              </Box>
            )}
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{terminees}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#A78BFA' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Terminées</Typography>
              </Stack>
            </Box>
            <Button onClick={charger}
              sx={{ bgcolor: '#fff', color: theme.palette.primary.dark, fontWeight: 800, borderRadius: 2.5, px: 2.5, py: 1.3, fontSize: 13, boxShadow: '0 4px 16px rgba(0,0,0,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.92)' } }}>
              Actualiser
            </Button>
          </Stack>
        </Stack>
      </Box>

      {error && <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── ONGLETS ───────────────────────────────────────────────────────── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 2.5, boxShadow: 1, mb: 3, overflow: 'hidden' }}>
        <Tabs
          value={tabValue}
          onChange={(_, v) => setTabValue(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            px: 1,
            '& .MuiTab-root': { fontWeight: 700, fontSize: 13, minHeight: 52, textTransform: 'none' },
            '& .Mui-selected': { color: theme.palette.primary.main },
            '& .MuiTabs-indicator': { bgcolor: theme.palette.primary.main, height: 3, borderRadius: '3px 3px 0 0' },
          }}
        >
          <Tab label="Toutes"     value="TOUTES"   />
          <Tab label="En cours"   value="EN_COURS"  />
          <Tab label="Planifiées" value="ACTIVES"   />
          <Tab label="Terminées"  value="TERMINEE"  />
        </Tabs>
      </Box>

      {/* ── CONTENU ───────────────────────────────────────────────────────── */}
      {loading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 10, gap: 2 }}>
          <CircularProgress size={36} />
          <Typography variant="body2" color="text.secondary">Chargement de vos téléconsultations…</Typography>
        </Box>
      ) : filtered.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 10, bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2 }}>
          <Typography variant="h2" mb={1}>📹</Typography>
          <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucune téléconsultation</Typography>
          <Typography variant="body2" color="text.disabled" mt={0.5}>
            {tabValue === 'TOUTES'
              ? "Vous n'avez pas encore de session de téléconsultation."
              : 'Aucune session pour ce filtre.'}
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 2.5 }}>
          {filtered.map((c) => (
            <Box key={c.id} sx={{
              bgcolor: 'background.paper', borderRadius: 3, overflow: 'hidden',
              border: c.statut === 'EN_COURS'
                ? `2px solid ${theme.palette.success.main}`
                : `1px solid ${alpha(theme.palette.divider, 1)}`,
              boxShadow: c.statut === 'EN_COURS'
                ? `0 8px 24px ${alpha(theme.palette.success.main, 0.25)}`
                : 2,
              transition: 'all 0.2s ease',
              '&:hover': { boxShadow: 4, transform: 'translateY(-2px)' }
            }}>

              {/* ── En-tête carte ── */}
              <Box sx={{
                p: 2.5,
                background: c.statut === 'EN_COURS'
                  ? `linear-gradient(135deg, ${theme.palette.success.dark} 0%, ${theme.palette.success.main} 100%)`
                  : `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.07)} 0%, ${alpha(theme.palette.primary.main, 0.02)} 100%)`,
                borderBottom: `1px solid ${theme.palette.divider}`
              }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{
                      p: 1, borderRadius: 2, flexShrink: 0,
                      bgcolor: c.statut === 'EN_COURS' ? 'rgba(255,255,255,0.2)' : alpha(theme.palette.primary.main, 0.1)
                    }}>
                      <IconVideo size={20} color={c.statut === 'EN_COURS' ? '#fff' : theme.palette.primary.main} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle1" fontWeight={800} noWrap
                        sx={{ color: c.statut === 'EN_COURS' ? '#fff' : 'text.primary' }}>
                        Dr. {c.professionnel}
                      </Typography>
                      <Stack direction="row" spacing={0.75} alignItems="center" mt={0.25}>
                        <IconCalendarEvent size={12} color={c.statut === 'EN_COURS' ? 'rgba(255,255,255,0.75)' : theme.palette.text.secondary} />
                        <Typography variant="caption" fontWeight={600} noWrap
                          sx={{ color: c.statut === 'EN_COURS' ? 'rgba(255,255,255,0.8)' : 'text.secondary' }}>
                          {formatDateHeure(c.date, c.heure)}
                        </Typography>
                      </Stack>
                    </Box>
                  </Stack>
                  <StatutBadge statut={c.statut} />
                </Stack>
              </Box>

              {/* ── Corps carte ── */}
              <Box sx={{ p: 2.5 }}>
                <Box sx={{ mb: 2, p: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.04), borderRadius: 2 }}>
                  <Typography variant="body2" fontWeight={700} color="text.secondary">Téléconsultation vidéo</Typography>
                  {c.duree != null && (
                    <Typography variant="caption" color="text.disabled" display="block" mt={0.25}>
                      Durée : {c.duree} min
                    </Typography>
                  )}
                </Box>

                {c.statut === 'EN_COURS' && (
                  <Button fullWidth variant="contained" color="success"
                    startIcon={<IconVideo size={18} />}
                    onClick={() => navigate(`/teleconsultation/${c.id}`)}
                    sx={{ borderRadius: 2, fontWeight: 700 }}>
                    Rejoindre la salle
                  </Button>
                )}

                {(c.statut === 'PLANIFIEE' || c.statut === 'EN_ATTENTE') && (
                  <Stack spacing={1}>
                    <Button fullWidth variant="outlined" color="primary"
                      startIcon={<IconClockHour4 size={18} />}
                      onClick={() => navigate(`/teleconsultation/${c.id}`)}
                      sx={{ borderRadius: 2, fontWeight: 700 }}>
                      Accéder à la salle d&apos;attente
                    </Button>
                    <Typography variant="caption" color="text.secondary" align="center" display="block">
                      Le médecin démarrera la session à l&apos;heure prévue
                    </Typography>
                  </Stack>
                )}

                {c.statut === 'TERMINEE' && (
                  <Button fullWidth variant="outlined" color="primary"
                    startIcon={<IconFileDescription size={18} />}
                    onClick={() => navigate(`/teleconsultation/${c.id}`)}
                    sx={{ borderRadius: 2, fontWeight: 700 }}>
                    {c.compte_rendu ? 'Voir le compte-rendu' : "Voir l'historique"}
                  </Button>
                )}

                {c.statut === 'ANNULEE' && (
                  <Box sx={{
                    textAlign: 'center', py: 1.5, borderRadius: 2,
                    bgcolor: alpha(theme.palette.error.main, 0.06),
                    border: `1px solid ${alpha(theme.palette.error.main, 0.15)}`
                  }}>
                    <Typography variant="caption" color="error.main" fontWeight={600}>Session annulée</Typography>
                  </Box>
                )}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
