import React from 'react';
import { cn } from "@/lib/utils";

export default function PlanSummary({ blocks }) {
  const focusBlocks = blocks.filter(b => !b.is_checklist);
  const totalMinutes = focusBlocks.reduce((sum, b) => sum + (b.duration_minutes || 0), 0);
  const checklistCount = blocks.filter(b => b.is_checklist).length;
  
  const formatTime = (mins) => {
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    const remaining = mins % 60;
    return remaining > 0 ? `${hours}h ${remaining}m` : `${hours}h`;
  };

  return (
    <div className="bg-white/60 rounded-2xl border border-stone-200 p-4 mb-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-xs text-stone-500 mb-1">Total planned focus</p>
          <p className="text-xl font-medium text-stone-800">~{formatTime(totalMinutes)}</p>
        </div>
        
        {checklistCount > 0 && (
          <div className="text-sm text-stone-500">
            <span className="font-medium text-stone-700">{checklistCount}</span> quick items
          </div>
        )}
      </div>
    </div>
  );
}
