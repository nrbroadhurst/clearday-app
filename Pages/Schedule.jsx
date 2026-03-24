import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { appClient } from '@/api/appClient.js';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { RefreshCw, ArrowLeft, Trash2, ChevronUp, ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { createPageUrl } from "@/utils";
import { format } from "date-fns";
import DayZone from "@/components/schedule/DayZone.jsx";
import DraggableBlock from "@/components/schedule/DraggableBlock.jsx";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ColorCustomization } from "@/components/ui/ColorCustomization";
import { useColorCustomization } from "@/contexts/ColorCustomizationContext";

export default function Schedule() {
  const navigate = useNavigate();
  const location = useLocation();
  const { backgroundBrightness, energySaturation } = useColorCustomization();
  const [showTopTasksOnly, setShowTopTasksOnly] = useState(false);
  
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const taskId = urlParams.get('taskId');

  // Check if we have energySortedLayout from Review page
  const energySortedLayout = location.state?.low_energy || location.state?.medium_energy || location.state?.high_energy 
    ? location.state 
    : null;

  // Convert energySortedLayout to schedule blocks format if needed
  const convertLayoutToBlocks = (layout) => {
    const zones = ['morning', 'midday', 'afternoon', 'evening', 'night'];
    const allBlocks = [
      ...(layout.low_energy || []),
      ...(layout.medium_energy || []),
      ...(layout.high_energy || [])
    ];
    
    // Distribute blocks across zones evenly
    return allBlocks.map((block, index) => ({
      ...block,
      zone: zones[index % zones.length],
      is_checklist: block.is_checklist || false,
      is_completed: block.is_completed || false
    }));
  };

  const [isGenerating, setIsGenerating] = useState(false);
  const [adjustmentMessage, setAdjustmentMessage] = useState(null);
  const [localScheduleBlocks, setLocalScheduleBlocks] = useState(null);
  const [breakdownDialogOpen, setBreakdownDialogOpen] = useState(false);
  const [breakdownSubtasks, setBreakdownSubtasks] = useState([]);
  const [breakdownParentTask, setBreakdownParentTask] = useState(null);
  const [isLoadingBreakdown, setIsLoadingBreakdown] = useState(false);

  const { data: task, isLoading: taskLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: async () => {
      const tasks = await appClient.entities.Task.filter({ id: taskId });
      return tasks[0];
    },
    enabled: !!taskId
  });

  const { data: schedule, isLoading: scheduleLoading, refetch: refetchSchedule } = useQuery({
    queryKey: ['schedule', taskId],
    queryFn: async () => {
      const schedules = await appClient.entities.Schedule.filter({ task_id: taskId }, '-created_date', 1);
      return schedules[0];
    },
    enabled: !!taskId
  });

  const generateScheduleMutation = useMutation({
    mutationFn: async ({ isAdjustment = false }) => {
      setIsGenerating(true);
      
      const adjustmentLevel = schedule?.adjusted_count || 0;
      const maxDuration = isAdjustment ? Math.max(15, 25 - (adjustmentLevel * 5)) : 25;
      
      const prompt = `You are a gentle, supportive AI assistant helping a neurodivergent professional plan their day. Create a realistic, calming schedule from their task description.

Task description: "${task.raw_input}"
${isAdjustment ? `NOTE: The user felt the previous schedule was too much. Please create a SIGNIFICANTLY lighter, more gentle version:
- Reduce ALL focus block durations (maximum ${maxDuration} minutes per block)
- Reduce total number of focus blocks by at least 25%
- Add more frequent breaks
- Shift intensity levels down (deep → medium, medium → light)
- Make it feel easier and more achievable` : ''}

RULES:
- Default to ${isAdjustment ? `${maxDuration}` : '25'}-minute blocks for focus work maximum
- Shorter blocks (10-15 min) for simple or quick tasks
- DO NOT insert break blocks - users will take breaks when they choose
- Use supportive, non-judgmental language in notes
- Focus intensities: "light", "medium", or "deep"
- Include encouraging supportive notes for each block
- Assign each block to an appropriate zone based on typical daily rhythms:
  * "morning" for early tasks (~6am-10am)
  * "midday" for mid-morning work (~10am-1pm)
  * "afternoon" for post-lunch focus (~1pm-5pm)
  * "evening" for wind-down tasks (~5pm-9pm)
  * "night" for late evening (~9pm onwards)

Return a JSON object with this exact structure:
{
  "blocks": [
    {
      "id": "1",
      "name": "Task name",
      "duration_minutes": 25,
      "intensity": "medium",
      "supportive_note": "Encouraging message",
      "is_break": false,
      "is_checklist": false,
      "is_completed": false,
      "status": "pending",
      "zone": "morning"
    }
  ]
}`;

      const response = await appClient.integrations.Core.InvokeScheduleCompletion({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            blocks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  duration_minutes: { type: "number" },
                  intensity: { type: "string" },
                  supportive_note: { type: "string" },
                  is_break: { type: "boolean" },
                  status: { type: "string" }
                }
              }
            }
          }
        }
      });

      const newSchedule = await appClient.entities.Schedule.create({
        task_id: taskId,
        blocks: response.blocks,
        date: format(new Date(), 'yyyy-MM-dd'),
        adjusted_count: isAdjustment ? (schedule?.adjusted_count || 0) + 1 : 0
      });

      await appClient.entities.Task.update(taskId, { status: 'scheduled' });
      
      setIsGenerating(false);
      return newSchedule;
    },
    onSuccess: (newSchedule, variables) => {
      queryClient.invalidateQueries(['schedule', taskId]);
      queryClient.invalidateQueries(['task', taskId]);
      
      if (variables.isAdjustment) {
        const messages = [
          "Okay — I made this lighter.",
          "I shortened this to make it easier.",
          "This should feel more manageable now."
        ];
        const randomMessage = messages[Math.floor(Math.random() * messages.length)];
        setAdjustmentMessage(randomMessage);
        
        setTimeout(() => {
          setAdjustmentMessage(null);
        }, 4000);
      }
    },
    onError: (error) => {
      setIsGenerating(false);
    }
  });

  useEffect(() => {
    if (task && !schedule && !isGenerating) {
      generateScheduleMutation.mutate({ isAdjustment: false });
    }
  }, [task, schedule, isGenerating, generateScheduleMutation]);

  const zones = ['morning', 'midday', 'afternoon', 'evening', 'night'];

  const updateBlocksMutation = useMutation({
    mutationFn: async (updatedBlocks) => {
          await appClient.entities.Schedule.update(schedule.id, { blocks: updatedBlocks });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['schedule', taskId]);
    }
  });

  const handleAdjust = () => {
    generateScheduleMutation.mutate({ isAdjustment: true });
  };

  const handleMakeShorter = (block) => {
    if (!currentSchedule) return;
    const presets = [45, 30, 25, 20, 15, 10];
    const currentDuration = block.duration_minutes || 15;
    const nextDuration = presets.find(p => p < currentDuration) || 10;
    
    const updatedBlocks = currentSchedule.blocks.map(b => 
      b.id === block.id ? { ...b, duration_minutes: nextDuration } : b
    );
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleMakeLonger = (block) => {
    if (!currentSchedule) return;
    const presets = [10, 15, 20, 25, 30, 45];
    const currentDuration = block.duration_minutes || 15;
    const nextDuration = presets.find(p => p > currentDuration) || 45;
    
    const updatedBlocks = currentSchedule.blocks.map(b => 
      b.id === block.id ? { ...b, duration_minutes: nextDuration } : b
    );
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleSplit = (block) => {
    if (!currentSchedule) return;
    const halfDuration = Math.floor((block.duration_minutes || 20) / 2);
    const newBlock = {
      ...block,
      id: `${block.id}-split-${Date.now()}`,
      duration_minutes: halfDuration,
      name: block.name
    };
    
    const updatedBlocks = currentSchedule.blocks.map(b => 
      b.id === block.id ? { ...b, duration_minutes: halfDuration } : b
    );
    updatedBlocks.push(newBlock);
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleConvertToChecklist = (block) => {
    if (!currentSchedule) return;
    const updatedBlocks = currentSchedule.blocks.map(b => 
      b.id === block.id ? { ...b, is_checklist: true, duration_minutes: 0 } : b
    );
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleToggleComplete = async (block) => {
    if (!currentSchedule) return;
    
    const newStatus = block.status === 'completed' ? 'pending' : 'completed';
    const previousBlockState = { ...block };
    
    // Optimistic UI: update task immediately
    const updateBlockInState = (blocks) => {
      return blocks.map(b => 
        b.id === block.id ? { ...b, status: newStatus, is_completed: newStatus === 'completed' } : b
      );
    };
    
    let optimisticBlocks = updateBlockInState(currentSchedule.blocks);
    
    // Check if this is a subtask and handle parent completion
    const parentId = block.parent_id;
    let optimisticParentUpdate = null;
    
    if (parentId) {
      // Get all siblings (including the current task with new status)
      const siblings = currentSchedule.blocks.filter(b => 
        b.parent_id === parentId && b.id !== block.id
      );
      
      // Check if all siblings (including this one) are now completed
      const allSiblingsDone = siblings.every(s => s.status === 'completed') && newStatus === 'completed';
      
      if (allSiblingsDone) {
        // Auto-complete parent optimistically
        optimisticParentUpdate = { id: parentId, status: 'completed' };
        optimisticBlocks = optimisticBlocks.map(b => 
          b.id === parentId ? { ...b, status: 'completed', is_completed: true } : b
        );
      } else {
        // If uncompleting and parent was completed, revert parent
        const parent = currentSchedule.blocks.find(b => b.id === parentId);
        if (parent?.status === 'completed' && newStatus !== 'completed') {
          optimisticParentUpdate = { id: parentId, status: 'pending' };
          optimisticBlocks = optimisticBlocks.map(b => 
            b.id === parentId ? { ...b, status: 'pending', is_completed: false } : b
          );
        }
      }
    }
    
    // Apply optimistic updates
    if (schedule?.id) {
      setLocalScheduleBlocks(optimisticBlocks);
      updateBlocksMutation.mutate(optimisticBlocks);
    } else {
      setLocalScheduleBlocks(optimisticBlocks);
    }
    
    // Make API call for persistence (optional - can be skipped if using local state only)
    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL || '';
      const response = await fetch(
        apiUrl.startsWith('/') 
          ? `/api/tasks/${block.id}` 
          : `${apiUrl}/api/tasks/${block.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: newStatus,
            checkParent: !!parentId,
            parent_id: parentId
          })
        }
      );
      
      if (!response.ok) {
        throw new Error(`Server ${response.status}: ${response.statusText}`);
      }
      
      // Server confirms update - state is already optimistic, so we're good
      const result = await response.json();
      
      // If server returned parent update, apply it (though we already did optimistically)
      if (result.parent) {
        const finalBlocks = optimisticBlocks.map(b => 
          b.id === result.parent.id ? result.parent : b
        );
        if (schedule?.id) {
          setLocalScheduleBlocks(finalBlocks);
          updateBlocksMutation.mutate(finalBlocks);
        } else {
          setLocalScheduleBlocks(finalBlocks);
        }
      }
    } catch (error) {
      console.error('[Schedule] Failed to update task status:', error);
      
      // Revert optimistic changes on error
      const revertedBlocks = currentSchedule.blocks.map(b => 
        b.id === block.id ? previousBlockState : b
      );
      
      if (optimisticParentUpdate) {
        const parent = currentSchedule.blocks.find(b => b.id === optimisticParentUpdate.id);
        if (parent) {
          const finalBlocks = revertedBlocks.map(b => 
            b.id === parent.id ? parent : b
          );
          if (schedule?.id) {
            setLocalScheduleBlocks(finalBlocks);
            updateBlocksMutation.mutate(finalBlocks);
          } else {
            setLocalScheduleBlocks(finalBlocks);
          }
        }
      } else {
        if (schedule?.id) {
          setLocalScheduleBlocks(revertedBlocks);
          updateBlocksMutation.mutate(revertedBlocks);
        } else {
          setLocalScheduleBlocks(revertedBlocks);
        }
      }
      
      // Could show error toast here if you have a toast system
      // For now, just log it
    }
  };

  const handleMoveUp = (block) => {
    if (!currentSchedule) return;
    const currentZoneIndex = zones.indexOf(block.zone);
    if (currentZoneIndex <= 0) return;
    
    const updatedBlocks = currentSchedule.blocks.map(b =>
      b.id === block.id ? { ...b, zone: zones[currentZoneIndex - 1] } : b
    );
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleMoveDown = (block) => {
    if (!currentSchedule) return;
    const currentZoneIndex = zones.indexOf(block.zone);
    if (currentZoneIndex >= zones.length - 1) return;
    
    const updatedBlocks = currentSchedule.blocks.map(b =>
      b.id === block.id ? { ...b, zone: zones[currentZoneIndex + 1] } : b
    );
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleEditName = (block, newName) => {
    if (!currentSchedule) return;
    const updatedBlocks = currentSchedule.blocks.map(b =>
      b.id === block.id ? { ...b, name: newName } : b
    );
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleDelete = (block) => {
    if (!currentSchedule) return;
    const updatedBlocks = currentSchedule.blocks.filter(b => b.id !== block.id);
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleChangeIntensity = (block, newIntensity) => {
    if (!currentSchedule) return;
    
    // If changing a parent task's intensity, also update all its subtasks
    const updatedBlocks = currentSchedule.blocks.map(b => {
      if (b.id === block.id) {
        // Update the parent task
        return { ...b, intensity: newIntensity };
      } else if (b.parent_id === block.id) {
        // Update all subtasks to match parent's new intensity
        return { ...b, intensity: newIntensity };
      }
      return b;
    });
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleMoveTaskUp = (block, energyLevel) => {
    if (!currentSchedule) return;
    
    // Map energy level to intensity values
    const energyToIntensity = {
      'deep': ['deep', 'Deep'],
      'medium': ['medium', 'Medium'],
      'light': ['light', 'Light']
    };
    
    const targetIntensities = energyToIntensity[energyLevel] || [];
    
    // Get all parent blocks (no parent_id) in the same energy level
    const sameEnergyBlocks = currentSchedule.blocks
      .filter(b => {
        const bIntensity = b.intensity?.toLowerCase();
        return targetIntensities.some(ti => ti.toLowerCase() === bIntensity) && !b.parent_id;
      });
    
    const currentIndex = sameEnergyBlocks.findIndex(b => b.id === block.id);
    if (currentIndex <= 0) return; // Already at top
    
    const targetBlock = sameEnergyBlocks[currentIndex - 1];
    
    // Create updated blocks array
    const updatedBlocks = [...currentSchedule.blocks];
    const blockIndex = updatedBlocks.findIndex(b => b.id === block.id);
    const targetIndex = updatedBlocks.findIndex(b => b.id === targetBlock.id);
    
    // Swap positions
    [updatedBlocks[blockIndex], updatedBlocks[targetIndex]] = [updatedBlocks[targetIndex], updatedBlocks[blockIndex]];
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleMoveTaskDown = (block, energyLevel) => {
    if (!currentSchedule) return;
    
    // Map energy level to intensity values
    const energyToIntensity = {
      'deep': ['deep', 'Deep'],
      'medium': ['medium', 'Medium'],
      'light': ['light', 'Light']
    };
    
    const targetIntensities = energyToIntensity[energyLevel] || [];
    
    // Get all parent blocks (no parent_id) in the same energy level
    const sameEnergyBlocks = currentSchedule.blocks
      .filter(b => {
        const bIntensity = b.intensity?.toLowerCase();
        return targetIntensities.some(ti => ti.toLowerCase() === bIntensity) && !b.parent_id;
      });
    
    const currentIndex = sameEnergyBlocks.findIndex(b => b.id === block.id);
    if (currentIndex < 0 || currentIndex >= sameEnergyBlocks.length - 1) return; // Already at bottom
    
    const targetBlock = sameEnergyBlocks[currentIndex + 1];
    
    // Create updated blocks array
    const updatedBlocks = [...currentSchedule.blocks];
    const blockIndex = updatedBlocks.findIndex(b => b.id === block.id);
    const targetIndex = updatedBlocks.findIndex(b => b.id === targetBlock.id);
    
    // Swap positions
    [updatedBlocks[blockIndex], updatedBlocks[targetIndex]] = [updatedBlocks[targetIndex], updatedBlocks[blockIndex]];
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }
  };

  const handleBreakIntoSteps = async (block) => {
    setBreakdownParentTask(block);
    setBreakdownDialogOpen(true);
    setIsLoadingBreakdown(true);
    setBreakdownSubtasks([]);

    // Map intensity to energy level for the API
    const intensityToEnergy = {
      'light': 'Low',
      'medium': 'Medium',
      'deep': 'High'
    };
    const energy = intensityToEnergy[block.intensity?.toLowerCase()] || 'Medium';

    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL || '';
      const response = await fetch(apiUrl.startsWith('/') ? '/api/task-breakdown' : `${apiUrl}/api/task-breakdown`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'breakdown',
          task_id: block.id,
          task_name: block.name,
          energy: energy
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
        throw new Error(errorData.message || `Failed to break down task: ${response.status}`);
      }

      const breakdownData = await response.json();
      setBreakdownSubtasks(breakdownData.subtasks || []);
    } catch (error) {
      console.error('[Schedule] Failed to break down task:', error);
      alert(`Failed to break down task: ${error.message}`);
      setBreakdownDialogOpen(false);
    } finally {
      setIsLoadingBreakdown(false);
    }
  };

  const handleConfirmBreakdown = () => {
    if (!currentSchedule || !breakdownParentTask || breakdownSubtasks.length === 0) return;

    // Convert subtasks to block format
    const energyToIntensity = {
      'Low': 'light',
      'Medium': 'medium',
      'High': 'deep'
    };

    // Subtasks always inherit parent's intensity
    const parentIntensity = breakdownParentTask.intensity || 'medium';
    
    const subtaskBlocks = breakdownSubtasks.map((subtask, index) => ({
      id: subtask.id,
      name: subtask.name,
      duration_minutes: subtask.duration_minutes || 15,
      intensity: parentIntensity, // Always use parent's intensity
      supportive_note: null,
      is_break: false,
      status: subtask.status || 'pending',
      zone: breakdownParentTask.zone || 'morning',
      parent_id: breakdownParentTask.id,
      order: subtask.order !== undefined ? subtask.order : index,
      is_subtask: true
    }));

    // Find the index of the parent task and insert subtasks immediately after it
    const parentIndex = currentSchedule.blocks.findIndex(b => b.id === breakdownParentTask.id);
    
    if (parentIndex === -1) return;

    const updatedBlocks = [...currentSchedule.blocks];
    // Insert subtasks right after the parent task (keep parent in place)
    updatedBlocks.splice(parentIndex + 1, 0, ...subtaskBlocks);
    
    if (schedule?.id) {
      updateBlocksMutation.mutate(updatedBlocks);
    } else {
      setLocalScheduleBlocks(updatedBlocks);
    }

    setBreakdownDialogOpen(false);
    setBreakdownSubtasks([]);
    setBreakdownParentTask(null);
  };

  const handleEditSubtask = (subtaskId, newName) => {
    setBreakdownSubtasks(prev =>
      prev.map(s => s.id === subtaskId ? { ...s, name: newName } : s)
    );
  };

  const handleDeleteSubtask = (subtaskId) => {
    setBreakdownSubtasks(prev => prev.filter(s => s.id !== subtaskId));
  };

  const handleAddSubtask = () => {
    if (!breakdownParentTask) return;
    
    const intensityToEnergy = {
      'light': 'Low',
      'medium': 'Medium',
      'deep': 'High'
    };
    
    const parentIntensity = breakdownParentTask.intensity?.toLowerCase() || 'medium';
    const energy = intensityToEnergy[parentIntensity] || 'Medium';
    
    const newSubtask = {
      id: `new-subtask-${Date.now()}`,
      name: '',
      duration_minutes: 15,
      status: 'pending',
      energy: energy,
      order: breakdownSubtasks.length
    };
    
    setBreakdownSubtasks(prev => [...prev, newSubtask]);
  };

  // Create schedule from energySortedLayout if we have it
  const scheduleFromLayout = energySortedLayout ? {
    blocks: convertLayoutToBlocks(energySortedLayout),
    date: new Date().toISOString().split('T')[0],
    adjusted_count: 0
  } : null;

  // Use local blocks if set, otherwise schedule from layout or from query
  const currentSchedule = localScheduleBlocks ? 
    { ...(scheduleFromLayout || schedule), blocks: localScheduleBlocks } :
    (scheduleFromLayout || schedule);

  // Group tasks by parent_id for hierarchical rendering
  const groupTasksByParent = (blocks) => {
    const subtaskMap = new Map();
    
    // First pass: separate parents and subtasks, filter out subtasks from main list
    const parentTasks = blocks.filter(block => !block.parent_id);
    
    // Second pass: collect subtasks by parent_id
    blocks.forEach(block => {
      if (block.parent_id) {
        if (!subtaskMap.has(block.parent_id)) {
          subtaskMap.set(block.parent_id, []);
        }
        subtaskMap.get(block.parent_id).push(block);
      }
    });
    
    // Sort subtasks by order
    subtaskMap.forEach((subtasks, parentId) => {
      subtasks.sort((a, b) => (a.order || 0) - (b.order || 0));
    });
    
    // Third pass: attach subtasks to their parents
    return parentTasks.map(block => ({
      ...block,
      subtasks: subtaskMap.get(block.id) || []
    }));
  };

  // Only show loading if we're in the old flow (have taskId) and actually loading
  if (taskId && (taskLoading || (!task && !energySortedLayout))) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-sage/30 border-t-sage rounded-full animate-spin mx-auto mb-4" />
          <p className="text-stone-500">Loading...</p>
        </div>
      </div>
    );
  }

  // Calculate CSS custom properties based on slider values
  // Ensure minimum brightness of 20% to prevent completely black screen
  const bgStyle = {
    filter: `brightness(${Math.max(20, 100 + backgroundBrightness)}%)`,
  };
  
  const energyStyle = {
    filter: `saturate(${100 + energySaturation}%)`,
  };

  return (
    <div className="min-h-screen bg-cream" style={bgStyle}>
      {/* Header */}
      <header className="sticky top-0 bg-cream/95 backdrop-blur-sm z-10 px-6 py-4 border-b border-stone-200">
        <div className="max-w-2xl mx-auto flex items-center gap-4 flex-wrap">
          <button
            onClick={() => {
              // Pass back the taskReviewList if we have it from location.state
              const taskReviewList = location.state?.taskReviewList;
              navigate('/review', { state: taskReviewList ? { taskReviewList } : undefined });
            }}
            className="p-2 rounded-xl hover:bg-stone-100 transition-colors flex-shrink-0"
          >
            <ArrowLeft className="w-5 h-5 text-stone-600" />
          </button>
          <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer flex-shrink-0">
            <input
              type="checkbox"
              checked={showTopTasksOnly}
              onChange={(e) => setShowTopTasksOnly(e.target.checked)}
              className="w-4 h-4 rounded border-stone-300 text-sage focus:ring-sage"
            />
            <span>Show top tasks only</span>
          </label>
          <div className="flex-1 min-w-0">
            <ColorCustomization />
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="px-6 py-8 max-w-2xl mx-auto">
        {/* Adjustment Confirmation Message */}
        {adjustmentMessage && (
          <div className="mb-6 animate-in fade-in slide-in-from-top-2 duration-500">
            <div className="bg-sage/10 border-2 border-sage/30 rounded-2xl p-4 text-center">
              <p className="text-sage-dark font-medium">{adjustmentMessage}</p>
            </div>
          </div>
        )}
        
        {(scheduleLoading || isGenerating) ? (
          <div className="text-center py-16">
            <div className="w-12 h-12 border-2 border-sage/30 border-t-sage rounded-full animate-spin mx-auto mb-6" />
            <h2 className="text-xl font-medium text-stone-700 mb-2">
              Creating your gentle schedule...
            </h2>
            <p className="text-stone-500">
              We're building a plan that respects your energy
            </p>
          </div>
        ) : currentSchedule ? (
          <>
            {/* Energy-Based Task List */}
            {currentSchedule.blocks && currentSchedule.blocks.length > 0 ? (
              <div className="space-y-6 mb-10">
              {/* High Energy Section (Green) */}
              {(() => {
                const highEnergyBlocks = currentSchedule.blocks.filter(b => b.intensity === 'deep' || b.intensity === 'Deep');
                if (highEnergyBlocks.length === 0) return null;
                return (
                  <div className="bg-white/60 rounded-2xl p-6 border-2 border-green-200" style={energyStyle}>
                    <div className="mb-4">
                      <h2 className="text-xl font-semibold text-green-700 mb-1">HIGH ENERGY</h2>
                      <p className="text-sm text-green-600 italic">Let's ride the wave.</p>
                      <p className="text-xs text-stone-600 mt-1">For your clear, motivated moments. Use this space for deep work, creativity or planning ahead.</p>
                    </div>
                    <div className="space-y-2">
                      {(() => {
                        const grouped = groupTasksByParent(highEnergyBlocks);
                        const displayTasks = showTopTasksOnly ? grouped.slice(0, 1) : grouped;
                        return displayTasks.map((block, index) => (
                          <div key={block.id} className="space-y-1">
                            <DraggableBlock
                              block={block}
                              index={index}
                              onToggleComplete={handleToggleComplete}
                              onEditName={handleEditName}
                              onDelete={handleDelete}
                              onChangeIntensity={handleChangeIntensity}
                              onBreakIntoSteps={handleBreakIntoSteps}
                              onMoveUp={() => handleMoveTaskUp(block, 'deep')}
                              onMoveDown={() => handleMoveTaskDown(block, 'deep')}
                              canMoveUp={index > 0}
                              canMoveDown={index < displayTasks.length - 1}
                            />
                            {block.subtasks && block.subtasks.length > 0 && (
                              <div className="ml-6 space-y-1">
                                {block.subtasks.map((subtask, subIndex) => (
                                  <DraggableBlock
                                    key={subtask.id}
                                    block={subtask}
                                    index={subIndex}
                                    onToggleComplete={handleToggleComplete}
                                    onEditName={handleEditName}
                                    onDelete={handleDelete}
                                    onChangeIntensity={handleChangeIntensity}
                                    isSubtask={true}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                );
              })()}

              {/* Medium Energy Section (Yellow) */}
              {(() => {
                const mediumEnergyBlocks = currentSchedule.blocks.filter(b => b.intensity === 'medium' || b.intensity === 'Medium');
                if (mediumEnergyBlocks.length === 0) return null;
                return (
                  <div className="bg-white/60 rounded-2xl p-6 border-2 border-yellow-200" style={energyStyle}>
                    <div className="mb-4">
                      <h2 className="text-xl font-semibold text-yellow-700 mb-1">MEDIUM ENERGY</h2>
                      <p className="text-sm text-yellow-600 italic">You're doing more than you think</p>
                      <p className="text-xs text-stone-600 mt-1">For when your engine is running, even if slow. Tasks that feel doable but not too much.</p>
                    </div>
                    <div className="space-y-2">
                      {(() => {
                        const grouped = groupTasksByParent(mediumEnergyBlocks);
                        const displayTasks = showTopTasksOnly ? grouped.slice(0, 1) : grouped;
                        return displayTasks.map((block, index) => (
                          <div key={block.id} className="space-y-1">
                            <DraggableBlock
                              block={block}
                              index={index}
                              onToggleComplete={handleToggleComplete}
                              onEditName={handleEditName}
                              onDelete={handleDelete}
                              onChangeIntensity={handleChangeIntensity}
                              onBreakIntoSteps={handleBreakIntoSteps}
                              onMoveUp={() => handleMoveTaskUp(block, 'medium')}
                              onMoveDown={() => handleMoveTaskDown(block, 'medium')}
                              canMoveUp={index > 0}
                              canMoveDown={index < displayTasks.length - 1}
                            />
                            {block.subtasks && block.subtasks.length > 0 && (
                              <div className="ml-6 space-y-1">
                                {block.subtasks.map((subtask, subIndex) => (
                                  <DraggableBlock
                                    key={subtask.id}
                                    block={subtask}
                                    index={subIndex}
                                    onToggleComplete={handleToggleComplete}
                                    onEditName={handleEditName}
                                    onDelete={handleDelete}
                                    onChangeIntensity={handleChangeIntensity}
                                    isSubtask={true}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                );
              })()}

              {/* Low Energy Section (Red) */}
              {(() => {
                const lowEnergyBlocks = currentSchedule.blocks.filter(b => b.intensity === 'light' || b.intensity === 'Light');
                if (lowEnergyBlocks.length === 0) return null;
                return (
                  <div className="bg-white/60 rounded-2xl p-6 border-2 border-red-200" style={energyStyle}>
                    <div className="mb-4">
                      <h2 className="text-xl font-semibold text-red-700 mb-1">LOW ENERGY</h2>
                      <p className="text-sm text-red-600 italic">If this is all I do today, it's enough.</p>
                      <p className="text-xs text-stone-600 mt-1">Gentle tasks for foggy, drained or low-spoon moments. Soft wins that support you without pressure.</p>
                    </div>
                    <div className="space-y-2">
                      {(() => {
                        const grouped = groupTasksByParent(lowEnergyBlocks);
                        const displayTasks = showTopTasksOnly ? grouped.slice(0, 1) : grouped;
                        return displayTasks.map((block, index) => (
                          <div key={block.id} className="space-y-1">
                            <DraggableBlock
                              block={block}
                              index={index}
                              onToggleComplete={handleToggleComplete}
                              onEditName={handleEditName}
                              onDelete={handleDelete}
                              onChangeIntensity={handleChangeIntensity}
                              onBreakIntoSteps={handleBreakIntoSteps}
                              onMoveUp={() => handleMoveTaskUp(block, 'light')}
                              onMoveDown={() => handleMoveTaskDown(block, 'light')}
                              canMoveUp={index > 0}
                              canMoveDown={index < displayTasks.length - 1}
                            />
                            {block.subtasks && block.subtasks.length > 0 && (
                              <div className="ml-6 space-y-1">
                                {block.subtasks.map((subtask, subIndex) => (
                                  <DraggableBlock
                                    key={subtask.id}
                                    block={subtask}
                                    index={subIndex}
                                    onToggleComplete={handleToggleComplete}
                                    onEditName={handleEditName}
                                    onDelete={handleDelete}
                                    onChangeIntensity={handleChangeIntensity}
                                    isSubtask={true}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                );
              })()}
              </div>
            ) : (
              <div className="text-center py-16" role="status">
                <p className="text-stone-500 mb-4">No tasks found in your schedule.</p>
                <Button
                  onClick={() => {
                    const taskReviewList = location.state?.taskReviewList;
                    navigate('/review', { state: taskReviewList ? { taskReviewList } : undefined });
                  }}
                  variant="outline"
                  className="text-stone-600 hover:text-sage-dark"
                  aria-label="Go back to review tasks"
                >
                  Go back to review tasks
                </Button>
              </div>
            )}
          </>
        ) : null}
      </main>

      {/* Break Down Task Dialog */}
      <Dialog open={breakdownDialogOpen} onOpenChange={setBreakdownDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Break "{breakdownParentTask?.name}" Into Steps</DialogTitle>
            <DialogDescription>
              Review and edit the subtasks below. You can modify names or remove subtasks before confirming.
            </DialogDescription>
          </DialogHeader>

          {isLoadingBreakdown ? (
            <div className="py-12 text-center">
              <div className="w-8 h-8 border-2 border-sage/30 border-t-sage rounded-full animate-spin mx-auto mb-4" />
              <p className="text-stone-600">Breaking down your task into manageable steps...</p>
            </div>
          ) : breakdownSubtasks.length > 0 ? (
            <div className="space-y-3 py-4">
              {breakdownSubtasks.map((subtask, index) => (
                <div key={subtask.id} className="flex items-center gap-3 p-3 bg-stone-50 rounded-xl border border-stone-200">
                  <span className="text-sm font-medium text-stone-500 w-6">{index + 1}.</span>
                  <Input
                    value={subtask.name}
                    onChange={(e) => handleEditSubtask(subtask.id, e.target.value)}
                    className="flex-1"
                  />
                  <button
                    onClick={() => handleDeleteSubtask(subtask.id)}
                    className="p-2 rounded-lg hover:bg-red-50 text-red-600 transition-colors"
                    aria-label={`Delete subtask: ${subtask.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <Button
                variant="outline"
                onClick={handleAddSubtask}
                className="w-full mt-4"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Step
              </Button>
            </div>
          ) : (
            <div className="py-8 text-center text-stone-500">
              No subtasks generated. Please try again.
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setBreakdownDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmBreakdown}
              disabled={isLoadingBreakdown || breakdownSubtasks.length === 0}
              className="bg-sage hover:bg-sage-dark"
            >
              Confirm & Replace Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
