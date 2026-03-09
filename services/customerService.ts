import {
    collection,
    getDocs,
    setDoc,
    doc,
    query,
    where,
    Timestamp
} from "firebase/firestore";
import { db } from "../firebase";
import { Customer } from "../types";

export const getTenantPath = (tenantId: string) => `tenants/${tenantId}`;

export const getCustomers = async (tenantId: string): Promise<Customer[]> => {
    const customersRef = collection(db, `${getTenantPath(tenantId)}/customers`);
    const snapshot = await getDocs(customersRef);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer));
};

export const getCustomerByPhone = async (tenantId: string, phone: string): Promise<Customer | null> => {
    const customersRef = collection(db, `${getTenantPath(tenantId)}/customers`);
    const q = query(customersRef, where("phone", "==", phone));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const docSnap = snapshot.docs[0];
    return { id: docSnap.id, ...docSnap.data() } as Customer;
};

export const upsertCustomer = async (tenantId: string, data: Partial<Customer>): Promise<string> => {
    const customersRef = collection(db, `${getTenantPath(tenantId)}/customers`);

    if (data.phone) {
        const existing = await getCustomerByPhone(tenantId, data.phone);
        if (existing) {
            const docRef = doc(db, `${getTenantPath(tenantId)}/customers/${existing.id}`);
            await setDoc(docRef, { ...data, updatedAt: Timestamp.now() }, { merge: true });
            return existing.id;
        }
    }

    const newRef = doc(customersRef);
    await setDoc(newRef, {
        ...data,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
    });
    return newRef.id;
};
