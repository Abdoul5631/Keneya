import { useEffect, useMemo, useState } from 'react';

import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';

import {
  IconBuildingHospital, IconChevronDown, IconEdit, IconEye,
  IconPlus, IconSearch, IconStethoscope,
  IconUserOff, IconUserCheck, IconX
} from '@tabler/icons-react';

import { register } from 'api/auth';
import { listeCentres } from 'api/centres';
import { listeProfessionnels, modifierProfessionnel, changerStatutUtilisateur } from 'api/professionnels';
import { normalizeList } from 'utils/authRoutes';

// ── CONSTANTS ─────────────────────────────────────────────────────────────────

const initialForm = {
  nom: '',
  prenom: '',
  email: '',
  telephone: '',
  type: 'MEDECIN',
  specialite: '',
  numero_ordre: '',
  centre_id: '',
  tarif: '',
  bio: '',
  password: ''
};

const typeColors = {
  MEDECIN:    'primary',
  INFIRMIER:  'success',
  RESPONSABLE:'warning'
};

const statutColors = {
  ACTIF:    'success',
  INACTIF:  'default',
  SUSPENDU: 'error'
};

const AVATAR_COLORS = ['#2563EB', '#7C3AED', '#DB2777', '#D97706', '#059669', '#DC2626'];

function formatMontant(value) {
  return new Intl.NumberFormat('fr-FR').format(Number(value || 0));
}

// ── BADGE STATUT ──────────────────────────────────────────────────────────────

function StatutBadge({ statut }) {
  const theme = useTheme();
  const map = {
    ACTIF:    { color: theme.palette.success.main, label: 'Actif'    },
    INACTIF:  { color: theme.palette.grey[500],    label: 'Inactif'  },
    SUSPENDU: { color: theme.palette.error.main,   label: 'Suspendu' },
  };
  const cfg = map[statut] || { color: theme.palette.grey[500], label: statut };
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1.4, py: 0.45, borderRadius: 10, bgcolor: alpha(cfg.color, 0.1), border: `1px solid ${alpha(cfg.color, 0.3)}`, whiteSpace: 'nowrap' }}>
      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: cfg.color, flexShrink: 0 }} />
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: cfg.color }}>{cfg.label}</Typography>
    </Box>
  );
}

// ── COMPOSANT PRINCIPAL ───────────────────────────────────────────────────────

