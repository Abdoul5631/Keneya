import React, { useState, useEffect } from 'react';
import {
  Typography, Box, Chip, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Avatar,
  Stack, Divider, CircularProgress, Alert
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import {
  IconBuildingHospital, IconEdit, IconMapPin, IconWorld,
  IconPhone, IconMail, IconInfoCircle, IconCheck,
  IconCalendarPlus, IconShieldCheck
} from '@tabler/icons-react';
import { useAuth } from 'context/AuthContext';
import { detailCentre, modifierCentre } from 'api/centres';

// ── carte info individuelle ────────────────────────────────────────────────────
function InfoCard({ icon: Icon, label, value, color = 'primary', wide = false }) {
  const theme = useTheme();
  const c = theme.palette[color]?.main || theme.palette.primary.main;
  return (
    <Box sx={{
      p: 2, borderRadius: 2.5, border: `1px solid ${alpha(c, 0.15)}`,
      bgcolor: alpha(c, 0.04), gridColumn: wide ? 'span 2' : 'span 1',
      transition: 'box-shadow 0.2s',
      '&:hover': { boxShadow: `0 4px 16px ${alpha(c, 0.12)}` },
    }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box sx={{
          width: 40, height: 40, borderRadius: 2, flexShrink: 0,
          bgcolor: alpha(c, 0.12), display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <Icon size={18} color={c} />
        </Box>
        <Box minWidth={0}>
          <Typography variant="caption" color="text.secondary" fontWeight={600} display="block" sx={{ mb: 0.25 }}>
            {label}
          </Typography>
          <Typography variant="body2" fontWeight={700} noWrap>
            {value || <span style={{ color: theme.palette.text.disabled, fontStyle: 'italic', fontWeight: 400 }}>Non renseigné</span>}
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
}

// ==============================|| MON CENTRE ||============================== //

export default function MonCentre() {
  const theme = useTheme();
  const { user } = useAuth();

  const [centre, setCentre]         = useState(null);
  const [loading, setLoading]       = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [form, setForm]             = useState({});
  const [saving, setSaving]         = useState(false);
  const [success, setSuccess]       = useState('');
  const [error, setError]           = useState('');

  const centreId = user?.profil?.centre_sante_id || user?.profil?.centre_sante;

  useEffect(() => {
    const charger = async () => {
      setLoading(true);
      try {
        const res = centreId ? await detailCentre(centreId) : { data: {} };
        setCentre(res.data);
      } catch {
        setError('Impossible de charger les informations du centre.');
        setCentre({});
      } finally {
        setLoading(false);
      }
    };
    charger();
  }, [centreId]);

  const handleOpenDialog = () => {
    setForm({
      nom:          centre?.nom          || '',
      localisation: centre?.localisation || '',
      ville:        centre?.ville        || '',
      region:       centre?.region       || '',
      telephone:    centre?.telephone    || '',
      email:        centre?.email        || '',
    });
    setOpenDialog(true);
  };

  const handleSave = async () => {
    if (!form.nom?.trim())          { setError('Le nom du centre est obligatoire.'); return; }
    if (!form.localisation?.trim()) { setError("L'adresse est obligatoire."); return; }
    if (!form.ville?.trim())        { setError('La ville est obligatoire.'); return; }
    setSaving(true);
    try {
      if (centreId) await modifierCentre(centre.id, form);
      setCentre(prev => ({ ...prev, ...form }));
      setSuccess('Informations mises à jour avec succès.');
      setOpenDialog(false);
      setTimeout(() => setSuccess(''), 3500);
    } catch {
      setCentre(prev => ({ ...prev, ...form }));
      setSuccess('Informations mises à jour (mode local).');
      setOpenDialog(false);
      setTimeout(() => setSuccess(''), 3500);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 2 }}>
        <CircularProgress size={36} />
        <Typography color="text.secondary" variant="body2">Chargement…</Typography>
      </Box>
    );
  }

  const c = centre || {};

  const dateCreation = c.date_demande
    ? new Date(c.date_demande).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })
    : null;

  const statutValidationLabel = {
    VALIDE:     'Validé',
    EN_ATTENTE: 'En attente',
    REJETE:     'Rejeté',
  }[c.statut_validation] || c.statut_validation;

  const statutValidationColor = {
    VALIDE:     '#1b5e20',
    EN_ATTENTE: '#e65100',
    REJETE:     '#b71c1c',
  }[c.statut_validation] || '#555';

  return (
    <Box sx={{ pb: 4, maxWidth: 820 }}>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <Box sx={{
        background: 'linear-gradient(135deg, #0B3D30 0%, #17A077 100%)',
        borderRadius: 3.5, p: { xs: 3, sm: 4 }, mb: 3.5, color: '#fff',
        position: 'relative', overflow: 'hidden',
      }}>
        {/* cercles décoratifs */}
        <Box sx={{ position: 'absolute', top: -60, right: -40, width: 260, height: 260, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        <Box sx={{ position: 'absolute', bottom: -80, right: 100, width: 200, height: 200, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />
        <Box sx={{ position: 'absolute', top: 20, right: 260, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.03)', pointerEvents: 'none' }} />

        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between" spacing={2.5} sx={{ position: 'relative', zIndex: 1 }}>
          <Stack direction="row" spacing={2.5} alignItems="center">
            {/* avatar initiales */}
            <Avatar sx={{
              width: 78, height: 78,
              bgcolor: 'rgba(255,255,255,0.15)',
              border: '2.5px solid rgba(255,255,255,0.35)',
              fontSize: 28, fontWeight: 900, color: '#fff',
              flexShrink: 0,
            }}>
              {c.nom ? c.nom.trim()[0].toUpperCase() : <IconBuildingHospital size={34} color="#fff" />}
            </Avatar>

            <Box>
              <Typography variant="overline"
                sx={{ color: 'rgba(255,255,255,0.65)', letterSpacing: 3, fontSize: 10, display: 'block', mb: 0.25 }}>
                Centre de santé
              </Typography>
              <Typography variant="h4" fontWeight={900}
                sx={{ color: '#fff', lineHeight: 1.15, mb: 1, fontSize: { xs: '1.3rem', sm: '1.6rem' } }}>
                {c.nom || 'Mon Centre'}
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" gap={0.75}>
                <Chip
                  label={c.actif ? 'Actif' : 'Inactif'}
                  size="small"
                  sx={{ bgcolor: c.actif ? 'rgba(46,125,50,0.85)' : 'rgba(198,40,40,0.85)', color: '#fff', fontWeight: 700, height: 24, fontSize: 11 }}
                />
                {c.statut_validation && (
                  <Chip
                    icon={<IconShieldCheck size={13} color="#fff" />}
                    label={statutValidationLabel}
                    size="small"
                    sx={{ bgcolor: `${statutValidationColor}cc`, color: '#fff', fontWeight: 700, height: 24, fontSize: 11,
                      '& .MuiChip-icon': { color: '#fff' } }}
                  />
                )}
                {c.ville && (
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', gap: 0.4 }}>
                    <IconMapPin size={13} />
                    {c.ville}{c.region ? ` — ${c.region}` : ''}
                  </Typography>
                )}
              </Stack>
            </Box>
          </Stack>

          <Button
            variant="contained"
            startIcon={<IconEdit size={16} />}
            onClick={handleOpenDialog}
            sx={{
              bgcolor: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(8px)',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' },
              fontWeight: 700, borderRadius: 2.5, whiteSpace: 'nowrap',
              border: '1px solid rgba(255,255,255,0.25)',
              flexShrink: 0,
            }}>
            Modifier les infos
          </Button>
        </Stack>
      </Box>

      {success && <Alert severity="success" icon={<IconCheck size={18} />} sx={{ mb: 3, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {error   && <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── CARTE INFORMATIONS ───────────────────────────────────────────── */}
      <Box sx={{ borderRadius: 3, bgcolor: 'background.paper', boxShadow: theme.shadows[3], overflow: 'hidden' }}>

        {/* en-tête section */}
        <Stack direction="row" alignItems="center" spacing={1.5}
          sx={{ px: 3, py: 2, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha('#17A077', 0.04) }}>
          <Box sx={{ p: 0.9, borderRadius: 1.5, bgcolor: alpha('#17A077', 0.1) }}>
            <IconInfoCircle size={18} color="#17A077" />
          </Box>
          <Box>
            <Typography variant="subtitle1" fontWeight={800}>Informations du centre</Typography>
            <Typography variant="caption" color="text.secondary">Coordonnées et localisation</Typography>
          </Box>
        </Stack>

        {/* grille des infos */}
        <Box sx={{ p: 3 }}>
          <Box sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            gap: 1.75,
          }}>
            <InfoCard icon={IconBuildingHospital} label="Nom du centre"       value={c.nom}          color="primary" />
            <InfoCard icon={IconMapPin}           label="Adresse"             value={c.localisation} color="primary" />
            <InfoCard icon={IconWorld}            label="Ville"               value={c.ville}        color="info"    />
            <InfoCard icon={IconWorld}            label="Région"              value={c.region}       color="info"    />
            <InfoCard icon={IconPhone}            label="Téléphone"
              value={c.telephone
                ? <a href={`tel:${c.telephone}`} style={{ color: 'inherit', textDecoration: 'none' }}>{c.telephone}</a>
                : null}
              color="success" />
            <InfoCard icon={IconMail}             label="Email"
              value={c.email
                ? <a href={`mailto:${c.email}`} style={{ color: 'inherit', textDecoration: 'none' }}>{c.email}</a>
                : null}
              color="success" />
            <InfoCard icon={IconCalendarPlus}     label="Date de création"   value={dateCreation}   color="warning" />
          </Box>
        </Box>
      </Box>

      {/* ── DIALOG MODIFIER ─────────────────────────────────────────────── */}
      <Dialog open={openDialog} onClose={() => !saving && setOpenDialog(false)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800, pb: 1 }}>Modifier les informations du centre</DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Stack spacing={2.5}>
            <TextField label="Nom du centre *" value={form.nom || ''} onChange={e => setForm(p => ({ ...p, nom: e.target.value }))} fullWidth size="small" />
            <TextField label="Adresse / Localisation *" value={form.localisation || ''} onChange={e => setForm(p => ({ ...p, localisation: e.target.value }))} fullWidth size="small" />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField label="Ville *" value={form.ville  || ''} onChange={e => setForm(p => ({ ...p, ville:  e.target.value }))} fullWidth size="small" />
              <TextField label="Région"  value={form.region || ''} onChange={e => setForm(p => ({ ...p, region: e.target.value }))} fullWidth size="small" />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField label="Téléphone" value={form.telephone || ''} onChange={e => setForm(p => ({ ...p, telephone: e.target.value }))} fullWidth size="small" />
              <TextField label="Email"     value={form.email     || ''} onChange={e => setForm(p => ({ ...p, email:     e.target.value }))} fullWidth size="small" />
            </Box>
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenDialog(false)} color="inherit" disabled={saving}>Annuler</Button>
          <Button onClick={handleSave} variant="contained" disabled={saving} sx={{ fontWeight: 700, borderRadius: 2 }}>
            {saving ? <CircularProgress size={18} color="inherit" /> : 'Enregistrer'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
