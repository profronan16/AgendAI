
import React, { useState, useEffect, useMemo } from 'react';
import { getAppointments, createAppointment, cancelAppointment, updateAppointment } from '../services/appointmentService';
import { getServices } from '../services/businessService';
import { upsertCustomer } from '../services/customerService';
import { Appointment, Service } from '../types';
import { auth, db } from '../firebase';
// Fix: Correctly import all required date-fns members
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMinutes,
  subMonths,
  addMonths,
  isSameDay,
  isToday,
  isSameMonth,
  startOfDay,
  endOfDay
} from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import {
  Plus,
  X,
  Calendar as CalendarIcon,
  LayoutList,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  CheckCircle2,
  CalendarDays,
  DollarSign,
  FileText,
  AlertCircle,
  Edit3,
  Save,
  Trash2
} from 'lucide-react';
import { Timestamp, doc, updateDoc } from 'firebase/firestore';

export const Appointments: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    customerName: '',
    serviceId: '',
    startTime: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    notes: ''
  });

  const [editForm, setEditForm] = useState({
    customerName: '',
    serviceId: '',
    startTime: '',
    notes: '',
    price: 0,
    status: 'confirmed' as 'pending' | 'confirmed' | 'cancelled'
  });

  const tenantId = auth.currentUser?.uid;

  useEffect(() => {
    if (tenantId) {
      fetchData();
    }
  }, [tenantId, selectedDate, viewMode]);

  useEffect(() => {
    if (selectedAppointment) {
      setEditForm({
        customerName: selectedAppointment.customerName,
        serviceId: selectedAppointment.serviceId,
        startTime: format(selectedAppointment.startTime.toDate(), "yyyy-MM-dd'T'HH:mm"),
        notes: selectedAppointment.notes || '',
        price: selectedAppointment.price || 0,
        status: selectedAppointment.status
      });
      setIsEditing(false);
    }
  }, [selectedAppointment]);

  const fetchData = async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      // Use named date-fns functions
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
  };

  const calendarDays = useMemo(() => {
    // Use named date-fns functions
    const start = startOfWeek(startOfMonth(selectedDate), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(selectedDate), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [selectedDate]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setError('');

    const start = new Date(form.startTime);
    const service = services.find(s => s.id === form.serviceId);
    if (!service) return;

    // Use named date-fns function
    const end = addMinutes(start, service.durationMinutes);

    try {
      const customerId = await upsertCustomer(tenantId, { name: form.customerName });
      await createAppointment(tenantId, {
        customerId,
        customerName: form.customerName,
        serviceId: form.serviceId,
        startTime: Timestamp.fromDate(start),
        endTime: Timestamp.fromDate(end),
        status: 'confirmed',
        notes: form.notes,
        price: service.price
      });
      setShowModal(false);
      setForm({ customerName: '', serviceId: '', startTime: format(new Date(), "yyyy-MM-dd'T'HH:mm"), notes: '' });
      fetchData();
    } catch (err: any) {
      setError(err.message || 'Erro ao agendar.');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId || !selectedAppointment) return;

    const start = new Date(editForm.startTime);
    const service = services.find(s => s.id === editForm.serviceId);
    if (!service) return;
    // Use named date-fns function
    const end = addMinutes(start, service.durationMinutes);

    try {
      await updateAppointment(tenantId, selectedAppointment.id, {
        customerName: editForm.customerName,
        serviceId: editForm.serviceId,
        startTime: Timestamp.fromDate(start),
        endTime: Timestamp.fromDate(end),
        notes: editForm.notes,
        price: editForm.price,
        status: editForm.status
      });
      setSelectedAppointment(null);
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancel = async (id: string) => {
    if (!tenantId || !confirm("Deseja realmente cancelar este agendamento?")) return;
    await cancelAppointment(tenantId, id);
    setSelectedAppointment(null);
    fetchData();
  };

  const handleConfirmPresence = async (id: string) => {
    if (!tenantId) return;
    try {
      const docRef = doc(db, `tenants/${tenantId}/appointments`, id);
      await updateDoc(docRef, { status: 'confirmed' });
      setSelectedAppointment(null);
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const openModalAtDate = (date: Date) => {
    const now = new Date();
    date.setHours(now.getHours(), now.getMinutes());
    setForm({ ...form, startTime: format(date, "yyyy-MM-dd'T'HH:mm") });
    setShowModal(true);
  };

  const dailyAppointments = appointments.filter(a => isSameDay(a.startTime.toDate(), selectedDate));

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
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
                  className={`min-h-[100px] p-2 border-b border-r border-slate-50 transition-all cursor-pointer relative group ${!isCurrentMonth ? 'bg-slate-50/30' : 'hover:bg-indigo-50/30'
                    } ${isSelected ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-500/20' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className={`text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full ${isToday(day) ? 'bg-indigo-600 text-white shadow-lg' : isSelected ? 'text-indigo-600' : isCurrentMonth ? 'text-slate-700' : 'text-slate-300'
                      }`}>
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
                        className={`text-[10px] px-1.5 py-0.5 rounded-md truncate font-medium cursor-pointer hover:brightness-95 transition-all ${appt.status === 'confirmed' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'
                          }`}>
                        {format(appt.startTime.toDate(), 'HH:mm')} {appt.customerName}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`${viewMode === 'grid' ? 'lg:col-span-4' : 'lg:col-span-12'} space-y-6`}>
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden flex flex-col h-full min-h-[500px]">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">Agenda do Dia</h3>
                <p className="text-xs text-slate-500 font-medium">{format(selectedDate, "EEEE, dd 'de' MMMM", { locale: ptBR })}</p>
              </div>
              <div className="bg-indigo-100 text-indigo-600 p-2 rounded-xl">
                <CalendarIcon size={18} />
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

      {/* Modal Detalhes do Agendamento / Edição */}
      {selectedAppointment && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-100 scale-in-center">
            <div className="p-8 bg-slate-50 border-b border-slate-100 flex justify-between items-start">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-indigo-600 text-white rounded-2xl flex items-center justify-center text-xl font-black">
                  {isEditing ? <Edit3 size={24} /> : (editForm.customerName.charAt(0).toUpperCase())}
                </div>
                <div>
                  {isEditing ? (
                    <input
                      className="text-xl font-black text-slate-900 bg-transparent border-b-2 border-indigo-200 outline-none w-full"
                      value={editForm.customerName}
                      onChange={e => setEditForm({ ...editForm, customerName: e.target.value })}
                    />
                  ) : (
                    <h3 className="text-xl font-black text-slate-900 leading-tight">{selectedAppointment.customerName}</h3>
                  )}
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${editForm.status === 'confirmed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                      {editForm.status === 'confirmed' ? 'Confirmado' : editForm.status === 'cancelled' ? 'Cancelado' : 'Pendente'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!isEditing && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="p-2 bg-white text-indigo-600 rounded-xl shadow-sm hover:bg-indigo-50 transition-all border border-slate-100"
                    title="Editar Agendamento"
                  >
                    <Edit3 size={18} />
                  </button>
                )}
                <button onClick={() => setSelectedAppointment(null)} className="p-2 hover:bg-white rounded-xl shadow-sm transition-all text-slate-400 hover:text-slate-600">
                  <X size={20} />
                </button>
              </div>
            </div>

            <form onSubmit={handleUpdate}>
              <div className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Clock size={12} /> Horário
                    </label>
                    {isEditing ? (
                      <input
                        type="datetime-local"
                        className="w-full text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl outline-none"
                        value={editForm.startTime}
                        onChange={e => setEditForm({ ...editForm, startTime: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm font-bold text-slate-700">
                        {format(selectedAppointment.startTime.toDate(), "dd/MM/yy 'às' HH:mm")}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <DollarSign size={12} /> Valor
                    </label>
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.01"
                        className="w-full text-sm font-black text-indigo-600 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl outline-none"
                        value={editForm.price}
                        onChange={e => setEditForm({ ...editForm, price: parseFloat(e.target.value) })}
                      />
                    ) : (
                      <p className="text-sm font-black text-indigo-600">
                        R$ {selectedAppointment.price ? selectedAppointment.price.toFixed(2) : services.find(s => s.id === selectedAppointment.serviceId)?.price.toFixed(2)}
                      </p>
                    )}
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <CheckCircle2 size={12} /> Serviço
                    </label>
                    {isEditing ? (
                      <select
                        className="w-full text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl outline-none"
                        value={editForm.serviceId}
                        onChange={e => setEditForm({ ...editForm, serviceId: e.target.value })}
                      >
                        {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    ) : (
                      <p className="text-sm font-bold text-slate-700">
                        {services.find(s => s.id === selectedAppointment.serviceId)?.name}
                      </p>
                    )}
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <FileText size={12} /> Observações
                    </label>
                    {isEditing ? (
                      <textarea
                        className="w-full bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs text-slate-600 min-h-[80px] outline-none focus:ring-2 focus:ring-indigo-500"
                        value={editForm.notes}
                        onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                      />
                    ) : (
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-xs text-slate-600 min-h-[80px]">
                        {selectedAppointment.notes || "Nenhuma observação registrada."}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="flex-1 px-6 py-4 border border-slate-200 text-slate-600 rounded-2xl font-bold hover:bg-slate-50 transition-all text-sm"
                      >
                        Cancelar Edição
                      </button>
                      <button
                        type="submit"
                        className="flex-1 px-6 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all text-sm flex items-center justify-center gap-2"
                      >
                        <Save size={18} /> Salvar Alterações
                      </button>
                    </>
                  ) : (
                    <>
                      {selectedAppointment.status !== 'cancelled' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCancel(selectedAppointment.id)}
                            className="flex-1 px-6 py-4 border border-red-100 text-red-500 rounded-2xl font-bold hover:bg-red-50 transition-all text-sm flex items-center justify-center gap-2"
                          >
                            <X size={18} /> Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmPresence(selectedAppointment.id)}
                            className="flex-1 px-6 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all text-sm flex items-center justify-center gap-2"
                          >
                            <CheckCircle2 size={18} /> Confirmar
                          </button>
                        </>
                      ) : (
                        <div className="w-full p-4 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center gap-2 text-sm font-bold">
                          <AlertCircle size={18} /> Agendamento Cancelado
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Criar Agendamento */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 border border-slate-100 scale-in-center">
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">Novo Agendamento</h3>
              <button onClick={() => setShowModal(false)} className="p-2 hover:bg-slate-100 rounded-xl"><X size={24} className="text-slate-400" /></button>
            </div>

            <form onSubmit={handleCreate} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Cliente</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    required
                    className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white text-sm"
                    value={form.customerName}
                    onChange={e => setForm({ ...form, customerName: e.target.value })}
                    placeholder="Nome do cliente"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Serviço</label>
                <select
                  required
                  className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm appearance-none"
                  value={form.serviceId}
                  onChange={e => setForm({ ...form, serviceId: e.target.value })}
                >
                  <option value="">Selecione o serviço...</option>
                  {services.map(s => <option key={s.id} value={s.id}>{s.name} - R$ {s.price}</option>)}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Data e Hora</label>
                <input
                  required
                  type="datetime-local"
                  className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                  value={form.startTime}
                  onChange={e => setForm({ ...form, startTime: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Observações</label>
                <textarea
                  className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm min-h-[80px]"
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  placeholder="Ex: Cliente tem preferência por tal..."
                />
              </div>

              <div className="flex gap-4 pt-6">
                <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100">
                  Agendar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
