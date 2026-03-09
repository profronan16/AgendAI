import React from 'react';
import { RefreshCw, Save } from 'lucide-react';
import { useSettings } from './hooks/useSettings';
import { GeneralSettingsTab } from './components/GeneralSettingsTab';
import { ScheduleSettingsTab } from './components/ScheduleSettingsTab';
import { KnowledgeBaseTab } from './components/KnowledgeBaseTab';

export const SettingsPage: React.FC = () => {
    const {
        tenant,
        setTenant,
        knowledge,
        loading,
        saving,
        fetchTenantData,
        handleSave,
        handleAddKnowledgeText,
        handleDeleteKnowledge,
        extractTextFromPdf,
        summarizeTextWithAI
    } = useSettings();

    if (loading || !tenant) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
                <RefreshCw className="animate-spin" size={24} />
                <p className="text-sm italic font-medium">Carregando configurações...</p>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">Configurações</h2>
                    <p className="text-slate-500 font-medium">Controle as engrenagens do seu AgendAI.</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={fetchTenantData}
                        className="p-3 bg-white border border-slate-200 text-slate-400 rounded-2xl hover:text-indigo-600 transition-all"
                    >
                        <RefreshCw size={20} />
                    </button>
                    <button
                        onClick={() => handleSave(tenant)}
                        disabled={saving}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-2xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 font-bold"
                    >
                        {saving ? 'Salvando...' : <><Save size={20} /> Salvar Alterações</>}
                    </button>
                </div>
            </div>

            <div className="space-y-12">
                <GeneralSettingsTab tenant={tenant} setTenant={setTenant} />

                <ScheduleSettingsTab tenant={tenant} setTenant={setTenant} />

                <KnowledgeBaseTab
                    tenantId={tenant.id}
                    knowledge={knowledge}
                    handleAddKnowledgeText={handleAddKnowledgeText}
                    handleDeleteKnowledge={handleDeleteKnowledge}
                    extractTextFromPdf={extractTextFromPdf}
                    summarizeTextWithAI={summarizeTextWithAI}
                />
            </div>
        </div>
    );
};
