// material-ui
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';

// project imports
import menuItems from 'menu-items';
import NavGroup from './NavGroup';
import { useAuth } from 'context/AuthContext';

// ==============================|| DRAWER CONTENT - RESPONSIVE DRAWER ||============================== //

export default function NavigationDrawer() {
  const { user } = useAuth();
  const userRole = user?.role;

  // Filtrer les groupes de menu selon le rôle de l'utilisateur
  const filteredItems = menuItems.items.filter(item => {
    if (!item.role) return true; // Pas de restriction → visible pour tous
    return item.role === userRole;
  });

  const navGroups = filteredItems.map((item, index) => {
    switch (item.type) {
      case 'group':
        return <NavGroup key={index} item={item} />;
      default:
        return (
          <Typography key={index} variant="h6" color="error" align="center">
            Fix - Navigation Group
          </Typography>
        );
    }
  });

  return <Box sx={{ transition: 'all 0.3s ease-in-out' }}>{navGroups}</Box>;
}
