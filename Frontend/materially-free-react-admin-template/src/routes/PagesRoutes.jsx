import { lazy } from 'react';
import Loadable from 'components/Loadable';
import MinimalLayout from 'layouts/minimalLayout';

const LoginPage    = Loadable(lazy(() => import('views/auth/Login')));
const RegisterPage = Loadable(lazy(() => import('views/auth/Register')));

const PagesRoutes = {
  path: '/',
  element: <MinimalLayout />,
  children: [
    { path: 'login',    element: <LoginPage /> },
    { path: 'register', element: <RegisterPage /> },
  ]
};

export default PagesRoutes;
