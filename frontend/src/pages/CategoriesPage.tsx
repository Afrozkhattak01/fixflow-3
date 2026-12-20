import React, { useEffect, useState } from 'react';
import { Edit3, Loader2, PlusCircle } from 'lucide-react';
import { categoriesApi, getErrorMessage } from '../api/client';
import { Column, DataTable } from '../components/DataTable';
import { ErrorAlert } from '../components/ErrorAlert';
import { LoadingState } from '../components/LoadingState';
import { Modal } from '../components/Modal';
import { ActiveBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { Category } from '../types';

export const CategoriesPage: React.FC = () => {
  const { user } = useAuth();
  const isDispatcher = user?.role === 'DISPATCHER';

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [activeFlag, setActiveFlag] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await categoriesApi.list();
      setCategories(list);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load categories.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setActiveFlag(true);
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description);
    setActiveFlag(cat.active);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    setNotice(null);
    try {
      if (editing) {
        await categoriesApi.update(editing.id, {
          name,
          description,
          active: activeFlag,
        });
        setNotice(
          activeFlag
            ? `Category "${name}" updated.`
            : `Category "${name}" deactivated. It is now hidden from the active categories list and cannot receive new requests.`,
        );
      } else {
        await categoriesApi.create({ name, description, active: activeFlag });
        setNotice(`Category "${name}" created.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setModalError(getErrorMessage(err, 'Could not save category.'));
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Category>[] = [
    {
      key: 'id',
      header: 'ID',
      className: 'w-16',
      render: (c) => <span className="font-mono text-xs text-muted">#{c.id}</span>,
    },
    {
      key: 'name',
      header: 'Category Name',
      render: (c) => <span className="font-medium text-burgundy">{c.name}</span>,
    },
    {
      key: 'description',
      header: 'Description',
      render: (c) => <span className="text-sm text-ink/90">{c.description}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <ActiveBadge active={c.active} />,
    },
  ];

  if (isDispatcher) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      className: 'w-28 text-right',
      render: (c) => (
        <button
          type="button"
          onClick={() => openEdit(c)}
          className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-white px-2.5 py-1.5 text-xs font-medium text-wine hover:bg-ivory"
        >
          <Edit3 className="h-3.5 w-3.5" />
          Edit
        </button>
      ),
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-burgundy">Active Maintenance Categories</h2>
          <p className="text-sm text-muted">
            {isDispatcher
              ? 'Manage categories available for new campus maintenance requests.'
              : 'Categories currently open for new maintenance requests.'}
          </p>
        </div>
        {isDispatcher && (
          <button type="button" onClick={openCreate} className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            Add Category
          </button>
        )}
      </div>

      {notice && <ErrorAlert message={notice} variant="success" onDismiss={() => setNotice(null)} />}
      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingState label="Loading categories..." />
      ) : (
        <DataTable
          columns={columns}
          rows={categories}
          rowKey={(c) => c.id}
          emptyMessage="No active categories available."
        />
      )}

      <Modal
        open={modalOpen}
        title={editing ? `Edit Category: ${editing.name}` : 'Create Category'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {modalError && <ErrorAlert message={modalError} />}
          <div>
            <label className="label-text">Name</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={50}
              className="input-field"
              placeholder="e.g. HVAC & Ventilation"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea
              required
              minLength={10}
              maxLength={300}
              rows={3}
              className="input-field"
              placeholder="Describe what issues fall under this category..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={activeFlag}
              onChange={(e) => setActiveFlag(e.target.checked)}
              className="h-4 w-4 rounded border-borderWarm text-rose focus:ring-rose"
            />
            Active (available for new requests)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
