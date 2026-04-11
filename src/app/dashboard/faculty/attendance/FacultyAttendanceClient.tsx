'use client';

import { useState } from 'react';

interface Student {
  id: string;
  enrollmentNumber: string;
  user: { name: string };
}

interface ClassSection {
  id: string;
  name: string;
  subject: { name: string };
  enrollments: { student: Student }[];
}

export default function FacultyAttendanceClient({ cls }: { cls: ClassSection }) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendance, setAttendance] = useState<Record<string, 'PRESENT' | 'ABSENT'>>(
    Object.fromEntries(cls.enrollments.map(e => [e.student.id, 'PRESENT']))
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handleStatusChange = (studentId: string, status: 'PRESENT' | 'ABSENT') => {
    setAttendance(prev => ({ ...prev, [studentId]: status }));
  };

  const handleSubmit = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: cls.id,
          date,
          attendanceData: Object.entries(attendance).map(([studentId, status]) => ({
            studentId,
            status
          }))
        })
      });

      if (!response.ok) throw new Error('Failed to save attendance');
      
      setMessage({ type: 'success', text: 'Attendance saved successfully!' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card animate-fade-up">
      <div className="card-header" style={{ marginBottom: 'var(--space-6)' }}>
        <div>
          <h3>{cls.name}</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-text-3)' }}>{cls.subject.name}</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'center' }}>
          <input 
            type="date" 
            className="form-input" 
            value={date} 
            style={{ width: 'auto', padding: 'var(--space-2) var(--space-3)' }}
            onChange={(e) => setDate(e.target.value)}
          />
          <button 
            className="btn btn-primary btn-sm"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? 'Saving...' : 'Save Attendance'}
          </button>
        </div>
      </div>

      {message && (
        <div style={{ 
          padding: 'var(--space-3)', 
          borderRadius: 'var(--radius-md)',
          marginBottom: 'var(--space-4)',
          fontSize: '0.9rem',
          background: message.type === 'success' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
          color: message.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)',
          border: `1px solid ${message.type === 'success' ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`
        }}>
          {message.text}
        </div>
      )}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Student Name</th>
              <th>Enrollment #</th>
              <th style={{ textAlign: 'right' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {cls.enrollments.map((enr) => (
              <tr key={enr.student.id}>
                <td>{enr.student.user.name}</td>
                <td><code>{enr.student.enrollmentNumber}</code></td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'inline-flex', gap: 'var(--space-2)', background: 'var(--color-bg-2)', padding: '2px', borderRadius: 'var(--radius-md)' }}>
                    <button 
                      onClick={() => handleStatusChange(enr.student.id, 'PRESENT')}
                      style={{ 
                        padding: '4px 12px', 
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        background: attendance[enr.student.id] === 'PRESENT' ? 'var(--color-accent)' : 'transparent',
                        color: attendance[enr.student.id] === 'PRESENT' ? 'white' : 'var(--color-text-3)'
                      }}
                    >
                      PRESENT
                    </button>
                    <button 
                      onClick={() => handleStatusChange(enr.student.id, 'ABSENT')}
                      style={{ 
                        padding: '4px 12px', 
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        background: attendance[enr.student.id] === 'ABSENT' ? 'var(--color-danger)' : 'transparent',
                        color: attendance[enr.student.id] === 'ABSENT' ? 'white' : 'var(--color-text-3)'
                      }}
                    >
                      ABSENT
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
