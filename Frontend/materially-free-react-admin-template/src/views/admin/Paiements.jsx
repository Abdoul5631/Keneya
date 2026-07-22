import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
  IconBuildingHospital,
  IconCash,
  IconCheck,
  IconCreditCard,
  IconPhone,
  IconRefresh,
  IconArrowBackUp,
  IconWallet,
  IconReceipt
} from '@tabler/icons-react';

import { tousLesPaiements, validerPaiement, rembourserPaiement } from 'api/paiements';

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
  EN_ATTENTE: { label: 'En attente', color: 'warning' },
  EFFECTUE:   { label: 'Effectué',   color: 'success' },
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

const FILTRES = ['TOUS', 'EN_ATTENTE', 'EFFECTUE', 'REMBOURSE', 'ECHEC', 'ANNULE'];
const FILTRE_LABELS = {
  TOUS: 'Tous', EN_ATTENTE: 'En attente', EFFECTUE: 'Effectués',
  REMBOURSE: 'Remboursés', ECHEC: 'Échoués', ANNULE: 'Annulés',
};

// ── BADGE STATUT ───────────────────────────────────────────────────────────────

function StatutBadge({ statut }) {
  const theme = useTheme();
  const map = {
    EN_ATTENTE: { color: theme.palette.warning.main,  label: STATUT_CONFIG.EN_ATTENTE.label },
    EFFECTUE:   { color: theme.palette.success.main,  label: STATUT_CONFIG.EFFECTUE.label   },
    ECHEC:      { color: theme.palette.error.main,    label: STATUT_CONFIG.ECHEC.label       },
    REMBOURSE:  { color: theme.palette.info.main,     label: STATUT_CONFIG.REMBOURSE.label  },
    ANNULE:     { color: theme.palette.grey[500],     label: STATUT_CONFIG.ANNULE.label     },
  };
  const cfg = map[statut] || { color: theme.palette.grey[500], label: statut };
  return (
    <Box sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.6,
      px: 1.4, py: 0.45, borderRadius: 10,
      bgcolor: alpha(cfg.color, 0.1),
      border: `1px solid ${alpha(cfg.color, 0.3)}`
    }}>
      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: cfg.color }} />
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: cfg.color }}>{cfg.label}</Typography>
    </Box>
  );
}

// ── COMPOSANT PRINCIPAL ────────────────────────────────────────────────────────

