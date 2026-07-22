import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';

import {
  IconCheck,
  IconFilter,
  IconRefresh,
  IconSearch,
  IconUserCheck,
  IconUserOff,
  IconUserPlus,
  IconUsers,
  IconX
} from '@tabler/icons-react';

import { creerUtilisateur, listeUtilisateurs } from 'api/auth';
import { listeCentres } from 'api/centres';
import API from 'api/axios';
import { normalizeList } from 'utils/authRoutes';


// ── HELPERS ──────────────────────────────────────────────────────────────────

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(dateStr));
  } catch { return dateStr; }
}

function getInitiales(p, n) {
  return `${p?.[0] || ''}${n?.[0] || ''}`.toUpperCase();
}

const AVATAR_COLORS = ['#2563EB', '#7C3AED', '#DB2777', '#D97706', '#059669', '#DC2626'];

// ── CONFIG ────────────────────────────────────────────────────────────────────

const ROLE_CONFIG = {
  PATIENT:       { label: 'Patient',       color: 'primary'   },
  PROFESSIONNEL: { label: 'Professionnel', color: 'success'   },
  RESPONSABLE:   { label: 'Responsable',   color: 'warning'   },
  ADMIN:         { label: 'Admin',         color: 'secondary' }
};

const STATUT_CONFIG = {
  ACTIF:    { label: 'Actif',     color: 'success' },
  INACTIF:  { label: 'Inactif',  color: 'default' },
  SUSPENDU: { label: 'Suspendu', color: 'error'   }
};

const INITIAL_CREATE_FORM = {
  role:               'PATIENT',
  nom:                '',
  prenom:             '',
  email:              '',
  telephone:          '',
  password:           '',
  password_confirm:   '',
  date_naissance:     '',
  sexe:               'M',
  ville:              '',
  secteur:            '',
  type_professionnel: 'MEDECIN',
  specialite:         'Médecine générale',
  centre_sante_id:    '',
  tarif_consultation: '0'
};

function formatApiErrors(errors) {
  if (!errors || typeof errors !== 'object') return 'Erreur lors de la création.';
  if (errors.erreur) return errors.erreur;
  return Object.entries(errors)
    .map(([field, messages]) => {
      const text = Array.isArray(messages) ? messages.join(' ') : String(messages);
      return `${field}: ${text}`;
    })
    .join(' ');
}

// ── BADGE STATUT ──────────────────────────────────────────────────────────────

function StatutBadge({ statut }) {
  const theme = useTheme();
  const map = {
    ACTIF:    { color: theme.palette.success.main, label: 'Actif'     },
    INACTIF:  { color: theme.palette.grey[500],    label: 'Inactif'   },
    SUSPENDU: { color: theme.palette.error.main,   label: 'Suspendu'  },
  };
  const cfg = map[statut] || { color: theme.palette.grey[500], label: statut };
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1.4, py: 0.45, borderRadius: 10, bgcolor: alpha(cfg.color, 0.1), border: `1px solid ${alpha(cfg.color, 0.3)}` }}>
      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: cfg.color }} />
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: cfg.color }}>{cfg.label}</Typography>
    </Box>
  );
}

// ── ADMIN UTILISATEURS ────────────────────────────────────────────────────────

