import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar, Box, ButtonBase, Chip, ClickAwayListener,
  Divider, List, ListItemButton, ListItemIcon,
  ListItemText, Paper, Popper, Typography
} from '@mui/material';
import { IconUser, IconLogout, IconSettings } from '@tabler/icons-react';
import { useAuth } from 'context/AuthContext';

export default function ProfileSection() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);

  const handleToggle = (e) => {
    setAnchorEl(e.currentTarget);
    setOpen((prev) => !prev);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <>
      <ButtonBase onClick={handleToggle} sx={{ borderRadius: '12px' }}>
        <Avatar sx={{ bgcolor: 'primary.main', width: 34, height: 34, fontSize: '0.9rem' }}>
          {user.prenom?.[0]}{user.nom?.[0]}
        </Avatar>
      </ButtonBase>

      <Popper open={open} anchorEl={anchorEl} placement="bottom-end" style={{ zIndex: 1200 }}>
        <ClickAwayListener onClickAway={() => setOpen(false)}>
          <Paper elevation={4} sx={{ p: 1, minWidth: 220, borderRadius: 2 }}>
            <Box sx={{ p: 1.5 }}>
              <Typography variant="subtitle1" fontWeight="bold">
                {user.prenom} {user.nom}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {user.email}
              </Typography>
              <br />
              <Chip label={user.role} size="small" color="primary" sx={{ mt: 0.5 }} />
            </Box>
            <Divider />
            <List dense>
              <ListItemButton onClick={() => { navigate('/profil'); setOpen(false); }}>
                <ListItemIcon><IconUser size={18} /></ListItemIcon>
                <ListItemText primary="Mon profil" />
              </ListItemButton>
              <ListItemButton onClick={handleLogout}>
                <ListItemIcon><IconLogout size={18} /></ListItemIcon>
                <ListItemText primary="Déconnexion" />
              </ListItemButton>
            </List>
          </Paper>
        </ClickAwayListener>
      </Popper>
    </>
  );
}