import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Card, CardContent, CardActions,
  Typography, Button, IconButton, TextField, Dialog,
  DialogTitle, DialogContent, DialogActions,
  Chip, Box, Alert, CircularProgress,
  Avatar, InputAdornment, Stack
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconBuildingHospital, IconPhone, IconMail, IconMapPin,
  IconSearch, IconUsers, IconCheck, IconX,
  IconFileDescription, IconClock
} from '@tabler/icons-react';

import { listeCentres, modifierCentre, validerCentre, rejeterCentre } from 'api/centres';
import { API_ORIGIN } from 'api/axios';


// ── HELPERS ───────────────────────────────────────────────────────────────────

function documentHref(centre) {
  if (centre.document_url) return centre.document_url;
  if (centre.document_validite) {
    return `${API_ORIGIN}/media/${centre.document_validite.replace(/^\//, '')}`;
  }
  return null;
}

function InfoRow({ icon: Icon, color, children }) {
  const theme = useTheme();
  return (
    <Stack direction="row" spacing={1.25} alignItems="flex-start">
      <Box sx={{ mt: 0.2, p: 0.6, borderRadius: 1.5, bgcolor: alpha(color || theme.palette.primary.main, 0.1), flexShrink: 0, display: 'flex' }}>
        <Icon size={13} color={color || theme.palette.primary.main} />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.5 }}>
        {children}
      </Typography>
    </Stack>
  );
}

// ── CENTRE CARD ───────────────────────────────────────────────────────────────

