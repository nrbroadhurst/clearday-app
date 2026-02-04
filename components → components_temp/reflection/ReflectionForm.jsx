import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Minus, Check, Plus } from "lucide-react";

const feelings = [
  { value: 'too_much', label: 'Too much', icon: Minus, description: "That was overwhelming" },
  { value: 'just_right', label: 'Just right', icon: Check, description: "That felt balanced" },
  { value: 'too_little', label: 'Too little', icon: Plus, description: "I could do more" }
];

export default function ReflectionForm({ onSubmit, isSubmitting }) {
  const [feeling, setFeeling] = useState(null);
  const [note, setNote] = useState('');

  const handleSubmit = () => {
    if (!feeling) return;
    onSubmit({ feeling, note: note.trim() || undefined });
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-8">
      <h2 className="text-2xl md:text-3xl font-light text-stone-800 text-center mb-3">
        How did that feel?
      </h2>
      <p className="text-stone-500 text-center mb-10">
        There's no wrong answer here
      </p>

      {/* Feeling Options */}
      <div className="grid gap-4 mb-10">
        {feelings.map((option) => {
          const Icon = option.icon;
          const isSelected = feeling === option.value;
          
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setFeeling(option.value)}
              className={cn(
                "w-full p-5 rounded-2xl border-2 transition-all duration-300",
                "flex items-center gap-4 text-left",
                isSelected
                  ? "border-sage bg-sage/5"
                  : "border-stone-200 bg-white hover:border-stone-300"
              )}
            >
              <div className={cn(
                "w-12 h-12 rounded-xl flex items-center justify-center transition-colors",
                isSelected ? "bg-sage text-white" : "bg-stone-100 text-stone-500"
              )}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className={cn(
                  "font-medium text-lg",
                  isSelected ? "text-sage-dark" : "text-stone-700"
                )}>
                  {option.label}
                </div>
                <div className="text-sm text-stone-500">{option.description}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Optional Note */}
      <div className="mb-8">
        <label className="block text-sm text-stone-500 mb-3">
          Anything else you'd like to note? (optional)
        </label>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Your thoughts..."
          className={cn(
            "min-h-[100px] rounded-xl border-stone-200",
            "focus:border-sage focus:ring-sage/20",
            "placeholder:text-stone-400 text-stone-700",
            "resize-none"
          )}
        />
      </div>

      {/* Submit Button */}
      <Button
        onClick={handleSubmit}
        disabled={!feeling || isSubmitting}
        className={cn(
          "w-full py-6 h-auto text-lg rounded-xl",
          "bg-sage hover:bg-sage-dark text-white",
          "transition-all duration-300",
          "disabled:opacity-50 disabled:cursor-not-allowed"
        )}
      >
        {isSubmitting ? "Saving..." : "Update future plans"}
      </Button>
    </div>
  );
} 
