import Login from "./features/auth/pages/Login";
import Navbar from "./components/layout/Navbar";
import { Route, Routes } from "react-router-dom";
import Dashboard from "./features/dashboard/pages/Dashboard";
import ProtectedRoutes from "./routes/ProtectedRoutes";
import Signup from "./features/auth/pages/Signup";
import ItemDetail from "./features/items/components/ItemDetail";
import ChatPage from "./features/chat/pages/ChatPage";

function App() {
  return (
    <>
      <div>
        <Navbar />
        <Routes>
          <Route path="/login" element={<Login></Login>}></Route>
          <Route path="/signup" element={<Signup/>}></Route>
          <Route
            path="/chat"
            element={
              <ProtectedRoutes>
                <ChatPage />
              </ProtectedRoutes>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoutes>
                <Dashboard />
              </ProtectedRoutes>
            }
          ></Route>
          <Route
            path="/items/:itemId"
            element={
              <ProtectedRoutes>
                <ItemDetail />
              </ProtectedRoutes>
            }
          ></Route>
        </Routes>
      </div>
    </>
  );
}

export default App;
