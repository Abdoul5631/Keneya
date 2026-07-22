import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Grid, Typography, Box, Chip, Button, Dialog, DialogTitle, 
  DialogContent, DialogActions, TextField, Avatar, Stack, Divider, 
  List, ListItem, ListItemAvatar, ListItemText, CircularProgress, Alert
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { 
  IconBuildingHospital, IconMapPin, IconWorld, 
  IconPhone, IconMail, IconUsers, IconPlus, IconCalendar
} from '@tabler/icons-react';
import MainCard from 'components/cards/MainCard';
import { useAuth } from 'context/AuthContext';
import { detailCentre } from 'api/centres';



export default function MonCentre() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [centre, setCentre] = useState(null);
  const [loading, setLoading] = useState(true);

  const centreId = user?.profil?.centre_sante_id || user?.profil?.centre_sante;

  useEffect(() => {
    const chargerCentre = async () => {
      setLoading(true);
      try {
        if (centreId) {
          const res = await detailCentre(centreId);
          setCentre(res.data);
        } else {
          setCentre({});
        }
      } catch (err) {
        console.error("Erreur chargement centre:", err);
        setCentre({});
      } finally {
        setLoading(false);
      }
    };
    chargerCentre();
  }, [centreId]);

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;
  }

  const c = centre || {};

  return (
    <Box sx={{ pb: 4 }}>
      {/* ── BANDEAU ── */}
      <Box 
        sx={{ 
          background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, #1565c0 100%)`,
          borderRadius: 3, p: { xs: 3, md: 4 }, mb: 4, color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 2,
          boxShadow: `0 8px 32px ${theme.palette.primary.main}40`
        }}
      >
        <Stack direction="row" spacing={3} alignItems="center">
          <Avatar sx={{ width: 72, height: 72, bgcolor: 'rgba(255,255,255,0.2)' }}>
            <IconBuildingHospital size={40} color="#fff" />
          </Avatar>
          <Box>
            <Typography variant="h2" sx={{ fontWeight: 700, mb: 1, color: '#fff' }}>
              {c.nom || 'Mon Centre de Santé'}
            </Typography>
            <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.85)', display: 'flex', alignItems: 'center' }}>
              <IconMapPin size={18} style={{ marginRight: 6 }} />
              {c.localisation || 'Adresse non renseignée'}
            </Typography>
          </Box>
        </Stack>
      </Box>

      <Grid container spacing={3}>
        {/* ── GAUCHE (md=8) ── */}
        <Grid item xs={12} md={8}>
          <Stack spacing={3}>
            {/* Informations du centre */}
            <MainCard title="Informations du centre">
              <Grid container spacing={3}>
                <Grid item xs={12} sm={6}>
                  <Stack direction="row" spacing={1.5}>
                    <IconBuildingHospital size={20} color={theme.palette.primary.main} style={{ marginTop: 2 }} />
                    <Box>
                      <Typography variant="caption" color="text.secondary">Nom du centre</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{c.nom}</Typography>
                    </Box>
                  </Stack>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Stack direction="row" spacing={1.5}>
                    <IconMapPin size={20} color={theme.palette.primary.main} style={{ marginTop: 2 }} />
                    <Box>
                      <Typography variant="caption" color="text.secondary">Localisation</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{c.localisation}</Typography>
                    </Box>
                  </Stack>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Stack direction="row" spacing={1.5}>
                    <IconWorld size={20} color={theme.palette.primary.main} style={{ marginTop: 2 }} />
                    <Box>
                      <Typography variant="caption" color="text.secondary">Ville | Région</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{c.ville} {c.region && `| ${c.region}`}</Typography>
                    </Box>
                  </Stack>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Stack direction="row" spacing={1.5}>
                    <IconPhone size={20} color={theme.palette.primary.main} style={{ marginTop: 2 }} />
                    <Box>
                      <Typography variant="caption" color="text.secondary">Téléphone</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        <a href={`tel:${c.telephone}`} style={{ color: 'inherit', textDecoration: 'none' }}>{c.telephone}</a>
                      </Typography>
                    </Box>
                  </Stack>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Stack direction="row" spacing={1.5}>
                    <IconMail size={20} color={theme.palette.primary.main} style={{ marginTop: 2 }} />
                    <Box>
                      <Typography variant="caption" color="text.secondary">Email</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        {c.email ? <a href={`mailto:${c.email}`} style={{ color: 'inherit', textDecoration: 'none' }}>{c.email}</a> : '—'}
                      </Typography>
                    </Box>
                  </Stack>
                </Grid>
              </Grid>
            </MainCard>

            {/* Statistiques */}
            <MainCard title="Statistiques">
              <Grid container spacing={2}>
                <Grid item xs={6} sm={3}>
                  <Box sx={{ p: 2, bgcolor: 'primary.light', borderRadius: 2, textAlign: 'center', color: 'primary.dark' }}>
                    <Typography variant="h3" sx={{ fontWeight: 700 }}>0</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>📅 RDV ce mois</Typography>
                  </Box>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Box sx={{ p: 2, bgcolor: 'success.light', borderRadius: 2, textAlign: 'center', color: 'success.dark' }}>
                    <Typography variant="h3" sx={{ fontWeight: 700 }}>0</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>👥 Patients uniques</Typography>
                  </Box>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Box sx={{ p: 2, bgcolor: 'info.light', borderRadius: 2, textAlign: 'center', color: 'info.dark' }}>
                    <Typography variant="h3" sx={{ fontWeight: 700 }}>0</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>💻 Téléconsultations</Typography>
                  </Box>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Box sx={{ p: 2, bgcolor: 'warning.light', borderRadius: 2, textAlign: 'center', color: 'warning.dark' }}>
                    <Typography variant="h4" sx={{ fontWeight: 700 }}>0 FCFA</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>💰 Revenus</Typography>
                  </Box>
                </Grid>
              </Grid>
            </MainCard>
          </Stack>
        </Grid>

        {/* ── DROITE (md=4) ── */}
        <Grid item xs={12} md={4}>
          <Stack spacing={3}>
            {/* Mes professionnels */}
            <MainCard 
              title="Mes professionnels" 
              secondary={<Button size="small" onClick={() => navigate('/responsable/professionnels')}>Voir tous →</Button>}
            >
              <List disablePadding>
                <Typography variant="body2" sx={{ p: 2, color: 'text.secondary', textAlign: 'center' }}>Aucun professionnel affiché (en attente de la base de données)</Typography>
              </List>
            </MainCard>

            {/* Actions rapides */}
            <MainCard title="Actions rapides">
              <Stack spacing={2}>
                <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => navigate('/responsable/professionnels')} fullWidth sx={{ justifyContent: 'flex-start', py: 1 }}>
                  Ajouter un professionnel
                </Button>
                <Button variant="outlined" startIcon={<IconCalendar size={18} />} onClick={() => navigate('/responsable/rendezvous')} fullWidth sx={{ justifyContent: 'flex-start', py: 1 }}>
                  Voir les rendez-vous
                </Button>
              </Stack>
            </MainCard>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
}
