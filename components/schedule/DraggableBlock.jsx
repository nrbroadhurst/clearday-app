import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, Edit2, Trash2, Zap, ListChecks, ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

const intensityStyles = {
  light: "bg-red-100 dark:bg-red-50/50 border-red-200 dark:border-red-300",
  medium: "bg-yellow-50 dark:bg-yellow-50/50 border-yellow-200 dark:border-yellow-300",
  deep: "bg-green-50 dark:bg-green-50/50 border-green-200 dark:border-green-300"
};

const intensityLabels = {
  light: "Light",
  medium: "Medium",
  deep: "Deep"
};

export default function DraggableBlock({ 
  block, 
  index, 
  onToggleComplete,
  onEditName,
  onDelete,
  onChangeIntensity,
  onBreakIntoSteps,
  isSubtask = false,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false
}) {
  const isChecklist = block.is_checklist;
  const isCompleted = block.status === 'completed' || block.is_completed;
  
  // Check if this is a parent task with all subtasks completed
  // Note: subtasks are passed via block.subtasks from the grouped structure
  const hasAllSubtasksCompleted = block.subtasks && block.subtasks.length > 0 && 
    block.subtasks.every(subtask => subtask.status === 'completed');
  
  // If parent has all subtasks completed, treat it as completed for styling
  const shouldShowAsCompleted = isCompleted || hasAllSubtasksCompleted;
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(block.name);

  // Height based on duration (proportional for vertical timeline)
  const getHeight = () => {
    if (isChecklist) return "auto";
    const mins = block.duration_minutes || 15;
    // Scale: 10min = 60px, 25min = 120px, 45min = 180px
    return `${Math.max(60, Math.min(220, mins * 4))}px`;
  };

  return (
    <div
      onClick={() => !isChecklist && onToggleComplete(block)}
      style={{ height: isSubtask ? 'auto' : getHeight() }}
      className={cn(
        "rounded-lg border-2 transition-all duration-200 flex flex-col",
        "shadow-sm cursor-pointer",
        isSubtask 
          ? "p-2 mb-1 text-sm" 
          : "p-3 mb-2",
        !isSubtask && !isChecklist ? "relative" : "",
        shouldShowAsCompleted ? "opacity-50 bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700" :
        isChecklist ? "bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 h-auto" :
        intensityStyles[block.intensity]
      )}
    >
          {isChecklist ? (
            <div 
              className="flex items-center gap-3"
              onClick={(e) => {
                e.stopPropagation();
                onToggleComplete(block);
              }}
            >
              <button className="flex-shrink-0">
                {block.is_completed ? (
                  <CheckCircle2 className="w-5 h-5 text-sage" />
                ) : (
                  <Circle className="w-5 h-5 text-stone-300" />
                )}
              </button>
              <span className={cn(
                "text-sm font-medium break-words flex-1",
                block.is_completed ? "line-through text-stone-400 dark:text-stone-500" : "text-stone-700 dark:text-stone-200"
              )}>
                {block.name}
              </span>
            </div>
          ) : (
            <>
              {/* Move Up/Down Arrows - only for parent tasks, positioned on far left, centered vertically */}
              {!isSubtask && onMoveUp && onMoveDown && (
                <div className="absolute left-3 top-1/2 -translate-y-1/2 flex flex-col gap-0.5 z-10">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveUp();
                    }}
                    disabled={!canMoveUp}
                    className={cn(
                      "p-0.5 rounded hover:bg-white/50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors",
                      "text-stone-600 dark:text-stone-400"
                    )}
                    aria-label="Move task up"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveDown();
                    }}
                    disabled={!canMoveDown}
                    className={cn(
                      "p-0.5 rounded hover:bg-white/50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors",
                      "text-stone-600 dark:text-stone-400"
                    )}
                    aria-label="Move task down"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              
              <div className="flex items-center gap-2 mb-1">
                {/* Spacer for arrows if they exist */}
                {!isSubtask && onMoveUp && onMoveDown && (
                  <div className="w-5 flex-shrink-0" />
                )}
                
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <Input
                      value={editedName}
                      onChange={(e) => setEditedName(e.target.value)}
                      onBlur={() => {
                        if (editedName.trim() && editedName !== block.name) {
                          onEditName(block, editedName.trim());
                        } else {
                          setEditedName(block.name);
                        }
                        setIsEditing(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.target.blur();
                        } else if (e.key === 'Escape') {
                          setEditedName(block.name);
                          setIsEditing(false);
                        }
                      }}
                      className="h-7 text-sm px-2 py-1"
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <h4 className={cn(
                      "font-medium break-words leading-tight",
                      isSubtask ? "text-xs" : "text-sm",
                      shouldShowAsCompleted ? "line-through text-stone-500 dark:text-stone-400" : "text-stone-800 dark:text-stone-100"
                    )}>
                      {block.name}
                    </h4>
                  )}
                  
                </div>
                
                <div className="flex items-start gap-2 flex-shrink-0">
                  
                  {/* Break Into Steps - subtle, where Start small used to be */}
                  {!isSubtask && onBreakIntoSteps && !shouldShowAsCompleted && (
                    <Button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBreakIntoSteps(block);
                      }}
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "h-6 px-2 text-xs font-medium",
                        "text-stone-600 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-white/30 dark:hover:bg-stone-700/30"
                      )}
                    >
                      <ListChecks className="w-3.5 h-3.5 mr-1" />
                      Break into steps
                    </Button>
                  )}
                  
                  {/* Options Menu */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 flex-shrink-0"
                      >
                        <span className="text-stone-400 dark:text-stone-500 text-xs">•••</span>
                      </Button>
                    </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenuItem onClick={(e) => {
                      e.stopPropagation();
                      setIsEditing(true);
                    }}>
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit task name
                    </DropdownMenuItem>
                    {/* Change Energy Level - Only show for parent tasks */}
                    {!isSubtask && (
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger onClick={(e) => e.stopPropagation()}>
                          <Zap className="w-4 h-4 mr-2" />
                          Change energy level
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem 
                            onClick={(e) => {
                              e.stopPropagation();
                              onChangeIntensity(block, 'light');
                            }}
                            className={block.intensity?.toLowerCase() === 'light' ? 'bg-stone-100' : ''}
                          >
                            Low
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={(e) => {
                              e.stopPropagation();
                              onChangeIntensity(block, 'medium');
                            }}
                            className={block.intensity?.toLowerCase() === 'medium' ? 'bg-stone-100 dark:bg-stone-700' : ''}
                          >
                            Medium
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={(e) => {
                              e.stopPropagation();
                              onChangeIntensity(block, 'deep');
                            }}
                            className={block.intensity?.toLowerCase() === 'deep' ? 'bg-stone-100 dark:bg-stone-700' : ''}
                          >
                            High
                          </DropdownMenuItem>
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    )}
                    
                    <DropdownMenuSeparator />
                    
                    <DropdownMenuItem onClick={(e) => {
                      e.stopPropagation();
                      onDelete(block);
                    }} className="text-red-600 focus:text-red-600">
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                </div>
              </div>
            </>
          )}
    </div>
  );
}
