import { useState } from 'react';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { IconPhoneOff, IconExternalLink } from '@tabler/icons-react';
import { useAuth } from 'context/AuthContext';

/**
 * Construit l'URL Jitsi en ajoutant les paramètres de configuration
 * via le fragment (#) pour désactiver le lobby et la page de pré-rejoindre.
 *
 * On utilise directement le lien stocké en base (framatalk.org/keneya-xxx)
 * pour ne pas dépendre d'un domaine hardcodé ici.
 */
function buildJitsiUrl(lienSession, displayName, audioOnly) {
  if (!lienSession) return null;

  // Nettoyer l'URL de base (enlever tout fragment existant)
  const base = lienSession.split('#')[0];

  const fragment = [
    'config.prejoinPageEnabled=false',
    'config.disableDeepLinking=true',
    'config.disableInviteFunctions=true',
    'config.enableWelcomePage=false',
    'config.requireDisplayName=false',
    // Désactiver le lobby complètement
    'config.lobby.autoKnock=false',
    'config.disableLobbyModeButton=true',
    `config.startWithVideoMuted=${!!audioOnly}`,
    `config.startAudioOnly=${!!audioOnly}`,
    `userInfo.displayName=${encodeURIComponent(displayName)}`,
  ].join('&');

  return `${base}#${fragment}`;
}

export default function JitsiCall({ lienSession, audioOnly, contactName, onClose }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);

  const displayName = [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.email || 'Utilisateur';
  const jitsiUrl  = buildJitsiUrl(lienSession, displayName, !!audioOnly);
  const directUrl = lienSession?.split('#')[0] || '';

  if (!jitsiUrl) return null;

  return (
    <Box sx={{
      position: 'fixed', inset: 0, zIndex: 1400,
      display: 'flex', flexDirection: 'column', bgcolor: '#1a1a2e',
    }}>
      {/* ── En-tête ── */}
      <Box sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        px: 2, py: 1.25, bgcolor: '#1976d2', color: '#fff', flexShrink: 0,
      }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>
            {audioOnly ? '📞 Appel audio' : '📹 Appel vidéo'} — {contactName}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            {loading ? 'Connexion en cours…' : 'En communication · autorisez caméra/micro si demandé'}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          {/* Fallback : ouvrir Jitsi dans un onglet séparé (utile sur iOS) */}
          <Button
            component="a"
            href={directUrl}
            target="_blank"
            rel="noopener noreferrer"
            color="inherit"
            variant="text"
            size="small"
            startIcon={<IconExternalLink size={15} />}
            sx={{ fontSize: 12, opacity: 0.8 }}
          >
            Ouvrir
          </Button>
          <Button
            color="inherit"
            variant="outlined"
            size="small"
            startIcon={<IconPhoneOff size={18} />}
            onClick={onClose}
            sx={{ borderColor: 'rgba(255,255,255,0.5)', fontWeight: 700 }}
          >
            Raccrocher
          </Button>
        </Stack>
      </Box>

      {/* ── Overlay chargement ── */}
      {loading && (
        <Box sx={{
          position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          bgcolor: '#1a1a2e', gap: 2,
        }}>
          <CircularProgress sx={{ color: '#fff' }} />
          <Typography color="#fff" variant="body1" fontWeight={600}>Connexion à la salle vidéo…</Typography>
          <Typography color="rgba(255,255,255,0.55)" variant="caption" align="center" sx={{ maxWidth: 300 }}>
            Autorisez l'accès à la caméra et au microphone dans votre navigateur.
          </Typography>
        </Box>
      )}

      {/* ── Iframe Jitsi ──
          L'attribut allow est indispensable pour caméra/micro dans un iframe
          sur iOS Safari et les navigateurs modernes. ── */}
      <Box
        component="iframe"
        src={jitsiUrl}
        allow="camera; microphone; display-capture; fullscreen; autoplay; clipboard-write"
        allowFullScreen
        onLoad={() => setLoading(false)}
        sx={{ flex: 1, width: '100%', border: 'none', display: 'block' }}
      />
    </Box>
  );
}
