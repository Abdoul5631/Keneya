import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  IconButton,
  Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';

import {
  IconCash,
  IconCheck,
  IconCreditCard,
  IconPhone,
  IconReceipt,
  IconRefresh,
  IconWallet,
  IconExternalLink
} from '@tabler/icons-react';

import { mesPaiements, initierPaiementLigdiCash, verifierPaiement } from 'api/paiements';
import { mesRendezVous } from 'api/rendezvous';

// ── HELPERS ────────────────────────────────────────────────────────────────────

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(dateStr));
  } catch { return dateStr; }
}

function formatDateShort(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(dateStr));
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
  MOBILE_MONEY: { label: 'Mobile Money',   icon: IconPhone },
  CARTE:        { label: 'Carte bancaire', icon: IconCreditCard },
  ESPECES:      { label: 'Espèces',        icon: IconCash },
  GRATUIT:      { label: 'Gratuit',        icon: IconWallet },
};

// ── STAT CARD ──────────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, color }) {
  const theme = useTheme();
  const c = theme.palette[color]?.main || theme.palette.primary.main;
  const cd = theme.palette[color]?.dark || c;
  return (
    <Box sx={{
      borderRadius: 3, bgcolor: 'background.paper', boxShadow: theme.shadows[3],
      borderLeft: `5px solid ${c}`, p: 3.5, position: 'relative', overflow: 'hidden',
      '&::after': { content: '""', position: 'absolute', top: -22, right: -22, width: 110, height: 110, borderRadius: '50%', bgcolor: alpha(c, 0.07) }
    }}>
      <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: alpha(c, 0.12), display: 'inline-flex', mb: 1.5, zIndex: 1, position: 'relative' }}>
        <Icon size={28} color={cd} />
      </Box>
      <Typography variant="h2" fontWeight={900} sx={{ color: c, lineHeight: 1 }}>{value}</Typography>
      <Typography variant="body2" fontWeight={700} color="text.secondary" mt={0.75}>{label}</Typography>
    </Box>
  );
}

// ==============================|| PATIENT PAIEMENTS ||============================== //

