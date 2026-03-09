import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Activity } from '../types';

export const getRecentActivities = async (tenantId: string, max: number = 10): Promise<Activity[]> => {
    const ref = collection(db, `tenants/${tenantId}/activities`);
    const q = query(ref, orderBy('timestamp', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Activity));
};