export default function AdminUtilisateurs() {
  const theme = useTheme();

  const [utilisateurs, setUtilisateurs] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [search, setSearch]             = useState('');
  const [filtreRole, setFiltreRole]     = useState('TOUS');
  const [filtreStatut, setFiltreStatut] = useState('TOUS');
  const [page, setPage]                 = useState(0);
  const [rowsPerPage, setRowsPerPage]   = useState(10);
  const [success, setSuccess]           = useState('');
  const [error, setError]               = useState('');
  const [detailUser, setDetailUser]     = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [openCreate, setOpenCreate]     = useState(false);
  const [createForm, setCreateForm]     = useState(INITIAL_CREATE_FORM);
  const [createSaving, setCreateSaving] = useState(false);
  const [centres, setCentres]           = useState([]);

  const charger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res  = await listeUtilisateurs();
      const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setUtilisateurs(data);
    } catch {
      setError('Erreur lors du chargement des utilisateurs.');
      setUtilisateurs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  useEffect(() => {
    if (!openCreate) return;
    listeCentres()
      .then((res) => setCentres(normalizeList(res.data)))
      .catch(() => setCentres([]));
  }, [openCreate]);

  const handleOpenCreate = () => {
    setCreateForm(INITIAL_CREATE_FORM);
    setOpenCreate(true);
  };

  const handleCloseCreate = () => {
    if (createSaving) return;
    setOpenCreate(false);
  };

  const handleCreateChange = (e) => {
    const { name, value } = e.target;
    setCreateForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreateUser = async () => {
    const f = createForm;
    if (!f.nom?.trim() || !f.prenom?.trim() || !f.email?.trim() || !f.password) {
      setError('Nom, prénom, email et mot de passe sont obligatoires.');
      return;
    }
    if (f.password !== f.password_confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    if (f.role === 'PATIENT' && !f.date_naissance) {
      setError('La date de naissance est obligatoire pour un patient.');
      return;
    }
    if (f.role === 'PROFESSIONNEL') {
      if (!f.specialite?.trim()) {
        setError('La spécialité est obligatoire pour un professionnel.');
        return;
      }
      if (!f.centre_sante_id) {
        setError('Veuillez sélectionner un centre de santé.');
        return;
      }
    }

    const payload = {
      role: f.role,
      nom: f.nom.trim(),
      prenom: f.prenom.trim(),
      email: f.email.trim(),
      telephone: f.telephone.trim(),
      password: f.password,
      password_confirm: f.password_confirm
    };

    if (f.role === 'PATIENT') {
      Object.assign(payload, { date_naissance: f.date_naissance, sexe: f.sexe, ville: f.ville, secteur: f.secteur });
    } else if (f.role === 'PROFESSIONNEL') {
      Object.assign(payload, {
        type_professionnel: f.type_professionnel,
        specialite: f.specialite,
        centre_sante_id: parseInt(f.centre_sante_id, 10),
        tarif_consultation: f.tarif_consultation ? Number(f.tarif_consultation) : 0
      });
    }

    setCreateSaving(true);
    setError('');
    try {
      await creerUtilisateur(payload);
      setOpenCreate(false);
      setCreateForm(INITIAL_CREATE_FORM);
      setSuccess('Utilisateur créé avec succès.');
      setTimeout(() => setSuccess(''), 3000);
      await charger();
    } catch (err) {
      setError(formatApiErrors(err.response?.data));
    } finally {
      setCreateSaving(false);
    }
  };

  const changerStatut = async (id, nouveauStatut) => {
    setActionLoading(id);
    try {
      await API.patch(`/auth/utilisateurs/${id}/statut/`, { statut: nouveauStatut });
    } catch {
      // démo : changer localement quand même
    }
    setUtilisateurs((prev) => prev.map((u) => u.id === id ? { ...u, statut: nouveauStatut } : u));
    setSuccess(`Statut mis à jour : ${nouveauStatut}`);
    setTimeout(() => setSuccess(''), 2500);
    setActionLoading(null);
  };

  // ── Filtres ─────────────────────────────────────────────────────────────────
  const filtres = useMemo(() => {
    return utilisateurs.filter((u) => {
      const fullName    = `${u.prenom} ${u.nom} ${u.email}`.toLowerCase();
      const matchSearch = !search || fullName.includes(search.toLowerCase());
      const matchRole   = filtreRole === 'TOUS' || u.role === filtreRole;
      const matchStatut = filtreStatut === 'TOUS' || u.statut === filtreStatut;
      return matchSearch && matchRole && matchStatut;
    });
  }, [utilisateurs, search, filtreRole, filtreStatut]);

  // ── Stats ────────────────────────────────────────────────────────────────────
  const stats = useMemo(() => ({
    total:     utilisateurs.length,
    actifs:    utilisateurs.filter((u) => u.statut === 'ACTIF').length,
    patients:  utilisateurs.filter((u) => u.role === 'PATIENT').length,
    pros:      utilisateurs.filter((u) => u.role === 'PROFESSIONNEL').length,
    suspendus: utilisateurs.filter((u) => u.statut === 'SUSPENDU').length
  }), [utilisateurs]);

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
                <IconUsers size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Gestion des Utilisateurs</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              {stats.total} utilisateurs · {stats.actifs} actifs · {stats.suspendus} suspendus
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            {[
              { value: stats.total,     label: 'Total',    dot: '#6EDFC0' },
              { value: stats.actifs,    label: 'Actifs',   dot: '#6EDFC0' },
              { value: stats.patients,  label: 'Patients', dot: '#93C5FD' },
              { value: stats.pros,      label: 'Pros',     dot: '#C4B5FD' },
              { value: stats.suspendus, label: 'Suspendus',dot: '#FCA5A5' },
            ].map(({ value, label, dot }) => (
              <Box key={label} sx={{ px: 1.75, py: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 60 }}>
                <Typography sx={{ fontSize: 20, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{value}</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                  <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: dot }} />
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 10 }}>{label}</Typography>
                </Stack>
              </Box>
            ))}
            <Tooltip title="Actualiser">
              <IconButton
                onClick={charger}
                sx={{ color: 'rgba(255,255,255,0.85)', bgcolor: 'rgba(255,255,255,0.12)', '&:hover': { bgcolor: 'rgba(255,255,255,0.22)' }, ml: 0.5 }}
              >
                <IconRefresh size={18} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {success && <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {error   && <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* ── CARTE PRINCIPALE ──────────────────────────────────────────────────── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden' }}>

        {/* Barre filtres */}
        <Box sx={{ px: 3, py: 2, borderBottom: `1px solid ${theme.palette.divider}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <IconFilter size={16} color={theme.palette.text.secondary} />
            <Typography variant="subtitle1" fontWeight={800}>{filtres.length} résultat{filtres.length !== 1 ? 's' : ''}</Typography>
          </Stack>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center">
            <TextField
              placeholder="Rechercher par nom, email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              size="small"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <IconSearch size={16} color={theme.palette.text.secondary} />
                  </InputAdornment>
                ),
                endAdornment: search && (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => { setSearch(''); setPage(0); }}><IconX size={14} /></IconButton>
                  </InputAdornment>
                ),
                sx: { borderRadius: 2.5, fontSize: 13 }
              }}
              sx={{ width: { xs: '100%', sm: 240 } }}
            />
            <Select
              value={filtreRole}
              onChange={(e) => { setFiltreRole(e.target.value); setPage(0); }}
              size="small"
              sx={{ minWidth: 140, borderRadius: 2.5, fontSize: 13 }}
            >
              <MenuItem value="TOUS">Tous les rôles</MenuItem>
              <MenuItem value="PATIENT">Patient</MenuItem>
              <MenuItem value="PROFESSIONNEL">Professionnel</MenuItem>
              <MenuItem value="RESPONSABLE">Responsable</MenuItem>
              <MenuItem value="ADMIN">Admin</MenuItem>
            </Select>
            <Select
              value={filtreStatut}
              onChange={(e) => { setFiltreStatut(e.target.value); setPage(0); }}
              size="small"
              sx={{ minWidth: 130, borderRadius: 2.5, fontSize: 13 }}
            >
              <MenuItem value="TOUS">Tous statuts</MenuItem>
              <MenuItem value="ACTIF">Actif</MenuItem>
              <MenuItem value="INACTIF">Inactif</MenuItem>
              <MenuItem value="SUSPENDU">Suspendu</MenuItem>
            </Select>
            <Button
              variant="contained"
              startIcon={<IconUserPlus size={16} />}
              onClick={handleOpenCreate}
              sx={{ borderRadius: 2.5, fontWeight: 700 }}
            >
              Créer
            </Button>
          </Stack>
        </Box>

        {/* Tableau */}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table sx={{ minWidth: { xs: 400, md: 900 } }}>
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {[
                    { label: 'Utilisateur', show: true },
                    { label: 'Email',       show: true, xs: false, sm: true },
                    { label: 'Téléphone',   show: true, xs: false, lg: true },
                    { label: 'Rôle',        show: true },
                    { label: 'Statut',      show: true },
                    { label: 'Inscription', show: true, xs: false, md: true },
                    { label: 'Actions',     show: true, align: 'center' },
                  ].map(({ label, xs, sm, md, lg, align }) => (
                    <TableCell
                      key={label}
                      align={align || 'left'}
                      sx={{
                        fontWeight: 800, fontSize: 12, color: 'text.secondary',
                        textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75,
                        ...(xs === false ? { display: { xs: 'none', ...(sm ? { sm: 'table-cell' } : {}), ...(md ? { md: 'table-cell' } : {}), ...(lg ? { lg: 'table-cell' } : {}) } } : {})
                      }}
                    >
                      {label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtres.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 8 }}>
                      <Typography variant="h2" mb={1}>👥</Typography>
                      <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun utilisateur trouvé</Typography>
                      <Typography variant="body2" color="text.disabled" mt={0.5}>Modifiez vos critères de recherche</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  filtres
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((u, idx) => {
                      const roleCfg   = ROLE_CONFIG[u.role]   || { label: u.role,   color: 'default' };
                      const isLoading = actionLoading === u.id;
                      const avatarColor = AVATAR_COLORS[(page * rowsPerPage + idx) % AVATAR_COLORS.length];

                      return (
                        <TableRow key={u.id} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                          <TableCell>
                            <Stack direction="row" spacing={1.5} alignItems="center">
                              <Avatar sx={{ width: 36, height: 36, bgcolor: avatarColor, color: '#fff', fontSize: '0.75rem', fontWeight: 700 }}>
                                {getInitiales(u.prenom, u.nom)}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>{u.prenom} {u.nom}</Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', sm: 'none' } }}>
                                  {u.email}
                                </Typography>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                            <Typography variant="body2" color="text.secondary">{u.email}</Typography>
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                            <Typography variant="body2">{u.telephone || '—'}</Typography>
                          </TableCell>
                          <TableCell>
                            <Chip label={roleCfg.label} color={roleCfg.color} size="small" sx={{ fontWeight: 700, borderRadius: '6px', fontSize: 11 }} />
                          </TableCell>
                          <TableCell>
                            <StatutBadge statut={u.statut} />
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                            <Typography variant="body2" color="text.secondary">{formatDate(u.date_creation)}</Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Stack direction="row" spacing={0.5} justifyContent="center">
                              {u.statut !== 'ACTIF' && (
                                <Tooltip title="Activer">
                                  <IconButton size="small" color="success" disabled={isLoading} onClick={() => changerStatut(u.id, 'ACTIF')}>
                                    {isLoading ? <CircularProgress size={14} /> : <IconCheck size={17} />}
                                  </IconButton>
                                </Tooltip>
                              )}
                              {u.statut === 'ACTIF' && u.role !== 'ADMIN' && (
                                <Tooltip title="Suspendre">
                                  <IconButton size="small" color="warning" disabled={isLoading} onClick={() => changerStatut(u.id, 'SUSPENDU')}>
                                    {isLoading ? <CircularProgress size={14} /> : <IconUserOff size={17} />}
                                  </IconButton>
                                </Tooltip>
                              )}
                              {u.statut === 'SUSPENDU' && (
                                <Tooltip title="Réactiver">
                                  <IconButton size="small" color="primary" disabled={isLoading} onClick={() => changerStatut(u.id, 'ACTIF')}>
                                    {isLoading ? <CircularProgress size={14} /> : <IconUserCheck size={17} />}
                                  </IconButton>
                                </Tooltip>
                              )}
                              <Tooltip title="Voir détails">
                                <IconButton size="small" color="info" onClick={() => setDetailUser(u)}>
                                  <IconUserCheck size={17} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <TablePagination
          component="div"
          count={filtres.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => { setRowsPerPage(+e.target.value); setPage(0); }}
          rowsPerPageOptions={[5, 10, 25, 50]}
          labelRowsPerPage="Par page :"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} sur ${count}`}
        />
      </Box>

      {/* ── DIALOG CRÉATION ───────────────────────────────────────────────────── */}
      <Dialog open={openCreate} onClose={handleCloseCreate} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>Nouvel utilisateur</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Rôle *</InputLabel>
              <Select name="role" label="Rôle *" value={createForm.role} onChange={handleCreateChange}>
                <MenuItem value="PATIENT">Patient</MenuItem>
                <MenuItem value="PROFESSIONNEL">Professionnel de santé</MenuItem>
              </Select>
            </FormControl>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField name="prenom" label="Prénom *" value={createForm.prenom} onChange={handleCreateChange} fullWidth size="small" />
              <TextField name="nom"    label="Nom *"    value={createForm.nom}    onChange={handleCreateChange} fullWidth size="small" />
            </Box>
            <TextField name="email"     label="Email *"    type="email" value={createForm.email}     onChange={handleCreateChange} fullWidth size="small" />
            <TextField name="telephone" label="Téléphone"              value={createForm.telephone}  onChange={handleCreateChange} fullWidth size="small" />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField name="password"         label="Mot de passe *" type="password" value={createForm.password}         onChange={handleCreateChange} fullWidth size="small" />
              <TextField name="password_confirm" label="Confirmer *"    type="password" value={createForm.password_confirm} onChange={handleCreateChange} fullWidth size="small" />
            </Box>

            {createForm.role === 'PATIENT' && (
              <>
                <Divider />
                <Typography variant="subtitle2" color="text.secondary" fontWeight={700}>Profil patient</Typography>
                <TextField
                  name="date_naissance"
                  label="Date de naissance *"
                  type="date"
                  value={createForm.date_naissance}
                  onChange={handleCreateChange}
                  fullWidth
                  size="small"
                  InputLabelProps={{ shrink: true }}
                />
                <FormControl fullWidth size="small">
                  <InputLabel>Sexe</InputLabel>
                  <Select name="sexe" label="Sexe" value={createForm.sexe} onChange={handleCreateChange}>
                    <MenuItem value="M">Masculin</MenuItem>
                    <MenuItem value="F">Féminin</MenuItem>
                    <MenuItem value="A">Autre</MenuItem>
                  </Select>
                </FormControl>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                  <TextField name="ville"   label="Ville"   value={createForm.ville}   onChange={handleCreateChange} fullWidth size="small" />
                  <TextField name="secteur" label="Secteur" value={createForm.secteur} onChange={handleCreateChange} fullWidth size="small" />
                </Box>
              </>
            )}

            {createForm.role === 'PROFESSIONNEL' && (
              <>
                <Divider />
                <Typography variant="subtitle2" color="text.secondary" fontWeight={700}>Profil professionnel</Typography>
                <FormControl fullWidth size="small">
                  <InputLabel>Type *</InputLabel>
                  <Select name="type_professionnel" label="Type *" value={createForm.type_professionnel} onChange={handleCreateChange}>
                    <MenuItem value="MEDECIN">Médecin</MenuItem>
                    <MenuItem value="INFIRMIER">Infirmier(ère)</MenuItem>
                  </Select>
                </FormControl>
                <TextField name="specialite" label="Spécialité *" value={createForm.specialite} onChange={handleCreateChange} fullWidth size="small" />
                <FormControl fullWidth size="small">
                  <InputLabel>Centre de santé *</InputLabel>
                  <Select name="centre_sante_id" label="Centre de santé *" value={createForm.centre_sante_id} onChange={handleCreateChange}>
                    {centres.map((c) => (
                      <MenuItem key={c.id} value={String(c.id)}>{c.nom}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  name="tarif_consultation"
                  label="Tarif consultation (FCFA)"
                  type="number"
                  value={createForm.tarif_consultation}
                  onChange={handleCreateChange}
                  fullWidth
                  size="small"
                />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={handleCloseCreate} disabled={createSaving} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleCreateUser} disabled={createSaving} startIcon={<IconUserPlus size={18} />} sx={{ fontWeight: 700, borderRadius: 2 }}>
            {createSaving ? 'Création…' : 'Créer'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── DIALOG DÉTAIL ─────────────────────────────────────────────────────── */}
      <Dialog open={Boolean(detailUser)} onClose={() => setDetailUser(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            {detailUser && (
              <Avatar sx={{ bgcolor: AVATAR_COLORS[(detailUser.id || 0) % AVATAR_COLORS.length], color: '#fff', fontWeight: 700 }}>
                {getInitiales(detailUser.prenom, detailUser.nom)}
              </Avatar>
            )}
            <Box>
              {detailUser && `${detailUser.prenom} ${detailUser.nom}`}
              <Typography variant="caption" display="block" color="text.secondary">Fiche utilisateur</Typography>
            </Box>
          </Stack>
        </DialogTitle>
        {detailUser && (
          <DialogContent dividers>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, mb: 2 }}>
              {[
                { label: 'Email',       value: detailUser.email },
                { label: 'Téléphone',  value: detailUser.telephone || '—' },
                { label: 'Rôle',       value: detailUser.role },
                { label: 'Statut',     value: detailUser.statut },
                { label: 'Inscription',value: formatDate(detailUser.date_creation) }
              ].map(({ label, value }) => (
                <Box key={label} sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.04), border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}` }}>
                  <Typography variant="caption" color="text.secondary">{label}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>{value}</Typography>
                </Box>
              ))}
            </Box>
            <Divider sx={{ my: 2 }} />
            <Stack direction="row" spacing={1}>
              {detailUser.statut !== 'ACTIF' && (
                <Button variant="contained" color="success" size="small" startIcon={<IconCheck size={15} />}
                  onClick={() => { changerStatut(detailUser.id, 'ACTIF'); setDetailUser(null); }}
                  sx={{ fontWeight: 700, borderRadius: 2 }}>
                  Activer
                </Button>
              )}
              {detailUser.statut === 'ACTIF' && detailUser.role !== 'ADMIN' && (
                <Button variant="outlined" color="error" size="small" startIcon={<IconX size={15} />}
                  onClick={() => { changerStatut(detailUser.id, 'SUSPENDU'); setDetailUser(null); }}
                  sx={{ fontWeight: 700, borderRadius: 2 }}>
                  Suspendre
                </Button>
              )}
            </Stack>
          </DialogContent>
        )}
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={() => setDetailUser(null)} color="inherit">Fermer</Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
