import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Alert, Box, Button, Chip, CircularProgress,
  Stack, Table, TableBody, TableCell, Tooltip,
  TableContainer, TableHead, TableRow, Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';

import {
  IconCash, IconCheck, IconCreditCard, IconPhone,
  IconReceipt, IconReceipt2, IconRefresh, IconWallet
} from '@tabler/icons-react';

import { tousLesPaiements, confirmerPaiement } from 'api/paiements';

// ── HELPERS ────────────────────────────────────────────────────────────────────

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    }).format(new Date(dateStr));
  } catch { return dateStr; }
}

function formatMontant(value) {
  return new Intl.NumberFormat('fr-FR').format(Number(value || 0));
}

// ── CONFIG ─────────────────────────────────────────────────────────────────────

const STATUT_CONFIG = {
  EN_ATTENTE: { label: 'Non payé',   color: 'warning' },
  EFFECTUE:   { label: 'Payé',       color: 'success' },
  ECHEC:      { label: 'Échoué',     color: 'error'   },
  REMBOURSE:  { label: 'Remboursé',  color: 'info'    },
  ANNULE:     { label: 'Annulé',     color: 'default' },
};

const MODE_CONFIG = {
  MOBILE_MONEY: { label: 'Mobile Money',   Icon: IconPhone      },
  CARTE:        { label: 'Carte bancaire', Icon: IconCreditCard },
  ESPECES:      { label: 'Espèces',        Icon: IconCash       },
  GRATUIT:      { label: 'Gratuit',        Icon: IconWallet     },
};

const FILTRES = ['TOUS', 'EN_ATTENTE', 'EFFECTUE', 'ANNULE'];
const FILTRE_LABELS = {
  TOUS: 'Tous', EN_ATTENTE: 'Non payés', EFFECTUE: 'Payés', ANNULE: 'Annulés',
};

// ── COMPOSANT ─────────────────────────────────────────────────────────────────

