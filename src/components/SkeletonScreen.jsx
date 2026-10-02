function SkeletonScreen() {
  return (
    <div className="screen-shell loading-shell">
      <div className="skeleton-header" />
      <div className="skeleton-card tall" />
      <div className="skeleton-row skeleton-row--wide" />
      <div className="skeleton-row" />
      <div className="skeleton-card short" />
      <div className="skeleton-card short" />
      <div className="skeleton-bottom" />
    </div>
  );
}

export default SkeletonScreen;
