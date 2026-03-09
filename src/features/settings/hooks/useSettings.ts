import { useState, useEffect } from 'react';
import { getTenant, updateTenant } from '../../../../services/tenantService';
import { getKnowledgeBase, addKnowledgeEntry, deleteKnowledgeEntry } from '../../../../services/knowledgeService';
import { auth } from '../../../../firebase';
import { Tenant, KnowledgeBaseEntry } from '../../../../types';
import * as pdfjsLib from 'pdfjs-dist';
import { GoogleGenAI } from "@google/genai";

// Initialize inside the function to avoid crashing the whole app on load if API key is missing
// const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || '' });

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export const DAYS = [
    { id: 'monday', label: 'Segunda-feira' },
    { id: 'tuesday', label: 'Terça-feira' },
    { id: 'wednesday', label: 'Quarta-feira' },
    { id: 'thursday', label: 'Quinta-feira' },
    { id: 'friday', label: 'Sexta-feira' },
    { id: 'saturday', label: 'Sábado' },
    { id: 'sunday', label: 'Domingo' },
];

export function useSettings() {
    const [tenant, setTenant] = useState<Tenant | null>(null);
    const [knowledge, setKnowledge] = useState<KnowledgeBaseEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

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

    const handleSave = async (updatedTenant: Tenant) => {
        setSaving(true);
        try {
            await updateTenant(updatedTenant.id, updatedTenant);
            setTenant(updatedTenant);
            alert("Configurações salvas com sucesso!");
        } catch (error) {
            console.error("Erro ao salvar:", error);
            alert("Erro ao salvar configurações.");
        } finally {
            setSaving(false);
        }
    };

    const handleAddKnowledgeText = async (tid: string, text: string) => {
        if (!text.trim()) return;
        try {
            await addKnowledgeEntry(tid, text);
            const k = await getKnowledgeBase(tid);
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

    const extractTextFromPdf = async (file: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async () => {
                try {
                    const typedarray = new Uint8Array(reader.result as ArrayBuffer);
                    const pdf = await pdfjsLib.getDocument(typedarray).promise;
                    let fullText = '';
                    for (let i = 1; i <= pdf.numPages; i++) {
                        const page = await pdf.getPage(i);
                        const textContent = await page.getTextContent();
                        const pageText = textContent.items.map((item: any) => item.str).join(' ');
                        fullText += pageText + '\n';
                    }
                    resolve(fullText.trim());
                } catch (error) {
                    reject(error);
                }
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file);
        });
    };

    const summarizeTextWithAI = async (text: string) => {
        const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
        if (!apiKey) {
            alert("A chave de API do Gemini para o frontend (VITE_GEMINI_API_KEY) não está configurada no .env.local.");
            throw new Error("API key not set");
        }

        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: `Extraia as informações mais relevantes deste texto para serem usadas em uma base de conhecimento de atendimento ao cliente. Foque em regras, preços, horários, FAQs e diferenciais. Formate como uma lista de tópicos diretos.\n\nTexto:\n${text.substring(0, 15000)}`,
        });
        return response.text || '';
    };

    return {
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
    };
}
