import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import { alpha, useTheme, keyframes } from '@mui/material/styles';
import { IconCalendarEvent, IconFileDescription, IconPlayerPlay, IconPlayerStop, IconStethoscope, IconVideo } from '@tabler/icons-react';

import MainCard from 'components/cards/MainCard';
import {
  demarrerSession,
  getVideoTeleconsultation,
  mesTeleconsultations,
  terminerSession
} from 'api/teleconsultation';
import { normalizeList } from 'utils/authRoutes';

const pulse = keyframes`
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(23,160,119,0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(23,160,119,0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(23,160,119,0); }
`;

function mapConsultation(tc) {
  return {
    id: tc.id,
    patient: tc.patient_nom || 'Patient',
    date: tc.date_rdv,
    heure: tc.heure_rdv,
    statut: tc.statut,
    duree: tc.duree_minutes,
    compte_rendu: tc.compte_rendu,
    rendez_vous_id: tc.rendez_vous,
    video_url: tc.video_url || null,
  };
}

function formatDateHeure(date, heure) {
  if (!date) return '—';
  try {
    const d = new Date(date);
    const dateStr = d.toLocaleDateString('fr-FR');
    return heure ? `${dateStr} à ${String(heure).slice(0, 5)}` : dateStr;
  } catch {
    return `${date} ${heure || ''}`;
  }
}

