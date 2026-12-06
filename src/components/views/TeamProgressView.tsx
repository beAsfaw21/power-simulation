import React, { useState } from 'react';
import { Download, Save } from 'lucide-react';
import { RESEARCH_MEMBERS } from '../../data/adamaDefaults';
import { ResearchTask, TaskStatus } from '../../types/microgrid';
import { exportResearchProgressReport } from '../../utils/exportUtils';

interface TeamProgressViewProps {
  tasks: ResearchTask[];
  onUpdateTask: (taskId: string, patch: Partial<ResearchTask>) => void;
}

const STATUS_OPTIONS: TaskStatus[] = [
  'Not started',
  'In progress',
  'Completed',
  'Needs validation',
];

const STATUS_COLORS: Record<TaskStatus, string> = {
  'Not started': 'text-slate-400',
  'In progress': 'text-cyan-300',
  'Completed': 'text-emerald-400',
  'Needs validation': 'text-amber-400',
};

export const TeamProgressView: React.FC<TeamProgressViewProps> = ({
  tasks,
  onUpdateTask,
}) => {
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const needsValidationCount = tasks.filter((t) => t.status === 'Needs validation').length;
  const inProgressCount = tasks.filter((t) => t.status === 'In progress').length;
  const workflowPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-6 bg-[#07090E]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Three-Member Research Progress & Collaboration Tracker
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Tracks research milestones across GIS, Electrical Simulation, and AI/Resilience. Task completion reflects workflow status, not independent scientific validation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportResearchProgressReport(RESEARCH_MEMBERS, tasks)}
          className="px-3 py-1.5 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded flex items-center gap-1.5 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Progress Report (.md)</span>
        </button>
      </div>

      {/* Overall Workflow Progress Strip */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-200">
            Overall Research Workflow Milestones ({completedCount} of {totalCount} marked Completed · {needsValidationCount} Needs Validation)
          </span>
          <span className="font-mono-tabular text-cyan-300">{workflowPct}% Completed</span>
        </div>
        <div className="w-full h-2.5 bg-slate-800 rounded overflow-hidden flex">
          <div
            className="bg-emerald-500 h-full transition-all"
            style={{ width: `${(completedCount / totalCount) * 100}%` }}
            title="Completed"
          />
          <div
            className="bg-amber-500 h-full transition-all"
            style={{ width: `${(needsValidationCount / totalCount) * 100}%` }}
            title="Needs validation"
          />
          <div
            className="bg-cyan-500 h-full transition-all"
            style={{ width: `${(inProgressCount / totalCount) * 100}%` }}
            title="In progress"
          />
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          <span className="text-emerald-400">Completed: {completedCount}</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-400">Needs validation: {needsValidationCount}</span>
          <span aria-hidden="true">·</span>
          <span className="text-cyan-300">In progress: {inProgressCount}</span>
          <span aria-hidden="true">·</span>
          <span>Not started: {totalCount - completedCount - needsValidationCount - inProgressCount}</span>
        </div>
      </section>

      {/* Member Columns */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {RESEARCH_MEMBERS.map((member) => {
          const memberTasks = tasks.filter((t) => t.memberId === member.id);
          const memberDone = memberTasks.filter((t) => t.status === 'Completed').length;

          return (
            <section
              key={member.id}
              className="bg-[#0B0F17] border border-slate-800 rounded-md flex flex-col"
            >
              <div className="p-3.5 border-b border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-100">{member.name}</h3>
                  <span className="text-xs font-mono-tabular text-cyan-300">
                    {memberDone}/{memberTasks.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">{member.focus}</p>
              </div>

              <div className="p-3 space-y-3 flex-1">
                {memberTasks.map((task) => {
                  const isEditing = editingTaskId === task.id;
                  return (
                    <div
                      key={task.id}
                      className="bg-[#07090E] border border-slate-800 rounded p-2.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-100">{task.title}</span>
                        <label htmlFor={`status-${task.id}`} className="sr-only">
                          Status for {task.title}
                        </label>
                        <select
                          id={`status-${task.id}`}
                          value={task.status}
                          onChange={(e) =>
                            onUpdateTask(task.id, {
                              status: e.target.value as TaskStatus,
                              updatedAt: new Date().toISOString().slice(0, 10),
                            })
                          }
                          className={`bg-[#0B0F17] border border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_COLORS[task.status]}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} className="text-slate-100">
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      {!isEditing ? (
                        <>
                          <p className="text-[11px] text-slate-400 leading-relaxed">{task.notes}</p>
                          <div className="text-[10px] text-slate-500 space-y-0.5">
                            {task.datasetLink && (
                              <div className="font-mono-tabular text-cyan-400 truncate">
                                Dataset: {task.datasetLink}
                              </div>
                            )}
                            {task.resultSummary && (
                              <div className="text-slate-300">Result: {task.resultSummary}</div>
                            )}
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[10px] font-mono-tabular text-slate-500">
                              Updated {task.updatedAt}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingTaskId(task.id)}
                              className="text-[11px] text-cyan-400 hover:underline"
                            >
                              Edit notes / link
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="space-y-2 pt-1">
                          <div>
                            <label htmlFor={`notes-${task.id}`} className="block text-[10px] text-slate-400 mb-0.5">
                              Research Notes
                            </label>
                            <textarea
                              id={`notes-${task.id}`}
                              rows={2}
                              value={task.notes}
                              onChange={(e) => onUpdateTask(task.id, { notes: e.target.value })}
                              className="w-full bg-[#0B0F17] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
                            />
                          </div>
                          <div>
                            <label htmlFor={`link-${task.id}`} className="block text-[10px] text-slate-400 mb-0.5">
                              Linked Dataset / Script Path
                            </label>
                            <input
                              id={`link-${task.id}`}
                              type="text"
                              value={task.datasetLink}
                              onChange={(e) => onUpdateTask(task.id, { datasetLink: e.target.value })}
                              className="w-full bg-[#0B0F17] border border-slate-700 rounded px-2 py-1 text-[11px] font-mono-tabular text-cyan-300"
                            />
                          </div>
                          <div>
                            <label htmlFor={`res-${task.id}`} className="block text-[10px] text-slate-400 mb-0.5">
                              Uploaded Result Summary
                            </label>
                            <input
                              id={`res-${task.id}`}
                              type="text"
                              value={task.resultSummary}
                              onChange={(e) => onUpdateTask(task.id, { resultSummary: e.target.value })}
                              className="w-full bg-[#0B0F17] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateTask(task.id, {
                                updatedAt: new Date().toISOString().slice(0, 10),
                              });
                              setEditingTaskId(null);
                            }}
                            className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-[11px] flex items-center gap-1"
                          >
                            <Save className="w-3 h-3" />
                            <span>Save Entry</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
