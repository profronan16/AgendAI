import React, { useEffect, useState } from 'react';
import { db } from '../../../firebase';
import { collection, query, orderBy, getDocs, where, Timestamp } from 'firebase/firestore';
import { X, Calendar, Activity, Clock, User, Phone, Mail, MapPin, Star, History, MessageSquare, Smartphone } from 'lucide-react';
import { Customer, Appointment, Activity as ActivityType } from '../../../types';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';

interface Props {
    customer: Customer;
    onClose: () => void;
    onOpenChat: () => void;
}

export const CustomerDetailsModal: React.FC<Props> = ({ customer, onClose, onOpenChat }) => {
    const [timeline, setTimeline] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchTimeline = async () => {
            const tenantId = customer.tenantId;
            const customerId = customer.id;

            try {
                const [apptsSnap, logsSnap] = await Promise.all([
                    getDocs(query(collection(db, `tenants/${tenantId}/appointments`), where('customerId', '==', customerId), orderBy('startTime', 'desc'))),
                    getDocs(query(collection(db, `tenants/${tenantId}/customers/${customerId}/logs`), orderBy('timestamp', 'desc')))
                ]);

                const appts = apptsSnap.docs.map(d => ({ ...d.data(), type: 'appointment', sortKey: d.data().startTime }));
                const logs = logsSnap.docs.map(d => ({ ...d.data(), type: 'log', sortKey: d.data().timestamp }));

                const combined = [...appts, ...logs].sort((a, b) => b.sortKey.toMillis() - a.sortKey.toMillis());
                setTimeline(combined);
            } catch (err) {
                console.error("Erro ao carregar timeline:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchTimeline();
    }, [customer]);

    return (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">

                {/* Header */}
                <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div className="flex items-center gap-6">
                        <div className="h-20 w-20 bg-indigo-600 text-white rounded-3xl flex items-center justify-center text-3xl font-black">
                            {customer.name.substring(0, 1).toUpperCase()}
                        </div>
                        <div>
                            <div className="flex items-center gap-3 mb-1">
                                <h2 className="text-2xl font-black text-slate-900">{customer.name}</h2>
                                {customer.totalAppointments > 5 && (
                                    <span className="flex items-center gap-1 bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                                        <Star size={10} fill="currentColor" /> Cliente VIP
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-500">
                                <span className="flex items-center gap-1.5"><Smartphone size={14} className="text-indigo-600" /> {customer.phone || 'N/A'}</span>
                                <span className="flex items-center gap-1.5"><Mail size={14} className="text-indigo-600" /> {customer.email || 'Não informado'}</span>
                                <span className="flex items-center gap-1.5"><MapPin size={14} className="text-indigo-600" /> {customer.leadSource || 'Orgânico'}</span>
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-3 hover:bg-slate-200 rounded-2xl transition-all text-slate-400">
                        <X size={24} />
                    </button>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                    {/* Stats Sidebar */}
                    <div className="w-full md:w-64 bg-slate-50 p-8 space-y-8 border-r border-slate-100">
                        <div>
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Métricas do Cliente</h4>
                            <div className="space-y-4">
                                <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Total de Visitas</p>
                                    <p className="text-xl font-black text-slate-900">{customer.totalAppointments}</p>
                                </div>
                                <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Primeira Visita</p>
                                    <p className="text-sm font-black text-slate-900">
                                        {customer.createdAt ? format(customer.createdAt.toDate(), 'dd/MM/yyyy') : 'N/A'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="pt-4">
                            <button
                                onClick={onOpenChat}
                                className="w-full bg-indigo-600 text-white p-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all active:scale-95"
                            >
                                <MessageSquare size={16} /> Abrir Chat
                            </button>
                        </div>
                    </div>

                    {/* Timeline Area */}
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-white">
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-8 flex items-center gap-2">
                            <History size={14} /> Cronologia de Jornada (Timeline)
                        </h4>

                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-20 gap-4 opacity-50">
                                <Clock className="animate-spin" />
                                <span className="text-xs font-bold uppercase tracking-widest">Reconstruindo histórico...</span>
                            </div>
                        ) : (
                            <div className="space-y-8 relative">
                                <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-slate-100" />

                                {timeline.length === 0 ? (
                                    <div className="text-center py-10 text-slate-300 italic">Nenhum registro encontrado.</div>
                                ) : (
                                    timeline.map((item, idx) => (
                                        <div key={idx} className="relative pl-14 group">
                                            <div className={`absolute left-[18px] top-1 h-2 w-2 rounded-full border-4 border-white ring-2 z-10 ${item.type === 'appointment' ? 'ring-indigo-600 bg-white' : 'ring-slate-300 bg-slate-300'
                                                }`} />

                                            <div className={`p-5 rounded-3xl border border-slate-100 shadow-sm transition-all hover:shadow-md ${item.type === 'appointment' ? 'bg-indigo-50/30' : 'bg-white'}`}>
                                                <div className="flex justify-between items-start mb-2">
                                                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${item.type === 'appointment' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                                                        }`}>
                                                        {item.type === 'appointment' ? 'Agendamento' : 'Ação de CRM'}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-slate-400">
                                                        {format(item.sortKey.toDate(), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
                                                    </span>
                                                </div>

                                                {item.type === 'appointment' ? (
                                                    <div>
                                                        <p className="font-black text-slate-900 text-sm">
                                                            {item.serviceName || 'Serviço'}
                                                        </p>
                                                        <div className="flex items-center gap-3 mt-2">
                                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${item.status === 'confirmed' ? 'bg-green-50 border-green-100 text-green-700' :
                                                                item.status === 'cancelled' ? 'bg-red-50 border-red-100 text-red-700' : 'bg-amber-50 border-amber-100 text-amber-700'
                                                                }`}>
                                                                {item.status.toUpperCase()}
                                                            </span>
                                                            {item.price && <span className="text-[11px] font-black text-slate-400">R$ {item.price.toFixed(2)}</span>}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        <p className="text-xs font-bold text-slate-700">{item.details}</p>
                                                        <p className="text-[10px] text-slate-400 mt-1 italic uppercase tracking-tighter">{item.action.replace('_', ' ')}</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
