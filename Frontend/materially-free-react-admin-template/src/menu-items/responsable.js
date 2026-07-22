import {
  IconLayoutDashboard,
  IconBuildingHospital,
  IconStethoscope,
  IconCalendarEvent,
  IconReceipt2,
  IconChartBar,
  IconStar,
} from '@tabler/icons-react';

const responsable = {
  id: 'responsable',
  title: 'Mon Centre de Santé',
  type: 'group',
  role: 'RESPONSABLE',
  children: [
    {
      id: 'resp-dashboard',
      title: 'Tableau de bord',
      type: 'item',
      url: '/responsable/dashboard',
      icon: IconLayoutDashboard,
      breadcrumbs: false
    },
    {
      id: 'resp-centre',
      title: 'Mon centre',
      type: 'item',
      url: '/responsable/centre',
      icon: IconBuildingHospital,
    },
    {
      id: 'resp-professionnels',
      title: 'Mes professionnels',
      type: 'item',
      url: '/responsable/professionnels',
      icon: IconStethoscope,
    },
    {
      id: 'resp-rendezvous',
      title: 'Rendez-vous',
      type: 'item',
      url: '/responsable/rendezvous',
      icon: IconCalendarEvent,
    },
    {
      id: 'resp-paiements',
      title: 'Paiements',
      type: 'item',
      url: '/responsable/paiements',
      icon: IconReceipt2,
    },
    {
      id: 'resp-evaluations',
      title: 'Notes des professionnels',
      type: 'item',
      url: '/responsable/evaluations',
      icon: IconStar,
    },
    {
      id: 'resp-statistiques',
      title: 'Statistiques',
      type: 'item',
      url: '/statistiques',
      icon: IconChartBar,
    },
  ]
};

export default responsable;
