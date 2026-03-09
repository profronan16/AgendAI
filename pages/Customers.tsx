
import React, { useEffect, useState } from 'react';
import { getCustomers } from '../services/customerService';
import { Customer } from '../types';
import { auth } from '../firebase';
import { Users, Search, Phone, Calendar, Heart, MessageSquare, Smartphone } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { CustomerDetailsModal } from '../src/features/customers/CustomerDetailsModal';

export const Customers: React.FC = () => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const tid = auth.currentUser?.uid;
    if (tid) getCustomers(tid).then(data => {
      setCustomers(data);
      setLoading(false);
    });
  }, []);

  const filtered = customers.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phone?.includes(searchTerm)
  );

  if (loading) return <div className="p-8">Carregando CRM...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">CRM de Clientes</h2>
          <p className="text-slate-500">Conheça melhor quem frequenta seu negócio.</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            className="pl-10 pr-4 py-2 border rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 w-64"
            placeholder="Buscar por nome ou telefone..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {filtered.map(cust => (
          <div
            key={cust.id}
            onClick={() => setSelectedCustomer(cust)}
            className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-6 hover:border-indigo-200 transition-all group cursor-pointer hover:shadow-xl hover:-translate-y-1"
          >
            <div className={`w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-bold shrink-0 uppercase ${cust.leadSource === 'whatsapp' ? 'bg-green-50 text-green-600' : 'bg-indigo-50 text-indigo-600'
              }`}>
              {cust.leadSource === 'whatsapp' ? <Smartphone size={32} /> : cust.name.substring(0, 2)}
            </div>

            <div className="flex-1 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    {cust.name}
                    {cust.genderPreference && (
                      <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full uppercase tracking-tighter">
                        {cust.genderPreference}
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-400">Cliente desde {cust.createdAt ? format(cust.createdAt.toDate(), 'MM/yyyy') : 'Recente'}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-indigo-600">{cust.totalAppointments} Visitas</p>
                  <p className="text-[10px] text-slate-400">Última: {cust.lastVisit ? format(cust.lastVisit.toDate(), 'dd/MM/yy') : '-'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-600 bg-slate-50 p-2 rounded-lg">
                  <Phone size={14} className="text-indigo-400" /> {cust.phone || 'N/A'}
                </div>
                <div className="flex items-center gap-2 text-slate-600 bg-slate-50 p-2 rounded-lg">
                  <Calendar size={14} className="text-indigo-400" /> {cust.birthday || 'N/A'}
                </div>
                <div className="flex items-center gap-2 text-slate-600 bg-slate-50 p-2 rounded-lg">
                  <Heart size={14} className="text-indigo-400" />
                  <span className="capitalize">Origem: {cust.leadSource || 'Site'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600 bg-slate-50 p-2 rounded-lg">
                  <MessageSquare size={14} className="text-indigo-400" /> {cust.notes || 'Sem observações'}
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => navigate('/live-chat')}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all"
                >
                  <MessageSquare size={14} /> Conversar com Cliente
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="py-20 text-center border-2 border-dashed rounded-3xl text-slate-400">
          Nenhum cliente encontrado. Os clientes são adicionados automaticamente após o primeiro chat!
        </div>
      )}

      {selectedCustomer && (
        <CustomerDetailsModal
          customer={selectedCustomer}
          onClose={() => setSelectedCustomer(null)}
          onOpenChat={() => navigate('/live-chat')}
        />
      )}
    </div>
  );
};