export default function ConsultationsMedecin() {
  const theme = useTheme();
  const navigate = useNavigate();

  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [tabValue, setTabValue] = useState('TOUTES');

  const [openCr, setOpenCr] = useState(false);
  const [compteRendu, setCompteRendu] = useState('');
  const [selectedSession, setSelectedSession] = useState(null);
  const [isReadOnly, setIsReadOnly] = useState(false);

  const [openVideo, setOpenVideo]   = useState(false);
  const [videoUrl, setVideoUrl]     = useState(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoTcId, setVideoTcId]   = useState(null);

  const charger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await mesTeleconsultations();
      setConsultations(normalizeList(res.data).map(mapConsultation));
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de charger les téléconsultations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const filtered = useMemo(() => {
    if (tabValue === 'TOUTES') return consultations;
    if (tabValue === 'PLANIFIEE') {
      return consultations.filter((c) => ['PLANIFIEE', 'EN_ATTENTE'].includes(c.statut));
    }
    return consultations.filter((c) => c.statut === tabValue);
  }, [consultations, tabValue]);

  const counts = useMemo(() => ({
    total:     consultations.length,
    enCours:   consultations.filter((c) => c.statut === 'EN_COURS').length,
    planifies: consultations.filter((c) => ['PLANIFIEE', 'EN_ATTENTE'].includes(c.statut)).length,
    terminees: consultations.filter((c) => c.statut === 'TERMINEE').length,
  }), [consultations]);

  const handleDemarrer = async (session) => {
    setSaving(true);
    setError('');
    try {
      await demarrerSession(session.id);
      // Naviguer vers l'interface de chat/téléconsultation (Session.jsx)
      navigate(`/teleconsultation/${session.id}`);
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de démarrer la session.');
    } finally {
      setSaving(false);
    }
  };

  const handleTerminer = (c) => {
    setSelectedSession(c);
    setCompteRendu('');
    setIsReadOnly(false);
    setOpenCr(true);
  };

  const handleVoir = (c) => {
    setSelectedSession(c);
    setCompteRendu(c.compte_rendu || 'Aucun compte-rendu renseigné.');
    setIsReadOnly(true);
    setOpenCr(true);
  };

  const saveCompteRendu = async () => {
    if (!selectedSession || !compteRendu.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await terminerSession(selectedSession.id, { compte_rendu: compteRendu });
      const updated = mapConsultation(res.data.teleconsultation || res.data);
      setConsultations((prev) => prev.map((c) => (c.id === selectedSession.id ? { ...c, ...updated } : c)));
      setOpenCr(false);
      setCompteRendu('');
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de terminer la session.');
    } finally {
      setSaving(false);
    }
  };

  const getStatutBadge = (statut) => {
    const badge = (dot, bg, color, label, animated) => (
      <Box sx={{
        display: 'inline-flex', alignItems: 'center', gap: 0.6,
        px: 1.4, py: 0.45, borderRadius: 10,
        bgcolor: alpha(dot, 0.1), border: `1px solid ${alpha(dot, 0.3)}`,
        ...(animated ? { animation: `${pulse} 2s infinite` } : {})
      }}>
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: dot }} />
        <Typography sx={{ fontSize: 12, fontWeight: 700, color }}>{label}</Typography>
      </Box>
    );
    if (statut === 'PLANIFIEE' || statut === 'EN_ATTENTE')
      return badge('#2196F3', alpha('#2196F3', 0.1), '#2196F3', 'Planifiée', false);
    if (statut === 'EN_COURS')
      return badge('#17A077', alpha('#17A077', 0.1), '#17A077', 'En cours', true);
    if (statut === 'TERMINEE')
      return badge('#78909C', alpha('#78909C', 0.1), '#78909C', 'Terminée', false);
    return <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1.4, py: 0.45, borderRadius: 10, bgcolor: alpha('#9E9E9E', 0.1), border: '1px solid rgba(0,0,0,0.12)' }}><Typography sx={{ fontSize: 12, fontWeight: 700, color: 'text.secondary' }}>{statut}</Typography></Box>;
  };

  return (
    <Box sx={{ pb: 4 }}>
      {/* ── HERO ── */}
      <Box sx={{
        background: 'linear-gradient(135deg, #0B3D30 0%, #17A077 100%)',
        borderRadius: 3, p: { xs: 2.5, md: 3.5 }, mb: 3,
        boxShadow: '0 8px 32px rgba(11,61,48,0.28)',
        position: 'relative', overflow: 'hidden'
      }}>
        <Box sx={{ position: 'absolute', top: -50, right: -30, width: 200, height: 200, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={3}>
          <Box sx={{ zIndex: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" mb={0.5}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)' }}>
                <IconStethoscope size={22} color="#fff" />
              </Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>Mes consultations</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', ml: 0.5 }}>
              Gérez vos sessions de téléconsultation Keneya
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center" sx={{ zIndex: 1 }}>
            {[
              { value: counts.enCours,   label: 'En cours',  dot: '#6EDFC0' },
              { value: counts.planifies, label: 'Planifiées', dot: '#93C5FD' },
              { value: counts.terminees, label: 'Terminées',  dot: 'rgba(255,255,255,0.5)' },
              { value: counts.total,     label: 'Total',      dot: '#fff' },
            ].map((s) => (
              <Box key={s.label} sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', textAlign: 'center', minWidth: 72 }}>
                <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{s.value}</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center" mt={0.4}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: s.dot }} />
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600, fontSize: 11 }}>{s.label}</Typography>
                </Stack>
              </Box>
            ))}
          </Stack>
        </Stack>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={(_, v) => setTabValue(v)} TabIndicatorProps={{ sx: { bgcolor: '#17A077' } }}>
          <Tab label="TOUTES" value="TOUTES" sx={{ fontWeight: 600 }} />
          <Tab label="EN COURS" value="EN_COURS" sx={{ fontWeight: 600 }} />
          <Tab label="PLANIFIÉES" value="PLANIFIEE" sx={{ fontWeight: 600 }} />
          <Tab label="TERMINÉES" value="TERMINEE" sx={{ fontWeight: 600 }} />
        </Tabs>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : filtered.length === 0 ? (
        <Alert severity="info">Aucune téléconsultation pour ce filtre.</Alert>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }, gap: 3 }}>
          {filtered.map((c) => (
            <Box key={c.id}>
              <MainCard
                contentSX={{ p: 2.5 }}
                sx={{
                  border: c.statut === 'EN_COURS' ? '2px solid #17A077' : 'none',
                  boxShadow: c.statut === 'EN_COURS' ? '0 8px 24px rgba(23,160,119,0.22)' : undefined
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" mb={2}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      {c.patient}
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5, color: 'text.secondary' }}>
                      <IconCalendarEvent size={16} />
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>
                        {formatDateHeure(c.date, c.heure)}
                      </Typography>
                    </Stack>
                  </Box>
                  {getStatutBadge(c.statut)}
                </Stack>

                <Box sx={{ mb: 2.5, p: 1.5, bgcolor: 'background.default', borderRadius: 2 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                    Téléconsultation
                  </Typography>
                  {c.duree != null && (
                    <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.5, color: 'text.secondary' }}>
                      Durée : {c.duree} min
                    </Typography>
                  )}
                </Box>

                {['PLANIFIEE', 'EN_ATTENTE'].includes(c.statut) && (
                  <Button
                    fullWidth
                    variant="contained"
                    color="success"
                    startIcon={<IconVideo size={18} />}
                    disabled={saving}
                    onClick={() => handleDemarrer(c)}
                    sx={{ borderRadius: 2, fontWeight: 700 }}
                  >
                    Démarrer la session
                  </Button>
                )}
                {c.statut === 'EN_COURS' && (
                  <Stack spacing={1}>
                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => navigate(`/teleconsultation/${c.id}`)}
                    >
                      Ouvrir la salle
                    </Button>
                    <Button
                      fullWidth
                      variant="contained"
                      color="error"
                      startIcon={<IconPlayerStop size={18} />}
                      disabled={saving}
                      onClick={() => handleTerminer(c)}
                      sx={{ borderRadius: 2, fontWeight: 700 }}
                    >
                      Terminer la session
                    </Button>
                  </Stack>
                )}
                {c.statut === 'TERMINEE' && (
                  <Stack spacing={1}>
                    <Button
                      fullWidth
                      variant="outlined"
                      color="primary"
                      startIcon={<IconFileDescription size={18} />}
                      onClick={() => handleVoir(c)}
                      sx={{ borderRadius: 2, fontWeight: 700 }}
                    >
                      Voir compte-rendu
                    </Button>
                    {c.video_url && (
                      <Button
                        fullWidth
                        variant="contained"
                        color="secondary"
                        startIcon={videoLoading && videoTcId === c.id
                          ? <CircularProgress size={16} sx={{ color: '#fff' }} />
                          : <IconPlayerPlay size={18} />}
                        disabled={videoLoading && videoTcId === c.id}
                        onClick={async () => {
                          setVideoTcId(c.id);
                          setVideoLoading(true);
                          setVideoUrl(null);
                          setOpenVideo(true);
                          try {
                            const res = await getVideoTeleconsultation(c.id);
                            const url = URL.createObjectURL(res.data);
                            setVideoUrl(url);
                          } catch {
                            setVideoUrl('error');
                          } finally {
                            setVideoLoading(false);
                          }
                        }}
                        sx={{ borderRadius: 2, fontWeight: 700 }}
                      >
                        {videoLoading && videoTcId === c.id ? 'Chargement…' : 'Voir l\'enregistrement vidéo'}
                      </Button>
                    )}
                  </Stack>
                )}
              </MainCard>
            </Box>
          ))}
        </Box>
      )}

      {/* ── Dialogue lecteur vidéo ── */}
      <Dialog open={openVideo} onClose={() => setOpenVideo(false)} maxWidth="md" fullWidth
        PaperProps={{ sx: { bgcolor: '#000', borderRadius: 3 } }}>
        <DialogTitle sx={{ color: '#fff', fontWeight: 700, pb: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconPlayerPlay size={20} color="#fff" />
            <Typography variant="subtitle1" fontWeight={700} color="#fff">
              Enregistrement de la consultation
            </Typography>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ p: 0, minHeight: 200 }}>
          {videoLoading && (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, gap: 2 }}>
              <CircularProgress sx={{ color: '#fff' }} />
              <Typography variant="body2" color="rgba(255,255,255,0.7)">Chargement de la vidéo…</Typography>
            </Box>
          )}
          {!videoLoading && videoUrl === 'error' && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
              <Typography color="error.light">Impossible de charger la vidéo.</Typography>
            </Box>
          )}
          {!videoLoading && videoUrl && videoUrl !== 'error' && (
            <Box
              component="video"
              src={videoUrl}
              controls
              autoPlay
              sx={{ width: '100%', display: 'block', maxHeight: '70vh', bgcolor: '#000' }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ bgcolor: '#111', p: 2 }}>
          <Button onClick={() => { setOpenVideo(false); setVideoUrl(null); }} sx={{ color: '#fff' }}>
            Fermer
          </Button>
          {videoUrl && videoUrl !== 'error' && (
            <Button
              component="a"
              href={videoUrl}
              download={`consultation-${videoTcId}.webm`}
              variant="outlined"
              sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.4)' }}
            >
              Télécharger
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Dialog open={openCr} onClose={() => !saving && setOpenCr(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Compte-rendu de consultation</DialogTitle>
        <DialogContent dividers>
          {!isReadOnly && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Décrivez le diagnostic et les recommandations suite à la téléconsultation.
            </Typography>
          )}
          <TextField
            label={isReadOnly ? 'Compte-rendu rédigé' : 'Compte-rendu de consultation *'}
            multiline
            rows={5}
            fullWidth
            value={compteRendu}
            onChange={(e) => setCompteRendu(e.target.value)}
            InputProps={{ readOnly: isReadOnly }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          {isReadOnly ? (
            <Button onClick={() => setOpenCr(false)} color="inherit">
              Fermer
            </Button>
          ) : (
            <>
              <Button onClick={() => setOpenCr(false)} disabled={saving}>
                Annuler
              </Button>
              <Button onClick={saveCompteRendu} variant="contained" color="primary" disabled={!compteRendu.trim() || saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer et fermer'}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
