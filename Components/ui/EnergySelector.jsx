import React from 'react';
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

const energyLevels = [
  { value: 'low', label: 'Low', description: 'Gentle pace' },
  { value: 'medium', label: 'Medium', description: 'Balanced' },
  { value: 'high', label: 'High', description: 'Focused' }
];

const energyColors = {
  low: "bg-red-100 border-red-200 text-stone-800",
  medium: "bg-yellow-50 border-yellow-200 text-stone-800",
  high: "bg-green-50 border-green-200 text-stone-800"
};

export default function EnergySelector({ value, onChange }) {
  return (
    <div className="flex gap-3">
      {energyLevels.map((level) => (
        <button
          key={level.value}
          type="button"
          onClick={() => onChange(level.value)}
          className={cn(
            "relative flex-1 py-4 px-3 rounded-2xl transition-all duration-300 ease-out",
            "border-2 text-center",
            value === level.value
              ? `${energyColors[level.value]} shadow-md scale-[1.02]`
              : "border-stone-200 bg-white text-stone-500 hover:border-stone-300"
          )}
        >
          {value === level.value && (
            <div className="absolute top-2 right-2">
              <Check className="w-4 h-4" />
            </div>
          )}
          <div className="text-base font-medium">{level.label}</div>
          <div className={cn(
            "text-xs mt-1",
            value === level.value ? "opacity-90" : "opacity-70"
          )}>{level.description}</div>
        </button>
      ))}
    </div>
  );
}
