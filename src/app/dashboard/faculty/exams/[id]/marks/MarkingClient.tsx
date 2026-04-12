'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface MarkingClientProps {
  exam: {
    id: string;
    name: string;
    maxMarks: number;
  };
  students: {
    id: string;
    enrollmentNumber: string;
    user: {
      name: string;
    };
  }[];
  initialMarks: {
    studentId: string;
    marksObtained: number;
  }[];
}

export default function MarkingClient({ exam, students, initialMarks }: MarkingClientProps) {
  const router = useRouter();
  const [marks, setMarks] = useState<Record<string, number>>(
    initialMarks.reduce((acc, m) => ({ ...acc, [m.studentId]: m.marksObtained }), {})
  );
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleMarkChange = (studentId: string, value: string) => {
    const val = parseFloat(value);
    if (isNaN(val)) return;
    setMarks({ ...marks, [studentId]: val });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/exams/${exam.id}/marks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ marks }),
      });

      if (!response.ok) throw new Error('Failed to save marks');
      
      setMessage('✅ Marks saved successfully!');
      setTimeout(() => setMessage(null), 3000);
      router.refresh();
    } catch (error: any) {
      setMessage(`❌ Error: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="card animate-fade-up">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>Class List & Grade Entry</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
          {message && <span style={{ fontSize: '0.82rem' }}>{message}</span>}
          <button 
            onClick={handleSave} 
            disabled={isSaving}
            className="btn btn-primary"
          >
            {isSaving ? 'Saving...' : 'Save All Marks'}
          </button>
        </div>
      </div>
      
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Student Name</th>
              <th>Roll Number</th>
              <th>Marks Obtained (Max: {exam.maxMarks})</th>
              <th>Percentage</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => {
              const currentMark = marks[student.id] || 0;
              const percent = Math.round((currentMark / exam.maxMarks) * 100);
              
              return (
                <tr key={student.id}>
                  <td><strong>{student.user.name}</strong></td>
                  <td><code>{student.enrollmentNumber}</code></td>
                  <td>
                    <input 
                      type="number" 
                      className="form-control"
                      style={{ width: '100px' }}
                      value={marks[student.id] || ''}
                      onChange={(e) => handleMarkChange(student.id, e.target.value)}
                      max={exam.maxMarks}
                      min={0}
                    />
                  </td>
                  <td>
                    <span className={`badge ${percent >= 40 ? 'badge-success' : 'badge-danger'}`}>
                      {percent}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
