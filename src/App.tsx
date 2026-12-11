import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { CookieConsent } from "./components/CookieConsent";
import { metrikaHit } from "./lib/metrika";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import CottageDetail from "./pages/CottageDetail";
import LandingPage from "./pages/LandingPage";
import Events from "./pages/Events";
import Partners from "./pages/Partners";
import PartnerDetail from "./pages/PartnerDetail";
import Reviews from "./pages/Reviews";
import About from "./pages/About";
import Contacts from "./pages/Contacts";
import Privacy from "./pages/Privacy";
import Oferta from "./pages/Oferta";
import NotFound from "./pages/NotFound";
import { LANDING_PAGES } from "@contracts/landings";

const Admin = lazy(() => import("./pages/Admin"));
const AdminPartners = lazy(() => import("./pages/AdminPartners"));
const AdminCottageCalendar = lazy(() => import("./pages/AdminCottageCalendar"));

export default function App() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");

  useEffect(() => {
    metrikaHit(location.pathname + location.search, document.title);
  }, [location.pathname, location.search]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      {!isAdmin && <Header />}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/cottage/:id" element={<CottageDetail />} />
          <Route path="/cottages/:slug" element={<CottageDetail />} />
          {LANDING_PAGES.map((l) => (
            <Route key={l.slug} path={l.path} element={<LandingPage slug={l.slug} />} />
          ))}
          <Route path="/events" element={<Events />} />
          <Route path="/partners" element={<Partners />} />
          <Route path="/partners/:slug" element={<PartnerDetail />} />
          <Route path="/reviews" element={<Reviews />} />
          <Route path="/about" element={<About />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/oferta" element={<Oferta />} />
          <Route
            path="/admin"
            element={
              <Suspense fallback={<div className="min-h-screen pt-32 text-center">Загрузка админки…</div>}>
                <Admin />
              </Suspense>
            }
          />
          <Route
            path="/admin/partners"
            element={
              <Suspense fallback={<div className="min-h-screen pt-32 text-center">Загрузка админки…</div>}>
                <AdminPartners />
              </Suspense>
            }
          />
          <Route
            path="/admin/cottages/:id/calendar"
            element={
              <Suspense fallback={<div className="min-h-screen pt-32 text-center">Загрузка админки…</div>}>
                <AdminCottageCalendar />
              </Suspense>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!isAdmin && <Footer />}
      {!isAdmin && <CookieConsent />}
    </div>
  );
}
