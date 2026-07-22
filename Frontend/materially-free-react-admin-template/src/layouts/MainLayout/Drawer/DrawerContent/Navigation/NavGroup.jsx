import PropTypes from 'prop-types';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import Typography from '@mui/material/Typography';
import NavCollapse from './NavCollapse';
import NavItem from './NavItem';
import { useAuth } from 'context/AuthContext';

export default function NavGroup({ item }) {
  const { user } = useAuth();

  if (item.role && item.role !== user?.role) return null;

  const renderNavItem = (menuItem) => {
    switch (menuItem.type) {
      case 'collapse':
        return <NavCollapse key={menuItem.id} item={menuItem} level={1} />;
      case 'item':
        return <NavItem key={menuItem.id} item={menuItem} level={1} />;
      default:
        return null;
    }
  };

  return (
    <List component="div" disablePadding>
      {/* Titre du groupe */}
      <Box sx={{ px: 2.5, pt: 3, pb: 1.25 }}>
        <Typography
          variant="caption"
          sx={{
            fontWeight: 800,
            fontSize: 10.5,
            letterSpacing: 1.4,
            textTransform: 'uppercase',
            color: 'text.disabled',
          }}
        >
          {item.title}
        </Typography>
      </Box>

      <Box sx={{ px: 1.5 }}>
        {item.children?.map((menuItem) => renderNavItem(menuItem))}
      </Box>
    </List>
  );
}

NavGroup.propTypes = { item: PropTypes.any };
