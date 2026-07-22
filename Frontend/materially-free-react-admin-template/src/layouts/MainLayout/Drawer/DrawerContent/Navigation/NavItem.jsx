import PropTypes from 'prop-types';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { alpha, useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import Box from '@mui/material/Box';
import ListItemButton from '@mui/material/ListItemButton';
import Typography from '@mui/material/Typography';

import { handlerActiveItem, handlerDrawerOpen, useGetMenuMaster } from 'states/menu';
import { IconChevronRight } from '@tabler/icons-react';

export default function NavItem({ item, level = 0 }) {
  const theme = useTheme();
  const { menuMaster } = useGetMenuMaster();
  const isActive = menuMaster.openedItem === item.id;
  const downLG = useMediaQuery(theme.breakpoints.down('lg'));
  const location = useLocation();

  useEffect(() => {
    if (location.pathname === item.url) handlerActiveItem(item.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const Icon = item.icon;

  return (
    <ListItemButton
      id={`${item.id}-btn`}
      {...(item.url && { component: Link, to: item.url })}
      {...(item.target && { target: item.target })}
      selected={isActive}
      disabled={item.disabled}
      onClick={() => { if (downLG) handlerDrawerOpen(false); }}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        mb: 0.5,
        borderRadius: 2.5,
        px: 1.75,
        py: 1.4,
        pl: level > 1 ? `${level * 16 + 14}px` : '14px',
        color: isActive ? 'primary.main' : 'text.secondary',
        bgcolor: isActive ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
        '&:hover': {
          bgcolor: isActive
            ? alpha(theme.palette.primary.main, 0.13)
            : alpha(theme.palette.primary.main, 0.05),
          color: 'primary.main',
          '& .nav-icon-box': {
            bgcolor: alpha(theme.palette.primary.main, 0.12),
            color: 'primary.main',
          },
        },
        '&.Mui-selected': {
          bgcolor: alpha(theme.palette.primary.main, 0.1),
          color: 'primary.main',
        },
        transition: 'all 0.22s ease',
      }}
    >
      {/* Icône */}
      <Box
        className="nav-icon-box"
        sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: 38, height: 38, borderRadius: 2, flexShrink: 0,
          bgcolor: isActive
            ? alpha(theme.palette.primary.main, 0.15)
            : alpha(theme.palette.grey[500], 0.1),
          color: isActive ? 'primary.main' : 'text.disabled',
          transition: 'all 0.22s ease',
        }}
      >
        {Icon
          ? <Icon size={19} strokeWidth={isActive ? 2.3 : 1.8} />
          : <IconChevronRight size={15} strokeWidth={2} />
        }
      </Box>

      {/* Texte */}
      <Typography
        variant="body2"
        fontWeight={isActive ? 700 : 500}
        fontSize={13.5}
        sx={{ flex: 1, color: 'inherit', lineHeight: 1.3 }}
      >
        {item.title}
      </Typography>

      {/* Barre active */}
      {isActive && (
        <Box sx={{
          width: 4, height: 22, borderRadius: 2,
          bgcolor: 'primary.main', flexShrink: 0,
        }} />
      )}
    </ListItemButton>
  );
}

NavItem.propTypes = { item: PropTypes.any, level: PropTypes.number };
