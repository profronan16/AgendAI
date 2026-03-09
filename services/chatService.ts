import { functions } from '../firebase';
import { httpsCallable } from 'firebase/functions';

export const toggleManualMode = async (tenantId: string, customerId: string, active: boolean, reason?: string) => {
    const fn = httpsCallable(functions, 'toggleManualMode');
    return fn({ tenantId, customerId, active, reason });
};

export const sendWhatsAppManual = async (tenantId: string, customerId: string, text: string) => {
    const fn = httpsCallable(functions, 'sendWhatsAppManual');
    return fn({ tenantId, customerId, text });
};
