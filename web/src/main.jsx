import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import CustomerApp from './customer/CustomerApp.jsx';
import AdminApp from './admin/AdminApp.jsx';

// The owner dashboard lives at /admin. Everything else is the customer menu.
const isAdmin = /^\/admin(\.html)?(\/|$)/.test(window.location.pathname);

createRoot(document.getElementById('root')).render(isAdmin ? <AdminApp /> : <CustomerApp />);
