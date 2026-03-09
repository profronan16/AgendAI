import React, { useEffect, useState } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { auth } from './firebase';
import * as firebaseAuth from 'firebase/auth';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Services } from './pages/Services';
import { AppointmentsPage } from './src/features/appointments/AppointmentsPage';
import { AIChat } from './pages/AIChat';
import { LiveChat } from './src/features/live-chat/LiveChat';
import { SettingsPage } from './src/features/settings/SettingsPage';
import { Customers } from './pages/Customers';
import { SuperAdmin } from './pages/SuperAdmin';
import { Reports } from './pages/Reports';
import { TenantReports } from './pages/TenantReports';

import { PrivateRoute } from './src/router/PrivateRoute';

const App: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route path="/superadmin" element={<PrivateRoute requireSuperAdmin><SuperAdmin /></PrivateRoute>} />
        <Route path="/reports" element={<PrivateRoute requireSuperAdmin><Reports /></PrivateRoute>} />
        <Route path="/tenant-reports/:targetTenantId?" element={<PrivateRoute><TenantReports /></PrivateRoute>} />
        <Route path="/services" element={<PrivateRoute><Services /></PrivateRoute>} />
        <Route path="/appointments" element={<PrivateRoute><AppointmentsPage /></PrivateRoute>} />
        <Route path="/customers" element={<PrivateRoute><Customers /></PrivateRoute>} />
        <Route path="/ai-chat" element={<PrivateRoute><AIChat /></PrivateRoute>} />
        <Route path="/live-chat" element={<PrivateRoute><LiveChat /></PrivateRoute>} />
        <Route path="/settings" element={<PrivateRoute><SettingsPage /></PrivateRoute>} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Router>
  );
};

export default App;
