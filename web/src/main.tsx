import { createRoot } from 'react-dom/client';
import { App } from '@/home/App';
import { connect } from '@/lib/home';
import '@/styles/main.css';

connect();
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
