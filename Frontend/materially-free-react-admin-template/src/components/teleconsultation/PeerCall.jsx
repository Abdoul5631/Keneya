import { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, Tooltip, Typography, CircularProgress, Alert } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconMicrophone, IconMicrophoneOff,
  IconVideo, IconVideoOff,
  IconPhoneOff,
  IconPlayerRecord, IconPlayerStop,
  IconCloudUpload, IconCheck,
} from '@tabler/icons-react';
import { useAuth } from 'context/AuthContext';
import { uploadVideoTeleconsultation } from 'api/teleconsultation';

// Serveur PeerJS public gratuit — fonctionne sur PC et téléphone sans config locale
const PEER_CONFIG = {
  host:   '0.peerjs.com',
  port:   443,
  secure: true,
  path:   '/',
  key:    'peerjs',
};

function getPeerIds(tcId, isProf) {
  const base = `keneya-tc${tcId}`;
  return {
    myId:     isProf ? `${base}-pro` : `${base}-pat`,
    remoteId: isProf ? `${base}-pat` : `${base}-pro`,
  };
}

export default function PeerCall({ teleconsultId, contactName, audioOnly, onClose }) {
  const { estProfessionnel } = useAuth();

  const localRef   = useRef(null);
  const remoteRef  = useRef(null);
  const peerRef    = useRef(null);
  const callRef    = useRef(null);
  const streamRef  = useRef(null);

  // Recording refs
  const recorderRef   = useRef(null);
  const chunksRef     = useRef([]);
  const audioCtxRef   = useRef(null);
  const animFrameRef  = useRef(null);

  const [status,      setStatus]      = useState('init');
  const [muteMic,     setMuteMic]     = useState(false);
  const [muteVid,     setMuteVid]     = useState(!!audioOnly);
  const [errMsg,      setErrMsg]      = useState('');
  const [warnMsg,     setWarnMsg]     = useState('');
  const [hasVideo,    setHasVideo]    = useState(!audioOnly);
  const [swapped,     setSwapped]     = useState(false);

  // Recording state
  const [isRecording,   setIsRecording]   = useState(false);
  const [uploadState,   setUploadState]   = useState('idle'); // idle | uploading | done | error
  const [uploadProgress, setUploadProgress] = useState(0);

  const { myId, remoteId } = getPeerIds(teleconsultId, estProfessionnel);

  // ── Démarrage ──────────────────────────────────────────────────────────────
  useEffect(() => {
    let destroyed = false;

    const start = async () => {
      let stream;
      let videoOk = !audioOnly;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: !audioOnly, audio: true });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          videoOk = false;
          setHasVideo(false);
          setWarnMsg('Caméra indisponible — vous participez en audio uniquement.');
        } catch {
          setStatus('error');
          setErrMsg("Impossible d'accéder au microphone. Vérifiez les autorisations du navigateur (🔒 → Autoriser).");
          return;
        }
      }
      streamRef.current = stream;
      if (localRef.current && videoOk) localRef.current.srcObject = stream;

      const { Peer } = await import('peerjs');
      const tryConnect = (peerId) => {
        if (destroyed) return;
        const peer = new Peer(peerId, PEER_CONFIG);
        peerRef.current = peer;

        peer.on('error', (err) => {
          if (err.type === 'unavailable-id') {
            peer.destroy();
            tryConnect(`${peerId}-${Date.now()}`);
          } else if (err.type === 'peer-unavailable') {
            // L'autre participant n'est pas encore connecté — le retry toutes les 4s prend en charge
          } else {
            setStatus('error');
            setErrMsg(`Erreur réseau : ${err.type}. Vérifiez votre connexion internet.`);
          }
        });

        peer.on('open', () => {
          if (destroyed) return;

          if (estProfessionnel) {
            setStatus('waiting');
            let connected = false;
            const attemptCall = () => {
              if (destroyed || connected) return;
              const call = peer.call(remoteId, stream, { metadata: { audioOnly } });
              callRef.current = call;
              call.on('stream', (remoteStream) => {
                connected = true;
                onRemoteStream(remoteStream);
              });
              call.on('close', handleCallClose);
            };
            attemptCall();
            const retryInterval = setInterval(() => {
              if (destroyed || connected) { clearInterval(retryInterval); return; }
              callRef.current?.close();
              attemptCall();
            }, 4000);
          } else {
            setStatus('waiting');
            peer.on('call', (call) => {
              callRef.current = call;
              call.answer(stream);
              call.on('stream', onRemoteStream);
              call.on('close', handleCallClose);
            });
          }
        });
      };

      tryConnect(myId);
    };

    const onRemoteStream = (remoteStream) => {
      if (remoteRef.current) remoteRef.current.srcObject = remoteStream;
      setStatus('connected');
    };

    const handleCallClose = () => {
      if (!destroyed) setStatus('waiting');
    };

    start();

    return () => {
      destroyed = true;
      streamRef.current?.getTracks().forEach(t => t.stop());
      callRef.current?.close();
      peerRef.current?.destroy();
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
    };
  }, [teleconsultId, audioOnly, estProfessionnel]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Enregistrement ─────────────────────────────────────────────────────────

  const startRecording = () => {
    if (!streamRef.current) return;
    chunksRef.current = [];

    let recordStream;

    if (hasVideo && remoteRef.current?.srcObject) {
      // Combiner les deux vidéos sur un canvas
      const canvas = document.createElement('canvas');
      canvas.width  = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');

      const draw = () => {
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (remoteRef.current?.srcObject) {
          try { ctx.drawImage(remoteRef.current, 0, 0, canvas.width, canvas.height); } catch {}
        }
        if (localRef.current?.srcObject) {
          try { ctx.drawImage(localRef.current, canvas.width - 264, canvas.height - 198, 240, 180); } catch {}
        }
        animFrameRef.current = requestAnimationFrame(draw);
      };
      draw();

      const canvasStream = canvas.captureStream(25);

      // Mixer les pistes audio des deux participants
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const dest = audioCtx.createMediaStreamDestination();
      if (streamRef.current.getAudioTracks().length) {
        audioCtx.createMediaStreamSource(streamRef.current).connect(dest);
      }
      const remoteStream = remoteRef.current.srcObject;
      if (remoteStream?.getAudioTracks().length) {
        audioCtx.createMediaStreamSource(remoteStream).connect(dest);
      }

      recordStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);
    } else {
      // Audio uniquement : mixer les deux flux audio
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const dest = audioCtx.createMediaStreamDestination();
      if (streamRef.current.getAudioTracks().length) {
        audioCtx.createMediaStreamSource(streamRef.current).connect(dest);
      }
      const remoteStream = remoteRef.current?.srcObject;
      if (remoteStream?.getAudioTracks().length) {
        audioCtx.createMediaStreamSource(remoteStream).connect(dest);
      }
      recordStream = dest.stream;
    }

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : '';

    const recorder = new MediaRecorder(recordStream, mimeType ? { mimeType } : {});
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = async () => {
      if (animFrameRef.current) { cancelAnimationFrame(animFrameRef.current); animFrameRef.current = null; }
      if (audioCtxRef.current)  { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; }

      const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
      setUploadState('uploading');
      setUploadProgress(0);
      try {
        await uploadVideoTeleconsultation(teleconsultId, blob, setUploadProgress);
        setUploadState('done');
      } catch {
        setUploadState('error');
      }
    };

    recorder.start(1000);
    setIsRecording(true);
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setIsRecording(false);
  };

  // ── Contrôles ──────────────────────────────────────────────────────────────

  const toggleMic = () => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (track) { track.enabled = !track.enabled; setMuteMic(m => !m); }
  };

  const toggleVid = () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (track) { track.enabled = !track.enabled; setMuteVid(m => !m); }
  };

  const raccrocher = () => {
    if (isRecording) { recorderRef.current?.stop(); setIsRecording(false); }
    if (animFrameRef.current) { cancelAnimationFrame(animFrameRef.current); animFrameRef.current = null; }
    if (audioCtxRef.current)  { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; }
    streamRef.current?.getTracks().forEach(t => t.stop());
    callRef.current?.close();
    peerRef.current?.destroy();
    onClose?.();
  };

  // ── Statut ─────────────────────────────────────────────────────────────────

  const statusMsg = {
    init:      'Connexion en cours…',
    waiting:   estProfessionnel
      ? `Connexion à ${contactName}… (tentative toutes les 4s)`
      : `En attente de l'appel de ${contactName}…`,
    connected: `En communication avec ${contactName}`,
    error:     'Erreur de connexion',
  }[status];

  // ── Rendu ──────────────────────────────────────────────────────────────────

  return (
    <Box sx={{
      position: 'fixed', inset: 0, zIndex: 1400,
      bgcolor: '#1a1a2e', display: 'flex', flexDirection: 'column'
    }}>
      {/* Header */}
      <Box sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        px: 2, py: 1.25, bgcolor: '#1976d2', color: '#fff', flexShrink: 0
      }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>
            {audioOnly ? '📞 Appel audio' : '📹 Appel vidéo'} — {contactName}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>{statusMsg}</Typography>
        </Box>
        {/* Indicateur enregistrement en cours */}
        {isRecording && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8,
            bgcolor: 'rgba(211,47,47,0.25)', borderRadius: 2, px: 1.5, py: 0.5 }}>
            <Box sx={{
              width: 8, height: 8, borderRadius: '50%', bgcolor: '#ff5252',
              animation: 'blink 1.2s infinite',
              '@keyframes blink': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.2 } }
            }} />
            <Typography variant="caption" color="#ff8a80" fontWeight={700}>REC</Typography>
          </Box>
        )}
      </Box>

      {status === 'error' && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>{errMsg}</Alert>
      )}
      {warnMsg && status !== 'error' && (
        <Alert severity="warning" onClose={() => setWarnMsg('')} sx={{ borderRadius: 0 }}>
          {warnMsg}
        </Alert>
      )}

      {/* Bannière upload */}
      {uploadState === 'uploading' && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 2, py: 1.25, bgcolor: '#1565c0', flexShrink: 0 }}>
          <CircularProgress size={18} sx={{ color: '#fff' }} />
          <Typography variant="body2" color="#fff" fontWeight={600}>
            Sauvegarde de l'enregistrement… {uploadProgress}%
          </Typography>
        </Box>
      )}
      {uploadState === 'done' && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, bgcolor: '#1b5e20', flexShrink: 0 }}>
          <IconCheck size={18} color="#a5d6a7" />
          <Typography variant="body2" color="#a5d6a7" fontWeight={600}>
            Enregistrement sauvegardé sur la plateforme — accessible depuis vos consultations
          </Typography>
        </Box>
      )}
      {uploadState === 'error' && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, bgcolor: '#b71c1c', flexShrink: 0 }}>
          <Typography variant="body2" color="#fff" fontWeight={600}>
            Erreur lors de la sauvegarde. Relancez l'enregistrement.
          </Typography>
        </Box>
      )}

      {/* Zone vidéo */}
      <Box sx={{ flex: 1, position: 'relative', overflow: 'hidden' }}>

        {/* Vidéo distante */}
        <Box
          component="video"
          ref={remoteRef}
          autoPlay playsInline
          onClick={() => hasVideo && setSwapped(s => !s)}
          sx={swapped ? {
            position: 'absolute', bottom: 80, right: 16, zIndex: 2,
            width: 160, height: 120, borderRadius: '10px', objectFit: 'cover',
            border: '2px solid rgba(255,255,255,0.4)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
            cursor: hasVideo ? 'pointer' : 'default',
            transition: 'all 0.2s ease',
          } : {
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            objectFit: 'cover', display: 'block', zIndex: 1,
          }}
        />

        {/* Vidéo locale miniature */}
        {hasVideo && (
          <Box
            component="video"
            ref={localRef}
            autoPlay playsInline muted
            onClick={() => setSwapped(s => !s)}
            sx={!swapped ? {
              position: 'absolute', bottom: 80, right: 16, zIndex: 2,
              width: 160, height: 120, borderRadius: '10px', objectFit: 'cover',
              border: '2px solid rgba(255,255,255,0.4)',
              boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
              cursor: 'pointer', transition: 'all 0.2s ease',
              '&:hover': { transform: 'scale(1.06)', border: '2px solid #fff' },
            } : {
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              objectFit: 'cover', display: 'block', zIndex: 1,
            }}
          />
        )}

        {/* Overlay attente */}
        {status !== 'connected' && (
          <Box sx={{
            position: 'absolute', inset: 0, zIndex: 3,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 2,
            bgcolor: 'rgba(26,26,46,0.85)',
          }}>
            <CircularProgress sx={{ color: '#fff' }} />
            <Typography color="#fff" variant="body1">{statusMsg}</Typography>
            {status === 'waiting' && !estProfessionnel && (
              <Typography color="rgba(255,255,255,0.6)" variant="caption">
                L'appel démarrera automatiquement quand le professionnel lancera la consultation.
              </Typography>
            )}
          </Box>
        )}

        {/* Bouton swap */}
        {hasVideo && status === 'connected' && (
          <Tooltip title={swapped ? "Afficher l'autre en grand" : 'Me voir en grand'} placement="left">
            <Box onClick={() => setSwapped(s => !s)} sx={{
              position: 'absolute', bottom: 88, right: 182, zIndex: 3,
              bgcolor: 'rgba(0,0,0,0.55)', color: '#fff', borderRadius: '50%',
              width: 28, height: 28, display: 'flex', alignItems: 'center',
              justifyContent: 'center', cursor: 'pointer', fontSize: 14,
              '&:hover': { bgcolor: 'rgba(0,0,0,0.8)' },
            }}>
              ⇄
            </Box>
          </Tooltip>
        )}
      </Box>

      {/* Barre de contrôles */}
      <Box sx={{
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        gap: 2, py: 2, bgcolor: alpha('#000', 0.85), flexShrink: 0
      }}>
        {/* Micro */}
        <Tooltip title={muteMic ? 'Activer le micro' : 'Couper le micro'}>
          <IconButton onClick={toggleMic} sx={{
            bgcolor: muteMic ? '#555' : 'rgba(255,255,255,0.15)',
            color: '#fff', width: 52, height: 52,
            '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' }
          }}>
            {muteMic ? <IconMicrophoneOff size={24} /> : <IconMicrophone size={24} />}
          </IconButton>
        </Tooltip>

        {/* Caméra */}
        {hasVideo && (
          <Tooltip title={muteVid ? 'Activer la caméra' : 'Couper la caméra'}>
            <IconButton onClick={toggleVid} sx={{
              bgcolor: muteVid ? '#555' : 'rgba(255,255,255,0.15)',
              color: '#fff', width: 52, height: 52,
              '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' }
            }}>
              {muteVid ? <IconVideoOff size={24} /> : <IconVideo size={24} />}
            </IconButton>
          </Tooltip>
        )}

        {/* Enregistrement */}
        <Tooltip title={
          uploadState === 'uploading' ? 'Sauvegarde en cours…'
          : uploadState === 'done' ? 'Enregistrement sauvegardé'
          : isRecording ? "Arrêter l'enregistrement"
          : "Enregistrer la consultation"
        }>
          <span>
            <IconButton
              onClick={isRecording ? stopRecording : startRecording}
              disabled={status !== 'connected' || uploadState === 'uploading' || uploadState === 'done'}
              sx={{
                bgcolor: isRecording ? '#c62828'
                  : uploadState === 'done' ? '#2e7d32'
                  : 'rgba(255,255,255,0.15)',
                color: '#fff', width: 52, height: 52,
                '&:hover': { bgcolor: isRecording ? '#b71c1c' : 'rgba(255,255,255,0.25)' },
                '&:disabled': { bgcolor: uploadState === 'done' ? '#2e7d32' : 'rgba(255,255,255,0.05)', color: uploadState === 'done' ? '#fff' : 'rgba(255,255,255,0.3)' },
              }}
            >
              {uploadState === 'uploading' ? <CircularProgress size={20} sx={{ color: '#fff' }} />
                : uploadState === 'done' ? <IconCheck size={22} />
                : isRecording ? <IconPlayerStop size={22} />
                : <IconPlayerRecord size={22} />}
            </IconButton>
          </span>
        </Tooltip>

        {/* Raccrocher */}
        <Tooltip title="Raccrocher">
          <IconButton onClick={raccrocher} sx={{
            bgcolor: '#d32f2f', color: '#fff', width: 60, height: 60,
            '&:hover': { bgcolor: '#b71c1c' }
          }}>
            <IconPhoneOff size={28} />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}
