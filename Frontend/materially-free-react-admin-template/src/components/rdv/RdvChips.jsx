/**
 * Composants partagés pour afficher le type et le statut d'un RDV.
 * Utilisés dans Patient, Médecin, Responsable — même style partout.
 */
import { Chip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';

export function TypeChip({ type, size = 'small' }) {
  const theme = useTheme();
  const configs = {
    PRESENTIEL:       { label: 'Présentiel',       color: theme.palette.primary.main },
    TELECONSULTATION: { label: 'Téléconsultation', color: theme.palette.success.main },
  };
  const cfg = configs[type] || { label: type || '—', color: theme.palette.grey[600] };
  return (
    <Chip
      label={cfg.label}
      size={size}
      sx={{ bgcolor: alpha(cfg.color, 0.12), color: cfg.color, fontWeight: 600, borderRadius: 1.5 }}
    />
  );
}

export function StatutChip({ statut, size = 'small' }) {
  const theme = useTheme();
  const configs = {
    EN_ATTENTE: { label: 'En attente', color: theme.palette.warning.main  },
    CONFIRME:   { label: 'Confirmé',   color: theme.palette.primary.main  },
    TERMINE:    { label: 'Terminé',    color: theme.palette.grey[600]     },
    ANNULE:     { label: 'Annulé',     color: theme.palette.error.main    },
  };
  const cfg = configs[statut] || { label: statut || '—', color: theme.palette.grey[600] };
  return (
    <Chip
      label={cfg.label}
      size={size}
      sx={{ bgcolor: alpha(cfg.color, 0.12), color: cfg.color, fontWeight: 600, borderRadius: 1.5 }}
    />
  );
}
