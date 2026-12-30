import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppErrorBoundary } from './components/ui/AppErrorBoundary.tsx';
import { AuthProvider } from './hooks/useAuth.tsx';
import { IntroPlayerProvider } from './hooks/useIntroPlayer.tsx';
import { PratibhaProvider } from './hooks/usePratibhaStore.tsx';
import { PulseProvider } from './hooks/usePulse.tsx';
import { SubscriptionProvider } from './hooks/useSubscription.tsx';
import { VisitorTracker } from './hooks/useVisitorTracker.tsx';
import AccountPage from './pages/AccountPage.tsx';
import ConstellationPage from './pages/ConstellationPage.tsx';
import DashboardPage from './pages/DashboardPage.tsx';
import EarningHubPage from './pages/EarningHubPage.tsx';
import EarningsPage from './pages/EarningsPage.tsx';
import LandingPage from './pages/LandingPage.tsx';
import MissionDetailPage from './pages/MissionDetailPage.tsx';
import MissionsPage from './pages/MissionsPage.tsx';
import MySubscriptionPage from './pages/MySubscriptionPage.tsx';
import OnboardingPage from './pages/OnboardingPage.tsx';
import ProPage from './pages/ProPage.tsx';
import ProWorkspacePage from './pages/ProWorkspacePage.tsx';
import ProoffolioPage from './pages/ProoffolioPage.tsx';
import SchoolPilotPage from './pages/SchoolPilotPage.tsx';
import SettingsPage from './pages/SettingsPage.tsx';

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

export default function App() {
  return (
    <AppErrorBoundary>
    <PratibhaProvider>
      <SubscriptionProvider>
        <AuthProvider>
          <PulseProvider>
            <IntroPlayerProvider>
              <BrowserRouter>
                <VisitorTracker />
              <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/missions" element={<MissionsPage />} />
              <Route path="/missions/:missionId" element={<MissionDetailPage />} />
              <Route
                path="/skill-library"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Active Skill Path Library...
                      </div>
                    }
                  >
                    <SkillLibraryPage />
                  </Suspense>
                }
              />
              <Route
                path="/skill-library/:skillId"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Skill Roadmap...
                      </div>
                    }
                  >
                    <SkillLibraryPage />
                  </Suspense>
                }
              />
              <Route path="/constellation" element={<ConstellationPage />} />
              <Route
                path="/masterclass"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading 3D 15-Day Masterclass...
                      </div>
                    }
                  >
                    <MasterclassPage />
                  </Suspense>
                }
              />
              <Route
                path="/software-masterclass"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading AI Software Builder Masterclass...
                      </div>
                    }
                  >
                    <SoftwareMasterclassPage />
                  </Suspense>
                }
              />
              <Route path="/prooffolio" element={<ProoffolioPage />} />
              <Route path="/earning-hub" element={<EarningHubPage />} />
              <Route
                path="/earning-roadmap"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Earning Roadmap...
                      </div>
                    }
                  >
                    <EarningRoadmapPage />
                  </Suspense>
                }
              />
              <Route
                path="/earning-roadmap/:skillId"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Skill Earning Roadmap...
                      </div>
                    }
                  >
                    <EarningRoadmapPage />
                  </Suspense>
                }
              />
              <Route path="/earnings" element={<EarningsPage />} />
              <Route
                path="/business-opportunities"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Business Opportunities...
                      </div>
                    }
                  >
                    <BusinessOpportunitiesPage />
                  </Suspense>
                }
              />
              <Route
                path="/investment-academy"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Investment Academy...
                      </div>
                    }
                  >
                    <InvestmentAcademyPage />
                  </Suspense>
                }
              />
              <Route
                path="/investment-mentor"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Investment Mentor...
                      </div>
                    }
                  >
                    <InvestmentMentorPage />
                  </Suspense>
                }
              />
              <Route path="/pro" element={<ProPage />} />
              <Route path="/pro-workspace" element={<ProWorkspacePage />} />
              <Route path="/subscription" element={<MySubscriptionPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route
                path="/forgot-password"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Account Recovery...
                      </div>
                    }
                  >
                    <ForgotPasswordPage />
                  </Suspense>
                }
              />
              <Route path="/school-pilot" element={<SchoolPilotPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route
                path="/owner"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading...
                      </div>
                    }
                  >
                    <OwnerDashboardPage />
                  </Suspense>
                }
              />
              <Route
                path="/live/:sessionId"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading classroom...
                      </div>
                    }
                  >
                    <LiveClassroomPage />
                  </Suspense>
                }
              />
              <Route
                path="/web-editor"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Web Editor...
                      </div>
                    }
                  >
                    <WebEditorPage />
                  </Suspense>
                }
              />
              <Route
                path="/sites/:slug"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading website...
                      </div>
                    }
                  >
                    <PublishedSitePage />
                  </Suspense>
                }
              />
              <Route
                path="/contact"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Contact Us...
                      </div>
                    }
                  >
                    <ContactPage />
                  </Suspense>
                }
              />
              <Route
                path="/privacy"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Privacy Policy...
                      </div>
                    }
                  >
                    <PrivacyPolicyPage />
                  </Suspense>
                }
              />
              <Route
                path="/terms"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Terms &amp; Conditions...
                      </div>
                    }
                  >
                    <TermsPage />
                  </Suspense>
                }
              />
              <Route
                path="/refund"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-screen items-center justify-center bg-[#050816] text-sm text-slate-300">
                        Loading Refund &amp; Cancellation Policy...
                      </div>
                    }
                  >
                    <RefundPolicyPage />
                  </Suspense>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </BrowserRouter>
            </IntroPlayerProvider>
          </PulseProvider>
        </AuthProvider>
      </SubscriptionProvider>
    </PratibhaProvider>
    </AppErrorBoundary>
  );
}
