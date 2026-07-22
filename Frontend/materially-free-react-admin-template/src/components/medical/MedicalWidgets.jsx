import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  CONSTANTE_DISPLAY,
  TYPES_CONSTANTES,
  couleurSpO2,
  couleurTemperature,
  derniereMesure,
  filtrerPrescriptions,
  formatDateMedical,
  getUniteConstante,
  prescriptionActive
} from 'utils/medicalConstants';

export function ConstanteSummaryCards({ constantes }) {
  const theme = useTheme();
  const temp = derniereMesure(constantes, 'TEMPERATURE');
  const sys = derniereMesure(constantes, 'TENSION_SYSTOLIQUE');
  const dia = derniereMesure(constantes, 'TENSION_DIASTOLIQUE');
  const poids = derniereMesure(constantes, 'POIDS');
  const spo2 = derniereMesure(constantes, 'SATURATION_O2');

  const cards = [
    {
      title: 'Température',
      icon: '🌡️',
      value: temp ? `${temp.valeur}°C` : '—',
      date: temp?.date_mesure,
      color: temp ? couleurTemperature(temp.valeur) : 'text.secondary'
    },
    {
      title: 'Tension',
      icon: '❤️',
      value: sys && dia ? `${sys.valeur}/${dia.valeur} mmHg` : sys ? `${sys.valeur} mmHg` : '—',
      date: sys?.date_mesure || dia?.date_mesure,
      color: 'error.main'
    },
    {
      title: 'Poids',
      icon: '⚖️',
      value: poids ? `${poids.valeur} kg` : '—',
      date: poids?.date_mesure,
      color: 'primary.main'
    },
    {
      title: 'SpO2',
      icon: '🫁',
      value: spo2 ? `${spo2.valeur}%` : '—',
      date: spo2?.date_mesure,
      color: spo2 ? couleurSpO2(spo2.valeur) : 'text.secondary'
    }
  ];

  return (
    <Grid container spacing={2} sx={{ mb: 3 }}>
      {cards.map((c) => (
        <Grid item xs={6} md={3} key={c.title}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              height: '100%'
            }}
          >
            <Typography variant="caption" color="text.secondary">
              {c.icon} {c.title}
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: c.color, my: 0.5 }}>
              {c.value}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatDateMedical(c.date)}
            </Typography>
          </Paper>
        </Grid>
      ))}
    </Grid>
  );
}

