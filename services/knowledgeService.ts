import {
    collection,
    doc,
    getDocs,
    addDoc,
    deleteDoc,
    Timestamp
} from "firebase/firestore";
import { db } from "../firebase";
import { KnowledgeBaseEntry } from "../types";

export const getTenantPath = (tenantId: string) => `tenants/${tenantId}`;

export const getKnowledgeBase = async (tenantId: string): Promise<KnowledgeBaseEntry[]> => {
    const kbRef = collection(db, `${getTenantPath(tenantId)}/knowledge`);
    const snapshot = await getDocs(kbRef);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as KnowledgeBaseEntry));
};

export const addKnowledgeEntry = async (tenantId: string, content: string) => {
    const kbRef = collection(db, `${getTenantPath(tenantId)}/knowledge`);
    return addDoc(kbRef, { content, createdAt: Timestamp.now() });
};

export const deleteKnowledgeEntry = async (tenantId: string, id: string) => {
    const docRef = doc(db, `${getTenantPath(tenantId)}/knowledge/${id}`);
    return deleteDoc(docRef);
};
