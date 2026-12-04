import { Routes, Route, Navigate } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import DashboardLayout from './layouts/DashboardLayout'
import ProtectedRoute from './components/ProtectedRoute'
import ApprovedOnly from './components/ApprovedOnly'
import { ApplicationProvider } from './context/ApplicationProvider'
import Home from './pages/public/Home'
import About from './pages/public/About'
import Contact from './pages/public/Contact'
import Career from './pages/public/Career'
import Team from './pages/public/Team'
import Innovations from './pages/public/Innovations'
import Admission from './pages/public/Admission'
import VideoGallery from './pages/public/VideoGallery'
import ComingSoon from './pages/public/ComingSoon'
import News from './pages/public/News'
import NewsArticle from './pages/public/NewsArticle'
import Events from './pages/public/Events'
import ContentPage from './pages/admin/ContentPage'
import Login from './pages/auth/Login'
import Donate from './pages/public/Donate'
import ChangePassword from './pages/auth/ChangePassword'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import AdminDashboard from './pages/admin/AdminDashboard'
import UsersPage from './pages/admin/UsersPage'
import ApplicationsPage from './pages/admin/ApplicationsPage'
import CoursesPage from './pages/admin/CoursesPage'
import SettingsPage from './pages/admin/SettingsPage'
import MessagesPage from './pages/admin/MessagesPage'
import StudentHome from './pages/student/StudentHome'
import StudentApplication from './pages/student/StudentApplication'
import LecturerDashboard from './pages/lecturer/LecturerDashboard'
import {
  LecturerAnnouncementsPage,
  LecturerAssignmentsPage,
  LecturerAttendancePage,
  LecturerGradesPage,
} from './pages/lecturer/LecturerPages'
import IctDashboard from './pages/ict/IctDashboard'
import { IctBackupsPage, IctLogsPage, IctTicketsPage } from './pages/ict/IctPages'
import ReportProblem from './pages/shared/ReportProblem'
import ProfilePage from './pages/shared/ProfilePage'
import NotificationsPage from './pages/shared/NotificationsPage'
import StudentCourses from './pages/student/StudentCourses'
import StudentResults from './pages/student/StudentResults'
import StudentTimetable from './pages/student/StudentTimetable'
import LecturerTimetable from './pages/lecturer/LecturerTimetable'
import EmployeeDashboard from './pages/employee/EmployeeDashboard'
import InnovationReview from './pages/shared/InnovationReview'
import Land from './pages/public/Land'
import Wildlife from './pages/public/Wildlife'
import Community from './pages/public/Community'
import Network from './pages/public/Network'
import Enrollment from './pages/admin/EnrollmentsPage'
import Account from './pages/ict/AccountsPage'
import CareersPage from './pages/admin/careersPage'
import MemberRegister from './pages/public/MemberRegister'
import MemberLayout from './layouts/MemberLayout'
import MemberHome from './pages/member/MemberHome'
import IdeasPage from './pages/shared/IdeasPage'
import VideosPage from './pages/admin/VideosPage'
import {
  EmployeeAttendancePage,
  EmployeeLeavePage,
  EmployeeNoticesPage,
  EmployeeTasksPage,
} from './pages/employee/EmployeePages'
import StaffWorkPage from './pages/admin/StaffWorkPage'
import PartnersPage from './pages/admin/PartnersPage'
import LearningPage from './pages/shared/LearningPage'
import ResearchPage from './pages/shared/ResearchPage'
import FinancePage from './pages/admin/FinancePage'
import PaymentsPage from './pages/shared/PaymentsPage'
import MemberEvents from './pages/member/MemberEvents'
import MemberNews, { MemberNewsArticle } from './pages/member/MemberNews'
import LibraryPage from './pages/shared/LibraryPage'




const publicPlaceholders = [
  '/land',
  '/wildlife',
  '/network',
  '/services/community',
  '/services/innovations',
  '/career/apply/:id',
  '/help',
]

// "password" is not listed here any more: every dashboard has a real Change password page.
const adminPlaceholders = [
  'account', 'activity', 'help',
]
const studentPlaceholders = ['account', 'activity', 'help']
const lecturerPlaceholders = [
  'courses', 'messages', 'account', 'activity', 'help',
]
const ictPlaceholders = [
  'accounts', 'security', 'server', 'database',
  'maintenance', 'settings', 'account', 'activity', 'help',
]
const employeePlaceholders = [
  'tasks', 'attendance', 'leave', 'announcements', 'messages',
]

