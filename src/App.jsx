import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { CurrencyProvider } from '@/lib/CurrencyContext';

import Login from './pages/Login';
import AppLayout from './components/layout/AppLayout';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Products from './pages/Products';
import Invoices from './pages/Invoices';
import Quotes from './pages/Quotes';
import Payments from './pages/Payments';
import Expenses from './pages/Expenses';
import People from './pages/People';
import Settings from './pages/Settings';
import InvoiceDetail from './pages/InvoiceDetail';
import QuoteDetail from './pages/QuoteDetail';
import CustomerDetail from './pages/CustomerDetail';

// Spinner shown while auth is being checked
const AuthSpinner = () => (
    <div className="fixed inset-0 flex items-center justify-center bg-slate-900">
        <div className="text-center space-y-4">
            <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto"></div>
            <p className="text-slate-400 text-sm">Loading Iduara Flow…</p>
        </div>
    </div>
);

const AuthenticatedApp = () => {
    const { isLoadingAuth, isAuthenticated, authChecked } = useAuth();

    // Still checking token
    if (!authChecked || isLoadingAuth) {
        return <AuthSpinner />;
    }

    // Not logged in → show login page
    if (!isAuthenticated) {
        return (
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        );
    }

    // Authenticated — show full app
    return (
        <Routes>
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route element={<AppLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/customers" element={<Customers />} />
                <Route path="/products" element={<Products />} />
                <Route path="/invoices" element={<Invoices />} />
                <Route path="/quotes" element={<Quotes />} />
                <Route path="/payments" element={<Payments />} />
                <Route path="/expenses" element={<Expenses />} />
                <Route path="/people" element={<People />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/invoices/:id" element={<InvoiceDetail />} />
                <Route path="/quotes/:id" element={<QuoteDetail />} />
                <Route path="/customers/:id" element={<CustomerDetail />} />
            </Route>
            <Route path="*" element={<PageNotFound />} />
        </Routes>
    );
};

function App() {
    return (
        <AuthProvider>
            <CurrencyProvider>
                <QueryClientProvider client={queryClientInstance}>
                    <Router>
                        <AuthenticatedApp />
                    </Router>
                    <Toaster />
                </QueryClientProvider>
            </CurrencyProvider>
        </AuthProvider>
    )
}

export default App