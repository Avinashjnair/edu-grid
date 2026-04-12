import { Session } from 'next-auth';
import styles from './MobileNavbar.module.css';

interface MobileNavbarProps {
  session: Session;
  onMenuToggle: () => void;
}

export default function MobileNavbar({ session, onMenuToggle }: MobileNavbarProps) {
  const institutionName = session.user.institutionName || 'Edu-Grid';
  
  return (
    <header className={styles.navbar}>
      <div className={styles.brand}>
        <div className={styles.logoIcon}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className={styles.textContainer}>
          <span className={styles.eduGrid}>Edu-Grid</span>
          <span className={styles.divider}>|</span>
          <span className={styles.instName}>Dashboard</span>
        </div>
      </div>

      <button 
        type="button"
        className={styles.menuButton} 
        onClick={onMenuToggle}
        aria-label="Toggle Menu"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="3" y1="12" x2="21" y2="12"></line>
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <line x1="3" y1="18" x2="21" y2="18"></line>
        </svg>
      </button>
    </header>
  );
}
