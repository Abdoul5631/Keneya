import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Avatar, Box, Button, CircularProgress,
  InputAdornment, Stack, TextField, Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconCalendar, IconChevronRight, IconClipboardList,
  IconSearch, IconStethoscope, IconUsers
} from '@tabler/icons-react';
import { mesRendezVous } from 'api/rendezvous';
import { normalizeList } from 'utils/authRoutes';
import { buildPatientsFromRdvs, mapRdvForMedecin } from 'utils/rdvDisplay';

function formatDate(d) {
  if (!d) return '—';
  try { return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }); }
  catch { return d; }
}

function getInitials(p) {
  return `${p.prenom?.[0] || ''}${p.nom?.[0] || 'P'}`.toUpperCase();
}

const AVATAR_COLORS = [
  '#2563EB', '#7C3AED', '#DB2777', '#D97706',
  '#059669', '#DC2626', '#0891B2', '#65A30D'
];

function avatarColor(id) {
  return AVATAR_COLORS[(id || 0) % AVATAR_COLORS.length];
}

export default function PatientsMedecin() {
  const theme = useTheme();
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [search, setSearch]     = useState('');

  useEffect(() => {
    const charger = async () => {
      setLoading(true); setError('');
      try {
        const res = await mesRendezVous();
        const rdvs = normalizeList(res.data).map(mapRdvForMedecin);
        setPatients(buildPatientsFromRdvs(rdvs));
      } catch (err) {
        setError(err.response?.data?.erreur || 'Impossible de charger la liste des patients.');
        setPatients([]);
      } finally { setLoading(false); }
    };
    charger();
  }, []);

  const filtered = patients.filter(p =>
    `${p.prenom} ${p.nom} ${p.nom_complet || ''} ${p.email || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  const totalConsultations = patients.reduce((s, p) => s + (p.nb_consultations || 0), 0);

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3,
        boxShadow: `0 8px 32px ${alpha(theme.palette.primary.main, 0.3)}`,
        position: 'relative', overflow: 'hidden'
      }}>
        <Box sx={{ position: 'absolute', top: -50, right: -30, width: 200, height: 200, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        <Box sx={{ position: 'absolute', bottom: -60, right: 130, width: 150, height: 150, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />

        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={3}>
          <Box sx={{ zIndex: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" mb={0.5}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)' }}>
                <IconUsers size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Mes patients</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Patients ayant pris rendez-vous avec vous
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            {[
              { label: 'Patients',      value: patients.length,     icon: IconUsers },
              { label: 'Consultations', value: totalConsultations, icon: IconStethoscope },
            ].map(s => (
              <Box key={s.label} sx={{
                px: 2.5, py: 1.5, borderRadius: 2,
                bgcolor: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.2)',
                textAlign: 'center', minWidth: 90
              }}>
                <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{s.value}</Typography>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.72)', fontWeight: 600, fontSize: 11 }}>{s.label}</Typography>
              </Box>
            ))}
          </Stack>
        </Stack>
      </Box>

      {error && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── CORPS ── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden' }}>

        {/* Barre de recherche */}
        <Box sx={{ px: 3, py: 2, borderBottom: `1px solid ${theme.palette.divider}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Typography variant="subtitle1" fontWeight={800} color="text.primary">
            {loading ? 'Chargement…' : `${filtered.length} patient${filtered.length > 1 ? 's' : ''}`}
          </Typography>
          <TextField
            placeholder="Rechercher un patient…"
            size="small"
            value={search}
            onChange={e => setSearch(e.target.value)}
            InputProps={{
              startAdornment: <InputAdornment position="start"><IconSearch size={16} color={theme.palette.text.disabled} /></InputAdornment>,
              sx: { borderRadius: 2.5, fontSize: 13 }
            }}
            sx={{ width: { xs: '100%', sm: 260 } }}
          />
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 12 }}>
            <CircularProgress />
          </Box>
        ) : filtered.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 12 }}>
            <Typography variant="h2" mb={1.5}>👤</Typography>
            <Typography variant="subtitle1" fontWeight={700} color="text.secondary">
              {search ? 'Aucun résultat' : 'Aucun patient pour le moment'}
            </Typography>
            <Typography variant="body2" color="text.disabled" mt={0.5}>
              {search
                ? `Aucun patient ne correspond à « ${search} »`
                : 'Vos patients apparaîtront ici dès qu\'ils prennent un rendez-vous.'}
            </Typography>
          </Box>
        ) : (
          <Stack divider={<Box sx={{ borderBottom: `1px solid ${theme.palette.divider}` }} />}>
            {filtered.map((p, idx) => {
              const nom = p.nom_complet || `${p.prenom || ''} ${p.nom || ''}`.trim();
              const initials = getInitials(p);
              const color = avatarColor(p.id || idx);
              return (
                <Box key={p.id} sx={{
                  px: 3, py: 2.5,
                  display: 'flex', alignItems: 'center', gap: 2,
                  flexWrap: 'wrap',
                  transition: 'background 0.15s',
                  '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.03) }
                }}>
                  {/* Avatar */}
                  <Avatar sx={{
                    width: 48, height: 48, bgcolor: color,
                    fontSize: 16, fontWeight: 800, flexShrink: 0,
                    boxShadow: `0 4px 12px ${alpha(color, 0.35)}`
                  }}>
                    {initials}
                  </Avatar>

                  {/* Infos patient */}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography fontWeight={800} fontSize={15}>{nom || '—'}</Typography>
                    {p.dernier_motif && (
                      <Typography variant="caption" color="text.secondary" noWrap display="block" mt={0.2}>
                        Dernier motif : {p.dernier_motif}
                      </Typography>
                    )}
                  </Box>

                  {/* Dernière visite */}
                  <Box sx={{ display: { xs: 'none', sm: 'flex' }, flexDirection: 'column', alignItems: 'flex-start', minWidth: 140 }}>
                    <Typography variant="caption" color="text.disabled" fontWeight={700} textTransform="uppercase" letterSpacing={0.5} fontSize={10}>
                      Dernière visite
                    </Typography>
                    <Stack direction="row" spacing={0.6} alignItems="center" mt={0.3}>
                      <IconCalendar size={13} color={theme.palette.text.secondary} />
                      <Typography variant="body2" fontWeight={600}>{formatDate(p.derniere_visite)}</Typography>
                    </Stack>
                  </Box>

                  {/* Nb consultations */}
                  <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', alignItems: 'center', minWidth: 80 }}>
                    <Typography variant="caption" color="text.disabled" fontWeight={700} textTransform="uppercase" letterSpacing={0.5} fontSize={10}>
                      Consultations
                    </Typography>
                    <Box sx={{
                      mt: 0.5, px: 1.5, py: 0.35, borderRadius: 10,
                      bgcolor: alpha(theme.palette.primary.main, 0.1),
                      border: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`
                    }}>
                      <Typography sx={{ fontSize: 13, fontWeight: 900, color: 'primary.main' }}>
                        {p.nb_consultations || 0}
                      </Typography>
                    </Box>
                  </Box>

                  {/* Bouton */}
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<IconClipboardList size={15} />}
                    endIcon={<IconChevronRight size={14} />}
                    onClick={() => navigate(`/medecin/patients/${p.id}/dossier`)}
                    sx={{
                      borderRadius: 2.5, fontWeight: 700, px: 2, py: 0.9,
                      fontSize: 13, flexShrink: 0,
                      bgcolor: theme.palette.primary.main,
                      boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, 0.3)}`,
                      '&:hover': { boxShadow: `0 6px 16px ${alpha(theme.palette.primary.main, 0.4)}` }
                    }}
                  >
                    Voir le dossier
                  </Button>
                </Box>
              );
            })}
          </Stack>
        )}
      </Box>
    </Box>
  );
}
