import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { appClient } from '../api/appClient.js';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from "@/utils";
import FocusTimer from "@/components/focus/FocusTimer.jsx";

export default function Focus() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const scheduleId = urlParams.get('scheduleId');
  const blockId = urlParams.get('blockId');

  const { data: schedule, isLoading } = useQuery({
    queryKey: ['schedule', scheduleId],
    queryFn: async () => {
      const schedules = await appClient.entities.Schedule.filter({ id: scheduleId });
      return schedules[0];
    },
    enabled: !!scheduleId
  });

  const currentBlock = schedule?.blocks?.find(b => b.id === blockId);

  const updateBlockMutation = useMutation({
    mutationFn: async (newStatus) => {
      const updatedBlocks = schedule.blocks.map(b => 
        b.id === blockId ? { ...b, status: newStatus } : b
      );
      await appClient.entities.Schedule.update(scheduleId, { blocks: updatedBlocks });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['schedule', scheduleId]);
    }
  });

  useEffect(() => {
    if (currentBlock && currentBlock.status !== 'in_progress') {
      updateBlockMutation.mutate('in_progress');
    }
  }, [currentBlock?.id, currentBlock?.status, updateBlockMutation]);

  const handleComplete = () => {
    updateBlockMutation.mutate('completed');
    navigate(createPageUrl('Reflection') + `?scheduleId=${scheduleId}&blockId=${blockId}`);
  };

  const handleEndEarly = () => {
    updateBlockMutation.mutate('completed');
    navigate(createPageUrl('Reflection') + `?scheduleId=${scheduleId}&blockId=${blockId}`);
  };

  if (isLoading || !currentBlock) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-sage/30 border-t-sage rounded-full animate-spin mx-auto mb-4" />
          <p className="text-stone-500">Preparing your focus session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <FocusTimer
        block={currentBlock}
        onComplete={handleComplete}
        onEndEarly={handleEndEarly}
      />
    </div>
  );
}
