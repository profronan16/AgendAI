
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllTenants, getTenantMetrics, updateTenantStatus, updateTenant } from '../services/tenantService';
import { auth } from '../firebase';
// Use namespace import for auth
import * as firebaseAuth from 'firebase/auth';
import { Tenant } from '../types';
import {
  Building2,
  Users,
  Search,
  ShieldCheck,
  Activity,
  PlusCircle,
  Loader2,
  Lock,
  Unlock,
  DollarSign,
  AlertCircle,
  Edit3,
  X,
  Mail,
  CreditCard,
  Save,
  Key
} from 'lucide-react';
import { format } from 'date-fns';

interface TenantWithMetrics extends Tenant {
  metrics: {
    appointmentCount: number;
    serviceCount: number;
    customerCount: number;
    revenue: number;
    pendingPayments: number;
  }
}

const PLAN_OPTIONS = [
  { id: 'trial', name: 'Free Trial (7 dias)', price: 'R$ 0' },
  { id: 'starter', name: 'AgendAI Start (Agendamentos Ilimitados)', price: 'R$ 49/mês' },
  { id: 'pro', name: 'AgendAI Pro (Com Assistente IA)', price: 'R$ 99/mês' },
  { id: 'business', name: 'AgendAI Business (Multi-secretárias + Relatórios)', price: 'R$ 199/mês' },
];

