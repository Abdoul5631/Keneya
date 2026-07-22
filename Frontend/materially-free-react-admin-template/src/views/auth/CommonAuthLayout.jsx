import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { IconArrowLeft } from '@tabler/icons-react';

export default function CommonAuthLayout({ title, subHeading, footerLink, children }) {
  return (
    <Box sx={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      px: { xs: 2, sm: 3 },
      py: 5,
      background: 'linear-gradient(160deg, #EAF5F0 0%, #F0F7F4 50%, #E8F2EE 100%)',
      position: 'relative',
      overflow: 'hidden',
    }}>

      {/* Cercles déco arrière-plan */}
      <Box sx={{
        position: 'fixed', top: -120, right: -120,
        width: 400, height: 400, borderRadius: '50%',
        background: 'rgba(23,160,119,.06)', pointerEvents: 'none', zIndex: 0
      }} />
      <Box sx={{
        position: 'fixed', bottom: -80, left: -80,
        width: 300, height: 300, borderRadius: '50%',
        background: 'rgba(23,160,119,.05)', pointerEvents: 'none', zIndex: 0
      }} />

      {/* Carte */}
      <Box sx={{
        position: 'relative', zIndex: 1,
        width: '100%', maxWidth: 460,
        bgcolor: '#fff',
        borderRadius: '20px',
        boxShadow: '0 4px 6px rgba(11,94,74,.04), 0 20px 60px rgba(11,94,74,.10)',
        border: '1px solid rgba(23,160,119,.12)',
        overflow: 'hidden',
      }}>

        {/* Bandeau haut */}
        <Box sx={{
          background: '#0B3D30',
          px: 4, py: 3,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
            <Box sx={{
              width: 32, height: 32, borderRadius: '8px', background: '#6EDFC0',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              <svg width="14" height="14" viewBox="0 0 18 18" fill="none">
                <rect x="6.5" y="1" width="5" height="16" rx="2.5" fill="#0B3D30"/>
                <rect x="1" y="6.5" width="16" height="5" rx="2.5" fill="#0B3D30"/>
              </svg>
            </Box>
            <Typography sx={{ fontSize: 16, fontWeight: 900, letterSpacing: '-.01em', color: '#fff' }}>
              KENE<Box component="span" sx={{ color: '#6EDFC0' }}>YA</Box>
            </Typography>
          </Box>

          <Link to="/" style={{ textDecoration: 'none' }}>
            <Box sx={{
              display: 'inline-flex', alignItems: 'center', gap: .6,
              color: 'rgba(110,223,192,.8)', fontSize: 12, fontWeight: 700,
              '&:hover': { color: '#6EDFC0' }, transition: 'color .15s'
            }}>
              <IconArrowLeft size={13} />
              Accueil
            </Box>
          </Link>
        </Box>

        {/* Corps du formulaire */}
        <Box sx={{ px: { xs: 3, sm: 4.5 }, py: 4.5 }}>

          {/* Titre section */}
          <Box sx={{ mb: 3.5, textAlign: 'center' }}>
            <Box sx={{
              width: 48, height: 48, borderRadius: '14px',
              background: 'rgba(23,160,119,.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              mx: 'auto', mb: 2
            }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="8" r="4" stroke="#17A077" strokeWidth="1.8"/>
                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="#17A077" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </Box>
            <Typography variant="h5" fontWeight={900} sx={{ letterSpacing: '-.02em', mb: .5, color: '#111' }}>
              {title}
            </Typography>
            {subHeading && (
              <Typography variant="body2" sx={{ color: '#78978A', fontSize: 13 }}>
                {subHeading}
              </Typography>
            )}
          </Box>

          {children}

          {footerLink && (
            <Typography
              variant="body2"
              component={Link}
              to={footerLink.link}
              sx={{
                textDecoration: 'none', display: 'block', mt: 3,
                textAlign: 'center', color: '#9AAFA9', fontSize: 13,
                '&:hover': { color: '#17A077' }, transition: 'color .15s'
              }}
            >
              {footerLink.title}
            </Typography>
          )}
        </Box>
      </Box>

      {/* Footer */}
      <Typography sx={{ mt: 3, fontSize: 11, color: '#9AAFA9', zIndex: 1 }}>
        © 2026 Keneya — Bobo-Dioulasso, Burkina Faso
      </Typography>

    </Box>
  );
}

CommonAuthLayout.propTypes = {
  title:      PropTypes.string,
  subHeading: PropTypes.string,
  footerLink: PropTypes.object,
  children:   PropTypes.node
};
