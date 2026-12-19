import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { I18nProvider } from './i18n/index.jsx';
import RequireAuth from './components/RequireAuth.jsx';

import Landing from './pages/public/Landing.jsx';
import Login from './pages/public/Login.jsx';
import RegisterPatient from './pages/public/RegisterPatient.jsx';
import RegisterStaff from './pages/public/RegisterStaff.jsx';
import Hospitals from './pages/public/Hospitals.jsx';
import Display from './pages/public/Display.jsx';
import TokenStatus from './pages/public/TokenStatus.jsx';

import PatientHome from './pages/patient/Home.jsx';
import NearMe from './pages/patient/NearMe.jsx';
import Book from './pages/patient/Book.jsx';
import Appointments from './pages/patient/Appointments.jsx';
import AppointmentDetail from './pages/patient/AppointmentDetail.jsx';
import Profile from './pages/patient/Profile.jsx';
import CardPage from './pages/patient/CardPage.jsx';

import StaffHome from './pages/staff/Home.jsx';
import HospitalSetup from './pages/staff/HospitalSetup.jsx';
import HospitalSettings from './pages/staff/HospitalSettings.jsx';
import StaffProfile from './pages/staff/Profile.jsx';
import StaffAppointments from './pages/staff/Appointments.jsx';
import NewAppointment from './pages/staff/NewAppointment.jsx';
import QueueControl from './pages/staff/QueueControl.jsx';
import PrintToken from './pages/staff/PrintToken.jsx';

export default function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register/patient" element={<RegisterPatient />} />
          <Route path="/register/staff" element={<RegisterStaff />} />
          <Route path="/hospitals" element={<Hospitals />} />
          <Route path="/display/:hospitalId" element={<Display />} />
          <Route path="/t/:hospitalId/:date/:token" element={<TokenStatus />} />

          {/* Patient portal */}
          <Route path="/app" element={<RequireAuth role="patient"><PatientHome /></RequireAuth>} />
          <Route path="/app/near-me" element={<RequireAuth role="patient"><NearMe /></RequireAuth>} />
          <Route path="/app/book" element={<RequireAuth role="patient"><Book /></RequireAuth>} />
          <Route path="/app/appointments" element={<RequireAuth role="patient"><Appointments /></RequireAuth>} />
          <Route path="/app/appointments/:id" element={<RequireAuth role="patient"><AppointmentDetail /></RequireAuth>} />
          <Route path="/app/profile" element={<RequireAuth role="patient"><Profile /></RequireAuth>} />
          <Route path="/app/card" element={<RequireAuth role="patient"><CardPage /></RequireAuth>} />

          {/* Reception console */}
          <Route path="/staff" element={<RequireAuth role="staff"><StaffHome /></RequireAuth>} />
          <Route path="/staff/hospital-setup" element={<RequireAuth role="staff"><HospitalSetup /></RequireAuth>} />
          <Route path="/staff/hospital" element={<RequireAuth role="staff"><HospitalSettings /></RequireAuth>} />
          <Route path="/staff/profile" element={<RequireAuth role="staff"><StaffProfile /></RequireAuth>} />
          <Route path="/staff/appointments" element={<RequireAuth role="staff"><StaffAppointments /></RequireAuth>} />
          <Route path="/staff/new" element={<RequireAuth role="staff"><NewAppointment /></RequireAuth>} />
          <Route path="/staff/queue" element={<RequireAuth role="staff"><QueueControl /></RequireAuth>} />
          <Route path="/staff/print/:id" element={<RequireAuth role="staff"><PrintToken /></RequireAuth>} />
        </Routes>
      </BrowserRouter>
    </I18nProvider>
  );
}