function CentreCard({ centre, onToggleStatut, onValider, onRejeter }) {
  const theme = useTheme();
  const enAttente = centre.statut_validation === 'EN_ATTENTE';
  const rejete    = centre.statut_validation === 'REJETE';
  const docUrl    = documentHref(centre);

  const headerBg = centre.actif
    ? 'linear-gradient(135deg, #1a237e 0%, #1976d2 100%)'
    : `linear-gradient(135deg, ${theme.palette.grey[600]} 0%, ${theme.palette.grey[800]} 100%)`;

  const statutLabel = enAttente ? 'En attente' : rejete ? 'Rejeté' : centre.actif ? 'Actif' : 'Inactif';
  const statutColor = enAttente ? '#f57c00' : rejete ? '#c62828' : centre.actif ? '#2e7d32' : '#757575';

  const initiales = centre.nom
    ?.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';

  return (
    <Card
      elevation={0}
      sx={{
        height: '100%', display: 'flex', flexDirection: 'column',
        borderRadius: 3.5, overflow: 'hidden',
        border: `1px solid ${alpha(centre.actif ? theme.palette.primary.main : theme.palette.grey[400], 0.15)}`,
        transition: 'transform 0.22s ease, box-shadow 0.22s ease',
        '&:hover': {
          transform: 'translateY(-5px)',
          boxShadow: `0 16px 40px ${alpha(centre.actif ? theme.palette.primary.main : theme.palette.grey[600], 0.18)}`
        }
      }}
    >
      {/* EN-TÊTE */}
      <Box sx={{ background: headerBg, p: 2.5, position: 'relative', overflow: 'hidden' }}>
        <Box sx={{ position: 'absolute', top: -30, right: -30, width: 100, height: 100, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        <Box sx={{ position: 'absolute', bottom: -20, right: 60, width: 60, height: 60, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />
        <Chip
          label={statutLabel}
          size="small"
          sx={{
            position: 'absolute', top: 12, right: 12,
            bgcolor: statutColor, color: '#fff',
            fontWeight: 800, fontSize: 10, height: 22, letterSpacing: 0.3, borderRadius: 1.5
          }}
        />
        <Stack direction="row" spacing={2} alignItems="center">
          <Avatar sx={{ width: 50, height: 50, fontWeight: 900, fontSize: 18, bgcolor: 'rgba(255,255,255,0.18)', color: '#fff', border: '2px solid rgba(255,255,255,0.35)', flexShrink: 0 }}>
            {initiales}
          </Avatar>
          <Box sx={{ pr: 7 }}>
            <Typography variant="subtitle1" sx={{ color: '#fff', fontWeight: 800, lineHeight: 1.25, letterSpacing: 0.2 }}>
              {centre.nom}
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)', fontWeight: 600 }}>
              {centre.ville}{centre.region ? ` · ${centre.region}` : ''}
            </Typography>
          </Box>
        </Stack>
      </Box>

      {/* CORPS */}
      <CardContent sx={{ flexGrow: 1, p: 2.5, pb: 1.5 }}>
        <Stack spacing={1}>
          <InfoRow icon={IconMapPin} color={theme.palette.primary.main}>
            {centre.localisation || 'Adresse non renseignée'}
          </InfoRow>
          <InfoRow icon={IconPhone} color={theme.palette.success.main}>
            {centre.telephone}
          </InfoRow>
          <InfoRow icon={IconMail} color={theme.palette.info.main}>
            {centre.email || 'Email non renseigné'}
          </InfoRow>

          {centre.responsable_nom && (
            <Box sx={{ mt: 0.5, p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.05), border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}` }}>
              <Stack direction="row" spacing={1.25} alignItems="center">
                <Avatar sx={{ width: 28, height: 28, bgcolor: alpha(theme.palette.primary.main, 0.15), color: 'primary.dark', fontSize: 11, fontWeight: 900 }}>
                  {centre.responsable_nom?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                </Avatar>
                <Box>
                  <Typography variant="caption" color="text.disabled" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 10 }}>
                    Responsable
                  </Typography>
                  <Typography variant="body2" fontWeight={700} color="text.primary" sx={{ lineHeight: 1.2 }}>
                    {centre.responsable_nom}
                  </Typography>
                </Box>
              </Stack>
            </Box>
          )}

          {rejete && centre.motif_rejet && (
            <Alert severity="error" sx={{ py: 0.5, borderRadius: 2 }}>{centre.motif_rejet}</Alert>
          )}
        </Stack>

        {enAttente && docUrl && (
          <Button size="small" variant="outlined" fullWidth startIcon={<IconFileDescription size={15} />}
            href={docUrl} target="_blank" rel="noopener noreferrer"
            sx={{ mt: 1.5, fontWeight: 700, borderRadius: 2 }}>
            Voir le document
          </Button>
        )}

        <Box sx={{ mt: 2, pt: 1.5, borderTop: `1px dashed ${alpha(theme.palette.divider, 0.8)}` }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Stack direction="row" spacing={1} alignItems="center">
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.08) }}>
                <IconUsers size={14} color={theme.palette.primary.main} />
              </Box>
              <Typography variant="body2" fontWeight={700} color="text.secondary">Professionnels</Typography>
            </Stack>
            <Chip
              label={centre.nombre_professionnels || 0}
              size="small"
              color={centre.nombre_professionnels > 0 ? 'primary' : 'default'}
              sx={{ fontWeight: 900, height: 22, fontSize: 12 }}
            />
          </Stack>
          {centre.date_demande && (
            <Typography variant="caption" color="text.disabled" sx={{ mt: 0.75, display: 'block' }}>
              Créé le {new Date(centre.date_demande).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
            </Typography>
          )}
        </Box>
      </CardContent>

      {/* PIED */}
      <CardActions sx={{ px: 2.5, pb: 2.5, pt: 1, gap: 1 }}>
        {enAttente ? (
          <>
            <Button fullWidth variant="contained" color="success" startIcon={<IconCheck size={15} />}
              onClick={() => onValider(centre)}
              sx={{ fontWeight: 700, borderRadius: 2.5, py: 1 }}>
              Valider
            </Button>
            <Button fullWidth variant="contained" color="error" startIcon={<IconX size={15} />}
              onClick={() => onRejeter(centre)}
              sx={{ fontWeight: 700, borderRadius: 2.5, py: 1 }}>
              Rejeter
            </Button>
          </>
        ) : (
          <Button fullWidth variant="contained"
            onClick={() => onToggleStatut(centre)}
            sx={{
              fontWeight: 700, borderRadius: 2.5, py: 1,
              bgcolor: centre.actif ? '#c62828' : '#2e7d32',
              '&:hover': { bgcolor: centre.actif ? '#b71c1c' : '#1b5e20' }
            }}>
            {centre.actif ? 'Désactiver' : 'Activer'}
          </Button>
        )}
      </CardActions>
    </Card>
  );
}

// ── ADMIN CENTRES ─────────────────────────────────────────────────────────────

export default function AdminCentres() {
  const theme = useTheme();

  const [centres, setCentres]             = useState([]);
  const [loading, setLoading]             = useState(true);
  const [search, setSearch]               = useState('');
  const [erreur, setErreur]               = useState('');
  const [success, setSuccess]             = useState('');
  const [rejectDialog, setRejectDialog]   = useState(null);
  const [motifRejet, setMotifRejet]       = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // ── Chargement ───────────────────────────────────────────────────────────────

  const chargerCentres = useCallback(async () => {
    setLoading(true);
    setErreur('');
    try {
      const res = await listeCentres();
      const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setCentres(data);
    } catch {
      setErreur('Erreur lors du chargement des centres.');
      setCentres([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { chargerCentres(); }, [chargerCentres]);

  // ── Filtrage ─────────────────────────────────────────────────────────────────

  const centresEnAttente = useMemo(
    () => centres.filter((c) => c.statut_validation === 'EN_ATTENTE'),
    [centres]
  );

  const centresFiltres = useMemo(() => {
    const base = centres.filter((c) => c.statut_validation !== 'EN_ATTENTE');
    if (!search.trim()) return base;
    const q = search.toLowerCase();
    return base.filter((c) =>
      `${c.nom} ${c.ville} ${c.region || ''} ${c.localisation}`.toLowerCase().includes(q)
    );
  }, [centres, search]);

  const handleValider = async (centre) => {
    setActionLoading(true);
    setErreur('');
    try {
      const res = await validerCentre(centre.id);
      setCentres((prev) =>
        prev.map((c) => (c.id === centre.id ? { ...c, ...res.data.centre, actif: true } : c))
      );
      setSuccess(`« ${centre.nom} » validé — le responsable peut se connecter.`);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setErreur(err.response?.data?.erreur || 'Validation impossible.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenRejet = (centre) => {
    setRejectDialog(centre);
    setMotifRejet('');
  };

  const handleConfirmRejet = async () => {
    if (!rejectDialog) return;
    if (!motifRejet.trim()) {
      setErreur('Indiquez le motif du rejet.');
      return;
    }
    setActionLoading(true);
    setErreur('');
    try {
      const res = await rejeterCentre(rejectDialog.id, { motif: motifRejet.trim() });
      setCentres((prev) =>
        prev.map((c) => (c.id === rejectDialog.id ? { ...c, ...res.data.centre } : c))
      );
      setSuccess(`Demande « ${rejectDialog.nom} » rejetée.`);
      setRejectDialog(null);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setErreur(err.response?.data?.erreur || 'Rejet impossible.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatut = async (centre) => {
    const newActif = !centre.actif;
    setCentres(prev => prev.map(c => c.id === centre.id ? { ...c, actif: newActif } : c));
    try {
      await modifierCentre(centre.id, { ...centre, actif: newActif });
    } catch {
      setCentres(prev => prev.map(c => c.id === centre.id ? { ...c, actif: !newActif } : c));
    }
    setSuccess(`"${centre.nom}" — ${newActif ? 'activé' : 'désactivé'} avec succès.`);
    setTimeout(() => setSuccess(''), 3000);
  };

  // ── Stats ────────────────────────────────────────────────────────────────────

  const totalCentres  = centres.filter(c => c.statut_validation !== 'EN_ATTENTE').length;
  const centresActifs = centres.filter(c => c.actif && c.statut_validation !== 'EN_ATTENTE').length;

  // ── Rendu ─────────────────────────────────────────────────────────────────────

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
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
                <IconBuildingHospital size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Centres de Santé</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Gestion des structures de santé partenaires
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{totalCentres}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6EDFC0' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Total</Typography>
              </Stack>
            </Box>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{centresActifs}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6EDFC0' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Actifs</Typography>
              </Stack>
            </Box>
            {centresEnAttente.length > 0 && (
              <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
                <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#FCD34D', lineHeight: 1 }}>{centresEnAttente.length}</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#FCD34D' }} />
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>En attente</Typography>
                </Stack>
              </Box>
            )}
          </Stack>
        </Stack>
      </Box>

      {/* ── ALERTES ── */}
      {erreur  && <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setErreur('')}>{erreur}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {/* ── DEMANDES EN ATTENTE ───────────────────────────────────────────────── */}
      {centresEnAttente.length > 0 && (
        <Box sx={{ mb: 3, bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden', border: `2px solid ${alpha(theme.palette.warning.main, 0.35)}` }}>
          <Box sx={{ px: 3, py: 2, borderBottom: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`, bgcolor: alpha(theme.palette.warning.main, 0.04) }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(theme.palette.warning.main, 0.12) }}>
                <IconClock size={18} color={theme.palette.warning.main} />
              </Box>
              <Box>
                <Typography variant="subtitle1" fontWeight={800}>
                  Demandes d&apos;inscription ({centresEnAttente.length})
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Vérifiez le document de validité puis validez ou rejetez le compte centre.
                </Typography>
              </Box>
            </Stack>
          </Box>
          <Box sx={{ p: 2.5, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2.5 }}>
            {centresEnAttente.map((centre) => (
              <CentreCard
                key={centre.id}
                centre={centre}
                onToggleStatut={handleToggleStatut}
                onValider={handleValider}
                onRejeter={handleOpenRejet}
              />
            ))}
          </Box>
        </Box>
      )}

      {/* ── LISTE DES CENTRES ─────────────────────────────────────────────────── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden' }}>
        {/* Barre de recherche */}
        <Box sx={{ px: 3, py: 2, borderBottom: `1px solid ${theme.palette.divider}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Typography variant="subtitle1" fontWeight={800}>
            {centresFiltres.length} centre{centresFiltres.length !== 1 ? 's' : ''} trouvé{centresFiltres.length !== 1 ? 's' : ''}
          </Typography>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <TextField
              placeholder="Rechercher par nom, ville..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              size="small"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <IconSearch size={16} color={theme.palette.text.secondary} />
                  </InputAdornment>
                ),
                endAdornment: search && (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setSearch('')}>
                      <IconX size={14} />
                    </IconButton>
                  </InputAdornment>
                ),
                sx: { borderRadius: 2.5, fontSize: 13 }
              }}
              sx={{ width: 260 }}
            />
          </Stack>
        </Box>

        {/* Contenu */}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
            <CircularProgress />
          </Box>
        ) : centresFiltres.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h2" mb={1}>🏥</Typography>
            <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun centre trouvé</Typography>
            <Typography variant="body2" color="text.disabled" mt={0.5}>
              {search ? 'Essayez une autre recherche' : 'Les centres apparaîtront ici après inscription'}
            </Typography>
          </Box>
        ) : (
          <Box sx={{ p: 2.5, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2.5 }}>
            {centresFiltres.map(centre => (
              <CentreCard
                key={centre.id}
                centre={centre}
                onToggleStatut={handleToggleStatut}
                onValider={handleValider}
                onRejeter={handleOpenRejet}
              />
            ))}
          </Box>
        )}
      </Box>

      {/* ── DIALOG REJET ──────────────────────────────────────────────────────── */}
      <Dialog
        open={Boolean(rejectDialog)}
        onClose={() => !actionLoading && setRejectDialog(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Rejeter la demande</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Centre : <strong>{rejectDialog?.nom}</strong>
          </Typography>
          <TextField
            label="Motif du rejet *"
            placeholder="Ex. : Document expiré, informations non conformes..."
            value={motifRejet}
            onChange={(e) => setMotifRejet(e.target.value)}
            fullWidth
            multiline
            minRows={3}
          />
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={() => setRejectDialog(null)} disabled={actionLoading}>
            Annuler
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmRejet}
            disabled={actionLoading}
          >
            Confirmer le rejet
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
