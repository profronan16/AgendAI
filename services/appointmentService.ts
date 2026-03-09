import {
    collection,
    doc,
    getDocs,
    setDoc,
    deleteDoc,
    updateDoc,
    query,
    where,
    orderBy,
    limit,
    Timestamp,
    addDoc
} from "firebase/firestore";
import { db } from "../firebase";
import { Appointment, Service, Tenant } from "../types";
import { startOfDay, endOfDay } from "date-fns";

export const getTenantPath = (tenantId: string) => `tenants/${tenantId}`;

export const getAppointments = async (
    tenantId: string,
    startDate?: Date,
    endDate?: Date
): Promise<Appointment[]> => {
    const appointmentsRef = collection(db, `${getTenantPath(tenantId)}/appointments`);
    let q = query(appointmentsRef, orderBy('startTime', 'asc'));

    if (startDate && endDate) {
        q = query(
            appointmentsRef,
            where('startTime', '>=', Timestamp.fromDate(startDate)),
            where('startTime', '<=', Timestamp.fromDate(endDate)),
            orderBy('startTime', 'asc')
        );
    }

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
};

export const createAppointment = async (
    tenantId: string,
    appointment: Omit<Appointment, 'id' | 'tenantId'>
) => {
    const docRef = collection(db, `${getTenantPath(tenantId)}/appointments`);
    return addDoc(docRef, { ...appointment, tenantId });
};

export const updateAppointment = async (
    tenantId: string,
    id: string,
    data: Partial<Appointment>
) => {
    const docRef = doc(db, `${getTenantPath(tenantId)}/appointments/${id}`);
    return updateDoc(docRef, data);
};

export const cancelAppointment = async (tenantId: string, id: string) => {
    const docRef = doc(db, `${getTenantPath(tenantId)}/appointments/${id}`);
    return deleteDoc(docRef);
};

export const checkAvailability = async (
    tenantId: string,
    startTime: Date,
    endTime: Date,
    tenant?: Tenant
): Promise<{ available: boolean; reason?: string }> => {
    // Converte string HH:mm para minutos desde a meia-noite
    const timeToMinutes = (time: string) => {
        const [h, m] = time.split(':').map(Number);
        return h * 60 + m;
    };

    if (tenant?.businessHours) {
        const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        const dayOfWeek = days[startTime.getDay()];
        const todayHours = tenant.businessHours[dayOfWeek];

        if (!todayHours || !todayHours.open) {
            return { available: false, reason: 'Estabelecimento fechado neste dia' };
        }

        const startMinutes = startTime.getHours() * 60 + startTime.getMinutes();
        const endMinutes = endTime.getHours() * 60 + endTime.getMinutes();

        const openMinutes = timeToMinutes(todayHours.open);
        const closeMinutes = timeToMinutes(todayHours.close);

        if (startMinutes < openMinutes || endMinutes > closeMinutes) {
            return { available: false, reason: 'Fora do horário de funcionamento' };
        }
    }

    const appointmentsRef = collection(db, `${getTenantPath(tenantId)}/appointments`);
    const q = query(
        appointmentsRef,
        where('startTime', '>=', Timestamp.fromDate(startOfDay(startTime))),
        where('startTime', '<=', Timestamp.fromDate(endOfDay(startTime))),
        where('status', 'in', ['scheduled', 'confirmed'])
    );

    const snapshot = await getDocs(q);
    const appointments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));

    const hasConflict = appointments.some(appt => {
        const apptStart = appt.startTime.toDate();
        const apptEnd = appt.endTime.toDate();
        return (
            (startTime >= apptStart && startTime < apptEnd) ||
            (endTime > apptStart && endTime <= apptEnd) ||
            (startTime <= apptStart && endTime >= apptEnd)
        );
    });

    if (hasConflict) {
        return { available: false, reason: 'Horário indisponível' };
    }

    return { available: true };
};
