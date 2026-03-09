
import React, { useState, useEffect, useRef } from 'react';
import { httpsCallable } from 'firebase/functions';
import { getServices } from '../services/businessService';
import { getTenant } from '../services/tenantService';
import { auth, functions } from '../firebase';
import { Service, AIIntentResponse, Tenant } from '../types';
import { Send, Bot, RefreshCw, Loader2 } from 'lucide-react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export const AIChat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: 'Olá! Sou sua assistente virtual. Como posso ajudar com seu agendamento hoje?' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const tenantId = auth.currentUser?.uid;

  useEffect(() => {
    if (tenantId) loadData();
  }, [tenantId]);

  const loadData = async () => {
    if (!tenantId) return;
    try {
      const [svcs, t] = await Promise.all([getServices(tenantId), getTenant(tenantId)]);
      setServices(svcs);
      setTenant(t);
    } catch (e) {
      console.error("Load error:", e);
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const userMessage = input.trim();
    if (!userMessage || !tenantId || !tenant || isTyping) return;

    setInput('');
    const historyWindow = messages.slice(-12);
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsTyping(true);

    try {
      // Chama a Firebase Function ao invés do serviço local
      const chatFn = httpsCallable(functions, 'chat');
      const result = await chatFn({
        message: userMessage,
        history: historyWindow.map(h => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }]
        })),
        tenantId
      });

      const interpretation = result.data as AIIntentResponse;

      // A lógica de agendamento agora é processada inteiramente no backend (Firebase Functions)
      // O backend já retorna o naturalReply atualizado com a confirmação se o agendamento foi feito.
      const finalReply = interpretation.naturalReply;

      setMessages(prev => [...prev, { role: 'assistant', content: finalReply }]);
    } catch (err) {
      console.error("Chat error:", err);
      setMessages(prev => [...prev, { role: 'assistant', content: "Desculpe, tive um probleminha para processar sua mensagem. Pode tentar de novo?" }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-140px)] flex flex-col bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
      <div className="p-5 bg-indigo-600 text-white flex items-center justify-between shadow-md">
        <div className="flex items-center gap-4">
          <div className="bg-white/20 p-2 rounded-xl backdrop-blur-sm">
            <Bot size={24} />
          </div>
          <div>
            <h3 className="font-bold text-lg leading-none">{tenant?.name || 'Assistente AgendAI'}</h3>
            <p className="text-[10px] mt-1 font-bold opacity-80 uppercase tracking-widest">Atendimento Inteligente</p>
          </div>
        </div>
        <button onClick={loadData} title="Sincronizar Agenda" className="p-2.5 hover:bg-white/10 rounded-xl transition-all active:scale-95"><RefreshCw size={20} /></button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#f8fafc] custom-scrollbar">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-300`}>
            <div className={`flex gap-3 max-w-[85%] ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold shadow-sm ${m.role === 'user' ? 'bg-indigo-100 text-indigo-600' : 'bg-white border text-slate-400'
                }`}>
                {m.role === 'user' ? 'VC' : <Bot size={16} />}
              </div>
              <div className={`p-4 rounded-2xl shadow-sm text-sm leading-relaxed ${m.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white text-slate-800 rounded-tl-none border border-slate-100'
                }`}>
                {m.content}
              </div>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start">
            <div className="flex gap-2 items-center text-slate-400 italic text-[11px] ml-11 bg-white/50 px-4 py-2 rounded-full border border-slate-100">
              <Loader2 className="animate-spin" size={12} />
              Processando solicitação...
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="p-5 bg-white border-t border-slate-100">
        <div className="flex gap-3 items-center bg-slate-50 p-2 rounded-2xl border border-slate-200 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
          <input
            className="flex-1 px-4 py-3 bg-transparent outline-none text-slate-700 text-sm"
            placeholder="Ex: 'Quero marcar um horário às 14h amanhã'"
            value={input}
            onChange={e => setInput(e.target.value)}
            disabled={isTyping}
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            className="bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-all shadow-md shadow-indigo-100 active:scale-95"
          >
            <Send size={18} />
          </button>
        </div>
      </form>
    </div>
  );
};
