import React, { useState } from 'react';
import { Building2, Smartphone, ShieldCheck, Check, Copy, AlertCircle } from 'lucide-react';
import { Tenant } from '../../../../types';

interface GeneralSettingsTabProps {
    tenant: Tenant;
    setTenant: (tenant: Tenant) => void;
}

export const GeneralSettingsTab: React.FC<GeneralSettingsTabProps> = ({ tenant, setTenant }) => {
    const [copied, setCopied] = useState(false);
    const webhookUrl = "https://webhook-yn5qv6x5tq-uc.a.run.app/";

    const copyWebhook = () => {
        navigator.clipboard.writeText(webhookUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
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
            </div>
        </div>
    );
};
