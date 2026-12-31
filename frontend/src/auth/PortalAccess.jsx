import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';

export const portalRoutes = {
  JOB_SEEKER: '/job-seeker',
  EMPLOYER: '/employer',
  ADMIN: '/admin',
};

export function PortalAccess({ role, session, children }) {
  const { pathname, search, hash } = useLocation();

  if (!session) {
    return <Navigate replace to={role === 'EMPLOYER' ? '/login' : portalRoutes[role] + '/login'} state={{ returnTo: pathname + search + hash }} />;
  }
  if (session.role !== role) {
    return (
      <>
        <h1>Access denied</h1>
        <Link to={portalRoutes[session.role]}>Go to your portal</Link>
      </>
    );
  }
  return children;
}
