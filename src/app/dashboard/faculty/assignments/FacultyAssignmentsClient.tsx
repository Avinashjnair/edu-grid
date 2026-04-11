'use client';

import { useState } from 'react';

interface ClassSection {
  id: string;
  name: string;
  subject: { name: string };
}

interface Assignment {
  id: string;
  classId: string;
  title: string;
  description: string | null;
  dueDate: Date;
  class: { name: string };
}

export default function FacultyAssignmentsClient({ 
  classes, 
  initialAssignments 
}: { 
  classes: ClassSection[], 
  initialAssignments: Assignment[] 
}) {
  const [assignments, setAssignments] = useState(initialAssignments);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    classId: classes[0]?.id || '',
    title: '',
    description: '',
    dueDate: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const resp = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!resp.ok) throw new Error('Failed to create assignment');

      const newAssignment = await resp.json();
      setAssignments([newAssignment, ...assignments]);
      setShowForm(false);
      setFormData({ ...formData, title: '', description: '', dueDate: '' });
    } catch (err) {
      alert('Error creating assignment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
      {/* Header with Toggle */}
      <div className="card-header" style={{ alignItems: 'center' }}>
        <h3>Current Assignments</h3>
        <button 
          className={`btn ${showForm ? 'btn-ghost' : 'btn-primary'} btn-sm`}
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? 'Cancel' : '+ New Assignment'}
        </button>
      </div>

      {/* Creation Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="card animate-fade-up" style={{ border: '1px solid var(--color-accent)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
            <div className="form-group">
              <label className="form-label">Select Class</label>
              <select 
                className="form-input"
                value={formData.classId}
                onChange={e => setFormData({...formData, classId: e.target.value})}
                required
              >
                {classes.map(c => <option key={c.id} value={c.id}>{c.name} ({c.subject.name})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input 
                type="date" 
                className="form-input"
                value={formData.dueDate}
                onChange={e => setFormData({...formData, dueDate: e.target.value})}
                required
              />
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
            <label className="form-label">Assignment Title</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Mid-term Research Paper"
              value={formData.title}
              onChange={e => setFormData({...formData, title: e.target.value})}
              required
            />
          </div>
          <div className="form-group" style={{ marginBottom: 'var(--space-6)' }}>
            <label className="form-label">Description / Instructions</label>
            <textarea 
              className="form-input" 
              style={{ minHeight: '100px' }}
              placeholder="Detail out the requirements..."
              value={formData.description}
              onChange={e => setFormData({...formData, description: e.target.value})}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Assignment'}
            </button>
          </div>
        </form>
      )}

      {/* Assignment List */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 'var(--space-4)' }}>
        {assignments.map((a) => (
          <div key={a.id} className="card animate-fade-up">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
              <span className="badge badge-accent">{a.class?.name || 'Assigned Class'}</span>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>
                Due: {new Date(a.dueDate).toLocaleDateString()}
              </span>
            </div>
            <h4 style={{ marginBottom: 'var(--space-2)' }}>{a.title}</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-2)', marginBottom: 'var(--space-4)' }}>
              {a.description || 'No instructions provided.'}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--color-border)', paddingTop: 'var(--space-3)' }}>
              <button className="btn btn-ghost btn-sm">View Submissions</button>
            </div>
          </div>
        ))}

        {assignments.length === 0 && !showForm && (
          <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 'var(--space-12)' }}>
            <p style={{ color: 'var(--color-text-3)' }}>No assignments created yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
