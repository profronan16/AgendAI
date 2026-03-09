import { useState, useEffect, useCallback } from 'react';
import { Appointment, Service } from '../../../../types';
import { getAppointments, createAppointment, updateAppointment, cancelAppointment } from '../../../../services/appointmentService';
import { getServices } from '../../../../services/businessService';
import { upsertCustomer } from '../../../../services/customerService';
import { Timestamp, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../../../firebase';
import { auth } from '../../../../firebase';
import { startOfMonth, endOfMonth, startOfDay, endOfDay, addMinutes } from 'date-fns';

export function useAppointments(selectedDate: Date, viewMode: 'list' | 'grid') {
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [services, setServices] = useState<Service[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const tenantId = auth.currentUser?.uid;

    const fetchData = useCallback(async () => {
        if (!tenantId) return;
        setLoading(true);
        try {
            const start = viewMode === 'grid' ? startOfMonth(selectedDate) : startOfDay(selectedDate);
            const end = viewMode === 'grid' ? endOfMonth(selectedDate) : endOfDay(selectedDate);

            const [appts, svcs] = await Promise.all([
                getAppointments(tenantId, start, end),
                getServices(tenantId)
            ]);
            setAppointments(appts);
            setServices(svcs);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [tenantId, selectedDate, viewMode]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleCreate = async (
        customerName: string,
        serviceId: string,
        startTime: string,
        notes: string,
        onSuccess: () => void
    ) => {
        if (!tenantId) return;
        setError('');

        const start = new Date(startTime);
        const service = services.find(s => s.id === serviceId);
        if (!service) return;

        const end = addMinutes(start, service.durationMinutes);

        try {
            const customerId = await upsertCustomer(tenantId, { name: customerName });
            await createAppointment(tenantId, {
                customerId,
                customerName,
                serviceId,
                startTime: Timestamp.fromDate(start),
                endTime: Timestamp.fromDate(end),
                status: 'confirmed',
                notes,
                price: service.price
            });
            onSuccess();
            fetchData();
        } catch (err: any) {
            setError(err.message || 'Erro ao agendar.');
        }
    };

    const handleUpdate = async (
        id: string,
        customerName: string,
        serviceId: string,
        startTime: string,
        notes: string,
        price: number,
        status: 'pending' | 'confirmed' | 'cancelled',
        onSuccess: () => void
    ) => {
        if (!tenantId) return;

        const start = new Date(startTime);
        const service = services.find(s => s.id === serviceId);
        if (!service) return;

        const end = addMinutes(start, service.durationMinutes);

        try {
            await updateAppointment(tenantId, id, {
                customerName,
                serviceId,
                startTime: Timestamp.fromDate(start),
                endTime: Timestamp.fromDate(end),
                notes,
                price,
                status
            });
            onSuccess();
            fetchData();
        } catch (err) {
            console.error(err);
        }
    };

    const handleCancel = async (id: string) => {
        if (!tenantId || !confirm("Deseja realmente cancelar este agendamento?")) return;
        await cancelAppointment(tenantId, id);
        fetchData();
    };

    const handleConfirmPresence = async (id: string) => {
        if (!tenantId) return;
        try {
            const docRef = doc(db, `tenants/${tenantId}/appointments`, id);
            await updateDoc(docRef, { status: 'confirmed' });
            fetchData();
        } catch (err) {
            console.error(err);
        }
    };

    return {
        appointments,
        services,
        loading,
        error,
        fetchData,
        handleCreate,
        handleUpdate,
        handleCancel,
        handleConfirmPresence
    };
}
