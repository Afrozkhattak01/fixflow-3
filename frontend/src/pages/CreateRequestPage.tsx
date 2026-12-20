import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { categoriesApi, getErrorMessage, requestsApi } from '../api/client';
import { ErrorAlert } from '../components/ErrorAlert';
import { LoadingState } from '../components/LoadingState';
import { ALL_PRIORITIES, Category, Priority } from '../types';

export const CreateRequestPage: React.FC = () => {
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [building, setBuilding] = useState('');
  const [room, setRoom] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    categoriesApi
      .list()
      .then((cats) => {
        setCategories(cats);
        if (cats.length > 0) setCategoryId(cats[0].id);
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load active categories.')))
      .finally(() => setLoadingCats(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      setError('Please select a maintenance category.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await requestsApi.create({
        title,
        description,
        categoryId: Number(categoryId),
        building,
        room,
        priority,
      });
      navigate(`/requests/${created.id}`, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create maintenance request.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingCats) return <LoadingState label="Loading categories..." />;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        to="/requests"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-wine hover:text-burgundy"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Requests
      </Link>

      <div className="card p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-burgundy">Submit Maintenance Request</h2>
        <p className="mt-1 text-sm text-muted">
          You may have up to 5 active requests at a time. Only active categories are available.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorAlert message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="title" className="label-text">
              Title
            </label>
            <input
              id="title"
              type="text"
              required
              minLength={5}
              maxLength={100}
              className="input-field"
              placeholder="e.g. Flickering ceiling light in corridor"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="category" className="label-text">
                Category
              </label>
              <select
                id="category"
                required
                className="input-field"
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="priority" className="label-text">
                Priority
              </label>
              <select
                id="priority"
                required
                className="input-field"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="building" className="label-text">
                Building
              </label>
              <input
                id="building"
                type="text"
                required
                minLength={2}
                maxLength={80}
                className="input-field"
                placeholder="e.g. Science Block"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="room" className="label-text">
                Room
              </label>
              <input
                id="room"
                type="text"
                required
                minLength={1}
                maxLength={30}
                className="input-field"
                placeholder="e.g. B-101"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="description" className="label-text">
              Description
            </label>
            <textarea
              id="description"
              required
              minLength={20}
              maxLength={1000}
              rows={4}
              className="input-field"
              placeholder="Describe the issue in detail (at least 20 characters)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted">{description.length} / 1000 characters</p>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-borderWarm pt-4">
            <Link to="/requests" className="btn-secondary">
              Cancel
            </Link>
            <button type="submit" disabled={submitting || categories.length === 0} className="btn-primary">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
