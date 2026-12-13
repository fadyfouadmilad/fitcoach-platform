import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PwaProvider } from './context/PwaContext';
import Layout from './layouts/Layout';
import CoachLayout from './layouts/CoachLayout';
import PwaInstallModal from './components/PwaInstallModal';
import { LoadingProvider } from './context/LoadingContext';
import IntroAnimation from './components/IntroAnimation';
import LoadingScreen from './components/LoadingScreen';

// Pages
import Home from './pages/Home';
import Auth from './pages/Auth';
import ClientDashboard from './pages/ClientDashboard';
import ClientSettings from './pages/ClientSettings';
import CoachDashboard from './pages/CoachDashboard';
import CoachClientManage from './pages/CoachClientManage';
import StartWorkout from './pages/StartWorkout';
import CoachCms from './pages/CoachCms';
import TransformationEdit from './pages/TransformationEdit';
import CmsHomepageEdit from './pages/CmsHomepageEdit';
import CmsSubscriptionEdit from './pages/CmsSubscriptionEdit';
import CmsTestimonialEdit from './pages/CmsTestimonialEdit';
import CmsProfileEdit from './pages/CmsProfileEdit';
import CmsSettingsEdit from './pages/CmsSettingsEdit';
import Billing from './pages/Billing';
import Onboarding from './pages/Onboarding';
import InvoicePage from './pages/InvoicePage';
import ProgressReport from './pages/ProgressReport';

// Protected Route Wrapper
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <LoadingScreen inline={true} message="Synchronizing profile..." />
      </div>
    );
  }

  // Redirect to auth login if not authenticated
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Redirect to appropriate dashboard if role is unauthorized
  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={role === 'coach' ? '/coach-dashboard' : '/client-dashboard'} replace />;
  }

  return children;
};

// Redirect route for authenticated users trying to hit /login or /signup
const GuestRoute = ({ children }) => {
  const { user, role, loading } = useAuth();

  if (loading) return null;

  if (user) {
    return <Navigate to={role === 'coach' ? '/coach-dashboard' : '/client-dashboard'} replace />;
  }

  return children;
};

function App() {
  return (
    <PwaProvider>
      <LoadingProvider>
        <AuthProvider>
          <Router>
            <IntroAnimation />
            <LoadingScreen />
            <PwaInstallModal />
            <Routes>
            {/* Public Landing Page */}
            <Route path="/" element={<Layout><Home /></Layout>} />

            {/* Auth Guest Pages */}
            <Route path="/auth" element={
              <GuestRoute>
                <Layout><Auth /></Layout>
              </GuestRoute>
            } />
            <Route path="/login" element={
              <GuestRoute>
                <Layout><Auth /></Layout>
              </GuestRoute>
            } />
            <Route path="/signup" element={
              <GuestRoute>
                <Layout><Auth /></Layout>
              </GuestRoute>
            } />



            {/* Client Protected Pages */}
            <Route path="/client-dashboard" element={
              <ProtectedRoute allowedRoles={['client']}>
                <Layout><ClientDashboard /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/client-settings" element={
              <ProtectedRoute allowedRoles={['client']}>
                <Layout><ClientSettings /></Layout>
              </ProtectedRoute>
            } />
            <Route path="/start-workout" element={
              <ProtectedRoute allowedRoles={['client']}>
                <Layout><StartWorkout /></Layout>
              </ProtectedRoute>
            } />

            <Route path="/billing" element={
              <ProtectedRoute allowedRoles={['client']}>
                <Layout><Billing /></Layout>
              </ProtectedRoute>
            } />

            {/* New-client onboarding (pending accounts use a short-lived onboarding token) */}
            <Route path="/onboarding" element={<Layout><Onboarding /></Layout>} />

            {/* Printable documents (client: own, coach: any) */}
            <Route path="/invoice/:id" element={
              <ProtectedRoute allowedRoles={['client', 'coach']}>
                <InvoicePage />
              </ProtectedRoute>
            } />
            <Route path="/progress-report" element={
              <ProtectedRoute allowedRoles={['client', 'coach']}>
                <ProgressReport />
              </ProtectedRoute>
            } />

            {/* Coach Protected Pages */}
            <Route path="/coach-dashboard" element={<Navigate to="/coach-dashboard/overview" replace />} />
            <Route path="/coach-dashboard/:tab" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CoachDashboard /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-client-manage" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CoachClientManage /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms" element={<Navigate to="/coach-dashboard/website" replace />} />
            <Route path="/coach-cms/transformations/new" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><TransformationEdit /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms/transformations/edit/:id" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><TransformationEdit /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms/homepage" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CmsHomepageEdit /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms/profile" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CmsProfileEdit /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms/subscriptions/new" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CmsSubscriptionEdit /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms/subscriptions/edit/:id" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CmsSubscriptionEdit /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms/testimonials/new" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CmsTestimonialEdit /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms/testimonials/edit/:id" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CmsTestimonialEdit /></CoachLayout>
              </ProtectedRoute>
            } />
            <Route path="/coach-cms/settings" element={
              <ProtectedRoute allowedRoles={['coach']}>
                <CoachLayout><CmsSettingsEdit /></CoachLayout>
              </ProtectedRoute>
            } />

            {/* Wildcard Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Router>
        </AuthProvider>
      </LoadingProvider>
    </PwaProvider>
  );
}

export default App;
