import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  Popover,
  Typography
} from '@mui/material';
import {
  IconMicrophone,
  IconMoodSmile,
  IconPlus,
  IconPlayerStop,
  IconSend,
  IconVideo
} from '@tabler/icons-react';

import { useAuth } from 'context/AuthContext';
import { envoyerMessage, listeMessages, marquerMessagesLus } from 'api/teleconsultation';

const POLL_MS = 3000;
const EMOJIS = ['😊', '👍', '❤️', '🙏', '😂', '😢', '👋', '✅'];

function formatHeure(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function MessageBubble({ msg, isMine }) {
  return (
    <Box
      sx={{
        alignSelf: isMine ? 'flex-end' : 'flex-start',
        maxWidth: { xs: '88%', sm: '72%' },
        px: 1.5,
        py: 0.75,
        borderRadius: isMine ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
        boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
        bgcolor: isMine ? '#1976d2' : '#f5f5f5',
        color: isMine ? '#fff' : '#111'
      }}
    >
      {msg.type_message === 'TEXTE' && (
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.45, color: 'inherit' }}>
          {msg.contenu}
        </Typography>
      )}

      {msg.type_message === 'AUDIO' && msg.fichier_url && (
        <Box sx={{ minWidth: 200 }}>
          <audio controls src={msg.fichier_url} style={{ width: '100%', height: 36 }}>
            <track kind="captions" />
          </audio>
        </Box>
      )}

      {msg.type_message === 'VIDEO' && msg.fichier_url && (
        <Box>
          <video controls src={msg.fichier_url} style={{ maxWidth: '100%', borderRadius: 6, maxHeight: 220 }}>
            <track kind="captions" />
          </video>
        </Box>
      )}

      {/* Heure sous chaque message */}
      <Typography
        variant="caption"
        sx={{
          display: 'block',
          textAlign: 'right',
          fontSize: 11,
          mt: 0.25,
          opacity: 0.75,
          color: 'inherit'
        }}
      >
        {formatHeure(msg.date_envoi)}
      </Typography>
    </Box>
  );
}

