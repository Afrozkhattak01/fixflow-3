import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  History,
  Loader2,
  Play,
  RotateCcw,
  Star,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { categoriesApi, getErrorMessage, reportsApi, requestsApi } from '../api/client';
import { ErrorAlert } from '../components/ErrorAlert';
import { LoadingState } from '../components/LoadingState';
import { Modal } from '../components/Modal';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  ALL_PRIORITIES,
  Category,
  Priority,
  RequestDetails,
  TechnicianWorkload,
} from '../types';

type ActiveModal =
  | null
  | 'edit'
  | 'cancel'
  | 'assign'
  | 'start'
  | 'resolve'
  | 'close'
  | 'reopen'
  | 'feedback';

export const RequestDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const requestId = Number(id);
  const { user } = useAuth();

  const [data, setData] = useState<RequestDetails | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianWorkload[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Form states
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCatId, setEditCatId] = useState<number>(0);
  const [editBuilding, setEditBuilding] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editPriority, setEditPriority] = useState<Priority>('MEDIUM');

  const [note, setNote] = useState('');
  const [techId, setTechId] = useState<number | ''>('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const loadDetails = useCallback(async () => {
    if (!Number.isInteger(requestId) || requestId <= 0) {
      setError('Invalid request ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [details, cats] = await Promise.all([
        requestsApi.details(requestId),
        categoriesApi.list(),
      ]);
      setData(details);
      setCategories(cats);

      if (user?.role === 'DISPATCHER') {
        const dash = await reportsApi.dashboard();
        if (dash.role === 'DISPATCHER') {
          setTechnicians(dash.technicianWorkload);
        }
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load request details.'));
    } finally {
      setLoading(false);
    }
  }, [requestId, user?.role]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const closeModal = () => {
    setActiveModal(null);
    setModalError(null);
    setBusy(false);
  };

  const openEditModal = () => {
    if (!data) return;
    setEditTitle(data.request.title);
    setEditDesc(data.request.description);
    setEditCatId(data.request.categoryId);
    setEditBuilding(data.request.building);
    setEditRoom(data.request.room);
    setEditPriority(data.request.priority);
    setModalError(null);
    setActiveModal('edit');
  };

  const openAssignModal = () => {
    setTechId(technicians[0]?.technicianId ?? '');
    setModalError(null);
    setActiveModal('assign');
  };

  const runAction = async (fn: () => Promise<unknown>, successMessage: string) => {
    setBusy(true);
    setModalError(null);
    try {
      await fn();
      closeModal();
      setNote('');
      setResolutionNote('');
      setReopenReason('');
      setComment('');
      setFeedbackBanner({ type: 'success', text: successMessage });
      await loadDetails();
    } catch (err) {
      setModalError(getErrorMessage(err, 'Action could not be completed.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading request details..." />;
  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/requests" className="inline-flex items-center gap-1.5 text-sm font-medium text-wine hover:text-burgundy">
          <ArrowLeft className="h-4 w-4" /> Back to Requests
        </Link>
        <ErrorAlert message={error} />
      </div>
    );
  }
  if (!data || !user) return null;

  const { request: r, assignment, assignments, history } = data;
  const categoryName = categories.find((c) => c.id === r.categoryId)?.name ?? `Category #${r.categoryId}`;
  const isOwner = user.role === 'REQUESTER' && r.requesterId === user.id;
  const isAssignedTech = user.role === 'TECHNICIAN' && r.assignedTechnicianId === user.id;
  const isDispatcher = user.role === 'DISPATCHER';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/requests" className="inline-flex items-center gap-1.5 text-sm font-medium text-wine hover:text-burgundy">
          <ArrowLeft className="h-4 w-4" />
          Back to Requests
        </Link>

        {/* Role-aware action buttons */}
        <div className="flex flex-wrap gap-2">
          {isOwner && r.status === 'OPEN' && (
            <>
              <button type="button" onClick={openEditModal} className="btn-secondary">
                <Edit3 className="h-4 w-4" /> Edit
              </button>
              <button
                type="button"
                onClick={() => { setNote(''); setModalError(null); setActiveModal('cancel'); }}
                className="btn-danger"
              >
                <XCircle className="h-4 w-4" /> Cancel Request
              </button>
            </>
          )}
          {isDispatcher && r.status === 'OPEN' && (
            <button type="button" onClick={openAssignModal} className="btn-primary">
              <UserCheck className="h-4 w-4" /> Assign Technician
            </button>
          )}
          {isAssignedTech && r.status === 'ASSIGNED' && (
            <button
              type="button"
              onClick={() => { setNote(''); setModalError(null); setActiveModal('start'); }}
              className="btn-primary"
            >
              <Play className="h-4 w-4" /> Start Work
            </button>
          )}
          {isAssignedTech && r.status === 'IN_PROGRESS' && (
            <button
              type="button"
              onClick={() => { setResolutionNote(''); setModalError(null); setActiveModal('resolve'); }}
              className="btn-primary"
            >
              <CheckCircle2 className="h-4 w-4" /> Mark Resolved
            </button>
          )}
          {isOwner && r.status === 'RESOLVED' && (
            <>
              <button
                type="button"
                onClick={() => { setReopenReason(''); setModalError(null); setActiveModal('reopen'); }}
                className="btn-secondary"
              >
                <RotateCcw className="h-4 w-4" /> Reopen
              </button>
              <button
                type="button"
                onClick={() => { setNote(''); setModalError(null); setActiveModal('close'); }}
                className="btn-primary"
              >
                <CheckCircle2 className="h-4 w-4" /> Confirm &amp; Close
              </button>
            </>
          )}
          {isOwner && r.status === 'CLOSED' && (
            <button
              type="button"
              onClick={() => { setRating(5); setComment(''); setModalError(null); setActiveModal('feedback'); }}
              className="btn-primary"
            >
              <Star className="h-4 w-4" /> Submit Feedback
            </button>
          )}
        </div>
      </div>

      {feedbackBanner && (
        <ErrorAlert
          message={feedbackBanner.text}
          variant={feedbackBanner.type}
          onDismiss={() => setFeedbackBanner(null)}
        />
      )}

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-muted">Request #{r.id}</p>
                <h2 className="mt-1 text-xl font-semibold text-burgundy">{r.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <PriorityBadge priority={r.priority} />
                <StatusBadge status={r.status} />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-borderWarm bg-ivory/60 p-4 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted">Category</p>
                <p className="mt-0.5 font-medium text-ink">{categoryName}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Location</p>
                <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-ink">
                  <Building2 className="h-3.5 w-3.5 text-rose" />
                  {r.building}, {r.room}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Requester</p>
                <p className="mt-0.5 font-medium text-ink">User #{r.requesterId}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Assigned Tech</p>
                <p className="mt-0.5 font-medium text-ink">
                  {r.assignedTechnicianId ? `Tech #${r.assignedTechnicianId}` : 'Unassigned'}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Description</h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">
                {r.description}
              </p>
            </div>

            {r.resolutionNote && (
              <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-900">
                  Resolution Note {r.resolvedByTechnicianId ? `(by Tech #${r.resolvedByTechnicianId})` : ''}
                </h3>
                <p className="mt-1.5 text-sm text-emerald-950">{r.resolutionNote}</p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-6 border-t border-borderWarm pt-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Created: {new Date(r.createdAt).toLocaleString()}
              </span>
              <span>Updated: {new Date(r.updatedAt).toLocaleString()}</span>
            </div>
          </div>

          {/* Assignment History */}
          <div className="card p-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
              Assignment History
            </h3>
            {assignments.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No technicians have been assigned yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-borderWarm text-xs uppercase text-muted">
                      <th className="py-2 pr-4">Technician</th>
                      <th className="py-2 pr-4">Assigned By</th>
                      <th className="py-2 pr-4">Assigned At</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borderWarm">
                    {assignments.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-4 font-medium text-burgundy">Tech #{a.technicianId}</td>
                        <td className="py-2.5 pr-4 text-muted">User #{a.assignedById}</td>
                        <td className="py-2.5 pr-4 text-xs text-muted">
                          {new Date(a.assignedAt).toLocaleString()}
                        </td>
                        <td className="py-2.5">
                          {a.endedAt === null ? (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                              Active
                            </span>
                          ) : (
                            <span className="rounded-full border border-borderWarm bg-stone-100 px-2 py-0.5 text-xs text-muted">
                              Ended ({a.endReason ?? 'CLOSED'})
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Status History Timeline */}
        <div className="card p-6 h-fit">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-rose" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
              Status Timeline
            </h3>
          </div>

          <ol className="mt-5 space-y-5 border-l-2 border-champagne/60 pl-4">
            {history.map((h) => (
              <li key={h.id} className="relative">
                <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose" />
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={h.newStatus} />
                  {h.oldStatus && (
                    <span className="text-[11px] text-muted">from {h.oldStatus}</span>
                  )}
                </div>
                {h.note && <p className="mt-1.5 text-sm text-ink">{h.note}</p>}
                <p className="mt-1 text-xs text-muted">
                  Actor #{h.actorId} &middot; {new Date(h.at).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>

          {assignment && (
            <div className="mt-6 rounded-lg border border-champagne bg-champagne/20 p-3.5 text-xs text-burgundy">
              <p className="font-semibold">Currently Assigned</p>
              <p className="mt-0.5">
                Technician #{assignment.technicianId} (since{' '}
                {new Date(assignment.assignedAt).toLocaleDateString()})
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      <Modal open={activeModal === 'edit'} title="Edit Maintenance Request" onClose={closeModal}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            runAction(
              () =>
                requestsApi.update(r.id, {
                  title: editTitle,
                  description: editDesc,
                  categoryId: editCatId,
                  building: editBuilding,
                  room: editRoom,
                  priority: editPriority,
                }),
              'Request updated successfully.',
            );
          }}
        >
          {modalError && <ErrorAlert message={modalError} />}
          <div>
            <label className="label-text">Title</label>
            <input className="input-field" required minLength={5} maxLength={100} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Category</label>
              <select className="input-field" value={editCatId} onChange={(e) => setEditCatId(Number(e.target.value))}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Priority</label>
              <select className="input-field" value={editPriority} onChange={(e) => setEditPriority(e.target.value as Priority)}>
                {ALL_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Building</label>
              <input className="input-field" required minLength={2} maxLength={80} value={editBuilding} onChange={(e) => setEditBuilding(e.target.value)} />
            </div>
            <div>
              <label className="label-text">Room</label>
              <input className="input-field" required minLength={1} maxLength={30} value={editRoom} onChange={(e) => setEditRoom(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea className="input-field" required minLength={20} maxLength={1000} rows={3} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Technician Modal */}
      <Modal open={activeModal === 'assign'} title="Assign Technician" onClose={closeModal}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!techId) return;
            runAction(() => requestsApi.assign(r.id, Number(techId)), 'Technician assigned.');
          }}
        >
          {modalError && <ErrorAlert message={modalError} />}
          <p className="text-sm text-muted">
            Select a technician who supports <span className="font-medium text-ink">{categoryName}</span>.
            The backend enforces category support and the maximum workload limit (3 jobs).
          </p>
          <div>
            <label className="label-text">Technician</label>
            <select className="input-field" required value={techId} onChange={(e) => setTechId(Number(e.target.value))}>
              {technicians.map((t) => (
                <option key={t.technicianId} value={t.technicianId}>
                  {t.fullName} (#{t.technicianId}) — Workload: {t.currentWorkload}/{t.workloadLimit}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy || !techId} className="btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Assign
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Modal */}
      <Modal open={activeModal === 'cancel'} title="Cancel Request" onClose={closeModal}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); runAction(() => requestsApi.cancel(r.id, note.trim() || undefined), 'Request cancelled.'); }}>
          {modalError && <ErrorAlert message={modalError} />}
          <p className="text-sm text-muted">Only OPEN requests can be cancelled. This action is recorded in history.</p>
          <div>
            <label className="label-text">Note (optional)</label>
            <textarea className="input-field" rows={3} maxLength={500} placeholder="Reason for cancelling..." value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Back</button>
            <button type="submit" disabled={busy} className="btn-danger">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Confirm Cancel
            </button>
          </div>
        </form>
      </Modal>

      {/* Start Work Modal */}
      <Modal open={activeModal === 'start'} title="Start Work" onClose={closeModal}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); runAction(() => requestsApi.start(r.id, note.trim() || undefined), 'Work started (IN_PROGRESS).'); }}>
          {modalError && <ErrorAlert message={modalError} />}
          <div>
            <label className="label-text">Note (optional)</label>
            <textarea className="input-field" rows={3} maxLength={500} placeholder="e.g. Heading to room to inspect..." value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Start Work
            </button>
          </div>
        </form>
      </Modal>

      {/* Resolve Modal */}
      <Modal open={activeModal === 'resolve'} title="Mark Request as Resolved" onClose={closeModal}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); runAction(() => requestsApi.resolve(r.id, resolutionNote), 'Request marked as RESOLVED.'); }}>
          {modalError && <ErrorAlert message={modalError} />}
          <div>
            <label className="label-text">Resolution Note</label>
            <textarea className="input-field" required minLength={20} maxLength={1000} rows={4} placeholder="Describe the repair performed and verification (min 20 characters)..." value={resolutionNote} onChange={(e) => setResolutionNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Mark Resolved
            </button>
          </div>
        </form>
      </Modal>

      {/* Close Modal */}
      <Modal open={activeModal === 'close'} title="Confirm Completion & Close" onClose={closeModal}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); runAction(() => requestsApi.close(r.id, note.trim() || undefined), 'Request closed. You can now submit feedback.'); }}>
          {modalError && <ErrorAlert message={modalError} />}
          <p className="text-sm text-muted">Confirm that the issue has been resolved satisfactorily. After closing, you may submit feedback once.</p>
          <div>
            <label className="label-text">Closing Note (optional)</label>
            <textarea className="input-field" rows={3} maxLength={500} placeholder="Optional confirmation note..." value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Close Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Reopen Modal */}
      <Modal open={activeModal === 'reopen'} title="Reopen Resolved Request" onClose={closeModal}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); runAction(() => requestsApi.reopen(r.id, reopenReason), 'Request reopened and returned to OPEN queue.'); }}>
          {modalError && <ErrorAlert message={modalError} />}
          <p className="text-sm text-muted">Reopening clears the current assignment so the dispatcher can reassign the request. Your active request count must be below 5.</p>
          <div>
            <label className="label-text">Reason</label>
            <textarea className="input-field" required minLength={10} maxLength={500} rows={3} placeholder="Explain why the issue needs reopening (min 10 chars)..." value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Reopen Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Feedback Modal */}
      <Modal open={activeModal === 'feedback'} title="Submit Feedback" onClose={closeModal}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); runAction(() => requestsApi.submitFeedback(r.id, { rating, comment: comment.trim() || undefined }), 'Thank you! Your feedback has been saved.'); }}>
          {modalError && <ErrorAlert message={modalError} />}
          <p className="text-sm text-muted">Feedback is accepted once per closed request and is attributed to the completing technician.</p>
          <div>
            <label className="label-text">Rating (1–5)</label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                    value <= rating
                      ? 'border-champagne bg-champagne/30 text-burgundy'
                      : 'border-borderWarm bg-white text-muted hover:bg-ivory'
                  }`}
                >
                  <Star className={`h-5 w-5 ${value <= rating ? 'fill-rose text-rose' : ''}`} />
                </button>
              ))}
              <span className="ml-2 text-sm font-medium text-burgundy">{rating} / 5</span>
            </div>
          </div>
          <div>
            <label className="label-text">Comment (optional)</label>
            <textarea className="input-field" rows={3} maxLength={500} placeholder="Share your experience with the repair..." value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Submit Feedback
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
