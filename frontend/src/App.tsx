import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Servers from './pages/Servers';
import Terminal from './pages/Terminal';
import Deploy from './pages/Deploy';
import Monitor from './pages/Monitor';
import Diagnose from './pages/Diagnose';

const App: React.FC = () => {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/servers" element={<Servers />} />
        <Route path="/terminal/:sessionId" element={<Terminal />} />
        <Route path="/deploy" element={<Deploy />} />
        <Route path="/monitor" element={<Monitor />} />
        <Route path="/diagnose" element={<Diagnose />} />
      </Routes>
    </Layout>
  );
};

export default App;