export default function Professionnels() {
  const theme = useTheme();
  const [professionnels, setProfessionnels] = useState([]);
  const [centres, setCentres]               = useState([]);
  const [loading, setLoading]               = useState(true);
  const [saving, setSaving]                 = useState(false);
  const [error, setError]                   = useState('');
  const [open, setOpen]                     = useState(false);
  const [search, setSearch]                 = useState('');
  const [filtreType, setFiltreType]         = useState('TOUS');
  const [filtreCentre, setFiltreCentre]     = useState('TOUS');
  const [form, setForm]                     = useState(initialForm);
  const [editMode, setEditMode]             = useState(false);
  const [viewMode, setViewMode]             = useState(false);
  const [selectedProId, setSelectedProId]   = useState(null);

  useEffect(() => {
    chargerDonnees();
  }, []);

  const chargerDonnees = async () => {
    setLoading(true);
    setError('');
    try {
      const [centresRes, prosRes] = await Promise.all([
        listeCentres(),
        listeProfessionnels(),
      ]);
      setCentres(normalizeList(centresRes.data));
      setProfessionnels(normalizeList(prosRes.data));
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de charger les professionnels.');
    } finally {
      setLoading(false);
    }
  };

  const professionnelsFiltres = useMemo(() => {
    return professionnels.filter((pro) => {
      const fullName   = `${pro.prenom} ${pro.nom}`.toLowerCase();
      const matchSearch = fullName.includes(search.toLowerCase());
      const matchType   = filtreType === 'TOUS' || pro.type === filtreType;
      const matchCentre = filtreCentre === 'TOUS' || pro.centre === filtreCentre;
      return matchSearch && matchType && matchCentre;
    });
  }, [professionnels, search, filtreType, filtreCentre]);

  const professionnelsParCentre = useMemo(() => {
    const groups = {};
    professionnelsFiltres.forEach((pro) => {
      const key = pro.centre || '__sans_centre__';
      if (!groups[key]) groups[key] = [];
      groups[key].push(pro);
    });
    return groups;
  }, [professionnelsFiltres]);

  const handleOpenCreate = () => {
    setForm(initialForm);
    setEditMode(false);
    setViewMode(false);
    setSelectedProId(null);
    setOpen(true);
  };

  const handleOpenEdit = (pro) => {
    const centreObj = centres.find((c) => c.nom === pro.centre);
    setForm({
      nom: pro.nom || '',
      prenom: pro.prenom || '',
      email: pro.email || '',
      telephone: pro.telephone || '',
      type: pro.type || 'MEDECIN',
      specialite: pro.specialite || '',
      numero_ordre: pro.numero_ordre || '',
      centre_id: centreObj ? centreObj.id : '',
      tarif: pro.tarif || '',
      bio: pro.bio || '',
      password: ''
    });
    setSelectedProId(pro.id);
    setEditMode(true);
    setViewMode(false);
    setOpen(true);
  };

  const handleOpenDetail = (pro) => {
    const centreObj = centres.find((c) => c.nom === pro.centre);
    setForm({
      nom: pro.nom || '',
      prenom: pro.prenom || '',
      email: pro.email || '',
      telephone: pro.telephone || '',
      type: pro.type || 'MEDECIN',
      specialite: pro.specialite || '',
      numero_ordre: pro.numero_ordre || '',
      centre_id: centreObj ? centreObj.id : '',
      tarif: pro.tarif || '',
      bio: pro.bio || '',
      password: ''
    });
    setSelectedProId(pro.id);
    setEditMode(false);
    setViewMode(true);
    setOpen(true);
  };

  const handleClose = () => {
    if (saving) return;
    setOpen(false);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreate = async () => {
    if (!form.nom || !form.prenom || !form.email || !form.type || !form.specialite || !form.centre || !form.password) {
      setError('Veuillez renseigner tous les champs obligatoires.');
      return;
    }

    const payload = {
      nom: form.nom,
      prenom: form.prenom,
      email: form.email,
      telephone: form.telephone,
      password: form.password,
      password_confirm: form.password,
      role: 'PROFESSIONNEL',
      type_professionnel: form.type,
      specialite: form.specialite,
      numero_ordre: form.numero_ordre,
      centre_sante_id: form.centre_id ? parseInt(form.centre_id, 10) : null,
      tarif_consultation: form.tarif ? Number(form.tarif) : 0,
      bio: form.bio
    };

    setSaving(true);
    setError('');
    try {
      await register(payload);
      setOpen(false);
      await chargerDonnees();
    } catch (err) {
      setError(
        err.response?.data?.erreur ||
          (typeof err.response?.data === 'object' ? JSON.stringify(err.response.data) : null) ||
          'Impossible de créer le professionnel.'
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleProfessionnelStatut = async (id) => {
    const pro = professionnels.find((p) => p.id === id);
    if (!pro) return;
    const nouveauStatut = pro.statut === 'ACTIF' ? 'INACTIF' : 'ACTIF';

    try {
      if (pro.utilisateur_id) {
        await changerStatutUtilisateur(pro.utilisateur_id, nouveauStatut);
      }
      setProfessionnels((prev) =>
        prev.map((p) => (p.id === id ? { ...p, statut: nouveauStatut } : p))
      );
    } catch {
      setError('Erreur lors de la modification du statut.');
    }
  };

  const handleSave = async () => {
    if (viewMode) {
      setOpen(false);
      return;
    }

    if (!form.nom || !form.prenom || !form.email || !form.type || !form.specialite) {
      setError('Veuillez renseigner tous les champs obligatoires.');
      return;
    }

    if (editMode) {
      setSaving(true);
      setError('');
      const payload = {
        nom: form.nom,
        prenom: form.prenom,
        email: form.email,
        telephone: form.telephone,
        type: form.type,
        specialite: form.specialite,
        numero_ordre: form.numero_ordre,
        centre_id: form.centre_id ? parseInt(form.centre_id, 10) : null,
        tarif: form.tarif ? Number(form.tarif) : 0,
        bio: form.bio
      };
      try {
        await modifierProfessionnel(selectedProId, payload);
        const centreObj = centres.find((c) => c.id === form.centre_id);
        setProfessionnels((prev) =>
          prev.map((pro) =>
            pro.id === selectedProId
              ? {
                  ...pro,
                  nom: form.nom,
                  prenom: form.prenom,
                  email: form.email,
                  telephone: form.telephone,
                  type: form.type,
                  specialite: form.specialite,
                  numero_ordre: form.numero_ordre,
                  centre: centreObj ? centreObj.nom : '',
                  tarif: Number(form.tarif || 0),
                  bio: form.bio
                }
              : pro
          )
        );
        setOpen(false);
      } catch {
        setError('Erreur lors de la modification.');
      } finally {
        setSaving(false);
      }
    } else {
      await handleCreate();
    }
  };

  // ── Stats ─────────────────────────────────────────────────────────────────────
  const totalPros  = professionnels.length;
  const prosActifs = professionnels.filter(p => p.statut === 'ACTIF').length;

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
                <IconStethoscope size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Professionnels de santé</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Gestion des médecins et infirmiers partenaires
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{totalPros}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6EDFC0' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Total</Typography>
              </Stack>
            </Box>
            <Box sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{prosActifs}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6EDFC0' }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>Actifs</Typography>
              </Stack>
            </Box>
          </Stack>
        </Stack>
      </Box>

      {error && (
        <Alert severity={error.startsWith('API indisponible') || error.startsWith('API centres') ? 'info' : 'warning'}
          sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {/* ── CARTE PRINCIPALE ─────────────────────────────────────────────────── */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, boxShadow: 2, overflow: 'hidden' }}>

        {/* Barre filtres + recherche */}
        <Box sx={{ px: 3, py: 2, borderBottom: `1px solid ${theme.palette.divider}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Typography variant="subtitle1" fontWeight={800}>
            {professionnelsFiltres.length} professionnel{professionnelsFiltres.length !== 1 ? 's' : ''}
          </Typography>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center">
            <TextField
              placeholder="Rechercher par nom..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              size="small"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <IconSearch size={16} color={theme.palette.text.secondary} />
                  </InputAdornment>
                ),
                endAdornment: search && (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setSearch('')}><IconX size={14} /></IconButton>
                  </InputAdornment>
                ),
                sx: { borderRadius: 2.5, fontSize: 13 }
              }}
              sx={{ width: 220 }}
            />
            <Select
              value={filtreType}
              onChange={(e) => setFiltreType(e.target.value)}
              size="small"
              sx={{ minWidth: 140, borderRadius: 2.5, fontSize: 13 }}
            >
              <MenuItem value="TOUS">Tous types</MenuItem>
              <MenuItem value="MEDECIN">Médecin</MenuItem>
              <MenuItem value="INFIRMIER">Infirmier</MenuItem>
              <MenuItem value="RESPONSABLE">Responsable</MenuItem>
            </Select>
            <Select
              value={filtreCentre}
              onChange={(e) => setFiltreCentre(e.target.value)}
              size="small"
              sx={{ minWidth: 180, borderRadius: 2.5, fontSize: 13 }}
            >
              <MenuItem value="TOUS">Tous les centres</MenuItem>
              {centres.map((centre) => (
                <MenuItem key={centre.id || centre.nom} value={centre.nom}>{centre.nom}</MenuItem>
              ))}
            </Select>
            <Button
              variant="contained"
              startIcon={<IconPlus size={16} />}
              onClick={handleOpenCreate}
              sx={{ borderRadius: 2.5, fontWeight: 700 }}
            >
              Ajouter
            </Button>
          </Stack>
        </Box>

        {/* Contenu */}
        <Box sx={{ p: 2.5 }}>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : professionnelsFiltres.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 10 }}>
              <Typography variant="h2" mb={1}>🩺</Typography>
              <Typography variant="subtitle1" fontWeight={700} color="text.secondary">Aucun professionnel trouvé</Typography>
              <Typography variant="body2" color="text.disabled" mt={0.5}>Modifiez vos critères de recherche ou ajoutez un professionnel.</Typography>
            </Box>
          ) : (
            <Stack spacing={2}>
              {Object.entries(professionnelsParCentre).map(([centreName, pros]) => {
                const isSansCentre = centreName === '__sans_centre__';
                return (
                  <Accordion
                    key={centreName}
                    defaultExpanded
                    elevation={0}
                    sx={{
                      border: `1px solid ${alpha(isSansCentre ? theme.palette.warning.main : theme.palette.primary.main, 0.18)}`,
                      borderRadius: '12px !important',
                      '&:before': { display: 'none' },
                      overflow: 'hidden'
                    }}
                  >
                    <AccordionSummary
                      expandIcon={<IconChevronDown size={20} />}
                      sx={{
                        bgcolor: isSansCentre
                          ? alpha(theme.palette.warning.main, 0.06)
                          : alpha(theme.palette.primary.main, 0.04),
                        borderBottom: `1px solid ${alpha(theme.palette.divider, 0.5)}`,
                        px: 2.5, py: 1
                      }}
                    >
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(isSansCentre ? theme.palette.warning.main : theme.palette.primary.main, 0.1) }}>
                          <IconBuildingHospital
                            size={18}
                            color={isSansCentre ? theme.palette.warning.main : theme.palette.primary.main}
                          />
                        </Box>
                        <Box>
                          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: isSansCentre ? 'warning.dark' : 'primary.main' }}>
                            {isSansCentre ? 'Sans centre assigné' : centreName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {pros.length} professionnel{pros.length > 1 ? 's' : ''}
                          </Typography>
                        </Box>
                        <Chip
                          label={`${pros.filter(p => p.statut === 'ACTIF').length} actif(s) / ${pros.length}`}
                          size="small"
                          color={isSansCentre ? 'warning' : 'primary'}
                          variant="outlined"
                          sx={{ ml: 1, fontWeight: 700 }}
                        />
                      </Stack>
                    </AccordionSummary>
                    <AccordionDetails sx={{ p: 0 }}>
                      <TableContainer sx={{ overflowX: 'auto' }}>
                        <Table sx={{ minWidth: 750 }}>
                          <TableHead>
                            <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                              <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75 }}>Nom</TableCell>
                              <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75, display: { xs: 'none', sm: 'table-cell' } }}>Spécialité</TableCell>
                              <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75, display: { xs: 'none', md: 'table-cell' } }}>Type</TableCell>
                              <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75, display: { xs: 'none', md: 'table-cell' } }}>Tarif</TableCell>
                              <TableCell sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75 }}>Statut</TableCell>
                              <TableCell align="center" sx={{ fontWeight: 800, fontSize: 12, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.75 }}>Actions</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {pros.map((pro, idx) => (
                              <TableRow
                                key={pro.id}
                                hover
                                sx={{ '&:last-child td': { border: 0 } }}
                              >
                                <TableCell>
                                  <Stack direction="row" spacing={1.5} alignItems="center">
                                    <Avatar sx={{
                                      bgcolor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
                                      color: '#fff',
                                      width: 36, height: 36, fontWeight: 700, fontSize: '0.85rem'
                                    }}>
                                      {(pro.prenom?.[0] || '').toUpperCase()}{(pro.nom?.[0] || '').toUpperCase()}
                                    </Avatar>
                                    <Box>
                                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                        {pro.type === 'MEDECIN' ? 'Dr. ' : ''}{pro.prenom} {pro.nom}
                                      </Typography>
                                      <Typography variant="caption" color="text.secondary">{pro.email}</Typography>
                                    </Box>
                                  </Stack>
                                </TableCell>
                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                  <Typography variant="body2">{pro.specialite || '—'}</Typography>
                                </TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                  <Chip
                                    label={pro.type === 'MEDECIN' ? 'Médecin' : pro.type === 'RESPONSABLE' ? 'Responsable' : 'Infirmier'}
                                    color={typeColors[pro.type] || 'default'}
                                    size="small"
                                    sx={{ fontWeight: 700 }}
                                  />
                                </TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'primary.main' }}>
                                    {formatMontant(pro.tarif)} FCFA
                                  </Typography>
                                </TableCell>
                                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                  <StatutBadge statut={pro.statut} />
                                </TableCell>
                                <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                                  <Stack direction="row" spacing={0.5} justifyContent="center">
                                    <Tooltip title="Voir détail">
                                      <IconButton size="small" color="primary" onClick={() => handleOpenDetail(pro)}>
                                        <IconEye size={17} />
                                      </IconButton>
                                    </Tooltip>
                                    <Tooltip title="Modifier">
                                      <IconButton size="small" color="warning" onClick={() => handleOpenEdit(pro)}>
                                        <IconEdit size={17} />
                                      </IconButton>
                                    </Tooltip>
                                    <Tooltip title={pro.statut === 'ACTIF' ? 'Désactiver' : 'Réactiver'}>
                                      <span>
                                        <IconButton
                                          size="small"
                                          color={pro.statut === 'ACTIF' ? 'error' : 'success'}
                                          onClick={() => toggleProfessionnelStatut(pro.id)}
                                        >
                                          {pro.statut === 'ACTIF' ? <IconUserOff size={17} /> : <IconUserCheck size={17} />}
                                        </IconButton>
                                      </span>
                                    </Tooltip>
                                  </Stack>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </AccordionDetails>
                  </Accordion>
                );
              })}
            </Stack>
          )}
        </Box>
      </Box>

      {/* ── DIALOG PROFESSIONNEL ──────────────────────────────────────────────── */}
      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md" PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>
          {viewMode ? 'Détails du professionnel' : editMode ? 'Modifier le professionnel' : 'Ajouter un professionnel'}
        </DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, pt: 0.5 }}>
            <TextField name="nom"       label="Nom *"    value={form.nom}       onChange={handleChange} fullWidth required disabled={viewMode} />
            <TextField name="prenom"    label="Prénom *" value={form.prenom}    onChange={handleChange} fullWidth required disabled={viewMode} />
            <TextField name="email"     label="Email *"  type="email" value={form.email} onChange={handleChange} fullWidth required disabled={viewMode} />
            <TextField name="telephone" label="Téléphone" value={form.telephone} onChange={handleChange} fullWidth disabled={viewMode} />

            <FormControl fullWidth required disabled={viewMode}>
              <InputLabel>Type professionnel *</InputLabel>
              <Select name="type" value={form.type} label="Type professionnel *" onChange={handleChange}>
                <MenuItem value="MEDECIN">Médecin</MenuItem>
                <MenuItem value="INFIRMIER">Infirmier</MenuItem>
                <MenuItem value="RESPONSABLE">Responsable</MenuItem>
              </Select>
            </FormControl>
            <TextField name="specialite"   label="Spécialité *" value={form.specialite}  onChange={handleChange} fullWidth required disabled={viewMode} />
            <TextField name="numero_ordre" label="Numéro ordre" value={form.numero_ordre} onChange={handleChange} fullWidth disabled={viewMode} />

            <FormControl fullWidth required disabled={viewMode}>
              <InputLabel>Centre de santé *</InputLabel>
              <Select name="centre_id" value={form.centre_id} label="Centre de santé *" onChange={handleChange}>
                {centres.map((centre) => (
                  <MenuItem key={centre.id} value={centre.id}>{centre.nom}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField name="tarif" label="Tarif consultation" type="number" value={form.tarif} onChange={handleChange} fullWidth disabled={viewMode} />

            {!editMode && !viewMode && (
              <TextField
                name="password"
                label="Mot de passe temporaire *"
                type="password"
                value={form.password}
                onChange={handleChange}
                fullWidth
                required
              />
            )}

            <Box sx={{ gridColumn: { sm: 'span 2' } }}>
              <TextField name="bio" label="Bio" value={form.bio} onChange={handleChange} fullWidth multiline minRows={3} disabled={viewMode} />
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={handleClose} disabled={saving}>{viewMode ? 'Fermer' : 'Annuler'}</Button>
          {!viewMode && (
            <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ fontWeight: 700, borderRadius: 2 }}>
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

    </Box>
  );
}
