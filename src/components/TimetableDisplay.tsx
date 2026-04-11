'use client';

interface ScheduleItem {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room: string | null;
  class: {
    name: string;
    subject: { name: string; code: string };
  };
}

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

export default function TimetableDisplay({ schedule }: { schedule: ScheduleItem[] }) {
  // Sort schedule by day and then by time
  const sorted = [...schedule].sort((a, b) => {
    const dayDiff = DAYS.indexOf(a.dayOfWeek) - DAYS.indexOf(b.dayOfWeek);
    if (dayDiff !== 0) return dayDiff;
    return a.startTime.localeCompare(b.startTime);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
      {DAYS.map((day) => {
        const slots = sorted.filter(s => s.dayOfWeek === day);
        if (slots.length === 0) return null;

        return (
          <div key={day} className="animate-fade-up">
            <h4 style={{ 
              marginBottom: 'var(--space-4)', 
              textTransform: 'capitalize', 
              color: 'var(--color-accent-2)',
              fontSize: '1rem',
              letterSpacing: '0.05em'
            }}>
              {day.toLowerCase()}
            </h4>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', 
              gap: 'var(--space-4)' 
            }}>
              {slots.map(slot => (
                <div key={slot.id} className="card" style={{ borderLeft: '4px solid var(--color-accent)' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: 'var(--space-2)' }}>
                    {slot.startTime} — {slot.endTime}
                  </div>
                  <div style={{ fontWeight: 600 }}>{slot.class.subject.name}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-text-3)' }}>
                    {slot.class.name} {slot.room ? `• Room ${slot.room}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {schedule.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-12)' }}>
          <p style={{ color: 'var(--color-text-3)' }}>No classes scheduled yet.</p>
        </div>
      )}
    </div>
  );
}
