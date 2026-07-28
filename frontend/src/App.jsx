import { useEffect } from "react";
import { Routes, Route, Navigate, useParams } from "react-router-dom";
import { useGetUser } from "./hooks/useGetUser.js";
import { RegisterPage } from "./pages/RegisterPage.jsx";
import { VerifyEmailPage } from "./pages/VerifyEmailPage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { ProfilePage } from "./pages/ProfilePage.jsx";
import { ResetPasswordPage } from "./pages/ResetPasswordPage.jsx";
import { Layout } from "./components/Layout.jsx";
import { HomePage } from "./pages/HomePage.jsx";
import { MyChatsPage } from "./pages/MyChatsPage.jsx";
import { NotificationsPage } from "./pages/NotificationsPage.jsx";
import { DirectChatPage } from "./pages/DirectChatPage.jsx";
import { GroupChatPage } from "./pages/GroupChatPage.jsx";
import { BoardCanvasPage } from "./pages/BoardCanvasPage.jsx";
import { CallsPage } from "./pages/CallsPage.jsx";
import { ChatLayout } from "./components/ChatLayout.jsx";

import { useQuery } from "@tanstack/react-query";
import { getChatById } from "./lib/api.js";
import { initSocket, destroySocket } from "./hooks/useSocket.js";
import "./App.css";

const DiscussionRouter = () => {
  const { chatId } = useParams();
  const { data: chatDetails, isLoading } = useQuery({
    queryKey: ["chatDetails", chatId],
    queryFn: () => getChatById(chatId),
    enabled: !!chatId,
  });

  if (isLoading) {
    return (
      <div className="h-full bg-[var(--ax-bg)] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[var(--ax-primary-500)]" />
      </div>
    );
  }

  const isGroup = chatDetails?.data?.isGroup;
  return isGroup ? <GroupChatPage /> : <DirectChatPage />;
};

const ChatRedirect = () => {
  const { chatId } = useParams();
  return <Navigate to={`/discussion/${chatId}`} replace />;
};

const BoardsRedirect = () => {
  const { chatId } = useParams();
  return <Navigate to={`/discussion/${chatId}`} replace />;
};

function App() {
  const { isLoading, authUser } = useGetUser();
  const isAuthenticated = Boolean(authUser);
  const isProfileComplete = authUser?.isProfileCompleted;

  useEffect(() => {
    initSocket();
    return () => destroySocket();
  }, [isAuthenticated]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--ax-bg)]">
        <div className="w-10 h-10 border-2 border-[var(--ax-primary-500)]/20 border-t-[var(--ax-primary-500)] rounded-full animate-spin"></div>
      </div>
    );
  }
  return (
    <Routes>
      <Route
        path="/"
        element={
          isAuthenticated ? (
            <Navigate to={isProfileComplete ? "/home" : "/user/profile"} />
          ) : (
            <HomePage />
          )
        }
      />
      <Route
        path="/user/register"
        element={isAuthenticated ? <Navigate to="/" /> : <RegisterPage />}
      />
      <Route path="/user/verify-email" element={<VerifyEmailPage />} />
      <Route
        path="/user/login"
        element={
          isAuthenticated ? (
            <Navigate to={isProfileComplete ? "/home" : "/user/profile"} />
          ) : (
            <LoginPage />
          )
        }
      />
      <Route
        path="/user/reset-password/:unhashedToken"
        element={<ResetPasswordPage />}
      />
      <Route
        path="/user/profile"
        element={
          isAuthenticated ? (
            <Layout showSidebar={true}>
              <ProfilePage />
            </Layout>
          ) : (
            <Navigate to="/user/login" />
          )
        }
      />
      <Route
        path="/home"
        element={
          isAuthenticated ? (
            <Layout showSidebar={true}>
              <HomePage />
            </Layout>
          ) : (
            <Navigate to="/user/login" />
          )
        }
      />
      <Route
        path="/discussions"
        element={
          isAuthenticated ? (
            <Layout showSidebar={true}>
              <MyChatsPage />
            </Layout>
          ) : (
            <Navigate to="/user/login" />
          )
        }
      />
      <Route
        path="/meetings"
        element={
          isAuthenticated ? (
            <Layout showSidebar={true}>
              <CallsPage />
            </Layout>
          ) : (
            <Navigate to="/user/login" />
          )
        }
      />
      <Route
        path="/notifications"
        element={
          isAuthenticated ? (
            <Layout showSidebar={true}>
              <NotificationsPage />
            </Layout>
          ) : (
            <Navigate to="/user/login" />
          )
        }
      />
      <Route
        path="/discussion/:chatId"
        element={
          isAuthenticated ? (
            <Layout showSidebar={true}>
              <ChatLayout>
                <DiscussionRouter />
              </ChatLayout>
            </Layout>
          ) : (
            <Navigate to="/user/login" />
          )
        }
      />
      <Route
        path="/discussions/:chatId/boards"
        element={
          isAuthenticated ? (
            <BoardsRedirect />
          ) : (
            <Navigate to="/user/login" />
          )
        }
      />
      <Route
        path="/discussions/:chatId/boards/:boardId"
        element={
          isAuthenticated ? (
            <Layout showSidebar={false}>
              <BoardCanvasPage />
            </Layout>
          ) : (
            <Navigate to="/user/login" />
          )
        }
      />
      {/* Legacy redirects (keep bookmarks alive) */}
      <Route path="/chats" element={<Navigate to="/discussions" replace />} />
      <Route path="/calls" element={<Navigate to="/meetings" replace />} />
      <Route path="/chat/:chatId" element={<ChatRedirect />} />
    </Routes>
  );
}

export default App;
