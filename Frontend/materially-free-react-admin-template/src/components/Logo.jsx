import PropTypes from 'prop-types';
import { Stack, Typography, Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';

/**
 * Logo Keneya (remplace les SVG « Materially » du template).
 * @param {'light'|'dark'} variant — light = barre bleue, dark = fond clair
 */
export default function Logo({ variant = 'light', width = 138 }) {
  const theme = useTheme();
  const onPrimary = variant === 'light';

  return (
    <Stack
      direction="row"
      spacing={1.25}
      alignItems="center"
      sx={{ width, minWidth: width, userSelect: 'none' }}
      aria-label="Keneya"
    >
      <Box
        sx={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          flexShrink: 0,
          bgcolor: onPrimary ? 'background.paper' : 'primary.main',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 900,
          fontSize: '1.05rem',
          color: onPrimary ? 'primary.main' : 'primary.contrastText'
        }}
      >
        K
      </Box>
      <Typography
        component="span"
        sx={{
          fontWeight: 800,
          fontSize: '1.35rem',
          letterSpacing: '-0.03em',
          lineHeight: 1,
          color: onPrimary ? '#fff' : theme.palette.text.primary
        }}
      >
        Keneya
      </Typography>
    </Stack>
  );
}

Logo.propTypes = {
  variant: PropTypes.oneOf(['light', 'dark']),
  width: PropTypes.number
};
