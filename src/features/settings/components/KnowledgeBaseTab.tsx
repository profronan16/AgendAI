import React, { useState } from 'react';
import { BookOpen, Plus, Loader2, FileText, Check, Trash2, RefreshCw } from 'lucide-react';
import { KnowledgeBaseEntry } from '../../../../types';

interface KnowledgeBaseTabProps {
    tenantId: string;
    knowledge: KnowledgeBaseEntry[];
    handleAddKnowledgeText: (tid: string, text: string) => Promise<void>;
    handleDeleteKnowledge: (id: string) => Promise<void>;
    extractTextFromPdf: (file: File) => Promise<string>;
    summarizeTextWithAI: (text: string) => Promise<string>;
}

export const KnowledgeBaseTab: React.FC<KnowledgeBaseTabProps> = ({
    tenantId,
    knowledge,
    handleAddKnowledgeText,
    handleDeleteKnowledge,
    extractTextFromPdf,
    summarizeTextWithAI
}) => {
    const [newKnowledge, setNewKnowledge] = useState('');
    const [isExtracting, setIsExtracting] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    const [extractedText, setExtractedText] = useState('');
    const [aiSummary, setAiSummary] = useState('');

    const submitText = async () => {
        if (!newKnowledge.trim()) return;
        await handleAddKnowledgeText(tenantId, newKnowledge);
        setNewKnowledge('');
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.type !== 'application/pdf') {
            alert('Por favor, envie apenas arquivos PDF.');
            return;
        }

        setIsExtracting(true);
        try {
            const fullText = await extractTextFromPdf(file);
            if (fullText) {
                setExtractedText(fullText);
                try {
                    const summary = await summarizeTextWithAI(fullText);
                    setAiSummary(summary);
                } catch (err) {
                    console.error("Erro ao resumir com IA:", err);
                }
                setShowPreview(true);
            }
        } catch (error) {
            console.error('Erro ao extrair PDF:', error);
            alert('Erro ao ler o arquivo PDF.');
        } finally {
            setIsExtracting(false);
        }
    };

    const confirmPreview = async (useSummary: boolean) => {
        const contentToSave = useSummary ? aiSummary : extractedText;
        if (contentToSave) {
            await handleAddKnowledgeText(tenantId, contentToSave);
        }
        setShowPreview(false);
        setExtractedText('');
        setAiSummary('');
    };

    return (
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
                            onClick={submitText}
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
                                    onClick={() => confirmPreview(true)}
                                    className="flex-1 bg-indigo-600 text-white py-3 rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2"
                                >
                                    <Check size={16} /> Salvar Resumo Otimizado
                                </button>
                                <button
                                    onClick={() => confirmPreview(false)}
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
    );
};
