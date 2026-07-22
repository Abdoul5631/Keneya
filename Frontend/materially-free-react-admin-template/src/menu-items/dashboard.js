import { IconDashboard } from '@tabler/icons-react';

const dashboard = {
  id: 'dashboard',
  title: 'Accueil',
  type: 'group',
  children: [
    {
      id: 'default',
      title: 'Dashboard',
      type: 'item',
      url: '/',
      icon: IconDashboard,
      breadcrumbs: false
    }
  ]
};

export default dashboard;