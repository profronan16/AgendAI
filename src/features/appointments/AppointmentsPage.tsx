import React, { useState } from 'react';
import { format, subMonths, addMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import { LayoutList, ChevronLeft, ChevronRight, CalendarDays, Plus } from 'lucide-react';
import { Appointment } from '../../../types';
import { useAppointments } from './hooks/useAppointments';
import { AppointmentsTable } from './components/AppointmentsTable';
import { AppointmentModal } from './components/AppointmentModal';

export const AppointmentsPage: React.FC = () => {
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');

    const {
        appointments,
        services,
        loading,
        handleCreate,
        handleUpdate,
        handleCancel,
        handleConfirmPresence
    } = useAppointments(selectedDate, viewMode);

    const [showModal, setShowModal] = useState(false);
    const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
    const [initialDateString, setInitialDateString] = useState(format(new Date(), "yyyy-MM-dd'T'HH:mm"));

    const openModalAtDate = (date: Date) => {
        const now = new Date();
        date.setHours(now.getHours(), now.getMinutes());
        setInitialDateString(format(date, "yyyy-MM-dd'T'HH:mm"));
        setShowModal(true);
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Header com Controles */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                <div>
                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">Agenda Profissional</h2>
                    <p className="text-slate-500 font-medium">Controle total dos seus horários e serviços.</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                    <div className="flex bg-white p-1 rounded-2xl border border-slate-200 shadow-sm shrink-0">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-50'}`}
                        >
                            <CalendarDays size={20} />
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-xl transition-all ${viewMode === 'list' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-50'}`}
                        >
                            <LayoutList size={20} />
                        </button>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm flex-1 lg:flex-none">
                        <button onClick={() => setSelectedDate(subMonths(selectedDate, 1))} className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"><ChevronLeft size={18} /></button>
                        <span className="text-sm font-bold text-slate-700 min-w-[120px] text-center capitalize">
                            {format(selectedDate, 'MMMM yyyy', { locale: ptBR })}
                        </span>
                        <button onClick={() => setSelectedDate(addMonths(selectedDate, 1))} className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"><ChevronRight size={18} /></button>
                    </div>

                    <button
                        onClick={() => openModalAtDate(selectedDate)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-2xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-100 font-bold"
                    >
                        <Plus size={20} /> Novo Agendamento
                    </button>
                </div>
            </div>

            <AppointmentsTable
                viewMode={viewMode}
                selectedDate={selectedDate}
                setSelectedDate={setSelectedDate}
                appointments={appointments}
                services={services}
                loading={loading}
                openModalAtDate={openModalAtDate}
                setSelectedAppointment={setSelectedAppointment}
            />

            <AppointmentModal
                showModal={showModal}
                setShowModal={setShowModal}
                selectedAppointment={selectedAppointment}
                setSelectedAppointment={setSelectedAppointment}
                services={services}
                initialDateString={initialDateString}
                handleCreate={handleCreate}
                handleUpdate={handleUpdate}
                handleCancel={handleCancel}
                handleConfirmPresence={handleConfirmPresence}
            />
        </div>
    );
};
