import BottomNav from "./BottomNav";

function Header({ children }) {
  return (
    <header className="shrink-0 touch-pan-x overscroll-none px-4 pb-4 pt-[calc(12px+env(safe-area-inset-top,0px))]">
      {children}
    </header>
  );
}

function MainContent({ className, children }) {
  return (
    <main
      data-app-scroll-region
      className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain bg-base-100 px-3 pb-4 [-webkit-overflow-scrolling:touch] ${className}`}
    >
      {children}
    </main>
  );
}

function Navbar() {
  return <BottomNav />;
}

function AppLayout({ header, contentClassName = "", children }) {
  return (
    <div className="mx-auto flex h-dvh min-h-0 w-full max-w-[1920px] flex-col overflow-hidden bg-base-100">
      {header && <Header>{header}</Header>}
      <MainContent className={contentClassName}>{children}</MainContent>
      <Navbar />
    </div>
  );
}

export default AppLayout;
