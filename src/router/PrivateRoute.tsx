import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { auth } from '../../firebase';
import * as firebaseAuth from 'firebase/auth';
import { Layout } from '../../components/Layout';

export const PrivateRoute: React.FC<{ children: React.ReactNode; requireSuperAdmin?: boolean }> = ({ children, requireSuperAdmin }) => {
    const [user, setUser] = useState<firebaseAuth.User | null>(null);
    const [loading, setLoading] = useState(true);
    const location = useLocation();

    useEffect(() => {
        const unsub = firebaseAuth.onAuthStateChanged(auth, (u) => {
            setUser(u);
            setLoading(false);
        });
        return unsub;
    }, []);

    if (loading) return (
        <div className="h-screen flex items-center justify-center bg-slate-50 flex-col gap-4">
            <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
            <p className="text-slate-400 font-bold tracking-widest text-xs uppercase">Autenticando...</p>
        </div>
    );

    if (!user) return <Navigate to="/login" />;

    const isSuperAdmin = user.email === 'admin@agendai.com';

    if (requireSuperAdmin && !isSuperAdmin) return <Navigate to="/" />;

    if (isSuperAdmin && !requireSuperAdmin && !['reports', 'ai-chat', 'tenant-reports'].some(p => location.pathname.includes(p))) {
        return <Navigate to="/superadmin" />;
    }

    return <Layout>{children}</Layout>;
};
