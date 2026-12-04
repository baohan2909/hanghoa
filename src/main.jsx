import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import { khoaThuNho } from './lib/khoaThuNho.js';   // NEW - 3.131 chụm 2 ngón không làm app co nhỏ
import { khoaConLan } from './lib/khoaConLan.js';   // NEW - 3.177.1 lăn chuột không đổi số trong ô nhập số

khoaThuNho();
khoaConLan();

createRoot(document.getElementById('root')).render(<App />);
