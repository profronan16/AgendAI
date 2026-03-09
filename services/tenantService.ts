import {
    collection,
    doc,
    getDoc,
    getDocs,
    updateDoc
} from "firebase/firestore";
import { db } from "../firebase";
import { Tenant } from "../types";

export const getTenantPath = (tenantId: string) => `tenants/${tenantId}`;

export const getAllTenants = async (): Promise<Tenant[]> => {
    const tenantsRef = collection(db, 'tenants');
    const snapshot = await getDocs(tenantsRef);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tenant));
};

export const getTenantMetrics = async (tenantId: string) => {
    const customersRef = collection(db, `${getTenantPath(tenantId)}/customers`);
    const appointmentsRef = collection(db, `${getTenantPath(tenantId)}/appointments`);

    const [customersSnap, appointmentsSnap] = await Promise.all([
        getDocs(customersRef),
        getDocs(appointmentsRef)
    ]);

    const appointments = appointmentsSnap.docs.map(d => d.data());
    const now = new Date();
    const currentMonth = now.getMonth();

    const monthlyRevenue = appointments
        .filter(a => {
            const date = a.startTime.toDate();
            return date.getMonth() === currentMonth && a.status === 'completed';
        })
        .reduce((sum, a) => sum + (a.price || 0), 0);

    return {
        totalCustomers: customersSnap.size,
        totalAppointments: appointmentsSnap.size,
        monthlyRevenue
    };
};

export const getTenant = async (tenantId: string): Promise<Tenant | null> => {
    const docRef = doc(db, `tenants/${tenantId}`);
    const snapshot = await getDoc(docRef);
    return snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as Tenant) : null;
};

export const updateTenant = async (tenantId: string, data: Partial<Tenant>) => {
    const docRef = doc(db, `tenants/${tenantId}`);
    return updateDoc(docRef, data);
};

export const updateTenantStatus = async (tenantId: string, status: 'active' | 'suspended') => {
    const docRef = doc(db, `tenants/${tenantId}`);
    return updateDoc(docRef, { status });
};
