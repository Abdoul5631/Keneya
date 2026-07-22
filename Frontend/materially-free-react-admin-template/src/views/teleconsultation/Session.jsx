import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import {
  IconArrowLeft,
  IconDotsVertical,
  IconPhone,
  IconRefresh,
  IconVideo,
  IconWifi
} from '@tabler/icons-react';

import TeleconsultChat from 'components/teleconsultation/TeleconsultChat';
import PeerCall from 'components/teleconsultation/PeerCall';
import { useAuth } from 'context/AuthContext';
import {
  demarrerSession,
  detailTeleconsultation,
  terminerSession
} from 'api/teleconsultation';

const HEADER_COLOR = '#1976d2';

// Intervalle de rafraîchissement du statut (vérifier si le professionnel a rejoint)
const STATUS_POLL_MS = 5000;

function getJitsiBase(teleconsult, id) {
  return teleconsult?.lien_session || `https://framatalk.org/keneya-${id}`;
}

export default function Session() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, estProfessionnel } = useAuth();

  const [teleconsult, setTeleconsult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');        // erreur chargement (E2)
  const [accessDenied, setAccessDenied] = useState(false);  // erreur E1

  // callMode : null | 'video' | 'audio'
  const [callMode, setCallMode] = useState(null);

  const [menuAnchor, setMenuAnchor] = useState(null);
  const [openCr, setOpenCr] = useState(false);
  const [compteRendu, setCompteRendu] = useState('');

  // Référence pour le polling du statut (savoir si le pro a rejoint)
  const statusPollRef = useRef(null);

  // ── Chargement ───────────────────────────────────────────────────────────────

  const charger = async () => {
    setLoading(true);
    setError('');
    setAccessDenied(false);
    try {
      const response = await detailTeleconsultation(id);
      setTeleconsult(response.data);
    } catch (err) {
      const status = err.response?.status;
      // E1 — Accès non autorisé
      if (status === 403) {
        setAccessDenied(true);
        setError(
          err.response?.data?.erreur ||
          "Accès refusé. Vous n'êtes pas participant de cette consultation."
        );
      } else {
        // E2 — Problème de connexion ou autre erreur
        setError(
          err.response?.data?.erreur ||
          err.response?.data?.detail ||
          err.message ||
          'Impossible de charger la téléconsultation. Vérifiez votre connexion.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) charger();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Démarrage automatique si médecin arrive sur PLANIFIEE ────────────────────

  const demarrerSessionAuto = async () => {
    try {
      await demarrerSession(id);
      setTeleconsult((prev) => ({ ...prev, statut: 'EN_COURS' }));
    } catch {
      setTeleconsult((prev) => ({ ...prev, statut: 'EN_COURS' }));
    }
  };

  useEffect(() => {
    if (teleconsult?.statut === 'PLANIFIEE' && estProfessionnel) {
      demarrerSessionAuto();
    }
  }, [teleconsult?.statut, estProfessionnel]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Démarrage automatique de l'appel vidéo quand la session est EN_COURS ─────
  // Le professionnel et le patient rejoignent PeerJS automatiquement sans cliquer

  useEffect(() => {
    if (teleconsult?.statut === 'EN_COURS' && callMode === null) {
      setCallMode('video');
    }
  }, [teleconsult?.statut]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Polling statut : patient attend que le professionnel rejoigne ─────────────
  // Quand la session est PLANIFIEE, le patient voit "En attente du professionnel".
  // On rafraîchit le statut toutes les 5s jusqu'à EN_COURS.

  useEffect(() => {
    const sessionEnAttente = teleconsult?.statut === 'PLANIFIEE' || teleconsult?.statut === 'EN_ATTENTE';

    if (sessionEnAttente && !estProfessionnel) {
      statusPollRef.current = setInterval(async () => {
        try {
          const res = await detailTeleconsultation(id);
          const nouveauStatut = res.data?.statut;
          if (nouveauStatut !== teleconsult?.statut) {
            setTeleconsult(res.data);
          }
        } catch {
          // Ignorer les erreurs silencieuses du polling
        }
      }, STATUS_POLL_MS);
    }

    return () => {
      if (statusPollRef.current) {
        clearInterval(statusPollRef.current);
        statusPollRef.current = null;
      }
    };
  }, [teleconsult?.statut, estProfessionnel, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Données dérivées ──────────────────────────────────────────────────────────

  const contactName = useMemo(() => {
    if (!teleconsult) return '';
    if (estProfessionnel) return teleconsult.patient_nom || 'Patient';
    return teleconsult.professionnel_nom || 'Professionnel';
  }, [teleconsult, estProfessionnel]);

  const contactInitial = (contactName || '?').charAt(0).toUpperCase();

  const peutTerminer = estProfessionnel && teleconsult?.statut === 'EN_COURS';
  const sessionTerminee = teleconsult?.statut === 'TERMINEE' || teleconsult?.statut === 'ANNULEE';
  const enAttentePro = !estProfessionnel && (teleconsult?.statut === 'PLANIFIEE' || teleconsult?.statut === 'EN_ATTENTE');

  const jitsiBase = useMemo(() => getJitsiBase(teleconsult, id), [teleconsult, id]);

  const statutLabel = () => {
    switch (teleconsult?.statut) {
      case 'EN_COURS':   return 'consultation en cours';
      case 'PLANIFIEE':  return estProfessionnel ? 'session planifiée' : 'en attente du professionnel…';
      case 'EN_ATTENTE': return 'en attente de confirmation';
      case 'TERMINEE':   return 'consultation terminée';
      case 'ANNULEE':    return 'session annulée';
      default:           return teleconsult?.statut || '';
    }
  };

  const handleTerminer = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await terminerSession(id, { compte_rendu: compteRendu || undefined });
      setTeleconsult(res.data.teleconsultation || res.data);
      setOpenCr(false);
      setCallMode(null);
    } catch (err) {
      setError(err.response?.data?.erreur || 'Impossible de terminer.');
    } finally {
      setSaving(false);
    }
  };

  // ── États de chargement / erreur ──────────────────────────────────────────────

  if (loading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '70vh', gap: 2 }}>
        <CircularProgress sx={{ color: HEADER_COLOR }} />
        <Typography color="text.secondary" variant="body2">Connexion à la téléconsultation…</Typography>
      </Box>
    );
  }

  // E1 — Accès refusé (acteur non associé au RDV)
  if (accessDenied) {
    return (
      <Box sx={{ p: 3, maxWidth: 480, mx: 'auto', mt: 6, textAlign: 'center' }}>
        <Alert severity="error" sx={{ mb: 3 }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>Accès refusé</Typography>
          {error}
        </Alert>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Vous n'êtes pas associé à cette consultation. Seuls le patient et le professionnel du rendez-vous peuvent y accéder.
        </Typography>
        <Button variant="outlined" startIcon={<IconArrowLeft size={18} />} onClick={() => navigate(-1)}>
          Retour
        </Button>
      </Box>
    );
  }

  // E2 — Erreur de connexion (avec bouton Reconnecter)
  if (error && !teleconsult) {
    return (
      <Box sx={{ p: 3, maxWidth: 480, mx: 'auto', mt: 6, textAlign: 'center' }}>
        <Box sx={{ mb: 3 }}>
          <IconWifi size={48} color="#f44336" />
        </Box>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 1 }}>Problème de connexion</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {error}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
          <Button variant="contained" startIcon={<IconRefresh size={18} />} onClick={charger}>
            Reconnecter
          </Button>
          <Button variant="outlined" startIcon={<IconArrowLeft size={18} />} onClick={() => navigate(-1)}>
            Retour
          </Button>
        </Box>
      </Box>
    );
  }

  if (!teleconsult) return null;

  // ── Interface principale ──────────────────────────────────────────────────────

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: { xs: 'calc(100vh - 64px)', md: 'calc(100vh - 80px)' },
        mx: { xs: -2, sm: -3 },
        mb: { xs: -2, sm: -3 },
        bgcolor: '#f8f9fa',
        overflow: 'hidden'
      }}
    >
      {/* ── En-tête ─────────────────────────────────────────────────────────── */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: { xs: 0.5, sm: 1 },
          py: 0.75,
          bgcolor: HEADER_COLOR,
          color: '#fff',
          flexShrink: 0,
          boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
        }}
      >
        <IconButton color="inherit" onClick={() => navigate(-1)} size="small">
          <IconArrowLeft size={22} />
        </IconButton>

        <Avatar sx={{ width: 40, height: 40, bgcolor: '#42a5f5', fontSize: 18, fontWeight: 700 }}>
          {contactInitial}
        </Avatar>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" fontWeight={600} noWrap>
            {contactName}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.85 }} noWrap>
            {statutLabel()}
          </Typography>
        </Box>

        {/* Appel vidéo */}
        <Tooltip title="Appel vidéo">
          <span>
            <IconButton color="inherit" disabled={sessionTerminee} onClick={() => setCallMode('video')}>
              <IconVideo size={22} />
            </IconButton>
          </span>
        </Tooltip>

        {/* Appel audio */}
        <Tooltip title="Appel audio">
          <span>
            <IconButton color="inherit" disabled={sessionTerminee} onClick={() => setCallMode('audio')}>
              <IconPhone size={20} />
            </IconButton>
          </span>
        </Tooltip>

        {/* Menu médecin */}
        {estProfessionnel && (
          <>
            <IconButton color="inherit" onClick={(e) => setMenuAnchor(e.currentTarget)}>
              <IconDotsVertical size={20} />
            </IconButton>
            <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
              {peutTerminer && (
                <MenuItem onClick={() => { setMenuAnchor(null); setCompteRendu(teleconsult.compte_rendu || ''); setOpenCr(true); }}>
                  Terminer et compte-rendu
                </MenuItem>
              )}
            </Menu>
          </>
        )}
      </Box>

      {/* ── Bannière E2 : erreur non bloquante (ex : polling raté) ──────────── */}
      {error && teleconsult && (
        <Alert
          severity="warning"
          onClose={() => setError('')}
          action={
            <Button color="inherit" size="small" startIcon={<IconRefresh size={16} />} onClick={charger}>
              Reconnecter
            </Button>
          }
          sx={{ borderRadius: 0 }}
        >
          {error}
        </Alert>
      )}

      {/* ── Étape 4 : bannière patient "en attente du professionnel" ────────── */}
      {enAttentePro && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            px: 2,
            py: 1.25,
            bgcolor: '#fff8e1',
            borderBottom: '1px solid #ffe082',
            flexShrink: 0
          }}
        >
          <CircularProgress size={18} sx={{ color: '#f59e0b', flexShrink: 0 }} />
          <Box>
            <Typography variant="body2" fontWeight={700} color="#b45309">
              En attente du professionnel de santé
            </Typography>
            <Typography variant="caption" color="#b45309" sx={{ opacity: 0.85 }}>
              Vous pouvez déjà envoyer un message. Le professionnel sera notifié dès son arrivée.
            </Typography>
          </Box>
        </Box>
      )}

      {/* ── Bannière session terminée ─────────────────────────────────────────── */}
      {sessionTerminee && (
        <Box sx={{ px: 2, py: 1, bgcolor: '#f3f4f6', borderBottom: '1px solid #e5e7eb', flexShrink: 0 }}>
          <Typography variant="body2" color="text.secondary" align="center">
            {teleconsult.statut === 'ANNULEE'
              ? '⚠️ Cette consultation a été annulée.'
              : `✅ Consultation terminée${teleconsult.duree_minutes ? ` · Durée : ${teleconsult.duree_minutes} min` : ''}`}
          </Typography>
        </Box>
      )}

      {/* ── Chat texte + clips audio/vidéo ──────────────────────────────────── */}
      <TeleconsultChat
        teleconsultId={teleconsult.id}
        statut={teleconsult.statut}
        onVideoCall={() => setCallMode('video')}
        onAudioCall={() => setCallMode('audio')}
      />

      {/* ── Appel vidéo P2P via PeerJS (WebRTC direct, fonctionne sur même WiFi) ── */}
      {callMode !== null && (
        <PeerCall
          teleconsultId={teleconsult.id}
          audioOnly={callMode === 'audio'}
          contactName={contactName}
          onClose={() => setCallMode(null)}
        />
      )}

      {/* ── Dialog "Terminer la consultation" (médecin uniquement) ──────────── */}
      <Dialog open={openCr} onClose={() => setOpenCr(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Terminer la consultation</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth multiline minRows={4}
            label="Compte-rendu (optionnel)"
            value={compteRendu}
            onChange={(e) => setCompteRendu(e.target.value)}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCr(false)}>Annuler</Button>
          <Button variant="contained" disabled={saving} onClick={handleTerminer} sx={{ bgcolor: HEADER_COLOR }}>
            Terminer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
