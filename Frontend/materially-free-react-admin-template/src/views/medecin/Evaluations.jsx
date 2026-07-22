import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Avatar, Box, CircularProgress,
  Stack, Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconStar, IconStarFilled, IconMessageCircle } from '@tabler/icons-react';
import { mesEvaluationsRecues } from 'api/evaluations';

function formatDate(d) {
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric', month: 'long', year: 'numeric'
    }).format(new Date(d));
  } catch { return d; }
}

function Stars({ value, size = 18 }) {
  return (
    <Stack direction="row" spacing={0.25}>
      {[1, 2, 3, 4, 5].map(n =>
        n <= value
          ? <IconStarFilled key={n} size={size} color="#F59E0B" />
          : <IconStar       key={n} size={size} color="#D1D5DB" />
      )}
    </Stack>
  );
}

// ── Composant ─────────────────────────────────────────────────────────────────

export default function MedecinEvaluations() {
  const theme = useTheme();
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState('');

  const charger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await mesEvaluationsRecues();
      setData(res.data);
    } catch {
      setError('Impossible de charger les évaluations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  if (loading) return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight={300}>
      <CircularProgress />
    </Box>
  );

  if (error) return <Alert severity="error">{error}</Alert>;

  const evaluations = data?.evaluations || [];
  const moyenne     = data?.moyenne;
  const total       = data?.nombre_evaluations || 0;

  return (
    <Box pb={4}>

      {/* ── Header ── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        borderRadius: 3, p: { xs: 2.5, sm: 3.5 }, mb: 3, color: '#fff',
        position: 'relative', overflow: 'hidden',
        '&::before': {
          content: '""', position: 'absolute', top: -40, right: -40,
          width: 200, height: 200, borderRadius: '50%', background: 'rgba(255,255,255,0.06)'
        }
      }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between"
          alignItems={{ sm: 'center' }} spacing={2}>
          <Box>
            <Typography variant="h4" fontWeight={900} color="#fff">Mes évaluations</Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,.72)' }}>
              Retours de vos patients sur vos consultations
            </Typography>
          </Box>
          {/* Note globale */}
          <Box sx={{
            bgcolor: 'rgba(255,255,255,.12)', borderRadius: 2.5,
            px: 3, py: 2, textAlign: 'center', border: '1px solid rgba(255,255,255,.2)'
          }}>
            <Typography sx={{ fontSize: 40, fontWeight: 900, lineHeight: 1, color: '#fff' }}>
              {moyenne ? moyenne.toFixed(1) : '—'}
            </Typography>
            <Stars value={Math.round(moyenne || 0)} size={16} />
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.65)', mt: 0.5, display: 'block' }}>
              {total} avis
            </Typography>
          </Box>
        </Stack>
      </Box>

      {/* ── Liste des évaluations ── */}
      {evaluations.length === 0 ? (
        <Box sx={{
          textAlign: 'center', py: 10, bgcolor: 'background.paper',
          borderRadius: 3, border: `1px solid ${theme.palette.divider}`
        }}>
          <Typography variant="h3" mb={1}>⭐</Typography>
          <Typography variant="subtitle1" fontWeight={700} mb={0.5}>
            Aucune évaluation pour l&apos;instant
          </Typography>
          <Typography color="text.secondary" variant="body2">
            Les avis de vos patients apparaîtront ici après leurs consultations.
          </Typography>
        </Box>
      ) : (
        <Stack spacing={2}>
          {evaluations.map((ev) => {
            const initiale = ev.patient_nom?.[0] || 'P';
            return (
              <Box key={ev.id} sx={{
                bgcolor: 'background.paper',
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 2.5, p: 3,
                transition: 'box-shadow .2s',
                '&:hover': { boxShadow: 4 }
              }}>
                <Stack direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between" alignItems={{ sm: 'flex-start' }}
                  spacing={2} mb={ev.commentaire ? 2 : 0}>

                  {/* Identité patient + note */}
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Avatar sx={{
                      bgcolor: alpha(theme.palette.primary.main, 0.12),
                      color: theme.palette.primary.main, fontWeight: 800
                    }}>
                      {initiale}
                    </Avatar>
                    <Box>
                      <Typography fontWeight={700} fontSize={14}>
                        {ev.patient_nom || 'Patient anonyme'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(ev.date_evaluation)}
                      </Typography>
                    </Box>
                  </Stack>

                  {/* Note */}
                  <Stars value={ev.note_medecin} size={16} />
                </Stack>

                {/* Commentaire */}
                {ev.commentaire && (
                  <Box sx={{
                    bgcolor: alpha(theme.palette.primary.main, 0.04),
                    border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
                    borderRadius: 2, px: 2.5, py: 1.75
                  }}>
                    <Stack direction="row" spacing={1} alignItems="flex-start">
                      <IconMessageCircle size={15} color={theme.palette.primary.main} style={{ marginTop: 2, flexShrink: 0 }} />
                      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65, fontStyle: 'italic' }}>
                        &ldquo;{ev.commentaire}&rdquo;
                      </Typography>
                    </Stack>
                  </Box>
                )}
              </Box>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}
