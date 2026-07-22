import { createBrowserRouter } from 'react-router-dom';
import LandingRoute from './LandingRoute';
import MainRoutes from './MainRoutes';
import PagesRoutes from './PagesRoutes';

const router = createBrowserRouter([LandingRoute, MainRoutes, PagesRoutes], {
  basename: '/'
});

export default router;