import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Avatar, Box, CircularProgress,
  Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconStar, IconStarFilled, IconStarHalfFilled } from '@tabler/icons-react';
import { statsNotesProfessionnels } from 'api/evaluations';

// ── Helpers ────────────────────────────────────────────────────────────────────

function Stars({ value, size = 15 }) {
  return (
    <Stack direction="row" spacing={0.2} alignItems="center">
      {[1, 2, 3, 4, 5].map(n => {
        if (n <= Math.floor(value))
          return <IconStarFilled     key={n} size={size} color="#F59E0B" />;
        if (n === Math.ceil(value) && value % 1 >= 0.5)
          return <IconStarHalfFilled key={n} size={size} color="#F59E0B" />;
        return   <IconStar           key={n} size={size} color="#D1D5DB" />;
      })}
    </Stack>
  );
}

function NoteBar({ value }) {
  const pct = ((value || 0) / 5) * 100;
  const color = value >= 4 ? '#22c55e' : value >= 3 ? '#f59e0b' : '#ef4444';
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 160 }}>
      <Box sx={{
        flex: 1, height: 6, borderRadius: 3, bgcolor: 'rgba(0,0,0,.07)', overflow: 'hidden'
      }}>
        <Box sx={{ width: `${pct}%`, height: '100%', bgcolor: color, borderRadius: 3, transition: 'width .6s ease' }} />
      </Box>
      <Typography sx={{ fontSize: 13, fontWeight: 800, color, minWidth: 28, fontVariantNumeric: 'tabular-nums' }}>
        {value ? value.toFixed(1) : '—'}
      </Typography>
    </Box>
  );
}

// ── Composant ─────────────────────────────────────────────────────────────────

export default function ResponsableEvaluations() {
  const theme = useTheme();
  const [pros, setPros]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  const charger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await statsNotesProfessionnels();
      setPros(res.data || []);
    } catch {
      setError('Impossible de charger les notes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  // Moyenne globale du centre
  const moyenneGlobale = pros.length
    ? (pros.reduce((s, p) => s + (p.note_moyenne || 0), 0) / pros.length).toFixed(1)
    : null;

  const totalAvis = pros.reduce((s, p) => s + (p.nombre_evaluations || 0), 0);

  if (loading) return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight={300}>
      <CircularProgress />
    </Box>
  );

  if (error) return <Alert severity="error">{error}</Alert>;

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
            <Typography variant="h4" fontWeight={900} color="#fff">Notes des professionnels</Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,.72)' }}>
              Évaluations patients pour les professionnels de votre centre
            </Typography>
          </Box>

          {/* Stats globales */}
          <Stack direction="row" spacing={2}>
            <Box sx={{
              bgcolor: 'rgba(255,255,255,.12)', borderRadius: 2,
              px: 2.5, py: 1.5, textAlign: 'center', border: '1px solid rgba(255,255,255,.2)'
            }}>
              <Typography sx={{ fontSize: 28, fontWeight: 900, color: '#fff', lineHeight: 1 }}>
                {moyenneGlobale || '—'}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.65)' }}>Moyenne centre</Typography>
            </Box>
            <Box sx={{
              bgcolor: 'rgba(255,255,255,.12)', borderRadius: 2,
              px: 2.5, py: 1.5, textAlign: 'center', border: '1px solid rgba(255,255,255,.2)'
            }}>
              <Typography sx={{ fontSize: 28, fontWeight: 900, color: '#fff', lineHeight: 1 }}>
                {totalAvis}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.65)' }}>Total avis</Typography>
            </Box>
          </Stack>
        </Stack>
      </Box>

      {/* ── Tableau ── */}
      {pros.length === 0 ? (
        <Box sx={{
          textAlign: 'center', py: 10, bgcolor: 'background.paper',
          borderRadius: 3, border: `1px solid ${theme.palette.divider}`
        }}>
          <Typography variant="h3" mb={1}>⭐</Typography>
          <Typography variant="subtitle1" fontWeight={700} mb={0.5}>
            Aucune évaluation disponible
          </Typography>
          <Typography color="text.secondary" variant="body2">
            Les notes de vos professionnels apparaîtront ici dès qu&apos;un patient évaluera une prescription.
          </Typography>
        </Box>
      ) : (
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 2.5, boxShadow: 2, overflow: 'hidden' }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.05) }}>
                  <TableCell sx={{ fontWeight: 800, py: 2 }}>Professionnel</TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>Spécialité</TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>Note</TableCell>
                  <TableCell sx={{ fontWeight: 800 }} align="center">Avis</TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>Performance</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pros.map((pro, i) => {
                  const initiale = pro.nom_complet?.[0] || 'P';
                  const badgeColor =
                    pro.note_moyenne >= 4.5 ? '#22c55e' :
                    pro.note_moyenne >= 3.5 ? '#3b82f6' :
                    pro.note_moyenne >= 2.5 ? '#f59e0b' : '#ef4444';
                  return (
                    <TableRow key={pro.professionnel_id} hover sx={{
                      bgcolor: i === 0 ? alpha('#22c55e', 0.03) : 'inherit'
                    }}>
                      <TableCell>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          {i === 0 && (
                            <Box sx={{
                              fontSize: 11, fontWeight: 800, color: '#F59E0B',
                              bgcolor: alpha('#F59E0B', 0.1), borderRadius: 1,
                              px: .75, py: .25
                            }}>
                              #1
                            </Box>
                          )}
                          <Avatar sx={{
                            width: 36, height: 36, fontSize: 14, fontWeight: 800,
                            bgcolor: alpha(theme.palette.primary.main, 0.12),
                            color: theme.palette.primary.main
                          }}>
                            {initiale}
                          </Avatar>
                          <Box>
                            <Typography fontWeight={700} fontSize={14}>
                              {pro.nom_complet}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {pro.type_professionnel?.replace('_', ' ')}
                            </Typography>
                          </Box>
                        </Stack>
                      </TableCell>

                      <TableCell>
                        <Typography fontSize={13} color="text.secondary">
                          {pro.specialite || '—'}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Stack spacing={0.5}>
                          <Stars value={pro.note_moyenne || 0} />
                          <Typography sx={{ fontSize: 12, color: badgeColor, fontWeight: 800 }}>
                            {pro.note_moyenne ? pro.note_moyenne.toFixed(1) + ' / 5' : 'Aucune note'}
                          </Typography>
                        </Stack>
                      </TableCell>

                      <TableCell align="center">
                        <Typography fontWeight={900} fontSize={18} color="text.primary">
                          {pro.nombre_evaluations}
                        </Typography>
                      </TableCell>

                      <TableCell sx={{ minWidth: 180 }}>
                        <NoteBar value={pro.note_moyenne} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}
    </Box>
  );
}