export function ConstanteHistoryTable({ constantes }) {
  const theme = useTheme();
  return (
    <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <Table>
        <TableHead sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
          <TableRow>
            <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
            <TableCell sx={{ fontWeight: 600 }}>Valeur</TableCell>
            <TableCell sx={{ fontWeight: 600 }}>Unité</TableCell>
            <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
            <TableCell sx={{ fontWeight: 600 }}>Note</TableCell>
            <TableCell sx={{ fontWeight: 600 }}>Saisi par</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {constantes.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                Aucune mesure enregistrée.
              </TableCell>
            </TableRow>
          ) : (
            constantes.map((c) => {
              const info = CONSTANTE_DISPLAY[c.type_constante] || { label: c.type_constante, icon: '❓' };
              return (
                <TableRow key={c.id} hover>
                  <TableCell>
                    {info.icon} {info.label}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>{c.valeur}</TableCell>
                  <TableCell>{c.unite}</TableCell>
                  <TableCell>{formatDateMedical(c.date_mesure)}</TableCell>
                  <TableCell>{c.note || '—'}</TableCell>
                  <TableCell>{c.saisi_par || '—'}</TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function ConstanteAddDialog({ open, onClose, onSave, saving }) {
  const [form, setForm] = useState({ type: 'TEMPERATURE', valeur: '', note: '' });

  useEffect(() => {
    if (open) setForm({ type: 'TEMPERATURE', valeur: '', note: '' });
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Ajouter une mesure</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <FormControl fullWidth>
            <InputLabel>Type de mesure *</InputLabel>
            <Select
              value={form.type}
              label="Type de mesure *"
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              {TYPES_CONSTANTES.map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {t.icon} {t.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            label="Valeur *"
            type="number"
            fullWidth
            value={form.valeur}
            onChange={(e) => setForm({ ...form, valeur: e.target.value })}
          />
          <TextField
            label="Unité"
            fullWidth
            disabled
            value={getUniteConstante(form.type)}
          />
          <TextField
            label="Note / Contexte"
            fullWidth
            multiline
            rows={2}
            placeholder="Ex: Mesuré après effort, à jeun..."
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving}>
          Annuler
        </Button>
        <Button
          variant="contained"
          disabled={saving || !form.valeur}
          onClick={() =>
            onSave({
              type_constante: form.type,
              valeur: Number(form.valeur),
              unite: getUniteConstante(form.type),
              note: form.note || ''
            })
          }
        >
          Enregistrer la mesure
        </Button>
      </DialogActions>
    </Dialog>
  );
}


export function PrescriptionCards({ prescriptions, filtre = 'TOUTES' }) {
  const theme = useTheme();
  const list = filtrerPrescriptions(prescriptions, filtre);

  if (list.length === 0) {
    return (
      <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
        Aucune prescription.
      </Typography>
    );
  }

  return (
    <Grid container spacing={2}>
      {list.map((pres) => {
        const active = prescriptionActive(p);
        return (
          <Grid item xs={12} md={6} key={pres.id}>
            <Paper elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
              <Box sx={{ bgcolor: active ? theme.palette.primary.main : 'grey.600', color: '#fff', p: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="h5" sx={{ fontWeight: 800 }}>
                    {pres.medicament}
                  </Typography>
                  <Chip
                    label={active ? '✅ Active' : '⌛ Expirée'}
                    size="small"
                    sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: '#fff', fontWeight: 700 }}
                  />
                </Stack>
              </Box>
              <Box sx={{ p: 2 }}>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="body2">💊 Dosage : <strong>{pres.dosage}</strong></Typography>
                    <Typography variant="body2">🕐 Fréquence : <strong>{pres.frequence}</strong></Typography>
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      📋 Instructions : {pres.instructions_prise || '—'}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="body2">
                      👨‍⚕️ Prescrit par : <strong>Dr. {pres.medecin || pres.professionnel_nom}</strong>
                    </Typography>
                    <Typography variant="body2">📅 Début : {formatDateMedical(pres.date_prescription)}</Typography>
                    <Typography variant="body2">
                      📅 Fin : {formatDateMedical(pres.date_fin_traitement)}
                    </Typography>
                    {pres.renouvellement && (
                      <Chip label="🔄 Renouvellement autorisé" color="success" size="small" sx={{ mt: 1 }} />
                    )}
                  </Grid>
                </Grid>
              </Box>
            </Paper>
          </Grid>
        );
      })}
    </Grid>
  );
}

export function PrescriptionAddDialog({ open, onClose, onSave, saving }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    medicament: '',
    dosage: '',
    frequence: '',
    instructions_prise: '',
    date_prescription: today,
    date_fin_traitement: '',
    renouvellement: false
  });

  useEffect(() => {
    if (open) {
      setForm({
        medicament: '',
        dosage: '',
        frequence: '',
        instructions_prise: '',
        date_prescription: today,
        date_fin_traitement: '',
        renouvellement: false
      });
    }
  }, [open, today]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Nouvelle prescription</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField label="Médicament *" fullWidth placeholder="Ex: Paracétamol..." value={form.medicament} onChange={(e) => setForm({ ...form, medicament: e.target.value })} />
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <TextField label="Dosage *" fullWidth placeholder="Ex: 500mg" value={form.dosage} onChange={(e) => setForm({ ...form, dosage: e.target.value })} />
            </Grid>
            <Grid item xs={6}>
              <TextField label="Fréquence *" fullWidth placeholder="Ex: 3 fois par jour" value={form.frequence} onChange={(e) => setForm({ ...form, frequence: e.target.value })} />
            </Grid>
          </Grid>
          <TextField label="Instructions de prise" fullWidth multiline rows={3} value={form.instructions_prise} onChange={(e) => setForm({ ...form, instructions_prise: e.target.value })} />
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <TextField label="Date début *" type="date" InputLabelProps={{ shrink: true }} fullWidth value={form.date_prescription} onChange={(e) => setForm({ ...form, date_prescription: e.target.value })} />
            </Grid>
            <Grid item xs={6}>
              <TextField label="Date fin *" type="date" InputLabelProps={{ shrink: true }} fullWidth value={form.date_fin_traitement} onChange={(e) => setForm({ ...form, date_fin_traitement: e.target.value })} />
            </Grid>
          </Grid>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Switch checked={form.renouvellement} onChange={(e) => setForm({ ...form, renouvellement: e.target.checked })} />
            <Typography>Renouvellement autorisé</Typography>
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving}>Annuler</Button>
        <Button variant="contained" color="success" disabled={saving || !form.medicament || !form.dosage} onClick={() => onSave(form)}>
          Enregistrer la prescription
        </Button>
      </DialogActions>
    </Dialog>
  );
}
