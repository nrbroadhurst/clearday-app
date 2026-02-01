import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Plus, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import EnergySelector from "@/components/ui/EnergySelector";

// Use relative URL for proxy in dev, or env var for production
const API_BASE_URL = import.meta.env.VITE_API_URL || '';
const STORAGE_KEY = 'clearday_review_tasks';

export default function Review() {
  const navigate = useNavigate();
  const location = useLocation();
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [networkError, setNetworkError] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    // Check network status
    const handleOnline = () => setNetworkError(false);
    const handleOffline = () => setNetworkError(true);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setNetworkError(!navigator.onLine);

    // Try to load tasks from location.state first, then localStorage
    const parsedTasks = location.state?.taskReviewList || [];
    if (parsedTasks.length > 0) {
      setTasks(parsedTasks);
      // Save to localStorage for refresh handling
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsedTasks));
    } else {
      // Try loading from localStorage if location.state doesn't have tasks
      try {
        const savedTasks = localStorage.getItem(STORAGE_KEY);
        if (savedTasks) {
          const parsed = JSON.parse(savedTasks);
          if (parsed.length > 0) {
            setTasks(parsed);
          }
        }
      } catch (e) {
        console.error('Failed to load tasks from localStorage:', e);
      }
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [location.state]);

  // Save tasks to localStorage whenever they change
  useEffect(() => {
    if (tasks.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    }
  }, [tasks]);

  const handleTaskNameChange = (id, newName) => {
    setTasks(prevTasks =>
      prevTasks.map(task =>
        task.id === id ? { ...task, name: newName } : task
      )
    );
  };

  const handleEnergyChange = (id, newEnergy) => {
    // Convert lowercase to proper case for consistency
    const energyMap = {
      'low': 'Low',
      'medium': 'Medium',
      'high': 'High'
    };
    const normalizedEnergy = energyMap[newEnergy.toLowerCase()] || newEnergy;
    
    setTasks(prevTasks =>
      prevTasks.map(task =>
        task.id === id ? { ...task, energy: normalizedEnergy } : task
      )
    );
  };

  const handleDeleteTask = (id) => {
    setTasks(prevTasks => prevTasks.filter(task => task.id !== id));
  };

  const handleAddTask = () => {
    const newTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: '',
      energy: 'Medium'
    };
    setTasks(prevTasks => [...prevTasks, newTask]);
  };

  const handleContinue = async () => {
    // Check network before attempting request
    if (!navigator.onLine) {
      setError("You're currently offline. Please check your internet connection and try again.");
      setNetworkError(true);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const apiUrl = API_BASE_URL || '/api/schedule';
      const response = await fetch(apiUrl.startsWith('/') ? apiUrl : `${API_BASE_URL}/api/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tasks: tasks
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = "Failed to create your schedule. Please try again.";
        
        if (response.status === 400) {
          errorMessage = "Invalid task data. Please check your tasks and try again.";
        } else if (response.status === 500) {
          errorMessage = "Server error. Please try again in a moment.";
        } else if (response.status >= 500) {
          errorMessage = "Service temporarily unavailable. Please try again later.";
        }
        
        setError(errorMessage);
        setIsLoading(false);
        return;
      }

      const layout = await response.json();
      
      // Show success briefly before navigation
      setShowSuccess(true);
      setTimeout(() => {
        // Clear localStorage on successful navigation
        localStorage.removeItem(STORAGE_KEY);
        navigate("/schedule", { state: { ...layout, taskReviewList: tasks } });
      }, 800);
    } catch (error) {
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        setError("Unable to connect to the server. Please check your internet connection and try again.");
        setNetworkError(true);
      } else {
        setError("Something went wrong. Please try again.");
      }
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      {/* Header */}
      <header className="pt-12 pb-6 px-6 text-center relative">
        <h1 className="text-3xl md:text-4xl font-light text-stone-800 mb-2">
          Review Your Tasks
        </h1>
        <p className="text-stone-500 dark:text-stone-400">
          Review and adjust your tasks before creating your schedule
        </p>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col px-6 pb-8 max-w-2xl mx-auto w-full">
        {/* Success Message */}
        {showSuccess && (
          <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2 text-green-800 dark:text-green-300">
              <CheckCircle2 className="w-5 h-5" />
              <p className="text-sm font-medium">Schedule created successfully!</p>
            </div>
          </div>
        )}

        {/* Network Error Banner */}
        {networkError && (
          <div className="mb-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-200 dark:border-yellow-800 rounded-2xl">
            <div className="flex items-center gap-2 text-yellow-800 dark:text-yellow-300">
              <AlertCircle className="w-5 h-5" />
              <p className="text-sm font-medium">You're currently offline. Some features may not work.</p>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 rounded-2xl animate-in fade-in slide-in-from-top-2">
            <div className="flex items-start gap-2 text-red-800 dark:text-red-300">
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium mb-1">Error</p>
                <p className="text-sm">{error}</p>
              </div>
              <button
                onClick={() => setError(null)}
                className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200 text-sm underline"
                aria-label="Dismiss error"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Task List */}
        <div className="flex-1 space-y-4 mb-8">
          {tasks.length === 0 ? (
            <div className="text-center py-12 text-stone-500 dark:text-stone-400" role="status">
              <p className="mb-4">No tasks to review.</p>
              <Button
                onClick={() => navigate('/task-intake')}
                variant="outline"
                className="text-stone-600 dark:text-stone-300 hover:text-sage-dark dark:hover:text-sage"
                aria-label="Go back to add tasks"
              >
                Go back to add tasks
              </Button>
            </div>
          ) : (
            tasks.map((task, index) => (
              <div
                key={task.id}
                className={cn(
                  "bg-white dark:bg-stone-50 rounded-2xl p-6 border-2 border-stone-200 dark:border-stone-300",
                  "shadow-sm hover:shadow-md transition-shadow"
                )}
              >
                <div className="flex gap-4 items-start">
                  {/* Task Name Input */}
                  <div className="flex-1">
                    <Input
                      value={task.name}
                      onChange={(e) => handleTaskNameChange(task.id, e.target.value)}
                      placeholder="Task name"
                      aria-label={`Task name for task ${index + 1}`}
                      className={cn(
                        "w-full mb-4 rounded-xl border-2 border-stone-200 dark:border-stone-700 focus:border-sage dark:focus:border-sage",
                        "text-lg text-stone-700 dark:text-stone-700 bg-white dark:bg-stone-50"
                      )}
                    />

                    {/* Energy Selector */}
                    <div>
                      <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-2" htmlFor={`energy-${task.id}`}>
                        Energy Level
                      </label>
                      <div id={`energy-${task.id}`} role="group" aria-label={`Energy level for task ${index + 1}`}>
                        <EnergySelector
                          value={task.energy?.toLowerCase() || 'medium'}
                          onChange={(value) => handleEnergyChange(task.id, value)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Delete Button */}
                  <button
                    onClick={() => handleDeleteTask(task.id)}
                    className={cn(
                      "p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors",
                      "text-stone-400 dark:text-stone-500 hover:text-stone-600 dark:hover:text-stone-300"
                    )}
                    aria-label="Delete task"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add Task Button */}
        <div className="mb-6">
          <Button
            onClick={handleAddTask}
            variant="outline"
            className={cn(
              "w-full py-6 h-auto text-base rounded-2xl",
              "border-2 border-stone-200 dark:border-stone-700 hover:border-sage dark:hover:border-sage",
              "text-stone-600 dark:text-stone-300 hover:text-sage-dark dark:hover:text-sage"
            )}
          >
            <Plus className="w-5 h-5 mr-2" />
            Add Task
          </Button>
        </div>

        {/* Continue Button */}
        <div className="space-y-3">
          <Button
            onClick={handleContinue}
            disabled={tasks.length === 0 || tasks.some(t => !t.name.trim()) || isLoading || networkError}
            className={cn(
              "w-full py-7 h-auto text-xl font-semibold rounded-2xl",
              "bg-sage hover:bg-sage-dark text-white",
              "shadow-lg hover:shadow-xl transition-all duration-300",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "ring-4 ring-sage/20"
            )}
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-3">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Creating your schedule...
              </span>
            ) : (
              "Continue"
            )}
          </Button>
          <p className="text-center text-sm text-stone-400">
            All tasks must have names to continue
          </p>
        </div>
      </main>
    </div>
  );
}
