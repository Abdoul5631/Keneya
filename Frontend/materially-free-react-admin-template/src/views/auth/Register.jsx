import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBuildingHospital,
  IconCalendar,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconFileCheck,
  IconLock,
  IconMail,
  IconMapPin,
  IconPhone,
  IconUser
} from '@tabler/icons-react';
import { register as registerAPI } from 'api/auth';
import CommonAuthLayout from './CommonAuthLayout';

const SEXES = [
  { value: 'M', label: 'Masculin' },
  { value: 'F', label: 'Feminin' },
  { value: 'A', label: 'Autre' }
];

const ACCOUNT_TYPES = [
  {
    value: 'PATIENT',
    title: 'Patient',
    description: 'Prenez des rendez-vous et suivez votre dossier médical.',
    icon: IconUser
  },
  {
    value: 'CENTRE',
    title: 'Centre de santé',
    description: 'Enregistrez votre centre et gérez vos consultations.',
    icon: IconBuildingHospital
  }
];

const initialForm = {
  type_compte: 'PATIENT',
  nom: '',
  prenom: '',
  email: '',
  telephone: '',
  password: '',
  password_confirm: '',
  date_naissance: '',
  sexe: 'M',
  ville: '',
  secteur: '',
  centre_nom: '',
  centre_telephone: '',
  centre_email: '',
  centre_adresse: '',
  document_validite: null
};

function buildPayload(form) {
  if (form.type_compte === 'CENTRE') {
    const payload = new FormData();
    payload.append('role', 'RESPONSABLE');
    payload.append('nom', form.nom.trim());
    payload.append('prenom', form.prenom.trim());
    payload.append('email', form.centre_email);
    payload.append('telephone', form.centre_telephone);
    payload.append('password', form.password);
    payload.append('password_confirm', form.password_confirm);
    payload.append('centre_nom', form.centre_nom);
    payload.append('centre_telephone', form.centre_telephone);
    payload.append('centre_email', form.centre_email);
    payload.append('centre_localisation', form.centre_adresse);
    if (form.document_validite) payload.append('document_validite', form.document_validite);
    return payload;
  }

  return {
    nom: form.nom,
    prenom: form.prenom,
    email: form.email,
    telephone: form.telephone,
    role: 'PATIENT',
    password: form.password,
    password_confirm: form.password_confirm,
    date_naissance: form.date_naissance,
    sexe: form.sexe,
    ville: form.ville,
    secteur: form.secteur
  };
}

function formatApiErrors(errors) {
  if (!errors || typeof errors !== 'object') return '';
  return Object.entries(errors)
    .map(([field, messages]) => {
      const text = Array.isArray(messages) ? messages.join(' ') : String(messages);
      return `${field}: ${text}`;
    })
    .join(' ');
}

