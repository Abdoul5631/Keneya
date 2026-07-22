import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Avatar, IconButton, Dialog,
  DialogTitle, DialogContent, DialogActions, TextField, Radio,
  RadioGroup, FormControlLabel, FormControl, FormLabel, Select,
  MenuItem, InputLabel, InputAdornment,
  Stepper, Step, StepLabel, Alert, CircularProgress, Divider
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconPlus, IconEdit, IconPower, IconEye, IconEyeOff,
  IconUsers, IconStethoscope
} from '@tabler/icons-react';
import { inscrireUtilisateur } from 'api/auth';
import { listeProfessionnels } from 'api/professionnels';
import { useAuth } from 'context/AuthContext';

const specMedecin   = ['Médecine générale', 'Pédiatrie', 'Gynécologie-Obstétrique', 'Cardiologie', 'Dermatologie', 'Ophtalmologie', 'Neurologie', 'Chirurgie générale', 'Autre'];
const specInfirmier = ['Soins infirmiers généraux', 'Soins pédiatriques', 'Soins obstétriques', 'Autre'];

const FILTRE_TABS = [
  { value: 'TOUS',      label: 'Tous'        },
  { value: 'MEDECIN',   label: 'Médecins'    },
  { value: 'INFIRMIER', label: 'Infirmiers'  },
];

// ── badges ────────────────────────────────────────────────────────────────────

function TypeBadge({ type }) {
  if (type === 'MEDECIN') {
    return (
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1.4, py: 0.45, borderRadius: 10,
        bgcolor: alpha('#1565c0', 0.1), border: `1px solid ${alpha('#1565c0', 0.3)}` }}>
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#1565c0' }} />
        <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1565c0' }}>Médecin</Typography>
      </Box>
    );
  }
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1.4, py: 0.45, borderRadius: 10,
      bgcolor: alpha('#2e7d32', 0.1), border: `1px solid ${alpha('#2e7d32', 0.3)}` }}>
      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#2e7d32' }} />
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#2e7d32' }}>Infirmier(e)</Typography>
    </Box>
  );
}

function StatutBadge({ statut }) {
  const cfg = {
    ACTIF:    { label: 'Actif',    dot: '#17A077', bg: alpha('#17A077', 0.1),  color: '#0B3D30' },
    SUSPENDU: { label: 'Suspendu', dot: '#e65100', bg: alpha('#e65100', 0.08), color: '#e65100' },
    INACTIF:  { label: 'Inactif',  dot: '#757575', bg: alpha('#757575', 0.08), color: '#757575' },
  }[statut] || { label: statut || '—', dot: '#757575', bg: '#eee', color: '#555' };
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1.4, py: 0.45, borderRadius: 10,
      bgcolor: cfg.bg, border: `1px solid ${alpha(cfg.dot, 0.3)}` }}>
      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: cfg.dot }} />
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: cfg.color }}>{cfg.label}</Typography>
    </Box>
  );
}

// ==============================|| PROFESSIONNELS RESPONSABLE ||============================== //

