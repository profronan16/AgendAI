
import React, { useState, useEffect } from 'react';
import { getTenant, updateTenant } from '../services/tenantService';
import { getKnowledgeBase, addKnowledgeEntry, deleteKnowledgeEntry } from '../services/knowledgeService';
import { auth } from '../firebase';
import { Tenant, KnowledgeBaseEntry } from '../types';
import { Save, Building2, Clock, Smartphone, ShieldCheck, Copy, Check, AlertCircle, RefreshCw, BookOpen, Plus, Trash2, FileText, Loader2, Globe } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Configuração do worker do PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const DAYS = [
  { id: 'monday', label: 'Segunda-feira' },
  { id: 'tuesday', label: 'Terça-feira' },
  { id: 'wednesday', label: 'Quarta-feira' },
  { id: 'thursday', label: 'Quinta-feira' },
  { id: 'friday', label: 'Sexta-feira' },
  { id: 'saturday', label: 'Sábado' },
  { id: 'sunday', label: 'Domingo' },
];

export const Settings: React.FC = () => {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeBaseEntry[]>([]);
  const [newKnowledge, setNewKnowledge] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedText, setExtractedText] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const webhookUrl = "https://webhook-yn5qv6x5tq-uc.a.run.app/";

  useEffect(() => {
    fetchTenantData();
  }, []);

  const fetchTenantData = async () => {
    const tid = auth.currentUser?.uid;
    if (tid) {
      setLoading(true);
      const [t, k] = await Promise.all([
        getTenant(tid),
        getKnowledgeBase(tid)
      ]);

      if (t) {
        setTenant(t);
      } else {
        const newTenant: Tenant = {
          id: tid,
          name: auth.currentUser?.displayName || '',
          ownerId: tid,
          plan: 'trial',
          createdAt: new Date(),
          currency: 'BRL',
          whatsappVerifyToken: 'agendai_secure_token_123',
          businessHours: DAYS.reduce((acc, d) => ({
            ...acc,
            [d.id]: { open: '09:00', close: '18:00', active: true, hasLunchBreak: true, lunchStart: '12:00', lunchEnd: '13:00' }
          }), {})
        };
        setTenant(newTenant);
      }
      setKnowledge(k);
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!tenant) return;
    setSaving(true);
    try {
      await updateTenant(tenant.id, tenant);
      alert("Configurações salvas com sucesso!");
    } catch (error) {
      console.error("Erro ao salvar:", error);
      alert("Erro ao salvar configurações.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddKnowledge = async () => {
    if (!tenant || !newKnowledge.trim()) return;
    try {
      await addKnowledgeEntry(tenant.id, newKnowledge);
      setNewKnowledge('');
      const k = await getKnowledgeBase(tenant.id);
      setKnowledge(k);
    } catch (error) {
      console.error("Erro ao adicionar conhecimento:", error);
    }
  };

  const handleDeleteKnowledge = async (id: string) => {
    if (!tenant) return;
    try {
      await deleteKnowledgeEntry(tenant.id, id);
      const k = await getKnowledgeBase(tenant.id);
      setKnowledge(k);
    } catch (error) {
      console.error("Erro ao excluir conhecimento:", error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const tid = auth.currentUser?.uid;
    if (!file || !tid) return;

    if (file.type !== 'application/pdf') {
      alert('Por favor, envie apenas arquivos PDF.');
      return;
    }

    setIsExtracting(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const typedarray = new Uint8Array(reader.result as ArrayBuffer);
        const pdf = await pdfjsLib.getDocument(typedarray).promise;
        let fullText = '';

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          fullText += pageText + '\n';
        }

        if (fullText.trim()) {
          setExtractedText(fullText.trim());

          // Chamar IA para resumir
          try {
            const response = await ai.models.generateContent({
              model: "gemini-3-flash-preview",
              contents: `Extraia as informações mais relevantes deste texto para serem usadas em uma base de conhecimento de atendimento ao cliente. Foque em regras, preços, horários, FAQs e diferenciais. Formate como uma lista de tópicos diretos.\n\nTexto:\n${fullText.trim().substring(0, 15000)}`, // Limite de segurança para o prompt inicial
            });

            setAiSummary(response.text || '');
            setShowPreview(true);
          } catch (err) {
            console.error("Erro ao resumir com IA:", err);
            // Se falhar o resumo, ainda mostramos o texto integral
            setShowPreview(true);
          }
        }
      };
      reader.readAsArrayBuffer(file);
    } catch (error) {
      console.error('Erro ao extrair PDF:', error);
      alert('Erro ao ler o arquivo PDF.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleConfirmKnowledge = async (useSummary: boolean) => {
    const tid = auth.currentUser?.uid;
    if (!tid) return;

    const contentToSave = useSummary ? aiSummary : extractedText;
    if (!contentToSave) return;

    await addKnowledgeEntry(tid, contentToSave);
    const k = await getKnowledgeBase(tid);
    setKnowledge(k);

    // Reset
    setShowPreview(false);
    setExtractedText('');
    setAiSummary('');
  };

  const copyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const updateHours = (dayId: string, field: string, value: any) => {
    if (!tenant) return;
    setTenant({
      ...tenant,
      businessHours: {
        ...tenant.businessHours,
        [dayId]: { ...tenant.businessHours[dayId], [field]: value }
      }
    });
  };

  if (loading || !tenant) return <div className="p-8 text-center text-slate-500">Carregando configurações...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Configurações</h2>
          <p className="text-slate-500 font-medium">Controle as engrenagens do seu AgendAI.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={fetchTenantData} className="p-3 bg-white border border-slate-200 text-slate-400 rounded-2xl hover:text-indigo-600 transition-all">
            <RefreshCw size={20} />
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-2xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 font-bold"
          >
            {saving ? 'Salvando...' : <><Save size={20} /> Salvar Alterações</>}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm">
            <h3 className="font-black flex items-center gap-3 mb-6 text-slate-900"><Building2 size={20} className="text-indigo-600" /> Dados da Clínica</h3>
            <div className="space-y-5">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Nome Público</label>
                <input
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all font-bold text-sm"
                  value={tenant.name}
                  onChange={e => setTenant({ ...tenant, name: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="bg-indigo-600 p-8 rounded-[2rem] text-white shadow-xl shadow-indigo-100">
            <h3 className="font-black flex items-center gap-3 mb-4"><Smartphone size={20} /> WhatsApp Business</h3>

            <div className="flex gap-2 mb-6 p-1 bg-white/10 rounded-xl">
              <button
                onClick={() => setTenant({ ...tenant, useWhapi: false })}
                className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${!tenant.useWhapi ? 'bg-white text-indigo-600 shadow-sm' : 'text-white/60 hover:text-white'}`}
              >
                Meta API
              </button>
              <button
                onClick={() => setTenant({ ...tenant, useWhapi: true })}
                className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${tenant.useWhapi ? 'bg-white text-indigo-600 shadow-sm' : 'text-white/60 hover:text-white'}`}
              >
                Whapi.cloud
              </button>
            </div>

            {!tenant.useWhapi ? (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                {(!tenant.whatsappNumberId || !tenant.whatsappToken) && (
                  <div className="mb-4 p-3 bg-amber-400/20 border border-amber-400/30 rounded-xl flex items-start gap-3">
                    <AlertCircle size={16} className="shrink-0 mt-1" />
                    <p className="text-[10px] font-bold leading-tight">Atenção: O bot não responderá enquanto o ID e o Token não forem configurados.</p>
                  </div>
                )}
                <div>
                  <label className="text-[9px] font-black text-indigo-200 uppercase tracking-widest ml-1 mb-1 block">Phone Number ID (Meta)</label>
                  <input
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl outline-none focus:bg-white/20 transition-all text-xs font-mono"
                    placeholder="Ex: 940640509139123"
                    value={tenant.whatsappNumberId || ''}
                    onChange={e => setTenant({ ...tenant, whatsappNumberId: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[9px] font-black text-indigo-200 uppercase tracking-widest ml-1 mb-1 block">Permanent Access Token</label>
                  <input
                    type="password"
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl outline-none focus:bg-white/20 transition-all text-xs font-mono"
                    placeholder="EAA..."
                    value={tenant.whatsappToken || ''}
                    onChange={e => setTenant({ ...tenant, whatsappToken: e.target.value })}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                {!tenant.whapiToken && (
                  <div className="mb-4 p-3 bg-emerald-400/20 border border-emerald-400/30 rounded-xl flex items-start gap-3">
                    <AlertCircle size={16} className="shrink-0 mt-1" />
                    <p className="text-[10px] font-bold leading-tight">Dica: O Whapi é mais simples de configurar e não exige aprovação da Meta.</p>
                  </div>
                )}
                <div>
                  <label className="text-[9px] font-black text-indigo-200 uppercase tracking-widest ml-1 mb-1 block">Whapi API Token</label>
                  <input
                    type="password"
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl outline-none focus:bg-white/20 transition-all text-xs font-mono"
                    placeholder="Cole seu token do Whapi aqui"
                    value={tenant.whapiToken || ''}
                    onChange={e => setTenant({ ...tenant, whapiToken: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[9px] font-black text-indigo-200 uppercase tracking-widest ml-1 mb-1 block">Channel ID (Opcional)</label>
                  <input
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl outline-none focus:bg-white/20 transition-all text-xs font-mono"
                    placeholder="ID do canal no Whapi"
                    value={tenant.whapiChannelId || ''}
                    onChange={e => setTenant({ ...tenant, whapiChannelId: e.target.value })}
                  />
                </div>
                <p className="text-[8px] text-indigo-200 font-bold mt-2">
                  * Configure o Webhook no painel do Whapi apontando para a URL à direita.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
              <ShieldCheck size={120} />
            </div>
            <h3 className="font-black flex items-center gap-3 mb-6 text-slate-900">
              <ShieldCheck size={20} className="text-indigo-600" />
              Integração com {tenant.useWhapi ? 'Whapi.cloud' : 'Meta API'}
            </h3>

            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-5">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                  URL de Webhook (Callback)
                </p>
                <div className="flex gap-2">
                  <input readOnly className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs font-mono text-slate-600 font-bold shadow-sm" value={webhookUrl} />
                  <button onClick={copyWebhook} className="px-4 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition-all font-bold text-xs flex items-center gap-2">
                    {copied ? <><Check size={16} /> Copiado</> : <><Copy size={16} /> Copiar</>}
                  </button>
                </div>
                <p className="text-[9px] text-slate-400 mt-2 font-medium">
                  {tenant.useWhapi
                    ? 'Copie esta URL e cole no campo "Webhook URL" no painel do Whapi.cloud.'
                    : 'Copie esta URL e cole no campo "URL de retorno de chamada" no painel da Meta.'}
                  <br />
                  <span className="text-indigo-500 font-bold">Nota:</span> O servidor interno do AgendAÍ já está configurado para processar esta URL e usar sua Base de Conhecimento.
                </p>
              </div>

              {!tenant.useWhapi && (
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Verificar Token (Verify Token)</p>
                  <div className="relative">
                    <input readOnly className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs font-mono text-slate-600 font-bold shadow-sm" value={tenant.whatsappVerifyToken || 'agendai_secure_token_123'} />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <Check size={16} className="text-green-500" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm">
            <h3 className="font-black flex items-center gap-3 mb-6 text-slate-900"><Clock size={20} className="text-indigo-600" /> Horários de Operação</h3>
            <div className="space-y-4">
              {DAYS.map(day => {
                const h = tenant.businessHours[day.id];
                return (
                  <div key={day.id} className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${h.active ? 'bg-slate-50 border-slate-100' : 'bg-slate-100/50 border-slate-200 opacity-60'}`}>
                    <div className="flex items-center gap-3 w-32">
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        checked={h.active}
                        onChange={e => updateHours(day.id, 'active', e.target.checked)}
                      />
                      <span className={`font-bold text-sm ${h.active ? 'text-slate-700' : 'text-slate-400'}`}>{day.label}</span>
                    </div>
                    <div className={`flex items-center gap-4 ${!h.active ? 'pointer-events-none' : ''}`}>
                      <input
                        type="time"
                        disabled={!h.active}
                        className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white outline-none font-bold text-slate-600 disabled:bg-slate-50 disabled:text-slate-300"
                        value={h.open}
                        onChange={e => updateHours(day.id, 'open', e.target.value)}
                      />
                      <span className="text-slate-300 font-bold">às</span>
                      <input
                        type="time"
                        disabled={!h.active}
                        className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white outline-none font-bold text-slate-600 disabled:bg-slate-50 disabled:text-slate-300"
                        value={h.close}
                        onChange={e => updateHours(day.id, 'close', e.target.value)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Base de Conhecimento (RAG) */}
          <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-black flex items-center gap-3 text-slate-900">
                <BookOpen size={20} className="text-indigo-600" />
                Base de Conhecimento (IA)
              </h3>
              <span className="bg-indigo-50 text-indigo-600 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest">
                RAG Ativo
              </span>
            </div>

            <p className="text-slate-500 text-sm mb-6">
              Adicione informações sobre sua empresa (regras, FAQ, diferenciais) para que a IA responda com precisão aos clientes. Você também pode enviar um PDF para extrair o texto.
            </p>

            <div className="space-y-4">
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  <textarea
                    className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all text-sm font-medium min-h-[100px]"
                    placeholder="Ex: Aceitamos cartões Visa e Master. Temos estacionamento gratuito no local."
                    value={newKnowledge}
                    onChange={e => setNewKnowledge(e.target.value)}
                  />
                  <button
                    onClick={handleAddKnowledge}
                    className="bg-indigo-600 text-white p-4 rounded-2xl self-end hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                  >
                    <Plus size={24} />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-white border-2 border-dashed border-slate-200 rounded-2xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-all group">
                    {isExtracting ? (
                      <><Loader2 size={18} className="animate-spin text-indigo-600" /> <span className="text-xs font-bold text-indigo-600">Extraindo e analisando com IA...</span></>
                    ) : (
                      <><FileText size={18} className="text-slate-400 group-hover:text-indigo-600" /> <span className="text-xs font-bold text-slate-500 group-hover:text-indigo-600">Enviar PDF para análise inteligente</span></>
                    )}
                    <input type="file" accept=".pdf" className="hidden" onChange={handleFileUpload} disabled={isExtracting} />
                  </label>
                </div>

                {showPreview && (
                  <div className="mt-4 p-6 bg-indigo-50 rounded-[2rem] border border-indigo-100 animate-in zoom-in-95 duration-300">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest flex items-center gap-2">
                        <RefreshCw size={14} className="animate-spin-slow" /> Análise da IA Concluída
                      </h4>
                      <button onClick={() => setShowPreview(false)} className="text-indigo-300 hover:text-indigo-600 transition-all">
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      <div className="bg-white p-4 rounded-2xl border border-indigo-100">
                        <p className="text-[9px] font-black text-slate-400 uppercase mb-2">Resumo Sugerido (IA)</p>
                        <div className="text-[11px] text-slate-600 font-medium leading-relaxed max-h-[200px] overflow-y-auto whitespace-pre-wrap">
                          {aiSummary || "Não foi possível gerar um resumo automático."}
                        </div>
                      </div>
                      <div className="bg-white/50 p-4 rounded-2xl border border-indigo-50">
                        <p className="text-[9px] font-black text-slate-400 uppercase mb-2">Texto Integral Extraído</p>
                        <div className="text-[10px] text-slate-400 font-medium leading-relaxed max-h-[200px] overflow-y-auto">
                          {extractedText}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => handleConfirmKnowledge(true)}
                        className="flex-1 bg-indigo-600 text-white py-3 rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2"
                      >
                        <Check size={16} /> Salvar Resumo Otimizado
                      </button>
                      <button
                        onClick={() => handleConfirmKnowledge(false)}
                        className="flex-1 bg-white text-slate-600 border border-slate-200 py-3 rounded-xl text-xs font-bold hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
                      >
                        Salvar Texto Integral
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                {knowledge.map((item) => (
                  <div key={item.id} className="group p-4 bg-slate-50 rounded-2xl border border-slate-100 flex justify-between items-start gap-4 hover:border-indigo-200 transition-all">
                    <p className="text-sm text-slate-600 font-medium leading-relaxed">{item.content}</p>
                    <button
                      onClick={() => handleDeleteKnowledge(item.id)}
                      className="text-slate-300 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
                {knowledge.length === 0 && (
                  <div className="text-center py-8 border-2 border-dashed border-slate-100 rounded-2xl">
                    <p className="text-slate-400 text-xs font-bold">Nenhuma informação cadastrada ainda.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
