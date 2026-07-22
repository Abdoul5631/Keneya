import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, TextField, Alert,
  CircularProgress, InputAdornment, IconButton
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useAuth } from 'context/AuthContext';
import CommonAuthLayout from './CommonAuthLayout';

const fieldSx = {
  mb: 2.5,
  '& .MuiOutlinedInput-root': {
    borderRadius: '10px',
    fontSize: 14,
    bgcolor: '#F8FAFA',
    '& fieldset': { borderColor: '#D4E2DE', borderWidth: '1.5px' },
    '&:hover fieldset': { borderColor: '#17A077' },
    '&.Mui-focused fieldset': { borderColor: '#17A077', borderWidth: '2px' },
  },
  '& .MuiInputLabel-root': {
    fontSize: 13.5, color: '#8AABA0',
    '&.Mui-focused': { color: '#17A077' },
  },
  '& .MuiInputBase-input': {
    py: 1.6, fontSize: 14, fontWeight: 500,
  },
};

export default function Login() {
  const { login }  = useAuth();
  const navigate   = useNavigate();

  const [form, setForm]         = useState({ email: '', password: '' });
  const [erreur, setErreur]     = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErreur('');
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      switch (user.role) {
        case 'PATIENT':       navigate('/patient/dashboard');      break;
        case 'PROFESSIONNEL': navigate('/medecin/dashboard');      break;
        case 'ADMIN':         navigate('/admin/dashboard');        break;
        case 'RESPONSABLE':   navigate('/responsable/dashboard');  break;
        default:              navigate('/');
      }
    } catch (err) {
      if (!err.response) {
        setErreur('Serveur inaccessible. Assurez-vous que Django tourne sur le port 8000.');
      } else {
        const data = err.response.data;
        const msg =
          data?.erreur ||
          data?.detail ||
          data?.message ||
          data?.non_field_errors?.[0] ||
          (typeof data === 'string' ? data : null) ||
          (err.response.status === 500
            ? 'Erreur serveur (500). Vérifiez que MySQL tourne et que Django peut se connecter à la base.'
            : 'Email ou mot de passe incorrect.');
        setErreur(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <CommonAuthLayout
      title="Connexion"
      subHeading="Connectez-vous à votre espace Keneya."
      footerLink={{ title: 'Pas encore inscrit ? Créer un compte', link: '/register' }}
    >
      <Box component="form" onSubmit={handleSubmit}>
        {erreur && (
          <Alert
            severity="error"
            sx={{ mb: 2.5, borderRadius: '10px', fontSize: 13 }}
          >
            {erreur}
          </Alert>
        )}

        <TextField
          fullWidth label="Adresse e-mail" name="email" type="email"
          value={form.email} onChange={handleChange}
          required autoComplete="email"
          sx={fieldSx}
        />

        <TextField
          fullWidth label="Mot de passe" name="password"
          type={showPass ? 'text' : 'password'}
          value={form.password} onChange={handleChange}
          required autoComplete="current-password"
          sx={{ ...fieldSx, mb: 3 }}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  onClick={() => setShowPass(!showPass)}
                  edge="end" size="small"
                  sx={{ color: '#8AABA0', mr: .5 }}
                >
                  {showPass ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                </IconButton>
              </InputAdornment>
            )
          }}
        />

        <Button
          type="submit" fullWidth variant="contained"
          disabled={loading}
          sx={{
            bgcolor: '#17A077', fontWeight: 800, fontSize: 14.5,
            py: 1.55, borderRadius: '10px', letterSpacing: '.03em',
            boxShadow: '0 4px 14px rgba(23,160,119,.35)',
            '&:hover': { bgcolor: '#13C087', boxShadow: '0 6px 18px rgba(23,160,119,.4)' },
            '&.Mui-disabled': { bgcolor: 'rgba(23,160,119,.35)', color: 'rgba(255,255,255,.7)' }
          }}
        >
          {loading
            ? <CircularProgress size={22} thickness={4} sx={{ color: 'rgba(255,255,255,.8)' }} />
            : 'Se connecter'
          }
        </Button>
      </Box>
    </CommonAuthLayout>
  );
}
