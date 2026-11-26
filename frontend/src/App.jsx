import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ArticleDetail from './pages/ArticleDetail.jsx';
import ArticleForm from './pages/ArticleForm.jsx';
import ImportXml from './pages/ImportXml.jsx';

// Déclare les URL de l'application; ProtectedRoute réserve les actions d'écriture aux comptes connectés.
export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          {/* Pages publiques */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/articles/:id" element={<ArticleDetail />} />

          {/* Pages réservées aux utilisateurs connectés */}
          <Route path="/new" element={<ProtectedRoute><ArticleForm /></ProtectedRoute>} />
          <Route path="/edit/:id" element={<ProtectedRoute><ArticleForm /></ProtectedRoute>} />
          <Route path="/import" element={<ProtectedRoute><ImportXml /></ProtectedRoute>} />
        </Routes>
      </main>
    </>
  );
}