import { createBrowserRouter, Navigate } from "react-router-dom";
import { AdminLayout, DashboardLayout, PublicLayout } from "../components/layout/Layout";
import { FirstVisitSignupGate, PublicOnly, RequireAdmin, RequireAuth } from "./RouteGuards";

// Public pages (9)
import { HomePage } from "../pages/public/HomePage";
import { FindRidePage } from "../pages/public/FindRidePage";
import { RideDetailsPage } from "../pages/public/RideDetailsPage";
import { HowItWorksPage } from "../pages/public/HowItWorksPage";
import { AboutPage } from "../pages/public/AboutPage";
import { SafetyPage } from "../pages/public/SafetyPage";
import { ContactPage } from "../pages/public/ContactPage";
import { LoginPage } from "../pages/public/LoginPage";
import { SignupPage } from "../pages/public/SignupPage";

// User pages (9)
import { UserDashboardPage } from "../pages/user/UserDashboardPage";
import { ProfilePage } from "../pages/user/ProfilePage";
import { VehiclesPage } from "../pages/user/VehiclesPage";
import { OfferRidePage } from "../pages/user/OfferRidePage";
import { PublishedRidesPage } from "../pages/user/PublishedRidesPage";
import { BookingsPage } from "../pages/user/BookingsPage";
import { HistoryPage } from "../pages/user/HistoryPage";
import { MessagesPage } from "../pages/user/MessagesPage";
import { NotificationsPage } from "../pages/user/NotificationsPage";
import { ReviewsPage } from "../pages/user/ReviewsPage";

// Admin pages (7)
import { AdminDashboardPage } from "../pages/admin/AdminDashboardPage";
import { AdminUsersPage } from "../pages/admin/AdminUsersPage";
import { AdminRidesPage } from "../pages/admin/AdminRidesPage";
import { AdminBookingsPage } from "../pages/admin/AdminBookingsPage";
import { AdminVerificationPage } from "../pages/admin/AdminVerificationPage";
import { AdminReportsPage } from "../pages/admin/AdminReportsPage";
import { AdminAnalyticsPage } from "../pages/admin/AdminAnalyticsPage";

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      {
        element: <FirstVisitSignupGate />,
        children: [{ path: "/", element: <HomePage /> }],
      },
      { path: "/rides", element: <FindRidePage /> },
      { path: "/rides/:id", element: <RideDetailsPage /> },
      { path: "/how-it-works", element: <HowItWorksPage /> },
      { path: "/about", element: <AboutPage /> },
      { path: "/safety", element: <SafetyPage /> },
      { path: "/contact", element: <ContactPage /> },
      {
        element: <PublicOnly />,
        children: [
          { path: "/login", element: <LoginPage /> },
          { path: "/signup", element: <SignupPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        path: "/dashboard",
        element: <DashboardLayout />,
        children: [
          { index: true, element: <UserDashboardPage /> },
          { path: "profile", element: <ProfilePage /> },
          { path: "vehicles", element: <VehiclesPage /> },
          { path: "offer-ride", element: <OfferRidePage /> },
          { path: "my-rides", element: <PublishedRidesPage /> },
          { path: "bookings", element: <BookingsPage /> },
          { path: "history", element: <HistoryPage /> },
          { path: "messages", element: <MessagesPage /> },
          { path: "notifications", element: <NotificationsPage /> },
          { path: "reviews", element: <ReviewsPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireAdmin />,
    children: [
      {
        path: "/admin",
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: "users", element: <AdminUsersPage /> },
          { path: "rides", element: <AdminRidesPage /> },
          { path: "bookings", element: <AdminBookingsPage /> },
          { path: "verification", element: <AdminVerificationPage /> },
          { path: "reports", element: <AdminReportsPage /> },
          { path: "analytics", element: <AdminAnalyticsPage /> },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);
