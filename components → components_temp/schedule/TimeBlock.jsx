import React from 'react';
import { Button } from "@/components/ui/button";
import { Play, Coffee } from "lucide-react";
import { cn } from "@/lib/utils";

const intensityStyles = {
  light: "border-l-sage/50",
  medium: "border-l-blue/60",
  deep: "border-l-blue"
};

const intensityLabels = {
  light: "Light focus",
  medium: "Medium focus",
  deep: "Deep focus"
};

export default function TimeBlock({ block, onStart, isFirst, blockIndex, totalBlocks }) {
  const isBreak = block.is_break;
  
  const getOrderLabel = () => {
    if (blockIndex === 0) return "First";
    if (blockIndex === totalBlocks - 1) return "Last";
    return "Then";
  };
  
  return (
    <div 
      className={cn(
        "bg-white rounded-2xl p-6 border-l-4 transition-all duration-300",
        "shadow-sm hover:shadow-md",
        isBreak ? "border-l-stone-300 bg-stone-50" : intensityStyles[block.intensity]
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="text-xs font-medium text-stone-400 uppercase tracking-wider">
              {getOrderLabel()}
            </span>
            {isBreak && <Coffee className="w-4 h-4 text-stone-400" />}
          </div>
          
          <h3 className={cn(
            "text-lg font-medium mb-2 break-words",
            isBreak ? "text-stone-500" : "text-stone-800"
          )}>
            {block.name}
          </h3>
          
          <div className="flex items-center gap-3 text-sm font-medium flex-wrap">
            <span className={cn(
              "px-3 py-1 rounded-lg",
              isBreak ? "bg-stone-200 text-stone-600" : "bg-sage/10 text-sage-dark"
            )}>
              {block.duration_minutes} min
            </span>
            {!isBreak && (
              <span className="text-stone-500">
                {intensityLabels[block.intensity]}
              </span>
            )}
          </div>
          
          {block.supportive_note && (
            <p className="text-sm text-sage-dark/80 italic leading-relaxed mt-3 break-words">
              "{block.supportive_note}"
            </p>
          )}
        </div>
        
        {!isBreak && (
          <Button
            onClick={() => onStart(block)}
            className={cn(
              "rounded-xl px-5 py-2 h-auto transition-all duration-300 flex-shrink-0",
              "bg-sage hover:bg-sage-dark text-white",
              "shadow-sm hover:shadow-md"
            )}
          >
            <Play className="w-4 h-4 mr-2" />
            Start
          </Button>
        )}
      </div>
    </div>
  );
}
