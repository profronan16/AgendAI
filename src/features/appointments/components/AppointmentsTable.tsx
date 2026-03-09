import React, { useMemo } from 'react';
import { format, isSameDay, isToday, isSameMonth, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachDayOfInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import { CheckCircle2, CalendarIcon, Clock, CalendarDays, Plus } from 'lucide-react';
import { Appointment, Service } from '../../../../types';

interface AppointmentsTableProps {
    viewMode: 'grid' | 'list';
    selectedDate: Date;
    setSelectedDate: (d: Date) => void;
    appointments: Appointment[];
    services: Service[];
    loading: boolean;
    openModalAtDate: (date: Date) => void;
    setSelectedAppointment: (app: Appointment) => void;
}

export const AppointmentsTable: React.FC<AppointmentsTableProps> = ({
    viewMode,
    selectedDate,
    setSelectedDate,
    appointments,
    services,
    loading,
    openModalAtDate,
    setSelectedAppointment
}) => {
    const calendarDays = useMemo(() => {
        const start = startOfWeek(startOfMonth(selectedDate), { weekStartsOn: 0 });
        const end = endOfWeek(endOfMonth(selectedDate), { weekStartsOn: 0 });
        return eachDayOfInterval({ start, end });
    }, [selectedDate]);

    const dailyAppointments = appointments.filter(a => isSameDay(a.startTime.toDate(), selectedDate));

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* View de Calendário (Grid) */}
            <div className={`${viewMode === 'grid' ? 'lg:col-span-8' : 'hidden'} bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden`}>
                <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/50">
                    {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                        <div key={d} className="py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">{d}</div>
                    ))}
                </div>
                <div className="grid grid-cols-7">
                    {calendarDays.map((day, i) => {
                        const dayAppts = appointments.filter(a => isSameDay(a.startTime.toDate(), day));
                        const isSelected = isSameDay(day, selectedDate);
                        const isCurrentMonth = isSameMonth(day, selectedDate);

                        return (
                            <div
                                key={i}
                                onClick={() => setSelectedDate(day)}
                                className={`min-h-[100px] p-2 border-b border-r border-slate-50 transition-all cursor-pointer relative group ${!isCurrentMonth ? 'bg-slate-50/30' : 'hover:bg-indigo-50/30'} ${isSelected ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-500/20' : ''}`}
                            >
                                <div className="flex justify-between items-start">
                                    <span className={`text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full ${isToday(day) ? 'bg-indigo-600 text-white shadow-lg' : isSelected ? 'text-indigo-600' : isCurrentMonth ? 'text-slate-700' : 'text-slate-300'}`}>
                                        {format(day, 'd')}
                                    </span>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); openModalAtDate(day); }}
                                        className="opacity-0 group-hover:opacity-100 p-1 bg-white border border-slate-200 rounded-lg text-indigo-600 shadow-sm hover:scale-110 transition-all"
                                    >
                                        <Plus size={14} />
                                    </button>
                                </div>

                                <div className="mt-2 space-y-1">
                                    {dayAppts.slice(0, 3).map(appt => (
                                        <div
                                            key={appt.id}
                                            onClick={(e) => { e.stopPropagation(); setSelectedAppointment(appt); }}
                                            className={`text-[10px] px-1.5 py-0.5 rounded-md truncate font-medium cursor-pointer hover:brightness-95 transition-all ${appt.status === 'confirmed' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}
                                        >
                                            {format(appt.startTime.toDate(), 'HH:mm')} {appt.customerName}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Lista Diária de Agendamentos (List e lateral do Grid) */}
            <div className={`${viewMode === 'grid' ? 'lg:col-span-4' : 'lg:col-span-12'} space-y-6`}>
                <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden flex flex-col h-full min-h-[500px]">
                    <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                        <div>
                            <h3 className="font-bold text-slate-900">Agenda do Dia</h3>
                            <p className="text-xs text-slate-500 font-medium">{format(selectedDate, "EEEE, dd 'de' MMMM", { locale: ptBR })}</p>
                        </div>
                        <div className="bg-indigo-100 text-indigo-600 p-2 rounded-xl">
                            {viewMode === 'grid' ? <CalendarIcon size={18} /> : <CalendarDays size={18} />}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
                                <Clock className="animate-spin" size={24} />
                                <p className="text-sm italic font-medium">Carregando horários...</p>
                            </div>
                        ) : dailyAppointments.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 text-slate-300 gap-4 text-center px-6">
                                <div className="bg-slate-50 p-4 rounded-full">
                                    <CalendarDays size={40} />
                                </div>
                                <p className="text-sm font-medium">Nenhum compromisso para hoje.</p>
                            </div>
                        ) : (
                            dailyAppointments.map(appt => (
                                <div
                                    key={appt.id}
                                    onClick={() => setSelectedAppointment(appt)}
                                    className="group relative bg-white p-4 rounded-2xl border border-slate-100 hover:border-indigo-200 hover:shadow-md transition-all cursor-pointer"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="flex flex-col items-center justify-center min-w-[60px] py-1 bg-slate-50 rounded-xl group-hover:bg-indigo-50 transition-colors">
                                            <span className="text-sm font-black text-indigo-600">{format(appt.startTime.toDate(), 'HH:mm')}</span>
                                            <span className="text-[9px] text-slate-400 font-bold uppercase">Início</span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="font-bold text-slate-900 truncate">{appt.customerName}</h4>
                                            <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                                                <CheckCircle2 size={12} className="text-indigo-500" />
                                                {services.find(s => s.id === appt.serviceId)?.name}
                                            </p>
                                        </div>
                                        <span className={`w-2 h-2 rounded-full ${appt.status === 'confirmed' ? 'bg-green-400' : 'bg-red-400'}`}></span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
