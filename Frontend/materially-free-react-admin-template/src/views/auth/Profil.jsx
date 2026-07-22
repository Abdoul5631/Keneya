import { useState, useEffect } from 'react';
import {
  Avatar, Alert, Box, Button, CircularProgress,
  InputAdornment, Stack, TextField, Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconEdit, IconMail, IconPhone, IconUser } from '@tabler/icons-react';
import { useAuth } from 'context/AuthContext';
import { modifierProfil } from 'api/auth';

export default function Profil() {
  const { user } = useAuth();
  const theme = useTheme();
  const [editing, setEditing]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [success, setSuccess]   = useState('');
  const [erreur, setErreur]     = useState('');
  const [form, setForm]         = useState({ nom: '', prenom: '', telephone: '' });

  useEffect(() => {
    if (user) {
      setForm({ nom: user.nom || '', prenom: user.prenom || '', telephone: user.telephone || '' });
    }
  }, [user]);

  const getRoleLabel = (role) => ({
    PATIENT: 'Patient',
    PROFESSIONNEL: 'Professionnel de santé',
    ADMIN: 'Administrateur',
    RESPONSABLE: 'Responsable de centre'
  }[role] || role);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErreur('');
    setSuccess('');
    try {
      await modifierProfil(form);
      setSuccess('Profil mis à jour avec succès !');
      setEditing(false);
    } catch {
      setErreur('Erreur lors de la mise à jour.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
      <CircularProgress />
    </Box>
  );

  const initials = [user.prenom?.[0], user.nom?.[0]].filter(Boolean).join('').toUpperCase() || '?';

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ── */}
      <Box sx={{
        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3,
        boxShadow: `0 8px 32px ${alpha(theme.palette.primary.main, 0.28)}`,
        position: 'relative', overflow: 'hidden'
      }}>
        <Box sx={{ position: 'absolute', top: -50, right: -30, width: 200, height: 200, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems={{ md: 'center' }}>
          <Avatar sx={{
            width: 82, height: 82, fontSize: 28, fontWeight: 900,
            bgcolor: 'rgba(255,255,255,0.18)', color: '#fff',
            border: '3px solid rgba(255,255,255,0.35)', flexShrink: 0
          }}>
            {initials}
          </Avatar>
          <Box sx={{ flex: 1, zIndex: 1 }}>
            <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900, mb: 0.5 }}>
              {user.prenom} {user.nom}
            </Typography>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" rowGap={0.75} alignItems="center">
              <Stack direction="row" spacing={0.6} alignItems="center">
                <IconMail size={14} color="rgba(255,255,255,0.7)" />
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)' }}>{user.email}</Typography>
              </Stack>
              <Box sx={{
                display: 'inline-flex', alignItems: 'center',
                px: 1.4, py: 0.3, borderRadius: 10,
                bgcolor: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)'
              }}>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#fff' }}>
                  {getRoleLabel(user.role)}
                </Typography>
              </Box>
            </Stack>
          </Box>
        </Stack>
      </Box>

      {success && <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {erreur  && <Alert severity="error"   sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setErreur('')}>{erreur}</Alert>}

      {/* ── INFOS PERSONNELLES ── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center"
          sx={{ px: 3, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
              <IconUser size={18} color={theme.palette.primary.main} />
            </Box>
            <Typography variant="subtitle1" fontWeight={800}>Informations personnelles</Typography>
          </Stack>
          <Button
            startIcon={<IconEdit size={15} />}
            onClick={() => { setEditing(!editing); setErreur(''); }}
            variant={editing ? 'outlined' : 'contained'}
            size="small"
            sx={editing ? { borderRadius: 2, fontWeight: 700 } : { borderRadius: 2, fontWeight: 700 }}
          >
            {editing ? 'Annuler' : 'Modifier'}
          </Button>
        </Stack>

        <Box component="form" onSubmit={handleSubmit} sx={{ p: 3 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5 }}>
            <TextField
              fullWidth label="Nom" value={form.nom} disabled={!editing}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
              InputProps={{ startAdornment: <InputAdornment position="start"><IconUser size={16} /></InputAdornment> }}
            />
            <TextField
              fullWidth label="Prénom" value={form.prenom} disabled={!editing}
              onChange={(e) => setForm({ ...form, prenom: e.target.value })}
              InputProps={{ startAdornment: <InputAdornment position="start"><IconUser size={16} /></InputAdornment> }}
            />
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Email" value={user.email} disabled
                InputProps={{ startAdornment: <InputAdornment position="start"><IconMail size={16} /></InputAdornment> }}
              />
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Téléphone" value={form.telephone} disabled={!editing}
                onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconPhone size={16} /></InputAdornment> }}
              />
            </Box>
            <TextField fullWidth label="Pays" value={user.pays || 'Burkina Faso'} disabled />
            <TextField fullWidth label="Statut" value={user.statut || 'ACTIF'} disabled />
          </Box>

          {editing && (
            <Button
              type="submit" variant="contained" fullWidth disabled={loading}
              sx={{ mt: 3, py: 1.3, fontWeight: 800, borderRadius: 2.5, fontSize: 15 }}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Enregistrer les modifications'}
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );
}
