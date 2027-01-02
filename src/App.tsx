import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RouteSeoManager } from './components/seo/RouteSeoManager.tsx';
import { AppErrorBoundary } from './components/ui/AppErrorBoundary.tsx';
import { AuthProvider } from './hooks/useAuth.tsx';
import { IntroPlayerProvider } from './hooks/useIntroPlayer.tsx';
import { PratibhaProvider } from './hooks/usePratibhaStore.tsx';
import { PulseProvider } from './hooks/usePulse.tsx';
import { SubscriptionProvider } from './hooks/useSubscription.tsx';
import { VisitorTracker } from './hooks/useVisitorTracker.tsx';
import LandingPage from './pages/LandingPage.tsx';

// Lazy-loaded routes keep initial landing bundle small for faster LCP & INP
const AboutPage = lazy(() => import('./pages/AboutPage.tsx'));
const AccountPage = lazy(() => import('./pages/AccountPage.tsx'));
const BlogPage = lazy(() => import('./pages/BlogPage.tsx'));
const BlogArticlePage = lazy(() => import('./pages/BlogArticlePage.tsx'));
const ConstellationPage = lazy(() => import('./pages/ConstellationPage.tsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.tsx'));
const EarningHubPage = lazy(() => import('./pages/EarningHubPage.tsx'));
const EarningsPage = lazy(() => import('./pages/EarningsPage.tsx'));
const MissionDetailPage = lazy(() => import('./pages/MissionDetailPage.tsx'));
const MissionsPage = lazy(() => import('./pages/MissionsPage.tsx'));
const MySubscriptionPage = lazy(() => import('./pages/MySubscriptionPage.tsx'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage.tsx'));
const ProPage = lazy(() => import('./pages/ProPage.tsx'));
const ProWorkspacePage = lazy(() => import('./pages/ProWorkspacePage.tsx'));
const ProoffolioPage = lazy(() => import('./pages/ProoffolioPage.tsx'));
const SchoolPilotPage = lazy(() => import('./pages/SchoolPilotPage.tsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.tsx'));
const OwnerDashboardPage = lazy(() => import('./pages/OwnerDashboardPage.tsx'));
const LiveClassroomPage = lazy(() => import('./pages/LiveClassroomPage.tsx'));
const BusinessOpportunitiesPage = lazy(() => import('./pages/BusinessOpportunitiesPage.tsx'));
const InvestmentAcademyPage = lazy(() => import('./pages/InvestmentAcademyPage.tsx'));
const InvestmentMentorPage = lazy(() => import('./pages/InvestmentMentorPage.tsx'));
const SkillLibraryPage = lazy(() => import('./pages/SkillLibraryPage.tsx'));
const EarningRoadmapPage = lazy(() => import('./pages/EarningRoadmapPage.tsx'));
const MasterclassPage = lazy(() => import('./pages/MasterclassPage.tsx'));
const SoftwareMasterclassPage = lazy(() => import('./pages/SoftwareMasterclassPage.tsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.tsx'));
const WebEditorPage = lazy(() => import('./pages/WebEditorPage.tsx'));
const PublishedSitePage = lazy(() => import('./pages/PublishedSitePage.tsx'));
const ContactPage = lazy(() => import('./pages/ContactPage.tsx'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage.tsx'));
const TermsPage = lazy(() => import('./pages/TermsPage.tsx'));
const RefundPolicyPage = lazy(() => import('./pages/RefundPolicyPage.tsx'));
const ShopHomePage = lazy(() => import('./pages/shop/ShopHomePage.tsx'));
const ShopCategoriesPage = lazy(() => import('./pages/shop/ShopCategoriesPage.tsx'));
const ShopProductDetailPage = lazy(() => import('./pages/shop/ShopProductDetailPage.tsx'));
const ShopCreatorsPage = lazy(() => import('./pages/shop/ShopCreatorsPage.tsx'));
const ShopSellerDashboardPage = lazy(() => import('./pages/shop/ShopSellerDashboardPage.tsx'));
const ShopBuyerAccountPage = lazy(() => import('./pages/shop/ShopBuyerAccountPage.tsx'));
const ShopMessagesPage = lazy(() => import('./pages/shop/ShopMessagesPage.tsx'));

function RouteLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
      {label}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <PratibhaProvider>
        <SubscriptionProvider>
          <AuthProvider>
            <PulseProvider>
              <IntroPlayerProvider>
                <BrowserRouter>
                  <RouteSeoManager />
                  <VisitorTracker />
                  <Suspense fallback={<RouteLoader label="Loading PRATIBHA..." />}>
                    <Routes>
                      <Route path="/" element={<LandingPage />} />
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/onboarding" element={<OnboardingPage />} />
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/missions" element={<MissionsPage />} />
                      <Route path="/missions/:missionId" element={<MissionDetailPage />} />
                      <Route path="/skill-library" element={<SkillLibraryPage />} />
                      <Route path="/skill-library/:skillId" element={<SkillLibraryPage />} />
                      <Route path="/constellation" element={<ConstellationPage />} />
                      <Route path="/masterclass" element={<MasterclassPage />} />
                      <Route path="/software-masterclass" element={<SoftwareMasterclassPage />} />
                      <Route path="/prooffolio" element={<ProoffolioPage />} />
                      <Route path="/earning-hub" element={<EarningHubPage />} />
                      <Route path="/earning-roadmap" element={<EarningRoadmapPage />} />
                      <Route path="/earning-roadmap/:skillId" element={<EarningRoadmapPage />} />
                      <Route path="/earnings" element={<EarningsPage />} />
                      <Route path="/business-opportunities" element={<BusinessOpportunitiesPage />} />
                      <Route path="/investment-academy" element={<InvestmentAcademyPage />} />
                      <Route path="/investment-mentor" element={<InvestmentMentorPage />} />
                      <Route path="/blog" element={<BlogPage />} />
                      <Route path="/blog/:slug" element={<BlogArticlePage />} />
                      <Route path="/pro" element={<ProPage />} />
                      <Route path="/pro-workspace" element={<ProWorkspacePage />} />
                      <Route path="/subscription" element={<MySubscriptionPage />} />
                      <Route path="/account" element={<AccountPage />} />
                      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="/school-pilot" element={<SchoolPilotPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/owner" element={<OwnerDashboardPage />} />
                      <Route path="/live/:sessionId" element={<LiveClassroomPage />} />
                      <Route path="/web-editor" element={<WebEditorPage />} />
                      <Route path="/sites/:slug" element={<PublishedSitePage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/privacy" element={<PrivacyPolicyPage />} />
                      <Route path="/terms" element={<TermsPage />} />
                      <Route path="/refund" element={<RefundPolicyPage />} />
                      <Route path="/shop" element={<ShopHomePage />} />
                      <Route path="/shop/categories" element={<ShopCategoriesPage />} />
                      <Route path="/shop/category/:slug" element={<ShopCategoriesPage />} />
                      <Route path="/shop/product/:slug" element={<ShopProductDetailPage />} />
                      <Route path="/shop/creators" element={<ShopCreatorsPage />} />
                      <Route path="/shop/creator/:handle" element={<ShopCreatorsPage />} />
                      <Route path="/shop/seller" element={<ShopSellerDashboardPage />} />
                      <Route path="/shop/account" element={<ShopBuyerAccountPage />} />
                      <Route path="/shop/messages" element={<ShopMessagesPage />} />
                      <Route path="/shop/messages/:conversationId" element={<ShopMessagesPage />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Suspense>
                </BrowserRouter>
              </IntroPlayerProvider>
            </PulseProvider>
          </AuthProvider>
        </SubscriptionProvider>
      </PratibhaProvider>
    </AppErrorBoundary>
  );
}
