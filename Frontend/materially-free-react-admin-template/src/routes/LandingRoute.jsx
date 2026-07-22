import { lazy } from 'react';
import Loadable from 'components/Loadable';

const LandingPage = Loadable(lazy(() => import('views/LandingPage')));

const LandingRoute = {
  path: '/',
  element: <LandingPage />,
};

export default LandingRoute;