function MiniStepper({ activeStep }) {
  const theme = useTheme();
  const pm = '#17A077';
  const LABELS = ['Type de compte', 'Informations'];
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', mb: 3.5 }}>
      {LABELS.map((label, i) => {
        const done = i < activeStep;
        const active = i === activeStep;
        return (
          <Box key={i} sx={{ display: 'flex', alignItems: 'center', flex: i < LABELS.length - 1 ? 1 : 0 }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Box sx={{
                width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                bgcolor: done || active ? pm : alpha(theme.palette.grey[400], 0.15),
                border: `2px solid ${done || active ? pm : theme.palette.grey[300]}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                {done
                  ? <IconCheck size={14} color="#fff" />
                  : <Typography variant="caption" fontWeight={700} sx={{ color: active ? '#fff' : theme.palette.text.disabled, lineHeight: 1 }}>{i + 1}</Typography>
                }
              </Box>
              <Typography variant="caption" fontWeight={active ? 700 : 500}
                sx={{ color: active ? pm : done ? pm : 'text.secondary', whiteSpace: 'nowrap' }}>
                {label}
              </Typography>
            </Stack>
            {i < LABELS.length - 1 && (
              <Box sx={{ flex: 1, height: 2, bgcolor: done ? pm : theme.palette.grey[200], mx: 2 }} />
            )}
          </Box>
        );
      })}
    </Box>
  );
}

export default function Register() {
  const navigate = useNavigate();
  const theme = useTheme();
  const pm = '#17A077';

  // Green focus styling for all TextFields
  const GF = {
    '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#17A077' },
    '& .MuiInputLabel-root.Mui-focused': { color: '#17A077' }
  };

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState(initialForm);

  const set = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));
  const setFile = (event) => setForm((prev) => ({ ...prev, document_validite: event.target.files?.[0] || null }));

  const validatePassword = () => {
    if (!form.password || !form.password_confirm) {
      setErreur('Veuillez saisir et confirmer le mot de passe.');
      return false;
    }
    if (form.password !== form.password_confirm) {
      setErreur('Les mots de passe ne correspondent pas.');
      return false;
    }
    if (form.password.length < 8) {
      setErreur('Le mot de passe doit contenir au moins 8 caracteres.');
      return false;
    }
    return true;
  };

  const validateAccount = () => {
    if (form.type_compte === 'CENTRE') {
      if (
        !form.nom?.trim() ||
        !form.prenom?.trim() ||
        !form.centre_nom?.trim() ||
        !form.centre_telephone ||
        !form.centre_email ||
        !form.centre_adresse?.trim() ||
        !form.document_validite
      ) {
        setErreur(
          'Veuillez renseigner le nom et le prénom du responsable, les informations du centre et joindre le document de validité.'
        );
        return false;
      }
      return validatePassword();
    }

    if (!form.nom || !form.prenom || !form.email || !form.date_naissance) {
      setErreur('Veuillez remplir tous les champs obligatoires du patient.');
      return false;
    }
    return validatePassword();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validateAccount()) return;

    setLoading(true);
    setErreur('');
    try {
      await registerAPI(buildPayload(form));
      navigate('/login');
    } catch (err) {
      if (err.code === 'ERR_NETWORK') {
        setErreur("Impossible de contacter l'API. Verifiez que le serveur Django est lance sur http://127.0.0.1:8000 et que l'erreur serveur est corrigee.");
      } else {
        const errors = err.response?.data;
        setErreur(formatApiErrors(errors) || "Erreur lors de l'inscription.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <CommonAuthLayout
      title="Inscription"
      subHeading={form.type_compte === 'CENTRE' ? 'Créer un compte centre de santé' : 'Créer votre compte patient'}
      footerLink={{ title: 'Déjà inscrit ? Se connecter', link: '/login' }}
    >
      <MiniStepper activeStep={step} />

      {erreur && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErreur('')}>
          {erreur}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit}>
        {/* ── Step 0: Type de compte ── */}
        {step === 0 && (
          <Stack spacing={2}>
            {ACCOUNT_TYPES.map((type) => {
              const Icon = type.icon;
              const selected = form.type_compte === type.value;
              return (
                <Box
                  key={type.value}
                  role="button"
                  tabIndex={0}
                  onClick={() => setForm((prev) => ({ ...prev, type_compte: type.value }))}
                  onKeyDown={(e) => e.key === 'Enter' && setForm((prev) => ({ ...prev, type_compte: type.value }))}
                  sx={{
                    p: 2.5,
                    cursor: 'pointer',
                    borderRadius: 2,
                    border: `2px solid ${selected ? pm : theme.palette.divider}`,
                    bgcolor: selected ? alpha(pm, 0.05) : 'background.paper',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      borderColor: pm,
                      bgcolor: alpha(pm, 0.04)
                    }
                  }}
                >
                  <Box sx={{
                    width: 48, height: 48, borderRadius: 2, flexShrink: 0,
                    bgcolor: selected ? pm : alpha(theme.palette.grey[500], 0.12),
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    <Icon size={24} color={selected ? '#fff' : theme.palette.text.secondary} />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="subtitle1" fontWeight={700}>{type.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{type.description}</Typography>
                  </Box>
                  {selected && (
                    <Box sx={{
                      width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                      bgcolor: pm,
                      display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      <IconCheck size={13} color="#fff" />
                    </Box>
                  )}
                </Box>
              );
            })}

            <Button
              fullWidth
              variant="contained"
              size="large"
              endIcon={<IconArrowRight size={18} />}
              onClick={() => setStep(1)}
              sx={{ mt: 1, bgcolor: '#17A077', '&:hover': { bgcolor: '#0f8566' }, fontWeight: 800, borderRadius: 2.5, py: 1.3 }}
            >
              Continuer
            </Button>
          </Stack>
        )}

        {/* ── Step 1: Infos PATIENT ── */}
        {step === 1 && form.type_compte === 'PATIENT' && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField
              fullWidth label="Nom *" sx={GF}
              value={form.nom} onChange={set('nom')}
              InputProps={{ startAdornment: <InputAdornment position="start"><IconUser size={16} /></InputAdornment> }}
            />
            <TextField fullWidth label="Prénom *" sx={GF} value={form.prenom} onChange={set('prenom')} />
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Email *" type="email" sx={GF}
                value={form.email} onChange={set('email')}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconMail size={16} /></InputAdornment> }}
              />
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Téléphone" sx={GF}
                value={form.telephone} onChange={set('telephone')}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconPhone size={16} /></InputAdornment> }}
              />
            </Box>
            <TextField
              fullWidth label="Date de naissance *" type="date" sx={GF}
              value={form.date_naissance} onChange={set('date_naissance')}
              InputLabelProps={{ shrink: true }}
              InputProps={{ startAdornment: <InputAdornment position="start"><IconCalendar size={16} /></InputAdornment> }}
            />
            <TextField fullWidth select label="Sexe *" sx={GF} value={form.sexe} onChange={set('sexe')}>
              {SEXES.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
            </TextField>
            <TextField
              fullWidth label="Ville" sx={GF}
              value={form.ville} onChange={set('ville')}
              InputProps={{ startAdornment: <InputAdornment position="start"><IconMapPin size={16} /></InputAdornment> }}
            />
            <TextField fullWidth label="Secteur / Quartier" sx={GF} value={form.secteur} onChange={set('secteur')} />
            <Box sx={{ gridColumn: '1 / -1' }}>
              <Divider sx={{ my: 0.5 }}>
                <Typography variant="caption" color="text.secondary">Sécurité</Typography>
              </Divider>
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Mot de passe *" sx={GF}
                type={showPass ? 'text' : 'password'}
                value={form.password} onChange={set('password')}
                InputProps={{
                  startAdornment: <InputAdornment position="start"><IconLock size={16} /></InputAdornment>,
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPass(!showPass)} size="small">
                        {showPass ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                      </IconButton>
                    </InputAdornment>
                  )
                }}
              />
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Confirmer le mot de passe *" type="password" sx={GF}
                value={form.password_confirm} onChange={set('password_confirm')}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconLock size={16} /></InputAdornment> }}
              />
            </Box>
          </Box>
        )}

        {/* ── Step 1: Infos CENTRE ── */}
        {step === 1 && form.type_compte === 'CENTRE' && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <Typography variant="subtitle2" color="primary" fontWeight={800}>
                Responsable du centre
              </Typography>
            </Box>
            <TextField
              fullWidth label="Nom du responsable *" sx={GF}
              value={form.nom} onChange={set('nom')}
              InputProps={{ startAdornment: <InputAdornment position="start"><IconUser size={16} /></InputAdornment> }}
            />
            <TextField
              fullWidth label="Prénom du responsable *" sx={GF}
              value={form.prenom} onChange={set('prenom')}
              InputProps={{ startAdornment: <InputAdornment position="start"><IconUser size={16} /></InputAdornment> }}
            />
            <Box sx={{ gridColumn: '1 / -1' }}>
              <Divider sx={{ mt: 0.5 }} />
              <Typography variant="subtitle2" color="primary" fontWeight={800} sx={{ mt: 1.5 }}>
                Centre de santé
              </Typography>
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Nom du centre *" sx={GF}
                value={form.centre_nom} onChange={set('centre_nom')}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconBuildingHospital size={16} /></InputAdornment> }}
              />
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Numéro du responsable *" sx={GF}
                value={form.centre_telephone} onChange={set('centre_telephone')}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconPhone size={16} /></InputAdornment> }}
              />
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Adresse mail *" type="email" sx={GF}
                value={form.centre_email} onChange={set('centre_email')}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconMail size={16} /></InputAdornment> }}
              />
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Adresse du centre *" sx={GF}
                value={form.centre_adresse} onChange={set('centre_adresse')}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconMapPin size={16} /></InputAdornment> }}
              />
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <Button
                variant="outlined" component="label" fullWidth
                startIcon={<IconFileCheck size={18} />}
                sx={{ justifyContent: 'flex-start', py: 1.2 }}
              >
                {form.document_validite ? form.document_validite.name : 'Joindre un document de validité *'}
                <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={setFile} />
              </Button>
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <Divider sx={{ my: 0.5 }}>
                <Typography variant="caption" color="text.secondary">Sécurité</Typography>
              </Divider>
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Mot de passe *" sx={GF}
                type={showPass ? 'text' : 'password'}
                value={form.password} onChange={set('password')}
                InputProps={{
                  startAdornment: <InputAdornment position="start"><IconLock size={16} /></InputAdornment>,
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPass(!showPass)} size="small">
                        {showPass ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                      </IconButton>
                    </InputAdornment>
                  )
                }}
              />
            </Box>
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth label="Confirmer le mot de passe *" type="password" sx={GF}
                value={form.password_confirm} onChange={set('password_confirm')}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconLock size={16} /></InputAdornment> }}
              />
            </Box>
          </Box>
        )}

        {/* ── Navigation ── */}
        {step === 1 && (
          <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
            <Button
              fullWidth variant="outlined" size="large"
              startIcon={<IconArrowLeft size={18} />}
              onClick={() => setStep(0)}
            >
              Retour
            </Button>
            <Button type="submit" fullWidth variant="contained" size="large" disabled={loading}
              sx={{ bgcolor: '#17A077', '&:hover': { bgcolor: '#0f8566' }, fontWeight: 800, borderRadius: 2.5, py: 1.3 }}>
              {loading ? <CircularProgress size={22} color="inherit" /> : "S'inscrire"}
            </Button>
          </Stack>
        )}
      </Box>
    </CommonAuthLayout>
  );
}
