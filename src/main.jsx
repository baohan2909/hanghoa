import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import { khoaThuNho } from './lib/khoaThuNho.js';   // NEW - 3.131 chụm 2 ngón không làm app co nhỏ
import { khoaConLan } from './lib/khoaConLan.js';   // NEW - 3.177.1 lăn chuột không đổi số trong ô nhập số
import { ganLopMayBang } from './lib/mayBang.js';   // NEW - 3.210.0 iPad / điện thoại luôn dùng giao diện thẻ

khoaThuNho();
khoaConLan();
ganLopMayBang();

createRoot(document.getElementById('root')).render(<App />);
