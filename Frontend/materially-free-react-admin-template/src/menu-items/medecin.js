import {
  IconLayoutDashboard,
  IconCalendarTime,
  IconCalendarEvent,
  IconUsers,
  IconVideo,
  IconReceipt2,
  IconStar,
} from '@tabler/icons-react';

const medecin = {
  id: 'medecin',
  title: 'Espace Professionnel',
  type: 'group',
  role: 'PROFESSIONNEL',
  children: [
    {
      id: 'medecin-dashboard',
      title: 'Tableau de bord',
      type: 'item',
      url: '/medecin/dashboard',
      icon: IconLayoutDashboard,
      breadcrumbs: false
    },
    {
      id: 'medecin-creneaux',
      title: 'Mes disponibilités',
      type: 'item',
      url: '/medecin/creneaux',
      icon: IconCalendarTime,
    },
    {
      id: 'medecin-rendezvous',
      title: 'Mes rendez-vous',
      type: 'item',
      url: '/medecin/rendezvous',
      icon: IconCalendarEvent,
    },
    {
      id: 'medecin-patients',
      title: 'Mes patients',
      type: 'item',
      url: '/medecin/patients',
      icon: IconUsers,
    },
    {
      id: 'medecin-consultations',
      title: 'Téléconsultations',
      type: 'item',
      url: '/medecin/consultations',
      icon: IconVideo,
    },
    {
      id: 'medecin-paiements',
      title: 'Paiements patients',
      type: 'item',
      url: '/medecin/paiements',
      icon: IconReceipt2,
    },
    {
      id: 'medecin-evaluations',
      title: 'Mes évaluations',
      type: 'item',
      url: '/medecin/evaluations',
      icon: IconStar,
    },
  ]
};

export default medecin;
