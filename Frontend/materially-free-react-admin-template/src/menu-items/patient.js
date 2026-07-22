import {
  IconLayoutDashboard,
  IconCalendarEvent,
  IconVideo,
  IconFolder,
  IconCreditCard,
  IconStarHalf,
} from '@tabler/icons-react';

const patient = {
  id: 'patient',
  title: 'Espace Patient',
  type: 'group',
  role: 'PATIENT',
  children: [
    {
      id: 'patient-dashboard',
      title: 'Tableau de bord',
      type: 'item',
      url: '/patient/dashboard',
      icon: IconLayoutDashboard,
      breadcrumbs: false
    },
    {
      id: 'patient-rdv',
      title: 'Mes rendez-vous',
      type: 'item',
      url: '/patient/rendezvous',
      icon: IconCalendarEvent,
    },
    {
      id: 'patient-teleconsultations',
      title: 'Téléconsultations',
      type: 'item',
      url: '/patient/teleconsultations',
      icon: IconVideo,
    },
    {
      id: 'patient-dossier',
      title: 'Mon dossier médical',
      type: 'item',
      url: '/patient/dossier',
      icon: IconFolder,
    },
    {
      id: 'patient-paiements',
      title: 'Mes paiements',
      type: 'item',
      url: '/patient/paiements',
      icon: IconCreditCard,
    },
    {
      id: 'patient-evaluations',
      title: 'Mes évaluations',
      type: 'item',
      url: '/patient/evaluations',
      icon: IconStarHalf,
    },
  ]
};

export default patient;