export const SuperAdmin: React.FC = () => {
  const [tenants, setTenants] = useState<TenantWithMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [editingTenant, setEditingTenant] = useState<TenantWithMetrics | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const allTenants = await getAllTenants();
      const withMetrics = await Promise.all(
        allTenants.map(async (t) => {
          const metrics = await getTenantMetrics(t.id);
          return { ...t, metrics };
        })
      );
      setTenants(withMetrics);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (tenantId: string, currentStatus: string) => {
    if (!confirm(`Deseja realmente ${currentStatus === 'suspended' ? 'ativar' : 'suspender'} esta conta?`)) return;

    setProcessingId(tenantId);
    try {
      const newStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
      await updateTenantStatus(tenantId, newStatus);
      setTenants(prev => prev.map(t => t.id === tenantId ? { ...t, status: newStatus } : t));
    } catch (e) {
      alert("Erro ao alterar status.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant) return;

    setProcessingId(editingTenant.id);
    try {
      const { metrics, ...tenantData } = editingTenant;
      await updateTenant(editingTenant.id, tenantData);
      setTenants(prev => prev.map(t => t.id === editingTenant.id ? editingTenant : t));
      setEditingTenant(null);
    } catch (e) {
      alert("Erro ao salvar alterações.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleResetPassword = async (email: string) => {
    if (!email) return alert("Email não informado para esta conta.");
    if (!confirm(`Enviar link de redefinição de senha para ${email}?`)) return;

    try {
      // Use sendPasswordResetEmail from namespace
      await firebaseAuth.sendPasswordResetEmail(auth, email);
      alert("E-mail de redefinição enviado com sucesso!");
    } catch (e) {
      alert("Erro ao enviar e-mail. Verifique se o e-mail é válido.");
    }
  };

  const filtered = tenants.filter(t =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.ownerEmail?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const stats = [
    { label: 'Empresas Ativas', value: tenants.filter(t => t.status !== 'suspended').length, icon: Building2, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Receita Confirmada Total', value: `R$ ${tenants.reduce((acc, t) => acc + t.metrics.revenue, 0).toLocaleString('pt-BR')}`, icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'A Receber Global', value: `R$ ${tenants.reduce((acc, t) => acc + t.metrics.pendingPayments, 0).toLocaleString('pt-BR')}`, icon: AlertCircle, color: 'text-orange-600', bg: 'bg-orange-50' },
    { label: 'Total Usuários AI', value: tenants.reduce((acc, t) => acc + t.metrics.customerCount, 0), icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  ];

  if (loading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 size={40} className="text-indigo-600 animate-spin" />
      <p className="text-slate-500 font-bold animate-pulse tracking-widest text-xs uppercase">Carregando ecossistema AgendAI...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-12">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Console Master</h2>
          <p className="text-slate-500 font-medium">Gestão centralizada de tenants e faturamento.</p>
        </div>

        <div className="flex gap-3 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-[1.25rem] outline-none focus:ring-4 focus:ring-indigo-500/10 shadow-sm text-sm font-medium"
              placeholder="Empresa ou e-mail..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-6 group hover:shadow-xl transition-all hover:-translate-y-1">
            <div className={`p-4 rounded-2xl ${stat.bg} ${stat.color} group-hover:scale-110 transition-transform`}>
              <stat.icon size={26} />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{stat.label}</p>
              <p className="text-2xl font-black text-slate-900 leading-none">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-2xl overflow-hidden">
        <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h3 className="font-black text-slate-900 flex items-center gap-3">
            <Activity size={22} className="text-indigo-600" /> Diretório de Parceiros
          </h3>
          <span className="text-[10px] bg-indigo-600 text-white px-4 py-1.5 rounded-full font-black uppercase tracking-widest shadow-lg shadow-indigo-100">
            {filtered.length} Empresas Registradas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/30 border-b border-slate-100">
              <tr>
                <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Empresa e Dono</th>
                <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Plano Ativo</th>
                <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Recebido (Pago)</th>
                <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                <th className="px-8 py-5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.map(tenant => (
                <tr key={tenant.id} className="hover:bg-indigo-50/20 transition-colors group">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-5">
                      <div className="w-12 h-12 bg-white border border-slate-100 text-indigo-600 rounded-2xl flex items-center justify-center font-black text-lg shadow-sm group-hover:bg-indigo-600 group-hover:text-white transition-all">
                        {tenant.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-black text-slate-900 group-hover:text-indigo-600 transition-colors">{tenant.name}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight mt-0.5">{tenant.ownerEmail || 'Email não registrado'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full uppercase">
                      {tenant.plan || 'Trial'}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <div>
                      <p className="text-sm font-black text-slate-800">R$ {tenant.metrics.revenue.toLocaleString('pt-BR')}</p>
                      <p className="text-[9px] text-orange-500 font-bold uppercase">A receber: R$ {tenant.metrics.pendingPayments.toLocaleString('pt-BR')}</p>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${tenant.status === 'suspended'
                        ? 'bg-red-50 text-red-600 border-red-100'
                        : 'bg-green-50 text-green-600 border-green-100'
                      }`}>
                      {tenant.status === 'suspended' ? 'Suspenso' : 'Ativo'}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex justify-center gap-3">
                      <button
                        onClick={() => setEditingTenant(tenant)}
                        className="p-3 bg-slate-50 text-slate-600 hover:bg-indigo-600 hover:text-white rounded-2xl shadow-sm transition-all"
                        title="Editar Informações"
                      >
                        <Edit3 size={18} />
                      </button>
                      <button
                        onClick={() => handleToggleStatus(tenant.id, tenant.status || 'active')}
                        disabled={processingId === tenant.id}
                        className={`p-3 rounded-2xl shadow-sm transition-all ${tenant.status === 'suspended'
                            ? 'bg-green-50 text-green-600 hover:bg-green-600 hover:text-white'
                            : 'bg-red-50 text-red-600 hover:bg-red-600 hover:text-white'
                          }`}
                      >
                        {tenant.status === 'suspended' ? <Unlock size={18} /> : <Lock size={18} />}
                      </button>
                      <button
                        onClick={() => navigate(`/tenant-reports/${tenant.id}`)}
                        className="p-3 bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white rounded-2xl shadow-sm transition-all"
                        title="Relatório Detalhado"
                      >
                        <Activity size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Edição */}
      {editingTenant && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-hidden border border-slate-100">
            <div className="p-8 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-xl font-black text-slate-900 flex items-center gap-3">
                <Edit3 className="text-indigo-600" /> Editar Parceiro
              </h3>
              <button onClick={() => setEditingTenant(null)} className="p-2 hover:bg-white rounded-xl text-slate-400">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-8 space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Nome da Empresa</label>
                  <div className="relative">
                    <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      required
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                      value={editingTenant.name}
                      onChange={e => setEditingTenant({ ...editingTenant, name: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Email do Administrador</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      required
                      type="email"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                      value={editingTenant.ownerEmail || ''}
                      onChange={e => setEditingTenant({ ...editingTenant, ownerEmail: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Plano de Pagamento</label>
                  <div className="relative">
                    <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <select
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold appearance-none"
                      value={editingTenant.plan || 'trial'}
                      onChange={e => setEditingTenant({ ...editingTenant, plan: e.target.value as any })}
                    >
                      {PLAN_OPTIONS.map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.name} - {opt.price}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => handleResetPassword(editingTenant.ownerEmail || '')}
                  className="w-full py-3.5 bg-slate-100 text-slate-600 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-2 hover:bg-slate-200 transition-all"
                >
                  <Key size={16} /> Enviar Redefinição de Senha
                </button>

                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setEditingTenant(null)}
                    className="flex-1 py-4 border border-slate-200 text-slate-500 rounded-2xl font-bold hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={processingId === editingTenant.id}
                    className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
                  >
                    {processingId === editingTenant.id ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> Salvar Alterações</>}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