export default function AdminPaiements() {
  const theme = useTheme();

  const [paiements, setPaiements]         = useState([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState('');
  const [success, setSuccess]             = useState('');
  const [filtre, setFiltre]               = useState('TOUS');
  const [actionLoading, setActionLoading] = useState(null);
  const [confirm, setConfirm]             = useState(null);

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

  // ── Stats ──────────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total     = paiements.length;
    const encaisse  = paiements.filter((p) => p.statut === 'EFFECTUE').reduce((s, p) => s + Number(p.montant), 0);
    const attente   = paiements.filter((p) => p.statut === 'EFFECTUE').length;
    const en_att    = paiements.filter((p) => p.statut === 'EN_ATTENTE').length;
    const rembourse = paiements.filter((p) => p.statut === 'REMBOURSE').reduce((s, p) => s + Number(p.montant), 0);
    return { total, encaisse, attente, en_att, rembourse };
  }, [paiements]);

  // ── Filtre ─────────────────────────────────────────────────────────────────
  const paiementsFiltres = useMemo(() => {
    if (filtre === 'TOUS') return paiements;
    return paiements.filter((p) => p.statut === filtre);
  }, [paiements, filtre]);

  const countParStatut = useMemo(() => {
    const counts = { TOUS: paiements.length };
    for (const p of paiements) {
      counts[p.statut] = (counts[p.statut] || 0) + 1;
    }
    return counts;
  }, [paiements]);

  // ── Actions ────────────────────────────────────────────────────────────────
  const handleConfirm = async () => {
    if (!confirm) return;
    const { paiement, type } = confirm;
    setActionLoading(paiement.id);
    setConfirm(null);
    setError('');
    try {
      if (type === 'valider') {
        const res = await validerPaiement(paiement.id);
        setPaiements((prev) => prev.map((p) => p.id === paiement.id ? res.data.paiement : p));
        setSuccess('Paiement validé avec succès.');
      } else {
        const res = await rembourserPaiement(paiement.id);
        setPaiements((prev) => prev.map((p) => p.id === paiement.id ? res.data.paiement : p));
        setSuccess('Paiement remboursé avec succès.');
      }
    } catch (err) {
      const msg = err?.response?.data?.erreur || 'Une erreur est survenue.';
      setError(msg);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ──────────────────────────────────────────────────────────────── */}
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
                <IconReceipt size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Paiements</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Gestion de tous les paiements de la plateforme
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 80 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{stats.total}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6EDFC0' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Total</Typography>
              </Stack>
            </Box>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 80 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{stats.en_att}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#FCD34D' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>En attente</Typography>
              </Stack>
            </Box>
            <Button
              variant="outlined"
              startIcon={<IconRefresh size={16} />}
              onClick={charger}
              disabled={loading}
              sx={{
                color: '#fff', borderColor: 'rgba(255,255,255,0.5)',
                '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.1)' },
                fontWeight: 700, borderRadius: 2.5
              }}
            >
              Actualiser
            </Button>
          </Stack>
        </Stack>
      </Box>

      {success && <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {error   && <Alert severity="error"   sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── STAT CARDS ──────────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2,1fr)', md: 'repeat(4,1fr)' }, gap: 2, mb: 3 }}>
        {[
          { label: 'Total encaissé',  value: `${formatMontant(stats.encaisse)} FCFA`, color: theme.palette.success.main, sub: `${stats.attente} paiement${stats.attente !== 1 ? 's' : ''}`, Icon: IconCash        },
          { label: 'En attente',      value: stats.en_att,                             color: theme.palette.warning.main, sub: 'à valider',       Icon: IconReceipt     },
          { label: 'Remboursé',       value: `${formatMontant(stats.rembourse)} FCFA`, color: theme.palette.info.main,    sub: 'remboursements',  Icon: IconArrowBackUp },
          { label: 'Total paiements', value: stats.total,                              color: theme.palette.primary.main, sub: 'toutes périodes', Icon: IconWallet      },
        ].map((card) => (
          <Box key={card.label} sx={{
            borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: 2,
            borderTop: `3px solid ${card.color}`, p: 2.5,
            position: 'relative', overflow: 'hidden',
            '&::after': { content: '""', position: 'absolute', bottom: -20, right: -20, width: 80, height: 80, borderRadius: '50%', bgcolor: alpha(card.color, 0.07) }
          }}>
            <Box sx={{ p: 0.9, borderRadius: 2, bgcolor: alpha(card.color, 0.1), display: 'inline-flex', mb: 1 }}>
              <card.Icon size={18} color={card.color} />
            </Box>
            <Typography variant="h4" fontWeight={900} sx={{ color: card.color }}>{card.value}</Typography>
            <Typography variant="subtitle2" color="text.secondary" fontWeight={700} mt={0.25}>{card.label}</Typography>
            <Typography variant="caption" color="text.disabled">{card.sub}</Typography>
          </Box>
        ))}
      </Box>

      {/* ── FILTRES ─────────────────────────────────────────────────────────── */}
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={2.5}>
        {FILTRES.map((f) => (
          <Button
            key={f}
            variant={filtre === f ? 'contained' : 'outlined'}
            onClick={() => setFiltre(f)}
            sx={{ borderRadius: 2, fontWeight: 800, fontSize: 12 }}
          >
            {FILTRE_LABELS[f]}
            <Box component="span" sx={{
              ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 900,
              bgcolor: filtre === f ? 'rgba(255,255,255,0.25)' : alpha(theme.palette.primary.main, 0.1)
            }}>
              {countParStatut[f] || 0}
            </Box>
          </Button>
        ))}
      </Stack>

      {/* ── TABLEAU ─────────────────────────────────────────────────────────── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden' }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
            <CircularProgress />
          </Box>
        ) : paiementsFiltres.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h2" mb={1}>💳</Typography>
            <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun paiement</Typography>
            <Typography variant="body2" color="text.disabled" mt={0.5}>Aucun paiement pour ce filtre.</Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['#', 'Patient', 'Médecin', 'Centre', 'Montant', 'Mode', 'Statut', 'Date', 'Actions'].map((h, i) => (
                    <TableCell key={h} align={i === 8 ? 'center' : 'left'}
                      sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75 }}>
                      {h}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {paiementsFiltres.map((p) => {
                  const modeCfg   = MODE_CONFIG[p.mode_paiement] || { label: p.mode_paiement, Icon: IconReceipt };
                  const isLoading = actionLoading === p.id;
                  return (
                    <TableRow key={p.id} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                      <TableCell sx={{ color: 'text.disabled', fontSize: 12 }}>#{p.id}</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>{p.patient_nom || '—'}</TableCell>
                      <TableCell sx={{ color: 'text.secondary' }}>{p.professionnel_nom || '—'}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <IconBuildingHospital size={14} color={theme.palette.primary.main} />
                          <Typography variant="body2" color="primary.main" fontWeight={600}>
                            {p.centre_nom || '—'}
                          </Typography>
                        </Stack>
                      </TableCell>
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
                      <TableCell><StatutBadge statut={p.statut} /></TableCell>
                      <TableCell sx={{ color: 'text.secondary', fontSize: 12, whiteSpace: 'nowrap' }}>
                        {formatDate(p.date_paiement || p.date_creation)}
                      </TableCell>
                      <TableCell align="center">
                        {isLoading ? (
                          <CircularProgress size={18} />
                        ) : (
                          <Stack direction="row" spacing={0.5} justifyContent="center">
                            {p.statut === 'EN_ATTENTE' && (
                              <Tooltip title="Valider le paiement">
                                <IconButton size="small" color="success" onClick={() => setConfirm({ paiement: p, type: 'valider' })}>
                                  <IconCheck size={16} />
                                </IconButton>
                              </Tooltip>
                            )}
                            {p.statut === 'EFFECTUE' && (
                              <Tooltip title="Rembourser">
                                <IconButton size="small" color="warning" onClick={() => setConfirm({ paiement: p, type: 'rembourser' })}>
                                  <IconArrowBackUp size={16} />
                                </IconButton>
                              </Tooltip>
                            )}
                            {p.statut !== 'EN_ATTENTE' && p.statut !== 'EFFECTUE' && (
                              <Typography variant="caption" color="text.disabled">—</Typography>
                            )}
                          </Stack>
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

      {/* ── DIALOG CONFIRMATION ─────────────────────────────────────────────── */}
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 900 }}>
          {confirm?.type === 'valider' ? 'Valider le paiement' : 'Rembourser le paiement'}
        </DialogTitle>
        <DialogContent>
          {confirm && (
            <Box sx={{ pt: 1 }}>
              <Typography variant="body2" color="text.secondary" mb={2}>
                {confirm.type === 'valider'
                  ? 'Confirmez-vous la validation de ce paiement ? Le statut passera à "Effectué".'
                  : 'Confirmez-vous le remboursement ? Le statut passera à "Remboursé".'}
              </Typography>
              <Box sx={{ p: 2, borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.06), border: `1px solid ${alpha(theme.palette.primary.main, 0.15)}` }}>
                <Typography variant="body2"><strong>Patient :</strong> {confirm.paiement.patient_nom}</Typography>
                <Typography variant="body2"><strong>Médecin :</strong> {confirm.paiement.professionnel_nom}</Typography>
                <Typography variant="body2"><strong>Centre :</strong> {confirm.paiement.centre_nom || '—'}</Typography>
                <Typography variant="body2"><strong>Montant :</strong> {formatMontant(confirm.paiement.montant)} FCFA</Typography>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button onClick={() => setConfirm(null)} variant="outlined">Annuler</Button>
          <Button
            variant="contained"
            color={confirm?.type === 'valider' ? 'success' : 'warning'}
            onClick={handleConfirm}
            sx={{ fontWeight: 900 }}
          >
            {confirm?.type === 'valider' ? 'Valider' : 'Rembourser'}
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
