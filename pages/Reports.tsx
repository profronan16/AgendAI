
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllTenants, getTenantMetrics } from '../services/tenantService';
import {
  BarChart3,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Filter,
  Users,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Loader2
} from 'lucide-react';

interface ReportMetrics {
  tenantId: string;
  tenantName: string;
  customers: number;
  revenue: number;
  unpaid: number;
  conversion: string;
}

export const Reports: React.FC = () => {
  const [metrics, setMetrics] = useState<ReportMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const tenants = await getAllTenants();
      const data = await Promise.all(tenants.map(async t => {
        const m = await getTenantMetrics(t.id);
        return {
          tenantId: t.id,
          tenantName: t.name,
          customers: m.totalCustomers,
          revenue: m.monthlyRevenue,
          unpaid: 0, // was pendingPayments locally before extraction
          conversion: ((m.totalAppointments / (m.totalCustomers || 1)) * 10).toFixed(1) + '%'
        };
      }));
      setMetrics(data.sort((a, b) => b.revenue - a.revenue));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const totalRevenue = metrics.reduce((acc, m) => acc + m.revenue, 0);
  const totalUnpaid = metrics.reduce((acc, m) => acc + m.unpaid, 0);

  if (loading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 size={40} className="text-indigo-600 animate-spin" />
      <p className="text-slate-500 font-bold">Consolidando dados financeiros...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Relatórios de Desempenho</h2>
          <p className="text-slate-500 font-medium">Análise macro de faturamento e engajamento da rede AgendAI.</p>
        </div>
        <button className="bg-white border border-slate-200 px-6 py-3 rounded-2xl flex items-center gap-3 font-bold text-slate-700 hover:bg-slate-50 transition-all shadow-sm">
          <Download size={20} /> Exportar CSV
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-indigo-600 p-8 rounded-[2.5rem] text-white shadow-2xl shadow-indigo-200 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <TrendingUp size={120} />
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60 mb-2">Faturamento Total Gerado</p>
            <h3 className="text-4xl font-black mb-6">R$ {totalRevenue.toLocaleString('pt-BR')}</h3>
            <div className="flex items-center gap-2 text-xs font-bold bg-white/20 w-fit px-3 py-1.5 rounded-full backdrop-blur-md">
              <ArrowUpRight size={14} /> +18.4% este mês
            </div>
          </div>

          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
            <h4 className="font-black text-slate-900 mb-6 flex items-center gap-2">
              <AlertCircle size={20} className="text-red-500" /> Alerta de Inadimplência
            </h4>
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total não pago</p>
                  <p className="text-2xl font-black text-slate-900">R$ {totalUnpaid.toLocaleString('pt-BR')}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-red-500">{((totalUnpaid / (totalRevenue || 1)) * 100).toFixed(1)}%</p>
                  <p className="text-[9px] font-black text-slate-400 uppercase">da receita bruta</p>
                </div>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div className="bg-red-500 h-full" style={{ width: `${(totalUnpaid / (totalRevenue || 1)) * 100}%` }}></div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
            <h4 className="font-black text-slate-900 flex items-center gap-3">
              <BarChart3 size={20} className="text-indigo-600" /> Ranking de Performance por Tenant
            </h4>
            <Filter size={20} className="text-slate-400 cursor-pointer" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50/50">
                <tr>
                  <th className="px-8 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Empresa</th>
                  <th className="px-8 py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Clientes</th>
                  <th className="px-8 py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Faturamento</th>
                  <th className="px-8 py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Saúde (Pago)</th>
                  <th className="px-8 py-4 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {metrics.map((m, i) => (
                  <tr key={i} className="hover:bg-indigo-50/20 transition-colors group cursor-pointer" onClick={() => navigate(`/tenant-reports/${m.tenantId}`)}>
                    <td className="px-8 py-5">
                      <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{m.tenantName}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Taxa Conv: {m.conversion}</p>
                    </td>
                    <td className="px-8 py-5 text-center">
                      <span className="text-sm font-bold text-slate-600">{m.customers}</span>
                    </td>
                    <td className="px-8 py-5 text-center">
                      <span className="text-sm font-black text-slate-900">R$ {m.revenue.toLocaleString('pt-BR')}</span>
                    </td>
                    <td className="px-8 py-5 text-center">
                      <div className="flex justify-center">
                        {m.unpaid === 0 ? (
                          <CheckCircle2 size={18} className="text-green-500" />
                        ) : (
                          <span className="text-[10px] font-black text-red-500 bg-red-50 px-2 py-1 rounded-md">
                            R$ {m.unpaid.toLocaleString('pt-BR')} Pend.
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-8 py-5 text-right">
                      <button className="text-slate-300 group-hover:text-indigo-600 transition-all"><ChevronRight size={20} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