function App() {
  return (
    <Routes>
      {/* 1. Auth pages: no navbar, no footer */}
      <Route path="/login" element={<Login />} />

      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/register" element={<Navigate to="/admission" replace />} />

      {/* 2. Forced password change: any signed-in user, no navbar, no footer */}
      <Route element={<ProtectedRoute />}>
        <Route path="/change-password" element={<ChangePassword standalone />} />
      </Route>

      {/* 3. Public website: navbar + footer only here */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/Land" element={<Land />} />
        <Route path="/Wildlife" element={<Wildlife />} />
        <Route path="/Network" element={<Network />} />
        <Route path="/services/community" element={<Community />} />
        <Route path="/career" element={<Career />} />
        <Route path="/team" element={<Team />} />
        <Route path="/services/innovations" element={<Innovations />} />
        <Route path="/admission" element={<Admission />} />
        <Route path="/video-gallery" element={<VideoGallery />} />
        <Route path="/news" element={<News />} />
        <Route path="/news/:id" element={<NewsArticle />} />
        <Route path="/become-a-member" element={<MemberRegister />} />
        <Route path="/events" element={<Events />} />
        <Route path="/donate" element={<Donate />} />
        {publicPlaceholders.map((path) => (
          <Route key={path} path={path} element={<ComingSoon />} />
        ))}
      </Route>

      {/* 4. Admin dashboard */}
      <Route path="/admin" element={<ProtectedRoute roles={['admin']} />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<UsersPage key="all" />} />
          <Route path="students" element={<UsersPage key="student" fixedRole="student" />} />
          <Route path="lecturers" element={<UsersPage key="lecturer" fixedRole="lecturer" />} />
          <Route path="employees" element={<UsersPage key="employee" fixedRole="employee" />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="innovations" element={<InnovationReview />} />
          <Route path="enrollments" element={<Enrollment />} />
          <Route path="careers" element={<CareersPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="staff-work" element={<StaffWorkPage />} />
          <Route path="payments" element={<FinancePage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="news" element={<ContentPage tab="news" />} />
          <Route path="events" element={<ContentPage tab="events" />} />
          <Route path="password" element={<ChangePassword />} />
          <Route path="support" element={<ReportProblem />} />
          <Route path="partners" element={<PartnersPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="research" element={<ResearchPage />} />
          <Route path="learning" element={<LearningPage />} />
          <Route path="videos" element={<VideosPage />} />
          <Route path="library" element={<LibraryPage />} />
          {adminPlaceholders.map((path) => (
            <Route key={path} path={path} element={<ComingSoon />} />
          ))}
        </Route>
      </Route>

      {/* 5. Student dashboard */}
      <Route path="/student" element={<ProtectedRoute roles={['student']} />}>
        <Route element={<ApplicationProvider />}>
          <Route element={<DashboardLayout />}>
            <Route index element={<StudentHome />} />
            <Route path="application" element={<StudentApplication />} />
            <Route path="password" element={<ChangePassword />} />
            <Route path="support" element={<ReportProblem />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="ideas" element={<IdeasPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="library" element={<LibraryPage />} />
            {studentPlaceholders.map((path) => (
              <Route key={path} path={path} element={<ComingSoon />} />
            ))}
            <Route element={<ApprovedOnly />}>
              <Route path="courses" element={<StudentCourses />} />
              <Route path="results" element={<StudentResults />} />
              <Route path="research" element={<ResearchPage />} />
              <Route path="learning" element={<LearningPage />} />
              <Route path="timetable" element={<StudentTimetable />} />
            </Route>
          </Route>
        </Route>
      </Route>

      {/* 6. Lecturer dashboard */}
      <Route path="/lecturer" element={<ProtectedRoute roles={['lecturer']} />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<LecturerDashboard />} />
          <Route path="attendance" element={<LecturerAttendancePage />} />
          <Route path="grades" element={<LecturerGradesPage />} />
          <Route path="assignments" element={<LecturerAssignmentsPage />} />
          <Route path="announcements" element={<LecturerAnnouncementsPage />} />
          <Route path="timetable" element={<LecturerTimetable />} />
          <Route path="password" element={<ChangePassword />} />
          <Route path="support" element={<ReportProblem />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="research" element={<ResearchPage />} />
          <Route path="learning" element={<LearningPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="library" element={<LibraryPage />} />
          {lecturerPlaceholders.map((path) => (
            <Route key={path} path={path} element={<ComingSoon />} />
          ))}
        </Route>
      </Route>

      {/* 7. ICT dashboard */}
      <Route path="/ict" element={<ProtectedRoute roles={['ict']} />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<IctDashboard />} />
          <Route path="tickets" element={<IctTicketsPage />} />
          <Route path="logs" element={<IctLogsPage />} />
          <Route path="backups" element={<IctBackupsPage />} />
          <Route path="accounts" element={<Account />} />
          <Route path="password" element={<ChangePassword />} />
          <Route path="support" element={<ReportProblem />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="research" element={<ResearchPage />} />
          <Route path="innovations" element={<InnovationReview />} />
          <Route path="learning" element={<LearningPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="library" element={<LibraryPage />} />
          {ictPlaceholders.map((path) => (
            <Route key={path} path={path} element={<ComingSoon />} />
          ))}
        </Route>
      </Route>

      {/* 8. Employee dashboard */}
      <Route path="/employee" element={<ProtectedRoute roles={['employee']} />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<EmployeeDashboard />} />
          <Route path="password" element={<ChangePassword />} />
          <Route path="support" element={<ReportProblem />} />
          <Route path="payments" element={<FinancePage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="innovations" element={<InnovationReview />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="tasks" element={<EmployeeTasksPage />} />
          <Route path="attendance" element={<EmployeeAttendancePage />} />
          <Route path="leave" element={<EmployeeLeavePage />} />
          <Route path="announcements" element={<EmployeeNoticesPage />} />
          {employeePlaceholders.map((path) => (
            <Route key={path} path={path} element={<ComingSoon />} />
          ))}
        </Route>
      </Route>
      <Route path="/member" element={<ProtectedRoute roles={['member']} />}>
        <Route element={<MemberLayout />}>
          <Route index element={<MemberHome />} />
          <Route path="password" element={<ChangePassword />} />
          <Route path="support" element={<ReportProblem />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="events" element={<MemberEvents />} />
          <Route path="news" element={<MemberNews />} />
          <Route path="news/:id" element={<MemberNewsArticle />} />
          <Route path="donate" element={<PaymentsPage mode="donate" />} />
          <Route path="library" element={<LibraryPage />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
