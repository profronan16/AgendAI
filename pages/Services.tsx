
import React, { useState, useEffect } from 'react';
import { getServices, addService, deleteService } from '../services/businessService';
import { Service } from '../types';
import { auth } from '../firebase';
import { Plus, Trash2, Scissors, Info } from 'lucide-react';

export const Services: React.FC = () => {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newService, setNewService] = useState({ name: '', description: '', durationMinutes: 30, price: 0 });

  const tenantId = auth.currentUser?.uid;

  useEffect(() => {
    if (tenantId) fetchServices();
  }, [tenantId]);

  const fetchServices = async () => {
    if (!tenantId) return;
    const data = await getServices(tenantId);
    setServices(data);
    setLoading(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    // Add missing active property required by Service type
    await addService(tenantId, { ...newService, active: true });
    setNewService({ name: '', description: '', durationMinutes: 30, price: 0 });
    setShowModal(false);
    fetchServices();
  };

  const handleDelete = async (id: string) => {
    if (!tenantId || !confirm("Remover este serviço?")) return;
    await deleteService(tenantId, id);
    fetchServices();
  };

  if (loading) return <div className="p-8">Carregando serviços...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Serviços</h2>
          <p className="text-slate-500">Gerencie o que você oferece aos seus clientes.</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 transition-colors"
        >
          <Plus size={20} /> Novo Serviço
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {services.map(svc => (
          <div key={svc.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm group hover:border-indigo-300 transition-all flex flex-col">
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                <Scissors size={24} />
              </div>
              <button onClick={() => handleDelete(svc.id)} className="text-slate-300 hover:text-red-600 transition-colors">
                <Trash2 size={20} />
              </button>
            </div>
            <h3 className="text-lg font-bold text-slate-900">{svc.name}</h3>
            {svc.description && (
              <p className="text-slate-500 text-sm mt-2 line-clamp-2 flex-1">{svc.description}</p>
            )}
            <div className="mt-4 flex items-center justify-between text-sm pt-4 border-t border-slate-50">
              <span className="text-slate-500 flex items-center gap-1">
                {svc.durationMinutes} min
              </span>
              <span className="font-bold text-indigo-600 text-lg">R$ {svc.price.toFixed(2)}</span>
            </div>
          </div>
        ))}
        {services.length === 0 && (
          <div className="col-span-full py-12 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl text-slate-400">
            <Info size={40} className="mb-2" />
            <p>Você ainda não cadastrou nenhum serviço.</p>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8">
            <h3 className="text-xl font-bold mb-6">Novo Serviço</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nome do Serviço</label>
                <input
                  required
                  type="text"
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={newService.name}
                  onChange={e => setNewService({ ...newService, name: e.target.value })}
                  placeholder="Ex: Corte de Cabelo"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Descrição (Opcional)</label>
                <textarea
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none min-h-[80px]"
                  value={newService.description}
                  onChange={e => setNewService({ ...newService, description: e.target.value })}
                  placeholder="Explique o que está incluído neste serviço..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Duração (min)</label>
                  <input
                    required
                    type="number"
                    className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={newService.durationMinutes}
                    onChange={e => setNewService({ ...newService, durationMinutes: parseInt(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Preço (R$)</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={newService.price}
                    onChange={e => setNewService({ ...newService, price: parseFloat(e.target.value) })}
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
