import React from 'react';
import { Clock } from 'lucide-react';
import { Tenant } from '../../../../types';
import { DAYS } from '../hooks/useSettings';

interface ScheduleSettingsTabProps {
    tenant: Tenant;
    setTenant: (tenant: Tenant) => void;
}

export const ScheduleSettingsTab: React.FC<ScheduleSettingsTabProps> = ({ tenant, setTenant }) => {

    const updateHours = (dayId: string, field: string, value: any) => {
        setTenant({
            ...tenant,
            businessHours: {
                ...tenant.businessHours,
                [dayId]: { ...tenant.businessHours[dayId], [field]: value }
            }
        });
    };

    return (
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
    );
};
