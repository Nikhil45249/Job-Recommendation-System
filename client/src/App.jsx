import { Routes, Route } from "react-router-dom";

import PublicNavbar from "./components/PublicNavbar";
import DashboardLayout from "./layouts/DashboardLayout";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import CompleteProfile from "./pages/CompleteProfile";
import Dashboard from "./pages/Dashboard";
import Jobs from "./pages/Jobs";
import JobDetails from "./pages/JobDetails";
import Applications from "./pages/Applications";
import SavedJobs from "./pages/SavedJobs";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import Home from "./pages/Home";




const App = () => {
  return (
    <Routes>

      {/* Public */}
      <Route path="/" element={<Home />} />

      <Route path="/login" element={<Login />} />

      <Route path="/signup" element={<SignUp />} />

      <Route
        path="/complete-profile"
        element={<CompleteProfile />}
      />

      {/* Dashboard */}
      <Route path="/dashboard" element={<Dashboard />} />

      {/* Jobs */}
      <Route path="/jobs" element={<Jobs />} />

      <Route
        path="/jobs/:id"
        element={<JobDetails />}
      />

      {/* Applications */}
      <Route
        path="/applications"
        element={<Applications />}
      />

      {/* Saved Jobs */}
      <Route
        path="/saved-jobs"
        element={<SavedJobs />}
      />

      {/* Profile */}
      <Route
        path="/profile"
        element={<Profile />}
      />
      <Route path="/settings" element={<Settings />} />

    </Routes>
  );
};

export default App;