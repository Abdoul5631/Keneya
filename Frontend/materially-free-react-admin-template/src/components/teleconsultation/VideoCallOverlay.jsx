import { Alert, Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import { IconArrowsMinimize, IconExternalLink, IconPhoneOff } from '@tabler/icons-react';

// Paramètres Jitsi ajoutés à l'URL pour éviter les problèmes de lobby et de caméra
const JITSI_CONFIG = [
  'config.prejoinPageEnabled=false',       // pas d'écran "Demander à rejoindre"
  'config.disableLobby=true',              // désactiver le lobby modérateur
  'config.startWithVideoMuted=false',      // caméra activée par défaut
  'config.startWithAudioMuted=false',      // micro activé par défaut
  'config.disableDeepLinking=true',        // pas de popup "ouvrir dans l'app"
  'config.enableWelcomePage=false',        // pas de page d'accueil Jitsi
  'config.disableInviteFunctions=true',    // masquer le bouton inviter
  'config.toolbarButtons=["microphone","camera","hangup","chat","tileview","fullscreen"]',
].join('&');

function buildJitsiUrl(base, audioOnly) {
  // Supprimer un éventuel # déjà présent
  const clean = base.split('#')[0];
  const extra = audioOnly
    ? JITSI_CONFIG + '&config.startWithVideoMuted=true&config.startAudioOnly=true'
    : JITSI_CONFIG;
  return `${clean}#${extra}`;
}

export default function VideoCallOverlay({ open, lienSession, audioOnly, contactName, onClose }) {
  if (!open || !lienSession) return null;

  const iframeUrl = buildJitsiUrl(lienSession, audioOnly);

  const titre = audioOnly
    ? `Appel audio — ${contactName || 'Consultation'}`
    : `Appel vidéo — ${contactName || 'Consultation'}`;

  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        bgcolor: '#0b141a',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* Barre supérieure */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          py: 1.25,
          bgcolor: '#1976d2',
          color: '#fff',
          flexShrink: 0
        }}
      >
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>{titre}</Typography>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            Autorisez {audioOnly ? 'le microphone' : 'la caméra et le microphone'} quand le navigateur le demande
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
          {/* Bouton principal : ouvrir dans un onglet (meilleure compatibilité caméra) */}
          <Tooltip title="Meilleure option : ouvrir dans un nouvel onglet pour activer la caméra">
            <Button
              color="inherit"
              variant="outlined"
              size="small"
              startIcon={<IconExternalLink size={16} />}
              onClick={() => window.open(iframeUrl, '_blank')}
              sx={{ borderColor: 'rgba(255,255,255,0.5)', color: '#fff', fontSize: 12, mr: 1 }}
            >
              Nouvel onglet
            </Button>
          </Tooltip>

          <Tooltip title="Réduire">
            <IconButton color="inherit" onClick={onClose}>
              <IconArrowsMinimize size={22} />
            </IconButton>
          </Tooltip>

          <Tooltip title="Raccrocher">
            <IconButton
              onClick={onClose}
              sx={{ bgcolor: '#d32f2f', '&:hover': { bgcolor: '#b71c1c' }, color: '#fff', ml: 0.5 }}
            >
              <IconPhoneOff size={22} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Aide caméra bloquée */}
      <Alert severity="warning" sx={{ borderRadius: 0, py: 0.5, fontSize: 12 }}>
        Si la caméra ne s'active pas dans l'iframe : utilisez le bouton <strong>"Nouvel onglet"</strong> ci-dessus — la caméra fonctionnera pleinement.
      </Alert>

      {/* Iframe Jitsi avec toutes les permissions nécessaires */}
      <Box
        component="iframe"
        src={iframeUrl}
        title={titre}
        sx={{ flex: 1, border: 0, width: '100%' }}
        allow="camera *; microphone *; fullscreen *; display-capture *; autoplay *; clipboard-write *"
      />
    </Box>
  );
}
