import React from 'react';
import { cn } from "@/lib/utils";

const zoneLabels = {
  morning: { label: "Morning", time: "~6am - 10am" },
  midday: { label: "Midday", time: "~10am - 1pm" },
  afternoon: { label: "Afternoon", time: "~1pm - 5pm" },
  evening: { label: "Evening", time: "~5pm - 9pm" },
  night: { label: "Night", time: "~9pm onwards" }
};

export default function DayZone({ zoneId, children, blockCount }) {
  const zone = zoneLabels[zoneId];
  
  return (
    <div className="flex gap-3 mb-1">
      {/* Timeline sidebar */}
      <div className="w-24 flex-shrink-0 pt-1">
        <h3 className="text-xs font-medium text-stone-400">{zone.label}</h3>
        <p className="text-[10px] text-stone-300">{zone.time}</p>
      </div>
      
      {/* Block zone */}
      <div className={cn(
        "flex-1 min-h-[120px] rounded-xl border-l-4 px-3 py-2",
        "bg-stone-50/50 border-l-stone-200",
        blockCount === 0 && "bg-white/30"
      )}>
        {children}
        {blockCount === 0 && (
          <div className="flex items-center justify-center h-full text-stone-300 text-xs">
            No blocks yet
          </div>
        )}
      </div>
    </div>
  );
}
