import React, { useState, useEffect, useRef } from 'react';
import { db, auth } from '../../../firebase';
import { collection, query, orderBy, onSnapshot, limit, doc } from 'firebase/firestore';
import { Send, User, Smartphone, Bot, MessageSquare, ShieldAlert, ToggleLeft, ToggleRight } from 'lucide-react';
import { Customer, ChatMessage } from '../../../types';
import { format } from 'date-fns';
import { toggleManualMode, sendWhatsAppManual } from '../../../services/chatService';

export const LiveChat: React.FC = () => {
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [manualMode, setManualMode] = useState(false);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    const tenantId = auth.currentUser?.uid;

    useEffect(() => {
        if (!tenantId) return;

        // Busca clientes que tiveram atividade recente
        const q = query(
            collection(db, `tenants/${tenantId}/customers`),
            orderBy('updatedAt', 'desc'),
            limit(20)
        );

        const unsubscribe = onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as Customer));
            setCustomers(list);
        });

        return () => unsubscribe();
    }, [tenantId]);

    useEffect(() => {
        if (!tenantId || !selectedCustomer) {
            setMessages([]);
            return;
        }

        // Escuta mensagens do cliente selecionado
        const q = query(
            collection(db, `tenants/${tenantId}/customers/${selectedCustomer.id}/messages`),
            orderBy('timestamp', 'asc'),
            limit(50)
        );

        const unsubscribe = onSnapshot(q, (snap) => {
            const msgs = snap.docs.map(d => d.data() as ChatMessage);
            setMessages(msgs);
        });

        // Escuta estado do manualMode
        const stateUnsubscribe = onSnapshot(
            doc(db, `tenants/${tenantId}/customers/${selectedCustomer.id}/state/main`),
            (snap) => {
                if (snap.exists()) {
                    setManualMode(snap.data().manualMode || false);
                }
            }
        );

        return () => {
            unsubscribe();
            stateUnsubscribe();
        };
    }, [tenantId, selectedCustomer]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleToggleManual = async () => {
        if (!tenantId || !selectedCustomer) return;
        setLoading(true);
        try {
            await toggleManualMode(tenantId, selectedCustomer.id, !manualMode, "Intervenção manual via painel");
        } finally {
            setLoading(false);
        }
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || !tenantId || !selectedCustomer || loading) return;

        const text = input.trim();
        setInput('');
        setLoading(true);
        try {
            await sendWhatsAppManual(tenantId, selectedCustomer.id, text);
        } catch (err) {
            console.error(err);
            alert("Erro ao enviar mensagem.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex h-[calc(100vh-120px)] gap-6 max-w-7xl mx-auto">
            {/* Lista de Clientes */}
            <div className="w-80 bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                <div className="p-5 border-b border-slate-100 bg-slate-50/50">
                    <h3 className="font-black text-slate-800 flex items-center gap-2">
                        <MessageSquare size={18} className="text-indigo-600" />
                        Conversas Ativas
                    </h3>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {customers.map(c => (
                        <button
                            key={c.id}
                            onClick={() => setSelectedCustomer(c)}
                            className={`w-full p-4 rounded-2xl flex items-center gap-4 transition-all text-left ${selectedCustomer?.id === c.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'hover:bg-slate-50 text-slate-600'}`}
                        >
                            <div className={`h-11 w-11 rounded-xl flex items-center justify-center font-bold shrink-0 ${selectedCustomer?.id === c.id ? 'bg-white/20' : 'bg-slate-100 text-slate-400'}`}>
                                {c.name.substring(0, 1).toUpperCase()}
                            </div>
                            <div className="overflow-hidden">
                                <p className="font-bold truncate text-sm">{c.name}</p>
                                <p className={`text-[10px] truncate opacity-70`}>{c.phone || 'Conversa Web'}</p>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Janela de Chat */}
            <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col overflow-hidden relative">
                {selectedCustomer ? (
                    <>
                        {/* Header Chat */}
                        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-white z-10">
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold">
                                    {selectedCustomer.name.substring(0, 1).toUpperCase()}
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-900">{selectedCustomer.name}</h4>
                                    <span className="text-[10px] bg-green-50 text-green-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                                        Online no WhatsApp
                                    </span>
                                </div>
                            </div>

                            <button
                                onClick={handleToggleManual}
                                disabled={loading}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all font-bold text-xs ${manualMode ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                            >
                                {manualMode ? <ToggleRight size={20} className="text-amber-600" /> : <ToggleLeft size={20} />}
                                {manualMode ? 'MODO MANUAL ATIVO' : 'IA ATIVA'}
                            </button>
                        </div>

                        {/* Banner Alerta Modo Manual */}
                        {manualMode && (
                            <div className="bg-amber-50 px-5 py-2 border-b border-amber-100 flex items-center gap-2 text-[11px] text-amber-700 font-medium">
                                <ShieldAlert size={14} />
                                A IA está silenciada para este cliente. Suas mensagens serão enviadas diretamente.
                            </div>
                        )}

                        {/* Mensagens */}
                        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30 custom-scrollbar">
                            {messages.map((m, i) => (
                                <div key={i} className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
                                    <div className={`max-w-[75%] p-4 rounded-2xl shadow-sm text-sm leading-relaxed ${m.role === 'user' ? 'bg-white text-slate-800 rounded-tl-none border border-slate-100' : 'bg-indigo-600 text-white rounded-tr-none'}`}>
                                        <div className="flex items-center gap-2 mb-1 opacity-50 text-[10px] font-bold uppercase tracking-widest">
                                            {m.role === 'user' ? <Smartphone size={10} /> : <Bot size={10} />}
                                            {m.role === 'user' ? 'Cliente' : 'Sistema/Admin'}
                                        </div>
                                        {m.text}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Input */}
                        <form onSubmit={handleSendMessage} className="p-5 border-t border-slate-100 bg-white">
                            <div className="flex gap-3 bg-slate-50 p-2 rounded-2xl border border-slate-200 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
                                <input
                                    className="flex-1 px-4 py-3 bg-transparent outline-none text-slate-700 text-sm"
                                    placeholder={manualMode ? "Digite sua mensagem manual..." : "Ative o modo manual para falar com o cliente"}
                                    value={input}
                                    onChange={e => setInput(e.target.value)}
                                    disabled={!manualMode || loading}
                                />
                                <button
                                    type="submit"
                                    disabled={!manualMode || !input.trim() || loading}
                                    className="bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-700 disabled:opacity-20 transition-all active:scale-95"
                                >
                                    <Send size={18} />
                                </button>
                            </div>
                        </form>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-10 text-center">
                        <div className="bg-slate-50 p-6 rounded-full mb-4">
                            <User size={48} className="opacity-20" />
                        </div>
                        <h4 className="font-bold text-slate-600">Nenhuma conversa selecionada</h4>
                        <p className="text-sm max-w-xs mx-auto">Selecione um cliente ao lado para monitorar a IA ou assumir o chat manualmente.</p>
                    </div>
                )}
            </div>
        </div>
    );
};