export default function ProfessionnelsResponsable() {
  const theme = useTheme();
  const { profil } = useAuth();
  const centreSanteId = profil?.centre_sante || profil?.centre_sante_id;

  const [pros, setPros]             = useState([]);
  const [filtreType, setFiltreType] = useState('TOUS');

  // Dialog State
  const [openDialog, setOpenDialog] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving]         = useState(false);
  const [success, setSuccess]       = useState('');
  const [editMode, setEditMode]     = useState(false);

  const [form, setForm] = useState({
    id: null, prenom: '', nom: '', email: '', telephone: '', password: '',
    type: 'MEDECIN', specialite: 'Médecine générale', ordre: '', tarif: 0, bio: ''
  });

  const charger = useCallback(async () => {
    if (!centreSanteId) return;
    try {
      const res  = await listeProfessionnels({ centre: centreSanteId });
      const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setPros(data);
    } catch (err) {
      console.error('Erreur chargement professionnels:', err);
    }
  }, [centreSanteId]);

  useEffect(() => { charger(); }, [charger]);

  // Exclure les responsables — ils ne consultent pas
  const seulsPros    = pros.filter(p => p.role !== 'RESPONSABLE' && p.type_professionnel !== 'RESPONSABLE');
  const filteredPros = seulsPros.filter(p => filtreType === 'TOUS' || p.type_professionnel === filtreType);

  const medecinCount   = seulsPros.filter(p => p.type_professionnel === 'MEDECIN').length;
  const infirmierCount = seulsPros.filter(p => p.type_professionnel === 'INFIRMIER').length;

  const handleToggleStatut = (id) => {
    setPros(prev => prev.map(p => {
      if (p.id === id) return { ...p, statut: p.statut === 'ACTIF' ? 'SUSPENDU' : 'ACTIF' };
      return p;
    }));
  };

  const handleOpenDialog = (pro = null) => {
    if (pro) {
      setEditMode(true);
      setForm({
        id: pro.id,
        prenom: pro.prenom || '',
        nom: pro.nom || '',
        email: pro.email || '',
        telephone: pro.telephone || '',
        password: '',
        type: pro.type_professionnel || 'MEDECIN',
        specialite: pro.specialite || 'Médecine générale',
        ordre: pro.ordre || '',
        tarif: pro.tarif_consultation || 0,
        bio: pro.bio || ''
      });
    } else {
      setEditMode(false);
      setForm({ id: null, prenom: '', nom: '', email: '', telephone: '', password: '', type: 'MEDECIN', specialite: 'Médecine générale', ordre: '', tarif: 0, bio: '' });
    }
    setActiveStep(0);
    setOpenDialog(true);
  };

  const handleFieldChange = (field, value) => {
    setForm(prev => {
      const next = { ...prev, [field]: value };
      if (field === 'type') {
        next.specialite = value === 'MEDECIN' ? 'Médecine générale' : 'Soins infirmiers généraux';
      }
      return next;
    });
  };

  const handleNext = () => setActiveStep(prev => prev + 1);
  const handleBack = () => setActiveStep(prev => prev - 1);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      if (editMode) {
        // Pour l'édition : pas encore d'endpoint PATCH — on met à jour localement
        setPros(prev => prev.map(p => p.id === form.id ? {
          ...p,
          prenom: form.prenom,
          nom: form.nom,
          type_professionnel: form.type,
          specialite: form.specialite,
          tarif_consultation: Number(form.tarif)
        } : p));
        setSuccess('Professionnel modifié avec succès !');
      } else {
        // Création réelle via API
        const payload = {
          email: form.email,
          password: form.password,
          password_confirm: form.password,
          prenom: form.prenom,
          nom: form.nom,
          telephone: form.telephone || '',
          role: 'PROFESSIONNEL',
          centre_sante_id: centreSanteId,
          type_professionnel: form.type,
          specialite: form.specialite,
          tarif_consultation: Number(form.tarif),
          numero_ordre: form.ordre || ''
        };
        const res    = await inscrireUtilisateur(payload);
        const nouveau = res.data?.utilisateur || res.data;
        setPros(prev => [{
          id: nouveau?.id || Date.now(),
          prenom: form.prenom,
          nom: form.nom,
          email: form.email,
          type_professionnel: form.type,
          specialite: form.specialite,
          tarif_consultation: Number(form.tarif),
          statut: 'ACTIF'
        }, ...prev]);
        setSuccess(`Compte de ${form.prenom} ${form.nom} créé avec succès !`);
      }
      setOpenDialog(false);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      const data = err.response?.data;
      const msg  =
        data?.email?.[0] ||
        data?.password?.[0] ||
        data?.erreur ||
        data?.detail ||
        data?.message ||
        data?.non_field_errors?.[0] ||
        'Une erreur est survenue. Vérifiez les informations.';
      setSuccess(`❌ ${msg}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── HERO ──────────────────────────────────────────────────────────────── */}
      <Box sx={{
        background: 'linear-gradient(135deg, #0B3D30 0%, #17A077 100%)',
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3,
        boxShadow: '0 8px 32px rgba(11,61,48,0.28)',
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
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Professionnels de Santé</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Gestion des professionnels de votre centre
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{medecinCount}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6EDFC0' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Médecins</Typography>
              </Stack>
            </Box>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{infirmierCount}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6EDFC0' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Infirmiers</Typography>
              </Stack>
            </Box>
            <Button onClick={() => handleOpenDialog(null)}
              sx={{ bgcolor: '#fff', color: '#0B3D30', fontWeight: 800, borderRadius: 2.5, px: 2.5, py: 1.3, fontSize: 13,
                boxShadow: '0 4px 16px rgba(0,0,0,0.18)', '&:hover': { bgcolor: 'rgba(255,255,255,0.92)' } }}>
              + Ajouter
            </Button>
          </Stack>
        </Stack>
      </Box>

      {success && (
        <Alert severity={success.startsWith('❌') ? 'error' : 'success'} sx={{ mb: 3, borderRadius: 2 }} onClose={() => setSuccess('')}>
          {success.replace('❌ ', '')}
        </Alert>
      )}

      {/* ── LISTE ─────────────────────────────────────────────────────────────── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden' }}>

        {/* Filtres */}
        <Stack direction="row" alignItems="center" spacing={1}
          sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha('#17A077', 0.03) }}>
          <Box sx={{ p: 0.65, borderRadius: 1.5, bgcolor: alpha('#17A077', 0.1), flexShrink: 0 }}>
            <IconStethoscope size={15} color="#17A077" />
          </Box>
          <Stack direction="row" spacing={0.75} flexWrap="wrap">
            {FILTRE_TABS.map(tab => {
              const isActive = filtreType === tab.value;
              return (
                <Box key={tab.value} onClick={() => setFiltreType(tab.value)} sx={{
                  px: 1.75, py: 0.6, borderRadius: 5, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', fontWeight: 700, fontSize: 13,
                  userSelect: 'none', transition: 'all 0.18s',
                  bgcolor: isActive ? '#17A077' : alpha('#17A077', 0.06),
                  color: isActive ? '#fff' : theme.palette.text.secondary,
                  '&:hover': { bgcolor: isActive ? '#17A077' : alpha('#17A077', 0.12) },
                }}>
                  {tab.label}
                </Box>
              );
            })}
          </Stack>
        </Stack>

        {/* Tableau / état vide */}
        {filteredPros.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h2" mb={1}>🩺</Typography>
            <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun professionnel trouvé</Typography>
            <Typography variant="body2" color="text.disabled" mt={0.5}>
              {filtreType === 'TOUS'
                ? 'Commencez par ajouter un professionnel.'
                : `Aucun ${filtreType === 'MEDECIN' ? 'médecin' : 'infirmier'} dans votre centre.`}
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: alpha('#17A077', 0.04) }}>
                  {['Professionnel', 'Type', 'Spécialité', 'Tarif', 'Statut', 'Actions'].map((h, i) => (
                    <TableCell key={h} align={i === 5 ? 'right' : 'left'}
                      sx={{ fontWeight: 800, fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.5 }}>
                      {h}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredPros.map((p) => {
                  const isMedecin = p.type_professionnel === 'MEDECIN';
                  const avatarBg  = isMedecin ? '#1565c0' : '#2e7d32';
                  const initials  = `${(p.prenom || '')[0] || ''}${(p.nom || '')[0] || ''}`.toUpperCase();
                  return (
                    <TableRow key={p.id} hover sx={{
                      '&:last-child td': { borderBottom: 0 },
                      transition: 'background 0.15s',
                      '&:hover': { bgcolor: `${alpha('#17A077', 0.05)} !important` },
                    }}>
                      <TableCell>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <Avatar sx={{ bgcolor: avatarBg, width: 38, height: 38, fontSize: 14, fontWeight: 900 }}>
                            {initials}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" fontWeight={700}>
                              {isMedecin ? 'Dr. ' : ''}{p.prenom} {p.nom}
                            </Typography>
                            {p.email && (
                              <Typography variant="caption" color="text.disabled">{p.email}</Typography>
                            )}
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell><TypeBadge type={p.type_professionnel} /></TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">{p.specialite || '—'}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700} sx={{ color: '#17A077' }}>
                          {new Intl.NumberFormat('fr-FR').format(p.tarif_consultation)} FCFA
                        </Typography>
                      </TableCell>
                      <TableCell><StatutBadge statut={p.statut} /></TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <IconButton size="small" onClick={() => handleOpenDialog(p)}
                            sx={{ bgcolor: alpha('#1565c0', 0.08), '&:hover': { bgcolor: alpha('#1565c0', 0.18) }, borderRadius: 1.5 }}>
                            <IconEdit size={16} color="#1565c0" />
                          </IconButton>
                          <IconButton size="small" onClick={() => handleToggleStatut(p.id)}
                            sx={{
                              bgcolor: alpha(p.statut === 'ACTIF' ? '#e65100' : '#17A077', 0.08),
                              '&:hover': { bgcolor: alpha(p.statut === 'ACTIF' ? '#e65100' : '#17A077', 0.18) },
                              borderRadius: 1.5
                            }}>
                            <IconPower size={16} color={p.statut === 'ACTIF' ? '#e65100' : '#17A077'} />
                          </IconButton>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {filteredPros.length > 0 && (
          <Box sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${theme.palette.divider}`, bgcolor: alpha('#17A077', 0.02) }}>
            <Typography variant="caption" color="text.secondary">
              {filteredPros.length} professionnel{filteredPros.length > 1 ? 's' : ''} affiché{filteredPros.length > 1 ? 's' : ''}
            </Typography>
          </Box>
        )}
      </Box>

      {/* ── DIALOG AJOUTER / MODIFIER ─────────────────────────────────────────── */}
      <Dialog open={openDialog} onClose={() => !saving && setOpenDialog(false)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800, pb: 1 }}>
          {editMode ? 'Modifier le professionnel' : 'Ajouter un professionnel'}
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Stepper activeStep={activeStep} sx={{ mb: 4, mt: 1 }}>
            <Step><StepLabel>Compte utilisateur</StepLabel></Step>
            <Step><StepLabel>Infos pro.</StepLabel></Step>
          </Stepper>

          {activeStep === 0 && (
            <Stack spacing={2.5}>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                <TextField label="Prénom *" value={form.prenom} onChange={e => handleFieldChange('prenom', e.target.value)} fullWidth size="small" />
                <TextField label="Nom *"    value={form.nom}    onChange={e => handleFieldChange('nom',    e.target.value)} fullWidth size="small" />
              </Box>
              <TextField label="Email *" type="email" value={form.email} onChange={e => handleFieldChange('email', e.target.value)} fullWidth size="small" />
              <TextField label="Téléphone" value={form.telephone} onChange={e => handleFieldChange('telephone', e.target.value)} fullWidth size="small" />
              <TextField
                label={editMode ? 'Mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe temporaire *'}
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={e => handleFieldChange('password', e.target.value)}
                fullWidth size="small"
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small">
                        {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                      </IconButton>
                    </InputAdornment>
                  )
                }}
              />
            </Stack>
          )}

          {activeStep === 1 && (
            <Stack spacing={2.5}>
              <FormControl component="fieldset">
                <FormLabel component="legend" sx={{ fontWeight: 700, mb: 1, color: 'text.primary', fontSize: 13 }}>Type *</FormLabel>
                <RadioGroup row value={form.type} onChange={e => handleFieldChange('type', e.target.value)}>
                  <FormControlLabel value="MEDECIN"   control={<Radio size="small" />} label="Médecin"     />
                  <FormControlLabel value="INFIRMIER" control={<Radio size="small" />} label="Infirmier(e)" />
                </RadioGroup>
              </FormControl>

              <FormControl fullWidth size="small">
                <InputLabel>Spécialité *</InputLabel>
                <Select value={form.specialite} label="Spécialité *" onChange={e => handleFieldChange('specialite', e.target.value)}>
                  {(form.type === 'MEDECIN' ? specMedecin : specInfirmier).map(spec => (
                    <MenuItem key={spec} value={spec}>{spec}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField label="Numéro d'ordre (optionnel)" value={form.ordre} onChange={e => handleFieldChange('ordre', e.target.value)} fullWidth size="small" />
              <TextField label="Tarif consultation (FCFA)" type="number" value={form.tarif} onChange={e => handleFieldChange('tarif', e.target.value)} fullWidth size="small" />
              <TextField label="Bio courte (optionnel)" multiline rows={3} value={form.bio} onChange={e => handleFieldChange('bio', e.target.value)} fullWidth size="small" />
            </Stack>
          )}
        </DialogContent>
        <Divider />
        <DialogActions sx={{ p: 2 }}>
          {activeStep === 0 ? (
            <>
              <Button onClick={() => setOpenDialog(false)} color="inherit" disabled={saving}>Annuler</Button>
              <Button variant="contained" onClick={handleNext}
                disabled={!form.prenom || !form.nom || !form.email || (!editMode && !form.password)}
                sx={{ fontWeight: 700, borderRadius: 2, bgcolor: '#17A077', '&:hover': { bgcolor: '#0B3D30' } }}>
                Suivant
              </Button>
            </>
          ) : (
            <>
              <Button onClick={handleBack} color="inherit" disabled={saving}>Retour</Button>
              <Button variant="contained" onClick={handleSubmit} disabled={saving}
                sx={{ fontWeight: 700, borderRadius: 2, bgcolor: '#17A077', '&:hover': { bgcolor: '#0B3D30' } }}
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}>
                {saving ? 'Enregistrement...' : 'Terminer'}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
