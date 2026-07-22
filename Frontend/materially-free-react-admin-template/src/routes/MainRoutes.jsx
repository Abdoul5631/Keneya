import { lazy } from 'react';
import Loadable from 'components/Loadable';
import MainLayout from 'layouts/MainLayout';
import ProtectedRoute from 'context/ProtectedRoute';

const DashboardDefault  = Loadable(lazy(() => import('views/dashboard/default')));
const PatientDashboard  = Loadable(lazy(() => import('views/patient/Dashboard')));
const PatientRendezVous = Loadable(lazy(() => import('views/patient/RendezVous')));
const PatientDossier    = Loadable(lazy(() => import('views/patient/DossierMedical')));
const PatientPaiements  = Loadable(lazy(() => import('views/patient/Paiements')));
const PatientEvaluations = Loadable(lazy(() => import('views/patient/Evaluations')));
const PatientTeleconsultations = Loadable(lazy(() => import('views/patient/Teleconsultations')));
const MedecinDashboard  = Loadable(lazy(() => import('views/medecin/Dashboard')));
const MedecinCreneaux   = Loadable(lazy(() => import('views/medecin/Creneaux')));
const MedecinPatients   = Loadable(lazy(() => import('views/medecin/Patients')));
const MedecinConsultations = Loadable(lazy(() => import('views/medecin/Consultations')));
const MedecinRendezVous   = Loadable(lazy(() => import('views/medecin/RendezVous')));
const DossierPatient = Loadable(lazy(() => import('views/medecin/DossierPatient')));
const AdminDashboard    = Loadable(lazy(() => import('views/admin/Dashboard')));
const AdminUtilisateurs = Loadable(lazy(() => import('views/admin/Utilisateurs')));
const AdminCentres      = Loadable(lazy(() => import('views/admin/Centres')));
const AdminProfessionnels = Loadable(lazy(() => import('views/admin/Professionnels')));
const AdminPaiements      = Loadable(lazy(() => import('views/admin/Paiements')));
const MedecinPaiements    = Loadable(lazy(() => import('views/medecin/Paiements')));
const MedecinEvaluations  = Loadable(lazy(() => import('views/medecin/Evaluations')));
const ResponsableEvaluations = Loadable(lazy(() => import('views/responsable/Evaluations')));
const TeleconsultationPage = Loadable(lazy(() => import('views/teleconsultation/Session')));
const ProfilPage = Loadable(lazy(() => import('views/auth/Profil')));
const ResponsableDashboard = Loadable(lazy(() => import('views/responsable/Dashboard')));
const ResponsableCentre = Loadable(lazy(() => import('views/responsable/MonCentre')));
const ResponsableProfessionnels = Loadable(lazy(() => import('views/responsable/Professionnels')));
const ResponsableRendezVous = Loadable(lazy(() => import('views/responsable/RendezVous')));
const StatistiquesPage = Loadable(lazy(() => import('views/statistiques/Statistiques')));

const guard = (element, roles) => (
  <ProtectedRoute roles={roles}>{element}</ProtectedRoute>
);

const MainRoutes = {
  path: '/',
  element: <MainLayout />,
  children: [
{ path: 'dashboard/default', element: guard(<DashboardDefault />, ['ADMIN']) },
    { path: 'patient/dashboard', element: guard(<PatientDashboard />, ['PATIENT']) },
    { path: 'patient/rendezvous', element: guard(<PatientRendezVous />, ['PATIENT']) },
    { path: 'patient/dossier', element: guard(<PatientDossier />, ['PATIENT']) },
    { path: 'patient/paiements', element: guard(<PatientPaiements />, ['PATIENT']) },
    { path: 'patient/evaluations', element: guard(<PatientEvaluations />, ['PATIENT']) },
    { path: 'patient/teleconsultations', element: guard(<PatientTeleconsultations />, ['PATIENT']) },
    { path: 'medecin/dashboard', element: guard(<MedecinDashboard />, ['PROFESSIONNEL']) },
    { path: 'medecin/creneaux', element: guard(<MedecinCreneaux />, ['PROFESSIONNEL']) },
    { path: 'medecin/rendezvous', element: guard(<MedecinRendezVous />, ['PROFESSIONNEL']) },
    { path: 'medecin/patients', element: guard(<MedecinPatients />, ['PROFESSIONNEL']) },
    { path: 'medecin/patients/:id/dossier', element: guard(<DossierPatient />, ['PROFESSIONNEL']) },
    { path: 'medecin/consultations', element: guard(<MedecinConsultations />, ['PROFESSIONNEL']) },
    { path: 'medecin/paiements',     element: guard(<MedecinPaiements />,     ['PROFESSIONNEL']) },
    { path: 'medecin/evaluations',   element: guard(<MedecinEvaluations />,   ['PROFESSIONNEL']) },
    { path: 'admin/dashboard', element: guard(<AdminDashboard />, ['ADMIN']) },
    { path: 'admin/utilisateurs', element: guard(<AdminUtilisateurs />, ['ADMIN']) },
    { path: 'admin/centres', element: guard(<AdminCentres />, ['ADMIN']) },
    { path: 'admin/professionnels', element: guard(<AdminProfessionnels />, ['ADMIN']) },
    { path: 'admin/paiements',     element: guard(<AdminPaiements />,      ['ADMIN']) },
    { path: 'responsable/dashboard', element: guard(<ResponsableDashboard />, ['RESPONSABLE']) },
    { path: 'responsable/centre', element: guard(<ResponsableCentre />, ['RESPONSABLE']) },
    { path: 'responsable/professionnels', element: guard(<ResponsableProfessionnels />, ['RESPONSABLE']) },
    { path: 'responsable/rendezvous', element: guard(<ResponsableRendezVous />, ['RESPONSABLE']) },
    { path: 'responsable/paiements',    element: guard(<AdminPaiements />,           ['RESPONSABLE']) },
    { path: 'responsable/evaluations',  element: guard(<ResponsableEvaluations />,   ['RESPONSABLE']) },
    { path: 'statistiques', element: guard(<StatistiquesPage />, ['ADMIN', 'RESPONSABLE']) },
    {
      path: 'teleconsultation/:id',
      element: guard(<TeleconsultationPage />, ['PATIENT', 'PROFESSIONNEL', 'ADMIN', 'RESPONSABLE'])
    },
    {
      path: 'profil',
      element: guard(<ProfilPage />, ['PATIENT', 'PROFESSIONNEL', 'ADMIN', 'RESPONSABLE'])
    }
  ]
};

export default MainRoutes;
