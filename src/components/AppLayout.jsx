import BottomNav from "./BottomNav";

function Header({ children }) {
  return <header className="app-header">{children}</header>;
}

function MainContent({ className, children }) {
  return <main className={`main-content ${className}`}>{children}</main>;
}

function Navbar() {
  return <BottomNav />;
}

function AppLayout({ header, contentClassName = "", children }) {
  return (
    <div className="app-layout">
      {header && <Header>{header}</Header>}
      <MainContent className={contentClassName}>{children}</MainContent>
      <Navbar />
    </div>
  );
}

export default AppLayout;
