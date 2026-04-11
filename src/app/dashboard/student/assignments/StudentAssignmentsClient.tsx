'use client';

import { useState } from 'react';

interface Assignment {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  class: { name: string; subject: { name: string } };
  submissions: { fileUrl: string; submittedAt: string; grade: number | null }[];
}

export default function StudentAssignmentsClient({ 
  initialAssignments 
}: { 
  initialAssignments: any[] 
}) {
  const [assignments, setAssignments] = useState(initialAssignments);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [fileUrl, setFileUrl] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingId || !fileUrl) return;

    try {
      const resp = await fetch('/api/assignments/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignmentId: submittingId, fileUrl }),
      });

      if (!resp.ok) throw new Error('Submission failed');

      const submission = await resp.json();
      
      // Update local state
      setAssignments(assignments.map(a => {
        if (a.id === submittingId) {
          return { ...a, submissions: [submission] };
        }
        return a;
      }));

      setSubmittingId(null);
      setFileUrl('');
    } catch (err) {
      alert('Error submitting assignment');
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
      {assignments.map((a) => {
        const submission = a.submissions[0];
        const isPastDue = new Date(a.dueDate) < new Date();
        const isSubmitted = !!submission;

        return (
          <div key={a.id} className="card animate-fade-up" style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
              <span className="badge badge-neutral">{a.class.name}</span>
              {isSubmitted ? (
                <span className="badge badge-success">Submitted</span>
              ) : isPastDue ? (
                <span className="badge badge-danger">Past Due</span>
              ) : (
                <span className="badge badge-warning">Pending</span>
              )}
            </div>
            
            <h4 style={{ marginBottom: 'var(--space-1)' }}>{a.title}</h4>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-3)', marginBottom: 'var(--space-4)' }}>
              {a.class.subject.name} • Due: {new Date(a.dueDate).toLocaleDateString()}
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--color-text-2)', flex: 1, marginBottom: 'var(--space-6)' }}>
              {a.description || 'No specific instructions.'}
            </p>

            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 'var(--space-4)' }}>
              {isSubmitted ? (
                <div style={{ fontSize: '0.85rem' }}>
                  <div style={{ color: 'var(--color-text-3)', marginBottom: 'var(--space-1)' }}>Submitted on {new Date(submission.submittedAt).toLocaleDateString()}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <a href={submission.fileUrl} target="_blank" rel="noreferrer" className="gradient-text" style={{ fontWeight: 600 }}>View My Submission</a>
                    {submission.grade !== null && <span className="badge badge-accent">Grade: {submission.grade}</span>}
                  </div>
                </div>
              ) : submittingId === a.id ? (
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  <input 
                    type="url" 
                    className="form-input" 
                    placeholder="Paste link to your work (e.g. Drive/GitHub)..."
                    value={fileUrl}
                    onChange={e => setFileUrl(e.target.value)}
                    required
                  />
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ flex: 1 }}>Submit</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSubmittingId(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                !isPastDue && (
                  <button 
                    className="btn btn-primary btn-sm" 
                    style={{ width: '100%' }}
                    onClick={() => setSubmittingId(a.id)}
                  >
                    Submit Assignment
                  </button>
                )
              )}
            </div>
          </div>
        );
      })}

      {assignments.length === 0 && (
        <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 'var(--space-16)' }}>
          <p style={{ color: 'var(--color-text-3)' }}>No current assignments found for your classes.</p>
        </div>
      )}
    </div>
  );
}
