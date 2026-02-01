import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { appClient } from '../api/appClient.js';
import { useMutation } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, AlertCircle, Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { createPageUrl } from "@/utils";
import { parseBrainDump } from '@/lib/brainDumpParser';

const MIN_INPUT_LENGTH = 3;
const MAX_INPUT_LENGTH = 5000;

export default function TaskIntake() {
  const navigate = useNavigate();
  const [rawInput, setRawInput] = useState('');
  const [networkError, setNetworkError] = useState(false);
  const [inputError, setInputError] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const handleOnline = () => setNetworkError(false);
    const handleOffline = () => setNetworkError(true);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setNetworkError(!navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Validate input on change
  useEffect(() => {
    if (!rawInput.trim()) {
      setInputError(null);
      return;
    }

    const trimmed = rawInput.trim();
    if (trimmed.length < MIN_INPUT_LENGTH) {
      setInputError(`Please provide at least ${MIN_INPUT_LENGTH} characters.`);
    } else if (trimmed.length > MAX_INPUT_LENGTH) {
      setInputError(`Input is too long. Please keep it under ${MAX_INPUT_LENGTH.toLocaleString()} characters.`);
    } else {
      setInputError(null);
    }
  }, [rawInput]);

  const createTaskMutation = useMutation({
    mutationFn: async (rawInput) => {
      // Parse the brain dump
      const parsedData = await parseBrainDump(rawInput, appClient.integrations.Core.InvokeLLM);
      
      if (!parsedData.taskReviewList || parsedData.taskReviewList.length === 0) {
        throw new Error('No tasks could be extracted from your input. Please try again with more detail.');
      }
      
      return parsedData;
    },
    onSuccess: (parsedData) => {
      navigate('/review', { state: parsedData });
    },
    onError: (error) => {
      // Error is already handled by the error state below
      console.error('Brain dump parsing error:', error);
    }
  });

  useEffect(() => {
    // Check if Speech Recognition API is available
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError('Voice input is not supported in this browser.');
      return;
    }

    // Stop any existing recognition first
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // Ignore errors when stopping
      }
      recognitionRef.current = null;
    }

    if (isListening) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognitionRef.current = recognition;

        recognition.onresult = (event) => {
          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript + ' ';
            } else {
              interimTranscript += transcript;
            }
          }

          if (finalTranscript) {
            setRawInput(prev => {
              const newText = prev.trim() ? prev + ' ' + finalTranscript.trim() : finalTranscript.trim();
              return newText;
            });
          }
        };

        recognition.onerror = (event) => {
          console.log('Speech recognition error:', event.error);
          
          if (event.error === 'no-speech') {
            // No speech detected, continue listening silently
            return;
          }
          if (event.error === 'not-allowed') {
            setSpeechError('Microphone permission denied. Please allow microphone access in your browser settings.');
            setIsListening(false);
            recognitionRef.current = null;
          } else if (event.error === 'network') {
            setSpeechError('Network error. Please check your internet connection and try again.');
            setIsListening(false);
            recognitionRef.current = null;
          } else if (event.error === 'audio-capture') {
            setSpeechError('No microphone found. Please connect a microphone and try again.');
            setIsListening(false);
            recognitionRef.current = null;
          } else if (event.error === 'aborted') {
            // Recognition was aborted (likely by us), don't show error
            setIsListening(false);
            recognitionRef.current = null;
            return;
          } else if (event.error === 'service-not-allowed') {
            setSpeechError('Speech recognition service is not available. Please try again later.');
            setIsListening(false);
            recognitionRef.current = null;
          } else {
            setSpeechError(`Speech recognition error (${event.error}). Please check your microphone and try again.`);
            setIsListening(false);
            recognitionRef.current = null;
          }
        };

        recognition.onend = () => {
          // Only restart if still listening and recognition instance matches
          if (isListening && recognitionRef.current === recognition) {
            try {
              recognition.start();
            } catch (e) {
              setIsListening(false);
              recognitionRef.current = null;
            }
          }
        };

        recognition.start();
        setSpeechError(null);
      } catch (error) {
        setSpeechError('Failed to start voice recognition. Please try again.');
        setIsListening(false);
        recognitionRef.current = null;
      }
    }

    // Cleanup function - stop recognition when component unmounts or isListening changes to false
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          // Ignore errors when stopping
        }
        recognitionRef.current = null;
      }
    };
  }, [isListening]);

  const toggleListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError('Voice input is not supported in this browser.');
      return;
    }

    setIsListening(prev => !prev);
    setSpeechError(null);
  };

  const handleSubmit = () => {
    const trimmed = rawInput.trim();
    
    if (!trimmed) return;
    
    if (trimmed.length < MIN_INPUT_LENGTH) {
      setInputError(`Please provide at least ${MIN_INPUT_LENGTH} characters.`);
      return;
    }
    
    if (trimmed.length > MAX_INPUT_LENGTH) {
      setInputError(`Input is too long. Please keep it under ${MAX_INPUT_LENGTH.toLocaleString()} characters.`);
      return;
    }

    if (!navigator.onLine) {
      setNetworkError(true);
      return;
    }

    // Stop listening when submitting
    if (isListening) {
      setIsListening(false);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          // Ignore errors when stopping
        }
        recognitionRef.current = null;
      }
    }

    setInputError(null);
    createTaskMutation.mutate(trimmed);
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      {/* Header */}
      <header className="pt-12 pb-6 px-6 text-center relative">
        <h1 className="text-3xl md:text-4xl font-light text-stone-800 mb-2">
          ClearDay
        </h1>
        <p className="text-stone-500 dark:text-stone-400">
          Let's create a gentle plan for today
        </p>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col px-6 pb-8 max-w-2xl mx-auto w-full">
        {/* Network Error Banner */}
        {networkError && (
          <div className="mb-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-200 dark:border-yellow-800 rounded-2xl">
            <div className="flex items-center gap-2 text-yellow-800 dark:text-yellow-300">
              <AlertCircle className="w-5 h-5" />
              <p className="text-sm font-medium">You're currently offline. Please check your internet connection.</p>
            </div>
          </div>
        )}

        {/* Error Message */}
        {createTaskMutation.isError && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 rounded-2xl">
            <div className="flex items-start gap-2 text-red-800 dark:text-red-300">
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium mb-1">Error</p>
                <p className="text-sm">
                  {createTaskMutation.error?.message || "Failed to parse your tasks. Please try again."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Text Input */}
        <div className="flex-1 flex flex-col mb-8">
          <div className="relative flex-1 flex flex-col">
            <Textarea
              value={rawInput}
              onChange={(e) => {
                setRawInput(e.target.value);
                if (createTaskMutation.isError) {
                  createTaskMutation.reset();
                }
              }}
              placeholder="What's on your mind today? You don't need to be organized."
              aria-label="Task brain dump input"
              aria-invalid={inputError || createTaskMutation.isError ? 'true' : 'false'}
              aria-describedby={inputError ? 'input-error' : undefined}
              className={cn(
                "flex-1 min-h-[200px] md:min-h-[250px] rounded-2xl p-6 pr-16",
                "border-2",
                inputError || createTaskMutation.isError 
                  ? "border-red-300 focus:border-red-400" 
                  :                 isListening
                  ? "border-sage focus:border-sage dark:border-sage dark:focus:border-sage"
                  : "border-stone-200 dark:border-stone-700 focus:border-sage dark:focus:border-sage",
                "text-lg text-stone-700 dark:text-stone-200 placeholder:text-stone-400 dark:placeholder:text-stone-500",
                "resize-none bg-white dark:bg-stone-50 shadow-sm",
                "focus:ring-0 focus:ring-offset-0"
              )}
            />
            <button
              type="button"
              onClick={toggleListening}
              disabled={!!speechError}
              className={cn(
                "absolute top-4 right-4 p-2 rounded-xl transition-all",
                isListening
                  ? "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50"
                  : "bg-stone-100 dark:bg-stone-200 text-stone-600 dark:text-stone-600 hover:bg-stone-200 dark:hover:bg-stone-300",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
              aria-label={isListening ? "Stop listening" : "Start voice input"}
            >
              {isListening ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>
            {isListening && (
              <div className="absolute top-2 left-6 flex items-center gap-2 text-sage dark:text-sage text-xs">
                <div className="w-2 h-2 bg-red-500 dark:bg-red-400 rounded-full animate-pulse" />
                <span className="font-medium">Listening...</span>
              </div>
            )}
          </div>
          {speechError && (
            <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">
              {speechError}
            </p>
          )}
          {inputError && (
            <p id="input-error" className="mt-2 text-sm text-red-600" role="alert">
              {inputError}
            </p>
          )}
          {rawInput.trim() && !inputError && (
            <p className="mt-2 text-xs text-stone-500">
              {rawInput.trim().length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()} characters
            </p>
          )}
        </div>



        {/* Submit Button */}
        <div className="space-y-3">
          <Button
            onClick={handleSubmit}
            disabled={!rawInput.trim() || createTaskMutation.isPending || !!inputError || networkError}
            aria-label="Parse brain dump and create plan"
            className={cn(
              "w-full py-7 h-auto text-xl font-semibold rounded-2xl",
              "bg-sage hover:bg-sage-dark text-white",
              "shadow-lg hover:shadow-xl transition-all duration-300",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "ring-4 ring-sage/20"
            )}
          >
            {createTaskMutation.isPending ? (
              <span className="flex items-center justify-center gap-3">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Creating your plan...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-3">
                <Sparkles className="w-6 h-6" />
                Turn this into a plan
              </span>
            )}
          </Button>
          <p className="text-center text-sm text-stone-400">
            You can change this anytime.
          </p>
        </div>
      </main>
    </div>
  );
}