export default function PatientPaiements() {
  const theme    = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [paiements, setPaiements]         = useState([]);
  const [rdvs, setRdvs]                   = useState([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [payingId, setPayingId]           = useState(null); // id du paiement en cours de redirection
  const [error, setError]                 = useState('');
  const [success, setSuccess]             = useState('');
  const [dialogOpen, setDialogOpen]       = useState(false);
  const [paiementEnCours, setPaiementEnCours] = useState(null);
  const [polling, setPolling]             = useState(false);
  const [verifyingId, setVerifyingId]     = useState(null);

  const [form, setForm] = useState({ rendez_vous: '', montant: '' });

  const charger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payRes, rdvRes] = await Promise.all([mesPaiements(), mesRendezVous()]);
      const pays    = Array.isArray(payRes.data) ? payRes.data : payRes.data?.results || [];
      const rdvData = Array.isArray(rdvRes.data) ? rdvRes.data : rdvRes.data?.results || [];

      setPaiements(pays);

      const rdvsPayables = rdvData
        .filter((r) => r.statut === 'CONFIRME' || r.statut === 'EN_ATTENTE')
        .map((r) => ({
          id:    r.id,
          label: `${r.professionnel_nom || 'Médecin'} — ${r.date_rdv} ${r.heure_rdv?.substring(0, 5) || ''} (${r.type_rdv || ''})`,
          tarif: r.tarif || 5000
        }));
      setRdvs(rdvsPayables);
    } catch {
      setPaiements([]);
      setRdvs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  // Auto-vérification au retour depuis LigdiCash
  // Gère l'ancien format (?statut=succes&id=X) et le nouveau (?paiement=succes&pid=X)
  useEffect(() => {
    const params   = new URLSearchParams(location.search);
    const statut   = params.get('statut') || params.get('paiement');
    const pid      = params.get('id')     || params.get('pid');
    if (!statut || !pid) return;

    navigate(location.pathname, { replace: true }); // nettoyer l'URL

    if (statut === 'succes') {
      verifierPaiement(pid)
        .then(res => {
          if (res.data.statut === 'EFFECTUE') {
            setSuccess('Paiement effectué avec succès ! Votre rendez-vous est confirmé.');
          } else {
            setSuccess('Retour de LigdiCash enregistré. Vérification du paiement en cours…');
          }
          charger();
        })
        .catch(() => charger());
    } else if (statut === 'annule') {
      setError('Paiement annulé sur LigdiCash. Votre RDV reste en attente de paiement.');
      charger();
    }
  }, [location.search]); // eslint-disable-line

  // Vérifier un paiement existant directement auprès de LigdiCash
  const handleVerifier = async (paiementId) => {
    setVerifyingId(paiementId);
    setError('');
    try {
      const res    = await verifierPaiement(paiementId);
      const statut = res.data.statut;
      if (statut === 'EFFECTUE') {
        setSuccess('Paiement confirmé ! Votre rendez-vous est maintenant validé.');
        await charger();
      } else if (statut === 'ANNULE') {
        setError('Ce paiement a été annulé sur LigdiCash.');
        await charger();
      } else {
        setError('Paiement non encore reçu par LigdiCash. Si vous avez payé, attendez quelques secondes et réessayez.');
      }
    } catch {
      setError('Impossible de vérifier le paiement. Réessayez dans quelques instants.');
    } finally {
      setVerifyingId(null);
      setTimeout(() => setSuccess(''), 6000);
    }
  };

  const handleRdvChange = (rdvId) => {
    const rdv = rdvs.find((r) => r.id === Number(rdvId));
    setForm((p) => ({ ...p, rendez_vous: rdvId, montant: rdv?.tarif ? String(rdv.tarif) : p.montant }));
  };

  const handlePayer = async () => {
    if (!form.rendez_vous || !form.montant) {
      setError('Sélectionnez un rendez-vous et saisissez un montant.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await initierPaiementLigdiCash({
        rendez_vous: Number(form.rendez_vous),
        montant:     Number(form.montant),
      });
      const { redirect_url, paiement_id } = res.data;
      window.open(redirect_url, '_blank', 'noopener,noreferrer');
      setPaiementEnCours({ id: paiement_id, redirect_url });
      setDialogOpen(false);
      setForm({ rendez_vous: '', montant: '' });
      await charger();
    } catch (err) {
      const d = err.response?.data;
      const msg = (typeof d === 'object' && d?.erreur)
        ? d.erreur
        : (typeof d === 'string' && !d.includes('<!DOCTYPE'))
          ? d
          : err.response
            ? `Erreur serveur ${err.response.status}.`
            : 'Impossible de joindre le serveur.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const verifierMonPaiement = async () => {
    if (!paiementEnCours?.id) return;
    setPolling(true);
    try {
      const res = await verifierPaiement(paiementEnCours.id);
      const { statut } = res.data;
      if (statut === 'EFFECTUE') {
        setSuccess('Paiement confirmé ! Votre rendez-vous est maintenant validé.');
        setPaiementEnCours(null);
        await charger();
      } else if (statut === 'ECHEC') {
        setError('Paiement échoué. Veuillez réessayer.');
        setPaiementEnCours(null);
        await charger();
      } else if (statut === 'ANNULE') {
        setError('Paiement annulé.');
        setPaiementEnCours(null);
        await charger();
      } else {
        setError('Paiement non encore reçu. Vérifiez que vous avez bien validé sur LigdiCash.');
      }
    } catch {
      setError('Impossible de vérifier le statut. Réessayez dans quelques instants.');
    } finally {
      setPolling(false);
      setTimeout(() => setSuccess(''), 5000);
    }
  };

  const stats = useMemo(() => {
    const effectues = paiements.filter((p) => p.statut === 'EFFECTUE');
    return {
      total:        effectues.reduce((sum, p) => sum + Number(p.montant || 0), 0),
      nbEffectues:  effectues.length,
      nbEnAttente:  paiements.filter((p) => p.statut === 'EN_ATTENTE').length,
      nbRembourses: paiements.filter((p) => p.statut === 'REMBOURSE').length,
    };
  }, [paiements]);

  // ── RENDER ─────────────────────────────────────────────────────────────────

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3, color: '#fff',
        position: 'relative', overflow: 'hidden',
        boxShadow: `0 8px 32px ${alpha(theme.palette.primary.main, 0.28)}`,
        '&::before': { content: '""', position: 'absolute', top: -50, right: -30, width: 220, height: 220, borderRadius: '50%', background: 'rgba(255,255,255,0.07)', pointerEvents: 'none' },
        '&::after':  { content: '""', position: 'absolute', bottom: -60, right: 140, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' },
      }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={3}>
          <Box sx={{ zIndex: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" mb={0.5}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)' }}>
                <IconCreditCard size={22} color="#fff" />
              </Box>
              <Typography variant="h4" fontWeight={900} sx={{ color: '#fff' }}>Mes Paiements</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Total payé : <strong>{formatMontant(stats.total)} FCFA</strong>
              {stats.nbEnAttente > 0 && ` · ${stats.nbEnAttente} en attente`}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{stats.nbEffectues}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#4ADE80' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Effectués</Typography>
              </Stack>
            </Box>
            {stats.nbEnAttente > 0 && (
              <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
                <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{stats.nbEnAttente}</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#F59E0B' }} />
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>En attente</Typography>
                </Stack>
              </Box>
            )}
            <Button startIcon={<IconCash size={15} />} onClick={() => setDialogOpen(true)}
              sx={{ bgcolor: '#fff', color: theme.palette.primary.dark, fontWeight: 800, borderRadius: 2.5, px: 2.5, py: 1.3, fontSize: 13, boxShadow: '0 4px 16px rgba(0,0,0,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.92)' } }}>
              Payer un RDV
            </Button>
            <Tooltip title="Actualiser">
              <IconButton onClick={charger} size="small"
                sx={{ bgcolor: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' } }}>
                <IconRefresh size={18} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {/* ── ALERTES ───────────────────────────────────────────────────────── */}
      {success && <Alert severity="success" sx={{ mb: 2.5 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {error   && <Alert severity="warning" sx={{ mb: 2.5 }} onClose={() => setError('')}>{error}</Alert>}

      {/* Bannière paiement en cours */}
      {paiementEnCours && (
        <Alert severity="info" sx={{ mb: 2.5 }}
          action={
            <Stack direction="row" spacing={1}>
              <Button size="small" color="inherit" variant="outlined" startIcon={<IconExternalLink size={14} />}
                href={paiementEnCours.redirect_url} target="_blank" rel="noopener noreferrer">
                Rouvrir LigdiCash
              </Button>
              <Button size="small" variant="contained" color="success" disabled={polling} onClick={verifierMonPaiement}>
                {polling ? <CircularProgress size={16} color="inherit" /> : "J'ai payé ✓"}
              </Button>
            </Stack>
          }
        >
          <strong>Paiement en cours</strong> — Complétez le paiement sur LigdiCash, puis cliquez "J'ai payé" pour confirmer.
        </Alert>
      )}

      {/* ── 4 STAT CARDS ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2.5, mb: 3 }}>
        <StatCard icon={IconCash}     label="Total payé"            value={`${formatMontant(stats.total)} F`} color="success" />
        <StatCard icon={IconCheck}    label="Paiements effectués"   value={stats.nbEffectues}                  color="primary" />
        <StatCard icon={IconReceipt}  label="En attente"            value={stats.nbEnAttente}                  color="warning" />
        <StatCard icon={IconWallet}   label="Remboursés"            value={stats.nbRembourses}                 color="info"    />
      </Box>

      {/* ── TABLEAU ───────────────────────────────────────────────────────── */}
      <Box sx={{ borderRadius: 2.5, bgcolor: 'background.paper', boxShadow: theme.shadows[2], overflow: 'hidden' }}>

        {/* En-tête tableau */}
        <Stack direction="row" alignItems="center" justifyContent="space-between"
          sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
              <IconReceipt size={17} color={theme.palette.primary.main} />
            </Box>
            <Typography variant="subtitle1" fontWeight={800}>Historique des paiements</Typography>
            {paiements.length > 0 && (
              <Chip label={paiements.length} size="small"
                sx={{ height: 20, fontSize: 11, fontWeight: 700, '& .MuiChip-label': { px: 0.75 } }} />
            )}
          </Stack>
          <Button size="small" variant="contained" startIcon={<IconCash size={14} />}
            onClick={() => setDialogOpen(true)} sx={{ fontWeight: 700, borderRadius: 2, fontSize: 12 }}>
            Nouveau paiement
          </Button>
        </Stack>

        {loading ? (
          <Box sx={{ p: 3 }}>
            {[1, 2, 3].map((k) => <Skeleton key={k} height={56} sx={{ mb: 1 }} />)}
          </Box>
        ) : paiements.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h2" mb={1}>💳</Typography>
            <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun paiement enregistré</Typography>
            <Typography variant="body2" color="text.disabled" mt={0.5} mb={2.5}>
              Vos paiements de consultations apparaîtront ici.
            </Typography>
            <Button variant="contained" size="small" sx={{ borderRadius: 2, fontWeight: 700 }}
              startIcon={<IconCash size={16} />} onClick={() => setDialogOpen(true)}>
              Effectuer un paiement
            </Button>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75 }}>Référence</TableCell>
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Rendez-vous</TableCell>
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Montant</TableCell>
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: { xs: 'none', sm: 'table-cell' } }}>Mode</TableCell>
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Statut</TableCell>
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: { xs: 'none', md: 'table-cell' } }}>Date</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paiements.map((p) => {
                  const statutCfg  = STATUT_CONFIG[p.statut] || { label: p.statut, color: 'default' };
                  const modeCfg    = MODE_CONFIG[p.mode_paiement] || { label: p.mode_paiement || '—' };
                  const isEnAttente = p.statut === 'EN_ATTENTE';
                  const ref = (p.reference_transaction && !p.reference_transaction.startsWith('eyJ'))
                    ? p.reference_transaction
                    : `#${p.id}`;

                  return (
                    <TableRow key={p.id} hover>
                      <TableCell sx={{ py: 1.5 }}>
                        <Typography variant="body2" fontWeight={700} fontFamily="monospace">{ref}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: 180 }}>
                          {p.rdv_info || `RDV #${p.rendez_vous || '—'}`}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={800} color="success.dark">
                          {formatMontant(p.montant)} FCFA
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                        <Typography variant="body2" color="text.secondary">{modeCfg.label}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={statutCfg.label} color={statutCfg.color} size="small"
                          sx={{ fontWeight: 700, borderRadius: 1.5 }} />
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        <Typography variant="caption" color="text.secondary">
                          {formatDateShort(p.date_paiement || p.date_creation)}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        {isEnAttente ? (
                          <Stack direction="row" spacing={0.75} justifyContent="center" flexWrap="wrap">
                            {/* Vérifier si le paiement LigdiCash a déjà été reçu */}
                            <Tooltip title="Vérifier si LigdiCash a reçu votre paiement">
                              <Button size="small" variant="outlined" color="success"
                                startIcon={verifyingId === p.id
                                  ? <CircularProgress size={12} color="inherit" />
                                  : <IconCheck size={13} />}
                                disabled={verifyingId === p.id}
                                onClick={() => handleVerifier(p.id)}
                                sx={{ fontWeight: 700, borderRadius: 1.5, fontSize: 11 }}>
                                Vérifier
                              </Button>
                            </Tooltip>
                            {/* Initier un nouveau paiement */}
                            {p.rendez_vous && (
                              <Tooltip title="Payer via LigdiCash">
                                <Button size="small" variant="contained"
                                  startIcon={payingId === p.id ? <CircularProgress size={12} color="inherit" /> : <IconCreditCard size={13} />}
                                  disabled={payingId === p.id || verifyingId === p.id}
                                  onClick={async () => {
                                    setPayingId(p.id);
                                    setError('');
                                    try {
                                      const res = await initierPaiementLigdiCash({
                                        rendez_vous: p.rendez_vous,
                                        montant:     Number(p.montant),
                                      });
                                      const { redirect_url, paiement_id } = res.data;
                                      setPaiementEnCours({ id: paiement_id, redirect_url });
                                      await charger();
                                      window.location.href = redirect_url;
                                    } catch (err) {
                                      setError(err.response?.data?.erreur || 'Erreur LigdiCash.');
                                      setPayingId(null);
                                    }
                                  }}
                                  sx={{ fontWeight: 700, borderRadius: 1.5, fontSize: 11,
                                    bgcolor: '#ff6600', '&:hover': { bgcolor: '#e55a00' }, color: '#fff' }}>
                                  Payer
                                </Button>
                              </Tooltip>
                            )}
                          </Stack>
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

      {/* ── DIALOG PAIEMENT ───────────────────────────────────────────────── */}
      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconCreditCard size={22} color={theme.palette.primary.main} />
          Initier un paiement LigdiCash
        </DialogTitle>
        <DialogContent dividers>
          {error && <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            <FormControl fullWidth>
              <InputLabel>Rendez-vous à régler *</InputLabel>
              <Select value={form.rendez_vous} label="Rendez-vous à régler *"
                onChange={(e) => handleRdvChange(e.target.value)}>
                {rdvs.length === 0 ? (
                  <MenuItem disabled>Aucun rendez-vous à payer</MenuItem>
                ) : (
                  rdvs.map((r) => (
                    <MenuItem key={r.id} value={r.id}>
                      {r.label}{r.tarif ? ` — ${formatMontant(r.tarif)} FCFA` : ''}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>

            <TextField
              label="Montant (FCFA) *" type="number"
              value={form.montant}
              onChange={(e) => setForm((p) => ({ ...p, montant: e.target.value }))}
              fullWidth InputProps={{ inputProps: { min: 0 } }}
            />

            {form.montant && Number(form.montant) > 0 && (
              <Box sx={{ p: 2.5, borderRadius: 2.5, bgcolor: alpha(theme.palette.success.main, 0.07), border: `1px solid ${alpha(theme.palette.success.main, 0.2)}` }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>MONTANT À PAYER</Typography>
                <Typography variant="h3" fontWeight={900} color="success.dark" mt={0.25}>
                  {formatMontant(form.montant)} FCFA
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                  via LigdiCash · Orange Money · Moov Money · Coris Money
                </Typography>
              </Box>
            )}

            <Alert severity="info" sx={{ borderRadius: 2 }}>
              Vous serez redirigé vers la page de paiement sécurisée <strong>LigdiCash</strong>. Une fois le paiement effectué, votre rendez-vous sera automatiquement confirmé.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={saving} sx={{ borderRadius: 2 }}>Annuler</Button>
          <Button variant="contained"
            onClick={handlePayer}
            disabled={saving || !form.rendez_vous || !form.montant}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <IconExternalLink size={16} />}
            sx={{ fontWeight: 700, borderRadius: 2, bgcolor: '#ff6600', '&:hover': { bgcolor: '#e55a00' } }}>
            {saving ? 'Connexion à LigdiCash…' : 'Payer via LigdiCash'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
