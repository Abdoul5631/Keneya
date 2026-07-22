import { useNavigate } from 'react-router-dom';
import { alpha, useTheme } from '@mui/material/styles';
import { AppBar, Avatar, Box, Divider, Stack, Toolbar, Typography } from '@mui/material';
import { IconLogout, IconUser } from '@tabler/icons-react';

import Logo from 'components/Logo';
import NavigationDrawer from './Navigation';
import SimpleBar from 'components/third-party/SimpleBar';
import { useAuth } from 'context/AuthContext';

const ROLE_LABELS = {
  PATIENT:       'Patient',
  PROFESSIONNEL: 'Professionnel de santé',
  RESPONSABLE:   'Responsable de centre',
  ADMIN:         'Administrateur',
};

const ROLE_COLORS = {
  PATIENT:       'primary',
  PROFESSIONNEL: 'success',
  RESPONSABLE:   'warning',
  ADMIN:         'error',
};

// ==============================|| DRAWER - CONTENT ||============================== //

export default function DrawerContent() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const contentHeight = `calc(100vh - 64px)`;
  const prenom   = user?.prenom || '';
  const nom      = user?.nom    || '';
  const initials = `${prenom[0] || ''}${nom[0] || ''}`.toUpperCase() || <IconUser size={16} />;
  const roleLabel = ROLE_LABELS[user?.role] || user?.role || '';
  const roleColor = ROLE_COLORS[user?.role] || 'primary';
  const avatarBg  = theme.palette[roleColor]?.main || theme.palette.primary.main;

  const handleLogout = () => {
    if (logout) logout();
    navigate('/login');
  };

  return (
    <>
      <AppBar sx={{ position: 'absolute', display: { xs: 'block', lg: 'none' } }}>
        <Toolbar sx={{ justifyContent: 'center' }}>
          <Logo variant="light" />
        </Toolbar>
      </AppBar>
      <Toolbar sx={{ zIndex: -1 }} />

      <SimpleBar sx={{ height: contentHeight }}>
        <Stack sx={{ minHeight: contentHeight, justifyContent: 'space-between' }}>

          {/* ── Navigation principale ── */}
          <Box sx={{ flex: 1 }}>
            <NavigationDrawer />
          </Box>

          {/* ── Profil utilisateur en bas ── */}
          <Box>
            <Divider sx={{ mx: 2, mb: 1.5, borderColor: alpha(theme.palette.divider, 0.6) }} />
            <Box
              sx={{
                mx: 1.5, mb: 2, p: 1.5, borderRadius: 2.5,
                bgcolor: alpha(avatarBg, 0.07),
                border: `1px solid ${alpha(avatarBg, 0.15)}`,
                cursor: 'pointer',
                '&:hover': { bgcolor: alpha(avatarBg, 0.12) },
                transition: 'all 0.2s ease',
              }}
              onClick={() => navigate('/profil')}
            >
              <Stack direction="row" alignItems="center" spacing={1.25}>
                <Avatar sx={{ width: 36, height: 36, bgcolor: avatarBg, fontSize: 13, fontWeight: 800, flexShrink: 0 }}>
                  {initials}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" fontWeight={700} fontSize={13} noWrap>
                    {prenom} {nom}
                  </Typography>
                  <Typography variant="caption" color="text.disabled" noWrap display="block" fontSize={11}>
                    {roleLabel}
                  </Typography>
                </Box>
                <Box
                  component="span"
                  onClick={(e) => { e.stopPropagation(); handleLogout(); }}
                  sx={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 30, height: 30, borderRadius: 1.5, flexShrink: 0,
                    color: 'text.disabled', cursor: 'pointer',
                    '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.1), color: 'error.main' },
                    transition: 'all 0.2s ease',
                  }}
                >
                  <IconLogout size={16} strokeWidth={1.8} />
                </Box>
              </Stack>
            </Box>
          </Box>

        </Stack>
      </SimpleBar>
    </>
  );
}
