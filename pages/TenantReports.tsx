
import React, { useEffect, useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { getAppointments } from '../services/appointmentService';
import { getCustomers } from '../services/customerService';
import { getServices } from '../services/businessService';
import { getTenant } from '../services/tenantService';
import { Appointment, Customer, Service, Tenant } from '../types';
import { auth } from '../firebase';
import {
  BarChart4,
  DollarSign,
  Users,
  CalendarX,
  Download,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  Printer,
  ChevronRight,
  TrendingUp,
  Target,
  Loader2,
  AlertCircle,
  Clock
} from 'lucide-react';
// Fix: Correctly import all required date-fns members
import { format, subDays, startOfDay, parseISO, endOfDay, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';

export const TenantReports: React.FC = () => {
  const { targetTenantId } = useParams<{ targetTenantId?: string }>();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [currentTenant, setCurrentTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [dateRange, setDateRange] = useState({
    start: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    end: format(new Date(), 'yyyy-MM-dd')
  });
  const [filterService, setFilterService] = useState('all');

  const tenantId = targetTenantId || auth.currentUser?.uid;

  // Carrega dados iniciais (clientes e serviços)
  useEffect(() => {
    if (tenantId) {
      setLoading(true);
      Promise.all([
        getCustomers(tenantId),
        getServices(tenantId),
        getTenant(tenantId)
      ]).then(([custs, svcs, t]) => {
        setCustomers(custs);
        setServices(svcs);
        setCurrentTenant(t);
      }).catch(console.error);
    }
  }, [tenantId]);

  // Carrega agendamentos sempre que o filtro de data mudar
  useEffect(() => {
    if (tenantId) {
      fetchAppointments();
    }
  }, [tenantId, dateRange]);

  const fetchAppointments = async () => {
    if (!tenantId) return;
    try {
      // Use named date-fns functions
      const start = startOfDay(parseISO(dateRange.start));
      const end = endOfDay(parseISO(dateRange.end));
      const appts = await getAppointments(tenantId, start, end);
      setAppointments(appts);
    } catch (e) {
      console.error("Erro ao buscar agendamentos:", e);
    } finally {
      setLoading(false);
    }
  };

  const filteredAppts = useMemo(() => {
    return appointments.filter(a => {
      // O filtro de data já é feito no Firestore agora, mas mantemos o de serviço
      return filterService === 'all' || a.serviceId === filterService;
    });
  }, [appointments, filterService]);

  // Regra de Negócio:
  // Recebido = Status 'confirmed' (Presença confirmada)
  // A Receber = Status 'pending' (Agendado mas sem confirmação de presença ainda)
  const completedAppts = filteredAppts.filter(a => a.status === 'confirmed');
  const pendingAppts = filteredAppts.filter(a => a.status === 'pending');
  const cancelledAppts = filteredAppts.filter(a => a.status === 'cancelled');

  const totalReceived = completedAppts.reduce((acc, a) => acc + (a.price || 0), 0);
  const totalToReceive = pendingAppts.reduce((acc, a) => acc + (a.price || 0), 0);
  const totalRevenuePotential = totalReceived + totalToReceive;

  const noShowRate = ((cancelledAppts.length / (filteredAppts.length || 1)) * 100).toFixed(1);

  // Marketing: Origem de Leads
  const leadSources = customers.reduce((acc: any, c) => {
    const source = c.leadSource || 'Direto/Orgânico';
    acc[source] = (acc[source] || 0) + 1;
    return acc;
  }, {});

  // Ranking de Clientes VIP (Baseado no faturamento já recebido)
  const customerSpending = completedAppts.reduce((acc: any, a) => {
    acc[a.customerId] = (acc[a.customerId] || 0) + (a.price || 0);
    return acc;
  }, {});

  const vipCustomers = Object.entries(customerSpending)
    .map(([id, spent]) => ({
      name: customers.find(c => c.id === id)?.name || 'Cliente Removido',
      spent: spent as number
    }))
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 5);

  const handlePrint = () => {
    window.print();
  };

  if (loading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 size={40} className="text-indigo-600 animate-spin" />
      <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Gerando inteligência de negócio...</p>
    </div>
  );

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 print:hidden">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <BarChart4 className="text-indigo-600" />
            {targetTenantId ? `Relatório: ${currentTenant?.name}` : 'Relatórios Estratégicos'}
          </h2>
          <p className="text-slate-500 font-medium">Análise de faturamento e presença do cliente.</p>
        </div>

        <div className="flex flex-wrap gap-3 w-full lg:w-auto bg-white p-3 rounded-[1.5rem] border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-slate-400" />
            <input
              type="date"
              className="text-xs font-bold text-slate-700 outline-none border-none p-1"
              value={dateRange.start}
              onChange={e => setDateRange({ ...dateRange, start: e.target.value })}
            />
            <span className="text-slate-300">/</span>
            <input
              type="date"
              className="text-xs font-bold text-slate-700 outline-none border-none p-1"
              value={dateRange.end}
              onChange={e => setDateRange({ ...dateRange, end: e.target.value })}
            />
          </div>
          <div className="h-6 w-px bg-slate-100 hidden sm:block"></div>
          <select
            className="text-xs font-bold text-slate-600 outline-none bg-transparent"
            value={filterService}
            onChange={e => setFilterService(e.target.value)}
          >
            <option value="all">Todos os Serviços</option>
            {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button
            onClick={handlePrint}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-black text-[10px] uppercase hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95"
          >
            <Printer size={14} /> Salvar PDF
          </button>
        </div>
      </div>

      <div className="hidden print:block text-center border-b-2 border-indigo-600 pb-8 mb-8">
        <h1 className="text-4xl font-black text-indigo-600 mb-2">Relatório Gerencial AgendAI</h1>
        <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">
          Empresa: {currentTenant?.name} | Período: {format(parseISO(dateRange.start), 'dd/MM/yyyy')} até {format(parseISO(dateRange.end), 'dd/MM/yyyy')}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm flex flex-col justify-between group hover:shadow-xl transition-all">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 rounded-2xl bg-green-50 text-green-600">
              <DollarSign size={24} />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Recebido (Confirmados)</p>
            <p className="text-2xl font-black text-slate-900">R$ {totalReceived.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
        </div>

        <div className="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm flex flex-col justify-between group hover:shadow-xl transition-all">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 rounded-2xl bg-orange-50 text-orange-600">
              <Clock size={24} />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">A Receber (Pendentes)</p>
            <p className="text-2xl font-black text-orange-600">R$ {totalToReceive.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
        </div>

        <div className="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm flex flex-col justify-between group hover:shadow-xl transition-all">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 rounded-2xl bg-indigo-50 text-indigo-600">
              <Users size={24} />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Confirmados no Período</p>
            <p className="text-2xl font-black text-slate-900">{completedAppts.length}</p>
          </div>
        </div>

        <div className="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm flex flex-col justify-between group hover:shadow-xl transition-all">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 rounded-2xl bg-red-50 text-red-600">
              <CalendarX size={24} />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Taxa de Faltas (No-Show)</p>
            <p className="text-2xl font-black text-slate-900">{noShowRate}%</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
          <div className="p-8 border-b border-slate-100 bg-slate-50/30 flex items-center justify-between">
            <h4 className="font-black text-slate-900 flex items-center gap-3">
              <DollarSign size={20} className="text-indigo-600" /> Saúde Financeira e Presença
            </h4>
          </div>
          <div className="p-8 space-y-8 flex-1">
            <div className="flex justify-between items-center bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Receita Confirmada</p>
                <p className="text-xl font-black text-green-600">R$ {totalReceived.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Receita Prevista</p>
                <p className="text-xl font-black text-slate-400">R$ {totalRevenuePotential.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
              </div>
            </div>

            <div className="space-y-4">
              <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Aproveitamento da Agenda</h5>
              <div className="w-full bg-slate-100 h-4 rounded-full overflow-hidden flex">
                <div className="bg-green-500 h-full" style={{ width: `${(totalReceived / (totalRevenuePotential || 1)) * 100}%` }}></div>
                <div className="bg-orange-400 h-full" style={{ width: `${(totalToReceive / (totalRevenuePotential || 1)) * 100}%` }}></div>
              </div>
              <div className="flex gap-6">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span className="text-xs font-bold text-slate-600">Confirmados ({((totalReceived / (totalRevenuePotential || 1)) * 100).toFixed(0)}%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-orange-400 rounded-full"></div>
                  <span className="text-xs font-bold text-slate-600">Pendentes ({((totalToReceive / (totalRevenuePotential || 1)) * 100).toFixed(0)}%)</span>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <div className="bg-indigo-50 p-6 rounded-[2rem] border border-indigo-100 flex items-center gap-4">
                <AlertCircle className="text-indigo-600" />
                <p className="text-xs font-medium text-indigo-700 leading-relaxed">
                  <b>Insight:</b> Confirmar a presença de <b>{pendingAppts.length} clientes</b> pendentes pode converter até <b>R$ {totalToReceive.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</b> em receita líquida.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
          <div className="p-8 border-b border-slate-100 bg-slate-50/30 flex items-center justify-between">
            <h4 className="font-black text-slate-900 flex items-center gap-3">
              <TrendingUp size={20} className="text-indigo-600" /> Clientes VIP (Faturamento Confirmado)
            </h4>
          </div>
          <div className="p-8 space-y-8 flex-1">
            <div>
              <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Origem dos Clientes Ativos</h5>
              <div className="flex flex-wrap gap-3">
                {Object.entries(leadSources).map(([source, count]: any) => (
                  <div key={source} className="bg-slate-50 border border-slate-100 px-4 py-2 rounded-2xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{source}</p>
                    <p className="text-sm font-black text-slate-800">{count} Leads</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Ranking Clientes (Receita Paga)</h5>
              <div className="space-y-3">
                {vipCustomers.map((cust, i) => (
                  <div key={i} className="flex items-center justify-between p-4 bg-slate-50 hover:bg-white border border-transparent hover:border-slate-100 rounded-2xl transition-all group">
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center text-xs font-black">
                        #{i + 1}
                      </div>
                      <p className="text-sm font-bold text-slate-700">{cust.name}</p>
                    </div>
                    <p className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors">R$ {cust.spent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
        @media print {
          body { background: white !important; }
          .max-w-7xl { max-width: 100% !important; margin: 0 !important; }
          main { height: auto !important; overflow: visible !important; }
          .rounded-[2.5rem], .rounded-[2rem] { border-radius: 8px !important; border: 1px solid #eee !important; box-shadow: none !important; }
          .bg-slate-50 { background-color: #f9fafb !important; -webkit-print-color-adjust: exact; }
        }
      `}} />
    </div>
  );
};
