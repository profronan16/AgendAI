import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Edit3, X, Save, Clock, DollarSign, CheckCircle2, FileText, AlertCircle } from 'lucide-react';
import { Appointment, Service } from '../../../../types';

interface AppointmentModalProps {
    showModal: boolean;
    setShowModal: (show: boolean) => void;
    selectedAppointment: Appointment | null;
    setSelectedAppointment: (app: Appointment | null) => void;
    services: Service[];
    initialDateString: string; // ISO string 
    handleCreate: (customerName: string, serviceId: string, startTime: string, notes: string, onSuccess: () => void) => void;
    handleUpdate: (id: string, customerName: string, serviceId: string, startTime: string, notes: string, price: number, status: 'pending' | 'confirmed' | 'cancelled', onSuccess: () => void) => void;
    handleCancel: (id: string) => void;
    handleConfirmPresence: (id: string) => void;
}

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
    showModal,
    setShowModal,
    selectedAppointment,
    setSelectedAppointment,
    services,
    initialDateString,
    handleCreate,
    handleUpdate,
    handleCancel,
    handleConfirmPresence
}) => {
    const [isEditing, setIsEditing] = useState(false);

    // Form para CREATE
    const [form, setForm] = useState({
        customerName: '',
        serviceId: '',
        startTime: initialDateString,
        notes: ''
    });

    // Form para EDIT
    const [editForm, setEditForm] = useState({
        customerName: '',
        serviceId: '',
        startTime: '',
        notes: '',
        price: 0,
        status: 'confirmed' as 'pending' | 'confirmed' | 'cancelled'
    });

    // Reset forms automatically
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

    useEffect(() => {
        if (!showModal && !selectedAppointment) {
            setForm({ customerName: '', serviceId: '', startTime: initialDateString, notes: '' });
        }
    }, [showModal, selectedAppointment, initialDateString]);

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        handleCreate(form.customerName, form.serviceId, form.startTime, form.notes, () => {
            setShowModal(false);
            setForm({ ...form, customerName: '', notes: '' });
        });
    };

    const submitUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedAppointment) return;
        handleUpdate(
            selectedAppointment.id,
            editForm.customerName,
            editForm.serviceId,
            editForm.startTime,
            editForm.notes,
            editForm.price,
            editForm.status,
            () => {
                setSelectedAppointment(null);
            }
        );
    };

    if (selectedAppointment) {
        return (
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

                    <form onSubmit={submitUpdate}>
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
                                            R$ {selectedAppointment.price ? selectedAppointment.price.toFixed(2) : services.find(s => s.id === selectedAppointment.serviceId)?.price?.toFixed(2) || '0.00'}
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
                                                    onClick={() => {
                                                        handleCancel(selectedAppointment.id);
                                                        setSelectedAppointment(null);
                                                    }}
                                                    className="flex-1 px-6 py-4 border border-red-100 text-red-500 rounded-2xl font-bold hover:bg-red-50 transition-all text-sm flex items-center justify-center gap-2"
                                                >
                                                    <X size={18} /> Cancelar
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        handleConfirmPresence(selectedAppointment.id);
                                                        setSelectedAppointment(null);
                                                    }}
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
        );
    }

    if (showModal) {
        return (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-300">
                <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 border border-slate-100 scale-in-center">
                    <div className="flex justify-between items-center mb-8">
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Novo Agendamento</h3>
                        <button onClick={() => setShowModal(false)} className="p-2 hover:bg-slate-100 rounded-xl"><X size={24} className="text-slate-400" /></button>
                    </div>

                    <form onSubmit={submitCreate} className="space-y-5">
                        <div className="space-y-1.5">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Cliente</label>
                            <div className="relative">
                                <input
                                    required
                                    className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white text-sm"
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
                                onChange={e => {
                                    setForm({ ...form, startTime: e.target.value });
                                }}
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
        );
    }

    return null;
}
