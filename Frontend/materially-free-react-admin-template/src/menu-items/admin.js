import {
  IconLayoutDashboard,
  IconBuildingHospital,
  IconUsers,
  IconStethoscope,
  IconChartBar,
  IconReceipt2,
} from '@tabler/icons-react';

const admin = {
  id: 'admin',
  title: 'Administration',
  type: 'group',
  role: 'ADMIN',
  children: [
    {
      id: 'admin-dashboard',
      title: 'Tableau de bord',
      type: 'item',
      url: '/admin/dashboard',
      icon: IconLayoutDashboard,
      breadcrumbs: false
    },
    {
      id: 'admin-centres',
      title: 'Centres de santé',
      type: 'item',
      url: '/admin/centres',
      icon: IconBuildingHospital,
    },
    {
      id: 'admin-professionnels',
      title: 'Professionnels',
      type: 'item',
      url: '/admin/professionnels',
      icon: IconStethoscope,
    },
    {
      id: 'admin-utilisateurs',
      title: 'Utilisateurs',
      type: 'item',
      url: '/admin/utilisateurs',
      icon: IconUsers,
    },
    {
      id: 'admin-paiements',
      title: 'Paiements',
      type: 'item',
      url: '/admin/paiements',
      icon: IconReceipt2,
    },
    {
      id: 'admin-statistiques',
      title: 'Statistiques',
      type: 'item',
      url: '/statistiques',
      icon: IconChartBar,
    },
  ]
};

export default admin;