export default function MedecinPaiements() {
  const theme = useTheme();

  const [paiements, setPaiements]     = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [success, setSuccess]         = useState('');
  const [filtre, setFiltre]           = useState('TOUS');
  const [validating, setValidating]   = useState(null);

  const charger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await tousLesPaiements();
      setPaiements(res.data || []);
    } catch {
      setError('Impossible de charger les paiements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const handleValider = async (paiement) => {
    setValidating(paiement.id);
    setError('');
    try {
      await confirmerPaiement(paiement.id);
      setSuccess(`Paiement de ${paiement.patient_nom} validé avec succès.`);
      await charger();
      setTimeout(() => setSuccess(''), 5000);
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de valider le paiement.');
    } finally {
      setValidating(null);
    }
  };

  const stats = useMemo(() => ({
    payes:      paiements.filter((p) => p.statut === 'EFFECTUE').length,
    nonPayes:   paiements.filter((p) => p.statut === 'EN_ATTENTE').length,
    total:      paiements.length,
  }), [paiements]);

  const paiementsFiltres = useMemo(() => {
    if (filtre === 'TOUS') return paiements;
    return paiements.filter((p) => p.statut === filtre);
  }, [paiements, filtre]);

  const countParStatut = useMemo(() => {
    const counts = { TOUS: paiements.length };
    for (const p of paiements) counts[p.statut] = (counts[p.statut] || 0) + 1;
    return counts;
  }, [paiements]);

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
              <IconReceipt2 size={26} color="#fff" />
            </Box>
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 900, color: '#fff' }}>Paiements patients</Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                Statut des paiements pour vos consultations
              </Typography>
            </Box>
          </Stack>
          <Button variant="outlined" startIcon={<IconRefresh size={16} />} onClick={charger} disabled={loading}
            sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.5)', fontWeight: 700, '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.1)' } }}>
            Actualiser
          </Button>
        </Stack>
      </Box>

      {success && <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {error   && <Alert severity="error"   sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── STAT CARDS ────────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mb: 3 }}>
        {[
          { label: 'Patients ayant payé',    value: stats.payes,    color: theme.palette.success.main, sub: 'consultation possible' },
          { label: 'En attente de paiement', value: stats.nonPayes, color: theme.palette.warning.main, sub: 'paiement non reçu' },
          { label: 'Total',                  value: stats.total,    color: theme.palette.primary.main, sub: 'toutes consultations' },
        ].map((card) => (
          <Box key={card.label} sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: 2, borderLeft: `5px solid ${card.color}`, p: 2.5 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>
              {card.label}
            </Typography>
            <Typography variant="h4" fontWeight={900} sx={{ color: card.color, mt: 0.5 }}>{card.value}</Typography>
            <Typography variant="caption" color="text.disabled">{card.sub}</Typography>
          </Box>
        ))}
      </Box>

      {/* ── FILTRES ───────────────────────────────────────────────────────── */}
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={2.5}>
        {FILTRES.map((f) => (
          <Button key={f} variant={filtre === f ? 'contained' : 'outlined'}
            onClick={() => setFiltre(f)} sx={{ borderRadius: 2, fontWeight: 800, fontSize: 12 }}>
            {FILTRE_LABELS[f]}
            <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 900,
              bgcolor: filtre === f ? 'rgba(255,255,255,0.25)' : alpha(theme.palette.primary.main, 0.1) }}>
              {countParStatut[f] || 0}
            </Box>
          </Button>
        ))}
      </Stack>

      {/* ── TABLEAU ───────────────────────────────────────────────────────── */}
      <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: 2, overflow: 'hidden' }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
            <CircularProgress />
          </Box>
        ) : paiementsFiltres.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 8 }}>
            <Typography variant="h3" mb={1}>💳</Typography>
            <Typography variant="subtitle1" fontWeight={700} mb={0.5}>Aucun paiement</Typography>
            <Typography color="text.secondary" variant="body2">
              Les paiements de vos patients apparaîtront ici.
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.05) }}>
                  <TableCell sx={{ fontWeight: 800, py: 1.75 }}>Patient</TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>Montant</TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>Mode</TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>Statut paiement</TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>Date</TableCell>
                  <TableCell sx={{ fontWeight: 800 }} align="center">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paiementsFiltres.map((p) => {
                  const statutCfg  = STATUT_CONFIG[p.statut] || { label: p.statut, color: 'default' };
                  const modeCfg    = MODE_CONFIG[p.mode_paiement] || { label: p.mode_paiement, Icon: IconReceipt };
                  const isValidating = validating === p.id;
                  return (
                    <TableRow key={p.id} hover
                      sx={{ bgcolor: p.statut === 'EN_ATTENTE' ? alpha(theme.palette.warning.main, 0.04) : 'inherit' }}>
                      <TableCell sx={{ fontWeight: 700 }}>{p.patient_nom || '—'}</TableCell>
                      <TableCell sx={{ fontWeight: 900, color: theme.palette.success.dark }}>
                        {formatMontant(p.montant)}{' '}
                        <Typography component="span" variant="caption" color="text.disabled">FCFA</Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <modeCfg.Icon size={14} color={theme.palette.text.secondary} />
                          <Typography variant="caption" fontWeight={600}>{modeCfg.label}</Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Chip label={statutCfg.label} size="small" color={statutCfg.color} sx={{ fontWeight: 800, fontSize: 11 }} />
                      </TableCell>
                      <TableCell sx={{ color: 'text.secondary', fontSize: 12, whiteSpace: 'nowrap' }}>
                        {formatDate(p.date_paiement || p.date_creation)}
                      </TableCell>
                      <TableCell align="center">
                        {p.statut === 'EN_ATTENTE' ? (
                          <Button
                            size="small" variant="contained" color="success"
                            startIcon={isValidating ? <CircularProgress size={12} color="inherit" /> : <IconCheck size={13} />}
                            disabled={isValidating}
                            onClick={() => handleValider(p)}
                            sx={{ fontWeight: 700, borderRadius: 1.5, fontSize: 11 }}
                          >
                            Valider
                          </Button>
                        ) : (
                          <Typography variant="caption" color="text.disabled">—</Typography>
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
  );
}
