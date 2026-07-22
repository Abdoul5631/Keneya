import { Navigate } from 'react-router-dom';
import { useAuth } from 'context/AuthContext';
import { CircularProgress, Box } from '@mui/material';
import { getHomePath } from 'utils/authRoutes';

export default function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" 
           alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  if (!user) return <Navigate to="/" replace />;

  return <Navigate to={getHomePath(user.role)} replace />;
}
