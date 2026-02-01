import React from 'react';
import { useNavigate } from 'react-router-dom';
import { appClient } from '../api/appClient.js';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from "@/utils";
import ReflectionForm from "@/components/reflection/ReflectionForm.jsx";

export default function Reflection() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const scheduleId = urlParams.get('scheduleId');
  const blockId = urlParams.get('blockId');

  const { data: schedule } = useQuery({
    queryKey: ['schedule', scheduleId],
    queryFn: async () => {
      const schedules = await appClient.entities.Schedule.filter({ id: scheduleId });
      return schedules[0];
    },
    enabled: !!scheduleId
  });

  const createReflectionMutation = useMutation({
    mutationFn: async (reflectionData) => {
      await appClient.entities.Reflection.create({
        schedule_id: scheduleId,
        block_id: blockId,
        feeling: reflectionData.feeling,
        note: reflectionData.note
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['schedule', scheduleId]);
      
      // Find next incomplete block
      if (schedule) {
        const remainingBlocks = schedule.blocks.filter(
          b => b.status === 'pending' && !b.is_break
        );
        
        if (remainingBlocks.length > 0) {
          // Go back to schedule to pick next block
          navigate(createPageUrl('Schedule') + `?taskId=${schedule.task_id}`);
        } else {
          // All done - go to home
          navigate(createPageUrl('TaskIntake'));
        }
      } else {
        navigate(createPageUrl('TaskIntake'));
      }
    }
  });

  const handleSubmit = (data) => {
    createReflectionMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col justify-center">
      <ReflectionForm 
        onSubmit={handleSubmit}
        isSubmitting={createReflectionMutation.isPending}
      />
    </div>
  );
}