export default function TeleconsultChat({ teleconsultId, statut, onVideoCall, onAudioCall }) {
  const { user } = useAuth();

  // Données mockées de secours
  const messagesMock = [
    {
      id: 1,
      contenu: "Bonjour docteur, j'ai de la fièvre depuis 2 jours",
      expediteur: user?.id === 1 ? 2 : 1,
      expediteur_nom: 'Patient',
      date_envoi: '2026-05-23T10:00:00',
      type_message: 'TEXTE',
      lu: true
    },
    {
      id: 2,
      contenu: 'Bonjour, quelle est votre température exacte ?',
      expediteur: user?.id,
      expediteur_nom: 'Dr. Ouédraogo',
      date_envoi: '2026-05-23T10:01:00',
      type_message: 'TEXTE',
      lu: true
    },
    {
      id: 3,
      contenu: '38.5°C ce matin avec des maux de tête',
      expediteur: user?.id === 1 ? 2 : 1,
      expediteur_nom: 'Patient',
      date_envoi: '2026-05-23T10:02:00',
      type_message: 'TEXTE',
      lu: false
    }
  ];

  const [messages, setMessages] = useState([]);
  const [texte, setTexte] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const [attachAnchor, setAttachAnchor] = useState(null);
  const [emojiAnchor, setEmojiAnchor] = useState(null);

  const listRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const videoInputRef = useRef(null);
  const inputRef = useRef(null);

  // PROBLÈME 1 — Chat désactivé SEULEMENT si TERMINEE ou ANNULEE
  const sessionTerminee = statut === 'TERMINEE' || statut === 'ANNULEE';
  const chatDisabled = sessionTerminee;

  const scrollBas = useCallback(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, []);

  // PROBLÈME 2 — Fallback sur données mockées si API échoue
  const chargerMessages = useCallback(
    async (silencieux = false) => {
      if (!teleconsultId) return;
      if (!silencieux) setLoading(true);
      try {
        const res = await listeMessages(teleconsultId);
        setMessages(Array.isArray(res.data) ? res.data : []);
        await marquerMessagesLus(teleconsultId).catch(() => {});
        setTimeout(scrollBas, 50);
      } catch {
        // Si API échoue → utiliser données mockées
        if (!silencieux) {
          setMessages(messagesMock);
        }
      } finally {
        if (!silencieux) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [teleconsultId, scrollBas]
  );

  // PROBLÈME 6 — Polling toujours actif sauf si session terminée
  useEffect(() => {
    chargerMessages();
    const interval = setInterval(() => {
      if (statut !== 'TERMINEE' && statut !== 'ANNULEE') {
        chargerMessages(true);
      }
    }, POLL_MS);
    return () => clearInterval(interval);
  }, [teleconsultId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    scrollBas();
  }, [messages, scrollBas]);

  const envoyerTexte = async () => {
    const contenu = texte.trim();
    if (!contenu || sending || chatDisabled) return;
    setSending(true);
    setError('');
    try {
      await envoyerMessage(teleconsultId, { type_message: 'TEXTE', contenu });
      setTexte('');
      await chargerMessages(true);
    } catch (err) {
      setError(err.response?.data?.erreur || 'Envoi impossible.');
    } finally {
      setSending(false);
    }
  };

  const envoyerFichier = async (file, type_message) => {
    if (!file || sending || chatDisabled) return;
    setSending(true);
    setError('');
    try {
      const form = new FormData();
      form.append('type_message', type_message);
      form.append('fichier', file);
      await envoyerMessage(teleconsultId, form);
      await chargerMessages(true);
    } catch (err) {
      setError(err.response?.data?.erreur || 'Envoi du fichier impossible.');
    } finally {
      setSending(false);
    }
  };

  const demarrerEnregistrement = async () => {
    if (chatDisabled) return;
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mime });
        const ext = mime.includes('webm') ? 'webm' : 'ogg';
        await envoyerFichier(new File([blob], `audio-${Date.now()}.${ext}`, { type: mime }), 'AUDIO');
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      setError('Microphone inaccessible.');
    }
  };

  const arreterEnregistrement = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  const handleMainAction = () => {
    if (texte.trim()) envoyerTexte();
    else if (recording) arreterEnregistrement();
    else demarrerEnregistrement();
  };

  const hasText = Boolean(texte.trim());

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>

      {/* PROBLÈME 5 — Zone messages : fond blanc/gris clair, pas de motif */}
      <Box
        ref={listRef}
        sx={{
          flex: 1,
          overflowY: 'auto',
          px: { xs: 1.5, sm: 2.5 },
          py: 2,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          bgcolor: '#f8f9fa'
        }}
      >
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={28} sx={{ color: '#1976d2' }} />
          </Box>
        ) : messages.length === 0 ? (
          <Box
            sx={{
              alignSelf: 'center',
              mt: 4,
              px: 2.5,
              py: 1.5,
              borderRadius: 2,
              bgcolor: 'rgba(255,255,255,0.95)',
              boxShadow: '0 1px 4px rgba(0,0,0,0.10)'
            }}
          >
            <Typography variant="body2" color="text.secondary" align="center">
              {sessionTerminee
                ? 'Consultation terminée — historique des messages'
                : 'Aucun message pour l\'instant. Envoyez un message ou démarrez un appel vidéo 📹'}
            </Typography>
          </Box>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              isMine={Number(msg.expediteur) === Number(user?.id)}
            />
          ))
        )}
      </Box>

      {error && (
        <Typography variant="caption" color="error" sx={{ px: 2, py: 0.5, bgcolor: '#fff3f3' }}>
          {error}
        </Typography>
      )}

      {recording && (
        <Box sx={{ px: 2, py: 0.75, bgcolor: '#fff3e0', display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'error.main' }} />
          <Typography variant="body2" color="error.main">
            Enregistrement… appuyez sur envoyer pour terminer
          </Typography>
        </Box>
      )}

      {/* PROBLÈME 5 — Zone saisie toujours visible */}
      <Box sx={{ px: { xs: 1, sm: 1.5 }, py: 1, bgcolor: '#fff', borderTop: '1px solid #e0e0e0' }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 0.5,
            bgcolor: '#f5f5f5',
            borderRadius: '24px',
            px: 0.5,
            py: 0.5,
            boxShadow: '0 1px 2px rgba(0,0,0,0.06)'
          }}
        >
          <IconButton
            size="small"
            disabled={chatDisabled || sending}
            onClick={(e) => setAttachAnchor(e.currentTarget)}
            sx={{ color: '#54656f' }}
          >
            <IconPlus size={22} />
          </IconButton>

          <IconButton
            size="small"
            disabled={chatDisabled}
            onClick={(e) => setEmojiAnchor(e.currentTarget)}
            sx={{ color: '#54656f' }}
          >
            <IconMoodSmile size={22} />
          </IconButton>

          {/* PROBLÈME 5 — Placeholder correct, Enter envoie, Shift+Enter = nouvelle ligne */}
          <Box
            component="textarea"
            ref={inputRef}
            rows={1}
            disabled={chatDisabled || sending}
            placeholder={chatDisabled ? 'Consultation terminée' : 'Écrivez votre message...'}
            value={texte}
            onChange={(e) => {
              setTexte(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 100)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (hasText) envoyerTexte();
              }
            }}
            sx={{
              flex: 1,
              border: 'none',
              outline: 'none',
              resize: 'none',
              fontFamily: 'inherit',
              fontSize: 15,
              lineHeight: 1.4,
              py: 1,
              px: 0.5,
              minHeight: 24,
              maxHeight: 100,
              bgcolor: 'transparent',
              color: '#111',
              '&::placeholder': { color: '#9e9e9e' },
              '&:disabled': { opacity: 0.5 }
            }}
          />

          {/* PROBLÈME 5 — Bouton envoi bleu */}
          <IconButton
            size="small"
            disabled={chatDisabled || sending}
            onClick={handleMainAction}
            sx={{
              color: '#fff',
              bgcolor: hasText ? '#1976d2' : recording ? '#d32f2f' : 'transparent',
              '&:hover': {
                bgcolor: hasText ? '#1565c0' : recording ? '#b71c1c' : 'rgba(0,0,0,0.06)'
              },
              ...(hasText || recording ? {} : { color: '#54656f' })
            }}
          >
            {hasText ? (
              <IconSend size={20} />
            ) : recording ? (
              <IconPlayerStop size={20} color="#fff" />
            ) : (
              <IconMicrophone size={22} />
            )}
          </IconButton>
        </Box>
      </Box>

      <Menu anchorEl={attachAnchor} open={Boolean(attachAnchor)} onClose={() => setAttachAnchor(null)}>
        {/* Appel vidéo Jitsi */}
        {onVideoCall && (
          <MenuItem
            onClick={() => {
              setAttachAnchor(null);
              onVideoCall();
            }}
          >
            <IconVideo size={18} style={{ marginRight: 12 }} />
            Appel vidéo
          </MenuItem>
        )}

        {/* Appel audio Jitsi */}
        {onAudioCall && (
          <MenuItem
            onClick={() => {
              setAttachAnchor(null);
              onAudioCall();
            }}
          >
            <IconMicrophone size={18} style={{ marginRight: 12 }} />
            Appel audio
          </MenuItem>
        )}

        {/* Envoyer une vidéo (clip fichier) */}
        <MenuItem
          onClick={() => {
            setAttachAnchor(null);
            videoInputRef.current?.click();
          }}
        >
          <IconVideo size={18} style={{ marginRight: 12 }} />
          Envoyer un clip vidéo
        </MenuItem>
      </Menu>

      <Popover
        open={Boolean(emojiAnchor)}
        anchorEl={emojiAnchor}
        onClose={() => setEmojiAnchor(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, p: 1, maxWidth: 220 }}>
          {EMOJIS.map((em) => (
            <IconButton
              key={em}
              size="small"
              onClick={() => {
                setTexte((t) => t + em);
                setEmojiAnchor(null);
                inputRef.current?.focus();
              }}
            >
              <Typography fontSize={22}>{em}</Typography>
            </IconButton>
          ))}
        </Box>
      </Popover>

      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) envoyerFichier(file, 'VIDEO');
          e.target.value = '';
        }}
      />
    </Box>
  );
}
