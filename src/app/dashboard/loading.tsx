export default function DashboardLoading() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--space-6)',
      padding: 'var(--space-2)'
    }}>
      {/* Header Skeleton */}
      <div style={{
        height: '4rem',
        maxWidth: '400px',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: '8px',
        animation: 'pulse 1.5s infinite ease-in-out'
      }}></div>

      {/* Stats/Cards Skeleton */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        gap: 'var(--space-4)'
      }}>
        {[1, 2, 3].map((i) => (
          <div key={i} style={{
            height: '100px',
            backgroundColor: 'rgba(255,255,255,0.05)',
            borderRadius: '12px',
            animation: 'pulse 1.5s infinite ease-in-out',
            animationDelay: `${i * 0.1}s`
          }}></div>
        ))}
      </div>

      {/* Main Table Skeleton */}
      <div style={{
        height: '400px',
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderRadius: '16px',
        border: '1px solid rgba(255,255,255,0.05)',
        animation: 'pulse 1.5s infinite ease-in-out',
        animationDelay: '0.4s'
      }}></div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes pulse {
          0% { opacity: 0.5; }
          50% { opacity: 1; }
          100% { opacity: 0.5; }
        }
      `}} />
    </div>
  );
}
