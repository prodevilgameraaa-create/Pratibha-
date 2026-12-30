import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Circle, FolderKanban, IndianRupee, Plus, Trash2 } from 'lucide-react';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import type { ClientProject, ClientProjectStatus } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

const PROJECT_STATUSES: ClientProjectStatus[] = [
  'Idea',
  'Planning',
  'In Progress',
  'Under Review',
  'Delivered',
  'Completed',
];

export function ProjectManagerTab() {
  const { state, updateEarningHub, addEarning } = usePratibhaStore();
  const projects = state.earningHub?.clientProjects ?? [];

  const [filterStatus, setFilterStatus] = useState<'All' | ClientProjectStatus>('All');
  const [projectName, setProjectName] = useState('');
  const [clientLabel, setClientLabel] = useState('');
  const [requirementsSummary, setRequirementsSummary] = useState('');
  const [deliverablesSummary, setDeliverablesSummary] = useState('');
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().slice(0, 10);
  });
  const [agreedAmountInr, setAgreedAmountInr] = useState<number>(1000);
  const [revisionsAllowed, setRevisionsAllowed] = useState<number>(2);
  const [privateNotes, setPrivateNotes] = useState('');
  const [newTaskDraft, setNewTaskDraft] = useState<Record<string, string>>({});
  const [loggedToast, setLoggedToast] = useState<string | null>(null);

  const filteredProjects = useMemo(
    () => (filterStatus === 'All' ? projects : projects.filter((p) => p.status === filterStatus)),
    [filterStatus, projects],
  );

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;
    const item: ClientProject = {
      id: `prj-${Date.now()}`,
      projectName: projectName.trim(),
      clientLabel: clientLabel.trim() || 'Private Client',
      requirementsSummary: requirementsSummary.trim(),
      deliverablesSummary: deliverablesSummary.trim() || 'Primary project deliverable',
      status: 'Planning',
      deadline,
      tasks: [
        { id: `t-${Date.now()}-1`, title: 'Confirm written requirements', done: false },
        { id: `t-${Date.now()}-2`, title: 'Prepare first review draft', done: false },
      ],
      revisionsUsed: 0,
      revisionsAllowed: Math.max(0, revisionsAllowed),
      agreedAmountInr: Math.max(0, Math.round(agreedAmountInr)),
      paymentStatus: 'Unpaid',
      privateNotes: privateNotes.trim(),
      updatedAt: new Date().toISOString(),
    };
    updateEarningHub((prev) => ({
      ...prev,
      clientProjects: [item, ...prev.clientProjects],
    }));
    setProjectName('');
    setClientLabel('');
    setRequirementsSummary('');
    setDeliverablesSummary('');
    setPrivateNotes('');
  };

  const updateProject = (id: string, patch: Partial<ClientProject>) => {
    updateEarningHub((prev) => ({
      ...prev,
      clientProjects: prev.clientProjects.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p,
      ),
    }));
  };

  const deleteProject = (id: string) => {
    updateEarningHub((prev) => ({
      ...prev,
      clientProjects: prev.clientProjects.filter((p) => p.id !== id),
    }));
  };

  const toggleTask = (projectId: string, taskId: string) => {
    updateEarningHub((prev) => ({
      ...prev,
      clientProjects: prev.clientProjects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
              updatedAt: new Date().toISOString(),
            }
          : p,
      ),
    }));
  };

  const addTask = (projectId: string) => {
    const text = (newTaskDraft[projectId] || '').trim();
    if (!text) return;
    updateEarningHub((prev) => ({
      ...prev,
      clientProjects: prev.clientProjects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              tasks: [...p.tasks, { id: `t-${Date.now()}`, title: text, done: false }],
              updatedAt: new Date().toISOString(),
            }
          : p,
      ),
    }));
    setNewTaskDraft((prev) => ({ ...prev, [projectId]: '' }));
  };

  const logPaymentToEarnings = (proj: ClientProject) => {
    if (proj.agreedAmountInr <= 0) return;
    addEarning({
      amount: proj.agreedAmountInr,
      category: 'Client Project Service',
      date: new Date().toISOString().slice(0, 10),
      status: proj.paymentStatus === 'Paid' ? 'Received' : 'Pending',
      description: `${proj.projectName} (${proj.clientLabel})`,
      entryType: 'income',
      revenueSource: 'service',
      projectId: proj.id,
      projectName: proj.projectName,
    });
    setLoggedToast(`Logged ₹${proj.agreedAmountInr.toLocaleString('en-IN')} from "${proj.projectName}" into Earnings Tracker.`);
    window.setTimeout(() => setLoggedToast(null), 4000);
  };

  const daysUntil = (iso: string) => {
    const diff = Date.parse(iso) - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="space-y-6">
      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-4 text-xs text-slate-700 dark:text-slate-200">
        <strong>Private Workspace CRM:</strong> All client labels, notes, and project records below stay strictly private to your account and are never shared in public views.
      </Glass3DCard>

      {loggedToast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-200">
          {loggedToast}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* New Project Form */}
        <form
          onSubmit={handleCreateProject}
          className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/12 dark:bg-[#0B1024] glass-3d-surface lg:col-span-4"
        >
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Add Private Project
            </h2>
          </div>

          <div>
            <label htmlFor="crm-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Project Name
            </label>
            <input
              id="crm-name"
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g. Bakery Diwali Menu Poster"
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="crm-client" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Client / Organization Label (keep private)
            </label>
            <input
              id="crm-client"
              type="text"
              value={clientLabel}
              onChange={(e) => setClientLabel(e.target.value)}
              placeholder="e.g. Neighbourhood Bakery"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="crm-dead" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Deadline
              </label>
              <input
                id="crm-dead"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="crm-amt" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Agreed Fee (₹)
              </label>
              <input
                id="crm-amt"
                type="number"
                min={0}
                value={agreedAmountInr}
                onChange={(e) => setAgreedAmountInr(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="crm-deliv" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Deliverables &amp; Scope
            </label>
            <input
              id="crm-deliv"
              type="text"
              value={deliverablesSummary}
              onChange={(e) => setDeliverablesSummary(e.target.value)}
              placeholder="e.g. A4 PDF + Square WhatsApp graphic"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="crm-rev" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Revisions Included
            </label>
            <input
              id="crm-rev"
              type="number"
              min={0}
              max={10}
              value={revisionsAllowed}
              onChange={(e) => setRevisionsAllowed(Number(e.target.value) || 0)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="crm-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Private Notes
            </label>
            <textarea
              id="crm-notes"
              rows={2}
              value={privateNotes}
              onChange={(e) => setPrivateNotes(e.target.value)}
              placeholder="Keep sensitive details offline or summarized cleanly..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            <span>Create Project</span>
          </button>
        </form>

        {/* Projects Board */}
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...PROJECT_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterStatus === st
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-[#0B1024] dark:text-slate-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {filteredProjects.length === 0 ? (
            <Glass3DCard accent="violet" interactiveTilt={false} className="p-8 text-center">
              <FolderKanban className="mx-auto h-7 w-7 text-cyan-400" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                No projects in this stage yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add a real project or practice client brief on the left to manage deadlines, tasks, and revisions.
              </p>
            </Glass3DCard>
          ) : (
            <div className="space-y-4">
              {filteredProjects.map((proj) => {
                const remainingDays = proj.deadline ? daysUntil(proj.deadline) : null;
                const dueSoon =
                  remainingDays !== null &&
                  remainingDays <= 2 &&
                  proj.status !== 'Delivered' &&
                  proj.status !== 'Completed';

                return (
                  <Glass3DCard
                    key={proj.id}
                    accent={proj.status === 'Completed' ? 'cyan' : 'violet'}
                    interactiveTilt={false}
                    className="p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-violet-600 dark:text-cyan-300">
                            {proj.clientLabel}
                          </span>
                          {proj.deadline && (
                            <span
                              className={`inline-flex items-center gap-1 font-mono-num ${
                                dueSoon ? 'font-semibold text-amber-500' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <CalendarClock className="h-3.5 w-3.5" />
                              Due {proj.deadline}
                              {dueSoon && ' (Due soon)'}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                          {proj.projectName}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          Deliverables: {proj.deliverablesSummary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Status for ${proj.projectName}`}
                          value={proj.status}
                          onChange={(e) =>
                            updateProject(proj.id, { status: e.target.value as ClientProjectStatus })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                        >
                          {PROJECT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => deleteProject(proj.id)}
                          aria-label={`Delete ${proj.projectName}`}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Checklist */}
                    <div className="mt-4 space-y-1.5">
                      {proj.tasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleTask(proj.id, t.id)}
                          className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs dark:border-white/10 dark:bg-[#050816]"
                        >
                          {t.done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          )}
                          <span className={t.done ? 'line-through opacity-60' : ''}>{t.title}</span>
                        </button>
                      ))}
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={newTaskDraft[proj.id] || ''}
                          onChange={(e) =>
                            setNewTaskDraft((prev) => ({ ...prev, [proj.id]: e.target.value }))
                          }
                          placeholder="Add task item..."
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => addTask(proj.id)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    {/* Revisions, Payment & Sync */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs dark:border-white/10">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono-num text-slate-600 dark:text-slate-300">
                          Revisions: {proj.revisionsUsed}/{proj.revisionsAllowed}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateProject(proj.id, { revisionsUsed: proj.revisionsUsed + 1 })
                          }
                          className="rounded-md border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/5"
                        >
                          +1 Revision
                        </button>
                        <select
                          aria-label={`Payment status for ${proj.projectName}`}
                          value={proj.paymentStatus}
                          onChange={(e) =>
                            updateProject(proj.id, {
                              paymentStatus: e.target.value as ClientProject['paymentStatus'],
                            })
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] dark:border-white/15 dark:bg-[#050816] dark:text-white"
                        >
                          <option value="Unpaid">Unpaid</option>
                          <option value="Partial">Partial</option>
                          <option value="Paid">Paid</option>
                        </select>
                      </div>

                      {proj.agreedAmountInr > 0 && (
                        <button
                          type="button"
                          onClick={() => logPaymentToEarnings(proj)}
                          className="inline-flex items-center gap-1 rounded-lg bg-cyan-600/15 px-3 py-1.5 font-semibold text-cyan-700 hover:bg-cyan-600/25 dark:text-cyan-300"
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                          <span>Log ₹{proj.agreedAmountInr.toLocaleString('en-IN')} to Earnings</span>
                        </button>
                      )}
                    </div>
                  </Glass3DCard>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
