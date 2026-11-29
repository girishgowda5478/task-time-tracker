import { useState, type FormEvent } from 'react';
import { Sparkles, Plus, Wand2, X } from 'lucide-react';
import { ApiError, api } from '../api/client';
import type { Task, TaskStatus } from '../types/api';

interface TaskCaptureFormProps {
  onCreated: (task: Task) => void;
}

export function TaskCaptureForm({ onCreated }: TaskCaptureFormProps) {
  const [rawInput, setRawInput] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('Pending');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [suggestionSource, setSuggestionSource] = useState<string | null>(null);
  const [enhancing, setEnhancing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAiEnhance = async () => {
    if (rawInput.trim().length < 2) {
      setError('Enter a short task description first (e.g., "follow up with designer").');
      return;
    }
    setError(null);
    setEnhancing(true);
    try {
      const { suggestion } = await api.tasks.enhance(rawInput.trim());
      setTitle(suggestion.title);
      setDescription(suggestion.description);
      setSuggestionSource(suggestion.source);
      setPreviewOpen(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to enhance task.');
    } finally {
      setEnhancing(false);
    }
  };

  const resetForm = () => {
    setRawInput('');
    setTitle('');
    setDescription('');
    setStatus('Pending');
    setPreviewOpen(false);
    setSuggestionSource(null);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rawInput.trim()) return;

    setError(null);
    setSubmitting(true);
    try {
      const { task } = await api.tasks.create({
        rawInput: rawInput.trim(),
        ...(previewOpen && title.trim() ? { title: title.trim() } : {}),
        ...(previewOpen ? { description: description.trim() } : {}),
        status,
        useAi: !previewOpen,
        aiEnhanced: Boolean(suggestionSource) || !previewOpen,
      });
      onCreated(task);
      resetForm();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <input
            type="text"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder='Describe a task naturally, e.g. "follow up with designer"...'
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={enhancing || submitting || rawInput.trim().length < 2}
            onClick={() => void handleAiEnhance()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {enhancing ? 'Enhancing...' : 'AI Enhance'}
          </button>

          <button
            type="submit"
            disabled={submitting || !rawInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'Adding...' : previewOpen ? 'Save Task' : 'Add Task'}
          </button>
        </div>
      </div>

      {!previewOpen && (
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            Click <strong className="font-medium text-slate-700">AI Enhance</strong> to preview &amp;
            edit suggestions, or press <strong className="font-medium text-slate-700">Add Task</strong>{' '}
            to auto-structure immediately.
          </span>
        </div>
      )}

      {previewOpen && (
        <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-semibold text-indigo-900">
                Structured Task Preview
              </span>
              {suggestionSource && (
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-indigo-700 border border-indigo-200">
                  {suggestionSource === 'smart-nlp' ? 'Smart NLP' : `AI (${suggestionSource})`}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                Task Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                Initial Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
              Structured Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </form>
  );
}
