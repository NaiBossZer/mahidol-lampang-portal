import { useEffect, useState } from "react";
import { Building2, CalendarDays, ChevronDown, Home, MapPinned, Menu, ShoppingCart, Store, UserPlus, UserRound, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from "../../i18n/LanguageContext";

const centerItems = [
  { label: "Shellac Learning Center", to: "/shellac" },
  { label: "Smart Farm Station", to: "/smart-farm" },
  { label: "Clean Energy Station", to: "/clean-energy" },
];

const navItems = [
  { th: "หน้าแรก", en: "Home", to: "/", Icon: Home },
  { th: "กิจกรรม", en: "Activities", to: "/activities", Icon: CalendarDays },
  { th: "แผนที่", en: "Site Map", to: "/site-map", Icon: MapPinned },
  { th: "ร้านค้า", en: "Store", to: "/storefront", Icon: Store },
];

function isActivePath(pathname: string, to: string) {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

const navItemClass =
  "inline-flex min-h-11 items-center justify-center rounded-full px-3 py-2 text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F3553]";

export function PublicHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, setLanguage } = useLanguage();
  const [viewerName, setViewerName] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accessRole, setAccessRole] = useState<"admin" | "viewer" | "viewer-pending" | "user" | "">("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [centersOpen, setCentersOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const isEnglish = language === "en";
  const text = (th: string, en: string) => (isEnglish ? en : th);

  const closeMenus = () => {
    setMobileOpen(false);
    setCentersOpen(false);
    setAccountMenuOpen(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [accountResponse, viewerResponse, adminResponse] = await Promise.all([
          fetch("/api/auth/user-me", { credentials: "include", cache: "no-store" }),
          fetch("/api/viewer/me", { credentials: "include", cache: "no-store" }),
          fetch("/api/auth/me", { credentials: "include", cache: "no-store" }),
        ]);
        // Read JSON bodies even for 401/403/428 responses: Admin /api/auth/me
        // intentionally returns HTTP 428 with authenticated=true while MFA is required.
        const [accountBody, viewerBody, adminBody] = await Promise.all([
          accountResponse.json().catch(() => null) as Promise<{ data?: { authenticated?: boolean; user?: { fullName?: string; email?: string } } } | null>,
          viewerResponse.json().catch(() => null) as Promise<{ data?: { authenticated?: boolean; dashboardAccess?: boolean; status?: string; profile?: { fullName?: string } } } | null>,
          adminResponse.json().catch(() => null) as Promise<{ data?: { authenticated?: boolean; authorized?: boolean; isAdmin?: boolean; mfaRequired?: boolean; user?: { email?: string; fullName?: string | null } } } | null>,
        ]);
        if (!active) return;
        const isAdmin = Boolean(adminBody?.data?.isAdmin === true && (adminBody?.data?.authorized || adminBody?.data?.mfaRequired));
        const isViewer = Boolean(viewerBody?.data?.authenticated);
        const isOrdinaryUser = Boolean(accountResponse.ok && accountBody?.data?.authenticated);
        const authenticated = isAdmin || isViewer || isOrdinaryUser;
        const name = viewerBody?.data?.profile?.fullName?.trim()
          || accountBody?.data?.user?.fullName?.trim()
          || accountBody?.data?.user?.email?.trim()
          || adminBody?.data?.user?.fullName?.trim()\n          || adminBody?.data?.user?.email?.trim()
          || "";
        setIsAuthenticated(authenticated);
        setViewerName(authenticated ? name : "");
        setAccessRole(isAdmin ? "admin" : isViewer ? (viewerBody?.data?.dashboardAccess ? "viewer" : "viewer-pending") : isOrdinaryUser ? "user" : "");
      } catch {
        if (active) { setIsAuthenticated(false); setViewerName(""); setAccessRole(""); }
      }
    })();
    return () => { active = false; };
  }, [location.pathname]);

  async function logoutViewer() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
    setViewerName("");
    setIsAuthenticated(false);
    setAccessRole("");
    navigate("/", { replace: true });
  }

  useEffect(() => {
    if (!centersOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCentersOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [centersOpen]);

  const centersActive = centerItems.some((item) => isActivePath(location.pathname, item.to));
  const navLabel = (item: (typeof navItems)[number]) => text(item.th, item.en);

  return (
    <header className="sticky top-0 z-50 border-b border-[#D6A84F]/70 bg-[#0F3553] text-white shadow-[0_4px_18px_rgba(15,53,83,0.18)]">
      <div className="mx-auto flex min-h-[88px] max-w-[1280px] items-center gap-2 px-4 py-3 sm:px-6 xl:gap-3 xl:px-6">
        <Link
          to="/"
          onClick={closeMenus}
          className="flex min-w-0 flex-none items-center gap-2 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F3553]"
          aria-label={text("งานพันธกิจเพื่อสังคม — กลับหน้าหลัก", "Social Engagement — Home")}
        >
          <div
            className="flex shrink-0 items-center gap-1.5"
            aria-label={text("ตราสัญลักษณ์หน่วยงาน", "Organization logos")}
          >
            <img
              src="/mahidol-logo.png"
              alt="มหาวิทยาลัยมหิดล"
              className="h-11 w-[108px] rounded-md bg-white object-contain p-1 max-[399px]:h-9 max-[399px]:w-[72px]"
              width="108"
              height="44"
            />
            <img
              src="/envi-logo.jpg"
              alt="คณะสิ่งแวดล้อมและทรัพยากรศาสตร์"
              className="h-11 w-[66px] rounded-md bg-white object-contain p-1 max-[399px]:h-9 max-[399px]:w-[44px]"
              width="66"
              height="44"
            />
            <img
              src="/social-engagement-logo.png"
              alt="งานพันธกิจเพื่อสังคม"
              className="h-11 w-[46px] rounded-md bg-white object-contain p-1 max-[399px]:h-9 max-[399px]:w-[32px]"
              width="46"
              height="44"
            />
          </div>
          <div className="hidden w-[160px] shrink-0 text-left leading-snug sm:block">
            <p className="text-xs font-bold leading-5 text-white">งานพันธกิจเพื่อสังคม</p>
            <p className="text-[10px] font-medium leading-4 text-[#F4E8C5]">คณะสิ่งแวดล้อมและทรัพยากรศาสตร์</p>
            <p className="text-[10px] font-medium leading-4 text-[#F4E8C5]">มหาวิทยาลัยมหิดล</p>
          </div>
        </Link>

        <nav
          className="hidden shrink-0 items-center gap-0.5 xl:flex"
          aria-label={text("เมนูหลัก", "Main navigation")}
        >
          {navItems.slice(0, 2).map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`${navItemClass} gap-2 ${isActivePath(location.pathname, item.to) ? "bg-[#00A878] text-white shadow-[0_4px_12px_rgba(0,168,120,0.22)]" : "text-white/95 hover:bg-white/10"}`}
            >
              <item.Icon size={16} strokeWidth={2} aria-hidden="true" />
              <span>{navLabel(item)}</span>
            </Link>
          ))}
          <div className="relative">
            <button
              type="button"
              onClick={() => setCentersOpen((open) => !open)}
              className={`${navItemClass} gap-1.5 ${centersActive || centersOpen ? "bg-[#00A878] text-white shadow-[0_4px_12px_rgba(0,168,120,0.22)]" : "text-white/95 hover:bg-white/10"}`}
              aria-expanded={centersOpen}
              aria-haspopup="menu"
              aria-controls="desktop-centers-menu"
            >
              <Building2 size={15} aria-hidden="true" />
              {text("ศูนย์", "Centers")}
              <ChevronDown
                size={14}
                className={`transition-transform ${centersOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
            {centersOpen && (
              <div
                id="desktop-centers-menu"
                className="absolute right-0 top-full mt-3 min-w-[270px] overflow-hidden rounded-2xl border border-[#E8E2D7] bg-white py-1.5 text-[#1F2933] shadow-[0_18px_45px_rgba(15,53,83,0.2)]"
                role="menu"
              >
                {centerItems.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={closeMenus}
                    className={`block min-h-11 px-4 py-3 text-sm transition-colors hover:bg-[#F8F6F0] hover:text-[#123B63] ${isActivePath(location.pathname, item.to) ? "font-semibold text-[#123B63]" : "text-[#1F2933]"}`}
                    role="menuitem"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
          {navItems.slice(2).map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`${navItemClass} gap-2 ${isActivePath(location.pathname, item.to) ? "bg-[#00A878] text-white shadow-[0_4px_12px_rgba(0,168,120,0.22)]" : "text-white/95 hover:bg-white/10"}`}
            >
              <item.Icon size={16} strokeWidth={2} aria-hidden="true" />
              <span>{navLabel(item)}</span>
            </Link>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-1 xl:flex">
          <button
            type="button"
            onClick={() => setLanguage(isEnglish ? "th" : "en")}
            aria-label={text("เปลี่ยนเป็นภาษาอังกฤษ", "Switch to Thai")}
            className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-bold tracking-wide text-white transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]"
          >
            <span className={language === "th" ? "text-[#F4E8C5]" : "text-white/55"}>TH</span>
            <span className="text-white/35">/</span>
            <span className={language === "en" ? "text-[#F4E8C5]" : "text-white/55"}>EN</span>
          </button>
          <Link
            to="/storefront"
            aria-label={text("ตะกร้าสินค้า", "Shopping cart")}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F3553]"
          >
            <ShoppingCart size={18} aria-hidden="true" />
          </Link>
          {isAuthenticated ? <div className="relative">
            <button type="button" onClick={() => setAccountMenuOpen((open) => !open)} aria-expanded={accountMenuOpen} aria-haspopup="menu" aria-controls="account-submenu" className="inline-flex min-h-11 max-w-[230px] items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]">
              <UserRound size={16} aria-hidden="true" /><span className="max-w-[155px] truncate">{viewerName || text("บัญชีผู้ใช้", "Account")}</span><ChevronDown size={14} className={accountMenuOpen ? "rotate-180 transition-transform" : "transition-transform"} aria-hidden="true" />
            </button>
            {accountMenuOpen && <div id="account-submenu" role="menu" className="absolute right-0 top-full z-50 mt-3 min-w-[230px] overflow-hidden rounded-2xl border border-[#E8E2D7] bg-white p-1.5 text-[#1F2933] shadow-[0_18px_45px_rgba(15,53,83,0.22)]">
              <div className="border-b border-[#E8E2D7] px-3 py-2"><p className="text-[11px] text-[#64748B]">{text("เข้าสู่ระบบแล้ว", "Signed in")}</p><p className="truncate text-sm font-semibold text-[#123B63]">{viewerName || text("บัญชีผู้ใช้", "Account")}</p></div>
              {accessRole === "admin" && <Link role="menuitem" to="/dashboard" onClick={closeMenus} className="flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#123B63] hover:bg-[#F1F7F5]"><Building2 size={16}/>{text("Dashboard Admin", "Admin Dashboard")}</Link>}
              {accessRole === "viewer" && <Link role="menuitem" to="/viewer/dashboard" onClick={closeMenus} className="flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#123B63] hover:bg-[#F1F7F5]"><UserRound size={16}/>{text("Dashboard Viewer", "Viewer Dashboard")}</Link>}
              {accessRole === "viewer-pending" && <Link role="menuitem" to="/viewer/status" onClick={closeMenus} className="flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#123B63] hover:bg-[#F1F7F5]"><UserRound size={16}/>{text("สถานะ Viewer", "Viewer status")}</Link>}
              <button role="menuitem" type="button" onClick={() => { setAccountMenuOpen(false); void logoutViewer(); }} className="flex min-h-11 w-full items-center gap-2 rounded-xl border-t border-[#E8E2D7] px-3 py-2 text-left text-sm font-semibold text-[#B42318] hover:bg-[#FEF2F2]"><UserRound size={16}/>{text("ออกจากระบบ", "Log out")}</button>
            </div>}
          </div> : <Link
            to="/account/login"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]"
          >
            <UserRound size={16} aria-hidden="true" />
            {text("เข้าสู่ระบบ", "Log in")}
          </Link>}
          {!isAuthenticated && <Link
            to="/register"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#D6A84F] px-4 py-2 text-sm font-semibold text-[#F4E8C5] transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]"
          >
            <UserPlus size={16} aria-hidden="true" />
            {text("สมัครสมาชิก", "Sign up")}
          </Link>}
        </div>

        <button
          type="button"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/20 text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] xl:hidden"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          aria-label={mobileOpen ? text("ปิดเมนู", "Close menu") : text("เปิดเมนู", "Open menu")}
        >
          {mobileOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="border-t border-white/10 bg-[#0F3553] xl:hidden"
          role="navigation"
          aria-label={text("เมนูมือถือ", "Mobile navigation")}
        >
          <div className="mx-auto max-w-[1280px] space-y-1 px-4 py-3 sm:px-6">
            {navItems.slice(0, 2).map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={closeMenus}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${isActivePath(location.pathname, item.to) ? "bg-[#00A878] text-white" : "text-white hover:bg-white/10"}`}
              >
                <item.Icon size={16} strokeWidth={2} aria-hidden="true" />
                <span>{navLabel(item)}</span>
              </Link>
            ))}
            <div className="rounded-2xl border border-white/10 p-2">
              <p className="flex items-center gap-2 px-2 py-1 text-xs font-semibold tracking-wide text-[#F4E8C5]">
                <Building2 size={14} aria-hidden="true" />
                {text("ศูนย์", "Centers")}
              </p>
              {centerItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={closeMenus}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${isActivePath(location.pathname, item.to) ? "bg-[#00A878] font-semibold text-white" : "text-white hover:bg-white/10"}`}
                >
                  <Building2 size={15} aria-hidden="true" />
                  {item.label}
                </Link>
              ))}
            </div>
            {navItems.slice(2).map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={closeMenus}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${isActivePath(location.pathname, item.to) ? "bg-[#00A878] text-white" : "text-white hover:bg-white/10"}`}
              >
                {navLabel(item)}
              </Link>
            ))}
            <div className="flex items-center gap-2 border-t border-white/10 pt-2">
              <button
                type="button"
                onClick={() => setLanguage(isEnglish ? "th" : "en")}
                className="min-h-11 flex-1 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-sm font-bold text-white"
              >
                {language === "th" ? "TH / EN" : "EN / TH"}
              </button>
              {!isAuthenticated && <Link
                to="/register"
                onClick={closeMenus}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-white/25 px-3 py-3 text-sm font-semibold text-white"
              >
                <UserPlus size={16} aria-hidden="true" />
                {text("สมัครสมาชิก", "Sign up")}
              </Link>}
              {isAuthenticated ? <div className="w-full rounded-2xl border border-white/15 bg-white/5 p-2">
                <div className="flex min-h-11 items-center gap-2 px-2 text-sm font-semibold text-white"><UserRound size={16}/><span className="truncate">{viewerName || text("บัญชีผู้ใช้", "Account")}</span></div>
                {accessRole === "admin" && <Link to="/dashboard" onClick={closeMenus} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-white hover:bg-white/10"><Building2 size={16}/>{text("Dashboard Admin","Admin Dashboard")}</Link>}
                {accessRole === "viewer" && <Link to="/viewer/dashboard" onClick={closeMenus} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-white hover:bg-white/10"><UserRound size={16}/>{text("Dashboard Viewer","Viewer Dashboard")}</Link>}
                {accessRole === "viewer-pending" && <Link to="/viewer/status" onClick={closeMenus} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-white hover:bg-white/10">{text("สถานะ Viewer","Viewer status")}</Link>}
                <button type="button" onClick={() => { closeMenus(); void logoutViewer(); }} className="flex min-h-11 w-full items-center gap-2 rounded-xl border-t border-white/10 px-3 text-left text-sm font-semibold text-[#F4C7C3]">{text("ออกจากระบบ","Log out")}</button>
              </div> : <Link
                to="/account/login"
                onClick={closeMenus}
                className="flex min-h-11 flex-[2] items-center justify-center gap-2 rounded-full bg-[#00A878] px-3 py-3 text-sm font-semibold text-white"
              >
                <UserRound size={16} aria-hidden="true" />
                {text("เข้าสู่ระบบ", "Log in")}
              </Link>}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
