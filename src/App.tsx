import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminGuard } from './auth/AdminGuard'
import { AuthGuard } from './auth/AuthGuard'
import { AuthProvider } from './auth/AuthProvider'
import { OrgProvider } from './context/OrgProvider'
import { AdminPage } from './pages/AdminPage'
import { BoardPage } from './pages/BoardPage'
import { LoginPage } from './pages/LoginPage'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route element={<AuthGuard />}>
            <Route element={<OrgProvider />}>
              <Route path="/board" element={<BoardPage />} />
              <Route
                path="/admin"
                element={
                  <AdminGuard>
                    <AdminPage />
                  </AdminGuard>
                }
              />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
