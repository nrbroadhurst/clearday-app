import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from "@/components/ui/button";
import { Pause, Play, X } from "lucide-react";
import { cn } from "@/lib/utils";

const encouragements = [
  "You're just showing up — that's enough.",
  "Small steps are still steps forward.",
  "You don't need to be perfect, just present.",
  "Breathe. You're doing great.",
  "Progress isn't always visible, but it's there.",
  "Being here right now is an act of courage.",
  "One moment at a time. That's all you need.",
  "You're allowed to go at your own pace.",
  "Gentle focus is still focus.",
  "Trust the process. Trust yourself."
];

export default function FocusTimer({ 
  block, 
  onComplete, 
  onEndEarly 
}) {
  const [timeLeft, setTimeLeft] = useState(block.duration_minutes * 60);
  const [isPaused, setIsPaused] = useState(false);
  const [currentEncouragement, setCurrentEncouragement] = useState(0);
  const intervalRef = useRef(null);
  const encouragementRef = useRef(null);

  const formatTime = useCallback((seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const progress = ((block.duration_minutes * 60 - timeLeft) / (block.duration_minutes * 60)) * 100;

  useEffect(() => {
    if (!isPaused && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(intervalRef.current);
            onComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => clearInterval(intervalRef.current);
  }, [isPaused, onComplete, timeLeft]);

  useEffect(() => {
    encouragementRef.current = setInterval(() => {
      setCurrentEncouragement(prev => (prev + 1) % encouragements.length);
    }, 15000);

    return () => clearInterval(encouragementRef.current);
  }, []);

  const togglePause = () => {
    setIsPaused(!isPaused);
  };

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6">
      {/* Task Name */}
      <h2 className="text-xl md:text-2xl font-medium text-stone-700 text-center mb-8 max-w-md">
        {block.name}
      </h2>

      {/* Timer Circle */}
      <div className="relative w-64 h-64 md:w-80 md:h-80 mb-10">
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="50%"
            cy="50%"
            r="45%"
            fill="none"
            stroke="#E8E5E0"
            strokeWidth="4"
          />
          <circle
            cx="50%"
            cy="50%"
            r="45%"
            fill="none"
            stroke="#8B9B8B"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 45} ${2 * Math.PI * 45}`}
            strokeDashoffset={`${2 * Math.PI * 45 * (1 - progress / 100)}`}
            className="transition-all duration-1000 ease-linear"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-5xl md:text-6xl font-light text-stone-800 tabular-nums">
            {formatTime(timeLeft)}
          </span>
        </div>
      </div>

      {/* Encouragement */}
      <p className="text-center text-stone-500 italic text-lg max-w-sm mb-12 min-h-[3.5rem] transition-opacity duration-500">
        "{encouragements[currentEncouragement]}"
      </p>

      {/* Controls */}
      <div className="flex gap-4">
        <Button
          onClick={togglePause}
          variant="outline"
          className={cn(
            "rounded-xl px-8 py-6 h-auto text-base",
            "border-2 border-stone-200 hover:border-sage",
            "transition-all duration-300"
          )}
        >
          {isPaused ? (
            <>
              <Play className="w-5 h-5 mr-2" />
              Resume
            </>
          ) : (
            <>
              <Pause className="w-5 h-5 mr-2" />
              Pause
            </>
          )}
        </Button>

        <Button
          onClick={onEndEarly}
          variant="ghost"
          className={cn(
            "rounded-xl px-6 py-6 h-auto text-base",
            "text-stone-500 hover:text-stone-700 hover:bg-stone-100",
            "transition-all duration-300"
          )}
        >
          <X className="w-5 h-5 mr-2" />
          End early
        </Button>
      </div>
    </div>
  );
}
