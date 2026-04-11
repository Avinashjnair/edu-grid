'use client';

import { useState, useMemo } from 'react';

interface AttendanceRecord {
  id: string;
  date: Date;
  status: string;
  note: string | null;
  class: {
    name: string;
    subject: {
      name: string;
      code: string;
    }
  }
}

export default function AttendanceClient({ 
  records, 
  subjects 
}: { 
  records: any[], 
  subjects: string[] 
}) {
  const [filterSubject, setFilterSubject] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchSubject = filterSubject === 'ALL' || r.class.subject.name === filterSubject;
      const matchStatus = filterStatus === 'ALL' || r.status === filterStatus;
      return matchSubject && matchStatus;
    });
  }, [records, filterSubject, filterStatus]);

  // Group by date
  const grouped = useMemo(() => {
    const groups: Record<string, any[]> = {};
    filteredRecords.forEach(r => {
      const dateKey = new Date(r.date).toLocaleDateString(undefined, { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(r);
    });
    return groups;
  }, [filteredRecords]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Filters */}
      <div style={{ 
        display: 'flex', 
        gap: 'var(--space-4)', 
        flexWrap: 'wrap',
        background: 'var(--color-surface)',
        padding: 'var(--space-4)',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--color-border)'
      }}>
        <div className="form-group" style={{ minWidth: '180px' }}>
          <label className="form-label">Filter by Subject</label>
          <select 
            className="form-input" 
            value={filterSubject} 
            onChange={(e) => setFilterSubject(e.target.value)}
          >
            <option value="ALL">All Subjects</option>
            {subjects.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="form-group" style={{ minWidth: '150px' }}>
          <label className="form-label">Filter by Status</label>
          <select 
            className="form-input" 
            value={filterStatus} 
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">All Status</option>
            <option value="PRESENT">Present</option>
            <option value="ABSENT">Absent</option>
            <option value="LATE">Late</option>
            <option value="EXCUSED">Excused</option>
          </select>
        </div>
      </div>

      {/* Grouped Records */}
      {Object.keys(grouped).length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-12)' }}>
          <p style={{ color: 'var(--color-text-3)' }}>No records found matching your filters.</p>
        </div>
      ) : (
        Object.entries(grouped).map(([date, items]) => (
          <div key={date} className="animate-fade-up">
            <h4 style={{ 
              marginBottom: 'var(--space-3)', 
              color: 'var(--color-accent-2)',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)'
            }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-accent)' }}></span>
              {date}
            </h4>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="table-wrapper">
                <table style={{ border: 'none' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                      <th>Subject</th>
                      <th>Class</th>
                      <th>Status</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map(item => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.class.subject.name}</strong>
                          <div style={{ fontSize: '0.7rem', color: 'var(--color-text-3)' }}>{item.class.subject.code}</div>
                        </td>
                        <td>{item.class.name}</td>
                        <td>
                          <span className={`badge ${item.status === 'PRESENT' ? 'badge-success' : 'badge-danger'}`}>
                            {item.status}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.85rem' }}>{item.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
