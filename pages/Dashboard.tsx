
import React, { useEffect, useState } from 'react';
import { getAppointments } from '../services/appointmentService';
import { getServices } from '../services/businessService';
import { Appointment, Service } from '../types';
import { auth } from '../firebase';
import { Calendar, Users, TrendingUp, Clock, DollarSign, Activity, ChevronRight } from 'lucide-react';
// Fix: Correctly import missing members from date-fns
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  addDays,
  format,
  isSameDay
} from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { Activity as ActivityType } from '../types';

type Period = 'day' | 'week' | 'month';

const Sparkline: React.FC<{ data: number[], color: string }> = ({ data, color }) => {
  const max = Math.max(...data, 1);
  const points = data.map((v, i) => `${(i / (data.length - 1)) * 60},${20 - (v / max) * 15}`).join(' ');
  return (
    <svg width="60" height="20" className="opacity-50">
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  );
};

export const Dashboard: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [activities, setActivities] = useState<ActivityType[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>('day');

  useEffect(() => {
    fetchData();
  }, [period]);

  useEffect(() => {
    const tenantId = auth.currentUser?.uid;
    if (!tenantId) return;

    const q = query(
      collection(db, `tenants/${tenantId}/activities`),
      orderBy('timestamp', 'desc'),
      limit(10)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setActivities(snap.docs.map(d => ({ id: d.id, ...d.data() } as ActivityType)));
    });

    return () => unsubscribe();
  }, []);

  const fetchData = async () => {
    const tenantId = auth.currentUser?.uid;
    if (!tenantId) return;

    setLoading(true);
    const now = new Date();
    let start: Date, end: Date;

    // Use named date-fns functions directly
    if (period === 'day') { start = startOfDay(now); end = endOfDay(now); }
    else if (period === 'week') { start = startOfWeek(now, { weekStartsOn: 0 }); end = endOfWeek(now, { weekStartsOn: 0 }); }
    else { start = startOfMonth(now); end = endOfMonth(now); }

    try {
      const [appts, svcs] = await Promise.all([
        getAppointments(tenantId, start, end),
        getServices(tenantId)
      ]);
      setAppointments(appts);
      setServices(svcs);
    } finally {
      setLoading(false);
    }
  };

  const activeAppts = appointments.filter(a => a.status === 'confirmed');
  const revenue = activeAppts.reduce((acc, a) => {
    const svc = services.find(s => s.id === a.serviceId);
    return acc + (svc?.price || 0);
  }, 0);

  const stats = [
    { label: 'Agendamentos', value: activeAppts.length, icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50', spark: [2, 5, 3, 8, 5, 9, activeAppts.length] },
    { label: 'Receita Prevista', value: `R$ ${revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50', spark: [100, 300, 200, 450, 600, 300, revenue / 10] },
    { label: 'Clientes Ativos', value: new Set(activeAppts.map(a => a.customerId)).size, icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-50', spark: [10, 15, 12, 20, 18, 25, new Set(activeAppts.map(a => a.customerId)).size] },
    { label: 'Ocupação', value: `${activeAppts.length > 0 ? Math.min(100, activeAppts.length * 12).toFixed(0) : 0}%`, icon: Activity, color: 'text-orange-600', bg: 'bg-orange-50', spark: [30, 45, 40, 60, 55, 70, activeAppts.length * 10] },
  ];

  const nextDays = Array.from({ length: 5 }, (_, i) => addDays(new Date(), i));

  if (loading) return (
    <div className="p-12 flex flex-col items-center justify-center space-y-4">
      <Clock className="animate-spin text-indigo-600" size={48} />
      <p className="text-slate-500 font-medium italic">Atualizando métricas do seu negócio...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Dashboard de Performance</h2>
          <p className="text-slate-500">Acompanhe seus resultados em tempo real.</p>
        </div>

        <div className="flex bg-white p-1 rounded-2xl border shadow-sm">
          {(['day', 'week', 'month'] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${period === p ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'
                }`}
            >
              {p === 'day' ? 'Hoje' : p === 'week' ? 'Semana' : 'Mês'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4 group hover:shadow-xl transition-all hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <div className={`p-3 rounded-2xl ${stat.bg} ${stat.color}`}>
                <stat.icon size={20} />
              </div>
              <Sparkline data={stat.spark} color={stat.color === 'text-blue-600' ? '#2563eb' : stat.color === 'text-green-600' ? '#16a34a' : stat.color === 'text-indigo-600' ? '#4f46e5' : '#ea580c'} />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{stat.label}</p>
              <p className="text-2xl font-black text-slate-900 tracking-tight">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-3 space-y-8">
          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
            <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
              <TrendingUp size={20} className="text-indigo-600" /> Próximos Agendamentos
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
              {activeAppts.length === 0 ? (
                <div className="col-span-2 text-center py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                  <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Nenhum agendamento ativo</p>
                </div>
              ) : (
                activeAppts.map(appt => (
                  <div key={appt.id} className="flex items-center justify-between p-5 bg-white rounded-3xl border border-slate-100 shadow-sm hover:border-indigo-100 transition-all group">
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center font-bold">
                        {appt.customerName.substring(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{appt.customerName}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">
                          {services.find(s => s.id === appt.serviceId)?.name} • {format(appt.startTime.toDate(), "HH:mm")}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-black text-slate-900 opacity-30 group-hover:opacity-100 transition-opacity">
                        {format(appt.startTime.toDate(), "dd/MM")}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Agenda Rápida</h3>
            <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
              {nextDays.map((date, i) => {
                const count = activeAppts.filter(a => isSameDay(a.startTime.toDate(), date)).length;
                return (
                  <div key={i} className={`min-w-[120px] p-6 rounded-3xl flex flex-col items-center justify-center transition-all ${isSameDay(date, new Date()) ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-200 scale-105' : 'bg-slate-50 text-slate-600 border border-slate-100'}`}>
                    <span className="text-[10px] font-black uppercase tracking-widest mb-1">{format(date, 'EEE', { locale: ptBR })}</span>
                    <span className="text-2xl font-black">{format(date, 'dd')}</span>
                    <span className={`text-[10px] mt-2 font-bold px-2 py-0.5 rounded-full ${isSameDay(date, new Date()) ? 'bg-white/20' : 'bg-slate-200'}`}>
                      {count} agend.
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col h-full">
            <h3 className="text-sm font-black text-slate-900 mb-6 flex items-center gap-2 uppercase tracking-widest">
              <Activity size={16} className="text-rose-500" /> Feed de Atividades
            </h3>
            <div className="flex-1 space-y-6 overflow-y-auto pr-2 custom-scrollbar">
              {activities.length === 0 ? (
                <div className="text-center py-10 opacity-30 italic text-xs">Sem atividades recentes...</div>
              ) : (
                activities.map((act, i) => (
                  <div key={i} className="relative pl-6 border-l-2 border-slate-100 pb-2">
                    <div className={`absolute -left-[7px] top-0 h-3 w-3 rounded-full border-2 border-white ${act.action === 'booking' ? 'bg-green-500' :
                        act.action === 'cancellation' ? 'bg-red-500' :
                          act.action === 'rescheduling' ? 'bg-amber-500' : 'bg-indigo-500'
                      }`} />
                    <p className="text-xs font-black text-slate-800 leading-tight mb-1">{act.customerName}</p>
                    <p className="text-[10px] text-slate-500 font-medium leading-relaxed">{act.details}</p>
                    <span className="text-[9px] text-slate-400 font-bold block mt-1">
                      {format(act.timestamp?.toDate() || new Date(), "HH:mm")}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
