'use client';

import { useState } from 'react';
import Papa from 'papaparse';

import { useRouter } from 'next/navigation';

interface CSVImporterProps {
  type: 'STUDENT' | 'FACULTY' | 'PARENT' | 'EXAM';
}

export default function CSVImporter({ type }: CSVImporterProps) {
  const router = useRouter();
  const [isImporting, setIsImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setMessage('Parsing CSV...');

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          setMessage(`Uploading ${results.data.length} records...`);
          
          const endpoint = type === 'EXAM' ? '/api/import/exams' : '/api/import/users';
          
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type, data: results.data }),
          });

          const resData = await response.json();

          if (!response.ok) throw new Error(resData.error || 'Import failed');

          setMessage(resData.message);
          setTimeout(() => {
            setMessage(null);
            router.refresh();
          }, 3000);
        } catch (error: any) {
          setMessage(`Error: ${error.message}`);
        } finally {
          setIsImporting(false);
        }
      },
      error: (error) => {
        setMessage(`Parsing failed: ${error.message}`);
        setIsImporting(false);
      }
    });
  };

  const getLabel = () => {
    switch(type) {
      case 'STUDENT': return 'Students';
      case 'FACULTY': return 'Faculty';
      case 'PARENT': return 'Parents';
      case 'EXAM': return 'Exam Timetable';
      default: return '';
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
      <label className="btn btn-ghost btn-sm" style={{ cursor: isImporting ? 'not-allowed' : 'pointer' }}>
        {isImporting ? '⌛ Importing...' : `📤 Bulk Import ${getLabel()} (CSV)`}
        <input 
          type="file" 
          accept=".csv" 
          onChange={handleFileUpload} 
          hidden 
          disabled={isImporting}
        />
      </label>
      {message && (
        <span style={{ fontSize: '0.82rem', color: message.includes('Error') ? 'var(--color-error)' : 'var(--color-accent)' }}>
          {message}
        </span>
      )}
    </div>
  );
}
