import {
    collection,
    doc,
    getDocs,
    addDoc,
    deleteDoc
} from "firebase/firestore";
import { db } from "../firebase";
import { Service } from "../types";

export const getTenantPath = (tenantId: string) => `tenants/${tenantId}`;

export const getServices = async (tenantId: string): Promise<Service[]> => {
    const servicesRef = collection(db, `${getTenantPath(tenantId)}/services`);
    const snapshot = await getDocs(servicesRef);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Service));
};

export const addService = async (tenantId: string, service: Omit<Service, 'id' | 'tenantId'>) => {
    const servicesRef = collection(db, `${getTenantPath(tenantId)}/services`);
    return addDoc(servicesRef, { ...service, tenantId });
};

export const deleteService = async (tenantId: string, id: string) => {
    const docRef = doc(db, `${getTenantPath(tenantId)}/services/${id}`);
    return deleteDoc(docRef);
};
